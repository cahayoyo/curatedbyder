"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma, type Format, type StockStatus } from "@prisma/client";
import { SeverityNumber } from "@opentelemetry/api-logs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { emitLog } from "@/instrumentation";
import { parseInput } from "@/lib/actionResult";
import { MAX_SHEET_ROWS, MAX_SHEET_TEXT } from "@/lib/limits";
import {
  validateSheetBookRows,
  type SheetBookInsertResult,
  type SheetBookRowError,
  type SheetBookRowInput,
} from "@/lib/sheetBooks";

const sheetBookRowSchema = z.object({
  title: z.string().max(MAX_SHEET_TEXT),
  format: z.string().max(MAX_SHEET_TEXT).optional(),
  price: z.union([z.string().max(MAX_SHEET_TEXT), z.number()]),
  stock: z.union([z.string().max(MAX_SHEET_TEXT), z.number()]).optional(),
  status: z.string().max(MAX_SHEET_TEXT).optional(),
});

const sheetBooksSchema = z.array(sheetBookRowSchema).max(MAX_SHEET_ROWS);

type SheetBookInsertData = Extract<SheetBookInsertResult, { ok: true }>["data"];

type TxResult =
  | { status: "invalid"; error: string; errors?: SheetBookRowError[] }
  | { status: "created"; data: SheetBookInsertData };

export async function insertSheetBooks(rows: SheetBookRowInput[]): Promise<SheetBookInsertResult> {
  const session = await requireAdmin();
  const actor = session?.user?.email ?? "unknown";

  if (Array.isArray(rows) && rows.length > MAX_SHEET_ROWS) {
    return { ok: false, error: `Maksimal ${MAX_SHEET_ROWS} baris data per insert.` };
  }
  const parsed = parseInput(sheetBooksSchema, rows);
  if (!parsed.ok) return parsed;
  const data = parsed.data;
  if (data.length === 0) return { ok: false, error: "Tidak ada baris untuk diproses." };

  const run = () =>
    db.$transaction(
      async (tx): Promise<TxResult> => {
        // Serialize sheet book inserts so the case-insensitive title check below
        // cannot race with another concurrent sheet insert.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('sheetBooks:title'))`;
        const existing = await tx.book.findMany({ select: { title: true } });
        const validation = validateSheetBookRows(
          data,
          existing.map((book) => book.title)
        );
        if (!validation.valid) {
          return {
            status: "invalid",
            error: `Terdapat ${validation.errors.length} kesalahan pada data.`,
            errors: validation.errors,
          };
        }

        const books: Prisma.BookCreateManyInput[] = validation.rows.map((row) => ({
          title: row.title ?? "",
          price: row.price ?? 0,
          stock: row.stock ?? 0,
          status: (row.status ?? "READY_STOCK") as StockStatus,
          formats: row.formats as Format[],
        }));

        await tx.book.createMany({ data: books });

        return {
          status: "created",
          data: {
            bookCount: validation.summary.bookCount,
            totalStock: validation.summary.totalStock,
            titles: books.map((book) => book.title),
          },
        };
      },
      { maxWait: 10_000, timeout: 60_000 }
    );

  let lastDuplicateError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await run();
      if (result.status === "invalid") {
        return result.errors
          ? { ok: false, error: result.error, errors: result.errors }
          : { ok: false, error: result.error };
      }

      const out = result.data;
      emitLog(`${out.bookCount} sheet books created`, {
        actor,
        book_count: out.bookCount,
        total_stock: out.totalStock,
      });

      revalidateTag("books", "max");
      revalidatePath("/admin/books");
      revalidatePath("/admin/books/sheets");
      revalidatePath("/admin/orders/sheets");

      return { ok: true, data: out };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const target = e.meta?.target;
        const isTitle =
          Array.isArray(target) && (target as string[]).includes("title")
            ? true
            : String(target ?? "").includes("title");
        if (isTitle) {
          lastDuplicateError = e;
          continue;
        }
      }
      emitLog("Sheet book save failed", { actor, error: String(e) }, SeverityNumber.ERROR);
      throw e;
    }
  }

  emitLog(
    "Sheet book save failed: duplicate title retries exhausted",
    { actor, error: String(lastDuplicateError) },
    SeverityNumber.ERROR
  );
  return { ok: false, error: "Gagal menyimpan buku karena judul bentrok, coba lagi." };
}
