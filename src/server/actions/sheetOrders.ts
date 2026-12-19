"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma, type Eta } from "@prisma/client";
import { SeverityNumber } from "@opentelemetry/api-logs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { emitLog } from "@/instrumentation";
import { parseInput } from "@/lib/actionResult";
import { MAX_SHEET_ROWS, MAX_SHEET_TEXT } from "@/lib/limits";
import {
  validateSheetRows,
  type SheetCatalogSnapshot,
  type SheetInsertResult,
  type SheetRowError,
  type SheetRowInput,
} from "@/lib/sheetOrders";

const sheetRowSchema = z.object({
  batch: z.string().max(MAX_SHEET_TEXT),
  eta: z.string().max(MAX_SHEET_TEXT),
  buyer: z.string().max(MAX_SHEET_TEXT),
  title: z.string().max(MAX_SHEET_TEXT),
  format: z.string().max(MAX_SHEET_TEXT),
  qty: z.union([z.string().max(MAX_SHEET_TEXT), z.number()]),
  price: z.union([z.string().max(MAX_SHEET_TEXT), z.number()]),
  shippingCost: z.union([z.string().max(MAX_SHEET_TEXT), z.number()]).optional(),
});

const sheetRowsSchema = z.array(sheetRowSchema).max(MAX_SHEET_ROWS);

class StockChangedError extends Error {}

type SheetInsertData = Extract<SheetInsertResult, { ok: true }>["data"];

type TxResult =
  | { status: "invalid"; error: string; errors?: SheetRowError[] }
  | { status: "created"; data: SheetInsertData };

export async function insertSheetOrders(rows: SheetRowInput[]): Promise<SheetInsertResult> {
  const session = await requireAdmin();
  const actor = session?.user?.email ?? "unknown";

  if (Array.isArray(rows) && rows.length > MAX_SHEET_ROWS) {
    return { ok: false, error: `Maksimal ${MAX_SHEET_ROWS} baris data per insert.` };
  }
  const parsed = parseInput(sheetRowsSchema, rows);
  if (!parsed.ok) return parsed;
  const data = parsed.data;
  if (data.length === 0) return { ok: false, error: "Tidak ada baris untuk diproses." };

  const run = () =>
    db.$transaction(
      async (tx): Promise<TxResult> => {
        const [buyers, books, toys, batches] = await Promise.all([
          tx.user.findMany({ where: { role: "USER" }, select: { id: true, name: true } }),
          tx.book.findMany({ select: { id: true, title: true, stock: true } }),
          tx.toy.findMany({ select: { id: true, title: true, stock: true } }),
          tx.batch.findMany({ select: { id: true, name: true } }),
        ]);
        const catalog: SheetCatalogSnapshot = { buyers, books, toys, batches };

        const validation = validateSheetRows(data, catalog);
        if (!validation.valid) {
          return {
            status: "invalid",
            error: `Terdapat ${validation.errors.length} kesalahan pada data.`,
            errors: validation.errors,
          };
        }

        const now = new Date();
        const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
          now.getDate()
        ).padStart(2, "0")}`;
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const agg = await tx.order.aggregate({
          where: { soldAt: { gte: today } },
          _max: { invoiceNumber: true },
        });
        const lastInvoice = agg._max.invoiceNumber;
        let seq = lastInvoice ? Number(lastInvoice.split("-").pop()) || 0 : 0;

        const bookDec = new Map<string, number>();
        const toyDec = new Map<string, number>();
        const created: SheetInsertData["orders"] = [];

        for (const group of validation.groups) {
          seq += 1;
          const invoiceNumber = `INVDER-${day}-${String(seq).padStart(4, "0")}`;
          const paymentStatus = group.remaining === 0 ? "LUNAS" : "NO_PAYMENT";
          const order = await tx.order.create({
            data: {
              invoiceNumber,
              buyerId: group.buyerId,
              total: group.total,
              dp: group.dp,
              remaining: group.remaining,
              shippingCost: group.shippingCost,
              paymentStatus,
              items: {
                create: group.items.map((it) => ({
                  bookId: it.kind === "book" ? it.productId : null,
                  toyId: it.kind === "toy" ? it.productId : null,
                  batchId: group.batchId,
                  eta: group.eta as Eta,
                  quantity: it.qty,
                  unitPrice: it.unitPrice,
                  subtotal: it.subtotal,
                  status: it.qty === 0 ? "OUT_OF_STOCK" : "ORDER_PLACED",
                  placedAt: now,
                })),
              },
            },
            select: { invoiceNumber: true },
          });

          for (const it of group.items) {
            if (it.qty <= 0) continue;
            const dec = it.kind === "book" ? bookDec : toyDec;
            dec.set(it.productId, (dec.get(it.productId) ?? 0) + it.qty);
          }

          created.push({
            invoiceNumber: order.invoiceNumber,
            buyerName: group.buyerName,
            batchName: group.batchName,
            eta: group.eta,
            itemCount: group.items.length,
            total: group.total,
            dp: group.dp,
          });
        }

        // Conditional decrement mirrors createOrder's stock semantics and rolls
        // back for a fresh-snapshot retry if stock changed concurrently.
        for (const [bookId, amount] of Array.from(bookDec.entries())) {
          const res = await tx.book.updateMany({
            where: { id: bookId, stock: { gte: amount } },
            data: { stock: { decrement: amount } },
          });
          if (res.count !== 1) throw new StockChangedError();
        }
        for (const [toyId, amount] of Array.from(toyDec.entries())) {
          const res = await tx.toy.updateMany({
            where: { id: toyId, stock: { gte: amount } },
            data: { stock: { decrement: amount } },
          });
          if (res.count !== 1) throw new StockChangedError();
        }

        return {
          status: "created",
          data: {
            orderCount: created.length,
            itemCount: created.reduce((n, o) => n + o.itemCount, 0),
            orders: created,
          },
        };
      },
      { maxWait: 10_000, timeout: 60_000 }
    );

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await run();
      if (result.status === "invalid") {
        return result.errors
          ? { ok: false, error: result.error, errors: result.errors }
          : { ok: false, error: result.error };
      }

      const out = result.data;
      const hasUnpaid = out.orders.some((o) => o.total - o.dp > 0);
      emitLog(`${out.orderCount} sheet orders created`, {
        actor,
        order_count: out.orderCount,
        item_count: out.itemCount,
        total: out.orders.reduce((n, o) => n + o.total, 0),
        payment_status: hasUnpaid ? "NO_PAYMENT" : "LUNAS",
      });

      revalidateTag("books", "max");
      revalidateTag("toys", "max");
      revalidatePath("/admin");
      revalidatePath("/admin/orders");
      revalidatePath("/dashboard");

      return { ok: true, data: out };
    } catch (e) {
      if (e instanceof StockChangedError) continue;
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const target = e.meta?.target;
        const isInvoice =
          Array.isArray(target) && (target as string[]).includes("invoiceNumber")
            ? true
            : String(target ?? "").includes("invoiceNumber");
        if (isInvoice) continue;
      }
      emitLog("Sheet order save failed", { actor, error: String(e) }, SeverityNumber.ERROR);
      throw e;
    }
  }

  return { ok: false, error: "Gagal membuat nomor invoice atau memperbarui stok, coba lagi." };
}
