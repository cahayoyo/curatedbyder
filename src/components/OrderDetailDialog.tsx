"use client";

import { useState } from "react";
import { capture } from "@/lib/posthog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatIDR, dateLabel } from "@/lib/format";
import { waLink } from "@/lib/wa";
import {
  STATUS_LABEL,
  PAYMENT_LABEL,
  PAYMENT_BADGE,
  STATUS_BADGE,
  FORMAT_BADGE,
  etaLabel,
} from "@/lib/orderOptions";
import { Check, Copy, Download, MapPin, MessageCircle, Phone, Truck, X } from "lucide-react";

type OrderItemDTO = {
  id: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  status: string;
  batchId: string;
  batchName: string | null;
  eta: string;
  kind?: "BUKU" | "MAINAN" | "LAINNYA";
  book: { title: string; formats: string[]; status: "READY_STOCK" | "PRE_ORDER" };
};

function KindChip({ kind }: { kind?: string }) {
  if (kind === "BUKU")
    return (
      <span className="shrink-0 rounded-full border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-sky-700">
        Buku
      </span>
    );
  if (kind === "MAINAN")
    return (
      <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-700">
        Mainan
      </span>
    );
  if (kind === "LAINNYA")
    return (
      <span className="shrink-0 rounded-full border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-neutral-600">
        Lainnya
      </span>
    );
  return null;
}

export type OrderDTO = {
  id: string;
  invoiceNumber: string;
  soldAt: Date;
  total: number;
  dp: number | null;
  remaining: number | null;
  shippingCost: number | null;
  trackingNumber: string | null;
  paymentStatus: string;
  buyer: { id: string; name: string; username: string | null; phone: string | null; contact: string | null };
  items: OrderItemDTO[];
  payments: { amount: number }[];
};

function getPeriod(date: Date): string {
  const hour =
    Number(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(date)
    ) % 24;
  if (hour >= 18 || hour === 0) return "malam";
  if (hour <= 10) return "pagi";
  if (hour <= 14) return "siang";
  return "sore";
}

function buildWaText(order: OrderDTO): string {
  const period = getPeriod(new Date());
  const pdfLink = `${window.location.origin}/api/download/orders/${order.id}`;
  const productSubtotal = order.items.reduce((n, it) => n + it.subtotal, 0);
  const lines: string[] = [
    `Selamat ${period}, Kak ${order.buyer.name}. Izin share invoice pelunasan orderan kakak. Mohon diperiksa kembali ya kak 😊🙏🏼`,
    "",
    "*Detail Pesanan (Link PDF) :*",
    pdfLink,
  ];
  lines.push(
    "",
    `Invoice : ${order.invoiceNumber}`,
    `Subtotal Produk : ${formatIDR(productSubtotal)}`,
    `Ongkir : ${order.shippingCost != null ? formatIDR(order.shippingCost) : "--"}`,
    `*Total : ${formatIDR(order.total)}*`,
    `DP : ${order.dp != null ? formatIDR(order.dp) : "--"}`,
    `Sisa Tagihan : ${order.remaining != null ? formatIDR(order.remaining) : "--"}`,
    "",
    "Transfer hanya melalui rekening :",
    "BCA 8990789330 Adera Nurul",
    "JAGO 103600160006 Adera Nurul",
    "",
    "Terimakasih sudah belanja buku anaknya di Curatedbyder. Semoga lancar selalu rezeki urusannya kak 🤗",
    "",
    "Silahkan akses https://curatedbyder.store untuk cek history order, pembayaran, dan pengiriman",
    `Username : ${order.buyer.username || "--"}`,
    `No HP : ${order.buyer.phone || "--"}`,
  );
  return lines.join("\n");
}

async function downloadPdf(order: OrderDTO) {
  const [{ buildOrderPdf }, { LOGO_BASE64 }] = await Promise.all([
    import("@/lib/orderPdf"),
    import("@/lib/logo"),
  ]);
  const doc = buildOrderPdf({
    ...order,
    logoBase64: LOGO_BASE64,
    items: order.items.map((it) => ({
      title: it.book.title,
      formats: it.book.formats,
      batchName: it.batchName,
      eta: it.eta,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      subtotal: it.subtotal,
    })),
  });
  doc.save(`pesanan-${order.invoiceNumber}.pdf`);
}

function openWa(order: OrderDTO) {
  if (!order.buyer.phone) return;
  const link = waLink(order.buyer.phone, buildWaText(order));
  if (link) window.open(link, "_blank");
}

export function OrderDetailDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDTO;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState<"phone" | "contact" | "resi" | null>(null);
  const productSubtotal = order.items.reduce((n, it) => n + it.subtotal, 0);
  const initial = order.buyer.name.trim().charAt(0).toUpperCase() || "?";
  const remaining = order.remaining;

  const remainingTone =
    remaining == null
      ? "border-[#F0CBCB]/60 bg-white text-neutral-900"
      : remaining <= 0
        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
        : "border-amber-200 bg-amber-50 text-amber-900";

  async function copyText(key: "phone" | "contact" | "resi", value: string | null) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
    } catch {
      // clipboard unavailable (insecure context) — ignore
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex max-h-[85vh] w-[92%] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border-0 bg-[#FBF8F2] p-0 text-neutral-900 shadow-2xl ring-1 ring-black/5 sm:rounded-2xl [&>button]:hidden"
      >
        {/* Header */}
        <header className="shrink-0 border-b border-[#F0CBCB]/60 px-5 pb-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <DialogHeader className="min-w-0 space-y-0 text-left">
              <DialogTitle className="text-lg font-semibold leading-none tracking-tight text-neutral-900">
                Detail Pesanan
              </DialogTitle>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <DialogDescription asChild>
                  <span className="rounded-full border border-[#F0CBCB] bg-white px-2 py-0.5 font-mono text-[10px] leading-none text-neutral-600">
                    {order.invoiceNumber}
                  </span>
                </DialogDescription>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none ${
                    PAYMENT_BADGE[order.paymentStatus] ?? "border-gray-300 bg-gray-100 text-gray-700"
                  }`}
                >
                  {PAYMENT_LABEL[order.paymentStatus] ?? order.paymentStatus}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-neutral-500">{dateLabel(order.soldAt)}</p>
            </DialogHeader>
            <button
              type="button"
              aria-label="Tutup"
              onClick={() => onOpenChange(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F0CBCB]/60 bg-white text-neutral-500 transition-colors hover:bg-[#F6F1E7] hover:text-neutral-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {/* Buyer card */}
          <section className="rounded-2xl border border-[#F0CBCB]/60 bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6E7E7] text-sm font-bold text-[#8C3B3B]">
                {initial}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-sm font-semibold">{order.buyer.name}</p>
                <p className="flex items-center gap-1 text-xs text-neutral-500">
                  <Phone className="h-3 w-3 shrink-0 text-neutral-400" />
                  <span className="truncate">{order.buyer.phone || "—"}</span>
                </p>
                <p className="flex items-start gap-1 text-xs text-neutral-500">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-neutral-400" />
                  <span className="line-clamp-2 flex-1">{order.buyer.contact || "—"}</span>
                  {order.buyer.contact && (
                    <button
                      type="button"
                      aria-label={copied === "contact" ? "Tersalin" : "Salin alamat"}
                      onClick={() => copyText("contact", order.buyer.contact)}
                      className="shrink-0 text-neutral-400 transition-colors hover:text-neutral-900"
                    >
                      {copied === "contact" ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={copied === "phone" ? "Tersalin" : "Salin nomor HP"}
                  disabled={!order.buyer.phone}
                  onClick={() => copyText("phone", order.buyer.phone)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 transition-colors hover:border-[#F0CBCB] hover:bg-[#FBF8F2] hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied === "phone" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                {order.buyer.phone && (
                  <button
                    type="button"
                    aria-label="Hubungi via WhatsApp"
                    onClick={() => openWa(order)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-200 bg-white text-[#128C4A] transition-colors hover:border-[#25D366]/50 hover:bg-[#25D366]/10"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-neutral-100 pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-neutral-500">
                <Truck className="h-3.5 w-3.5 text-neutral-400" />
                No. Resi
              </span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-mono text-neutral-800">
                  {order.trackingNumber || "—"}
                </span>
                {order.trackingNumber && (
                  <button
                    type="button"
                    aria-label={copied === "resi" ? "Tersalin" : "Salin nomor resi"}
                    onClick={() => copyText("resi", order.trackingNumber)}
                    className="shrink-0 text-neutral-400 transition-colors hover:text-neutral-900"
                  >
                    {copied === "resi" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </span>
            </div>
          </section>

          {/* Items card */}
          <section className="rounded-2xl border border-[#F0CBCB]/60 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Item Pesanan
              </h3>
              <span className="rounded-full bg-[#F6F1E7] px-2 py-0.5 text-[10px] font-semibold leading-none text-neutral-600">
                {order.items.length} item
              </span>
            </div>
            {order.items.length === 0 ? (
              <p className="py-1 text-xs text-neutral-500">Belum ada item.</p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {order.items.map((it, i) => (
                  <div
                    key={it.id || i}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <KindChip kind={it.kind} />
                        <p className="truncate text-sm font-medium">{it.book.title}</p>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {it.book.formats.map((f) => (
                          <span
                            key={f}
                            className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${
                              FORMAT_BADGE[f] ?? "border-gray-300 bg-gray-100 text-gray-700"
                            }`}
                          >
                            {f}
                          </span>
                        ))}
                        <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-neutral-600">
                          {it.batchName ?? "—"}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-neutral-600">
                          ETA {etaLabel(it.eta)}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${
                            STATUS_BADGE[it.status] ?? "border-gray-300 bg-gray-100 text-gray-700"
                          }`}
                        >
                          {STATUS_LABEL[it.status] ?? it.status}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] tabular-nums text-neutral-500">
                        {it.quantity} × {formatIDR(it.unitPrice)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums">
                        {formatIDR(it.subtotal)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Money bento */}
          <section className="grid grid-cols-2 gap-2.5">
            <div className="col-span-2 rounded-2xl bg-neutral-900 p-4 text-white">
              <p className="text-[11px] font-medium uppercase tracking-wider text-white/50">Total</p>
              <p className="mt-1 text-2xl font-bold leading-tight tracking-tight tabular-nums">
                {formatIDR(order.total)}
              </p>
            </div>

            <div className={`rounded-2xl border p-3.5 ${remainingTone}`}>
              <p className="text-[11px] font-medium leading-none opacity-70">Sisa Tagihan</p>
              <p className="mt-1.5 text-base font-bold leading-tight tabular-nums">
                {remaining != null ? formatIDR(remaining) : "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#F0CBCB]/60 bg-white p-3.5">
              <p className="text-[11px] font-medium leading-none text-neutral-500">DP</p>
              <p className="mt-1.5 text-base font-bold leading-tight tabular-nums">
                {order.dp != null ? formatIDR(order.dp) : "—"}
              </p>
            </div>

            <div className="col-span-2 flex items-center justify-between rounded-2xl border border-[#F0CBCB]/60 bg-white px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 text-neutral-500">
                <Truck className="h-3.5 w-3.5 text-neutral-400" />
                Ongkir
              </span>
              <span className="font-semibold tabular-nums">
                {formatIDR(order.shippingCost)}
              </span>
            </div>

            <div className="col-span-2 flex items-center justify-between rounded-2xl bg-[#F6F1E7] px-3.5 py-2.5 text-xs">
              <span className="text-neutral-600">Subtotal Produk</span>
              <span className="font-semibold tabular-nums">{formatIDR(productSubtotal)}</span>
            </div>
          </section>
        </div>

        {/* Sticky footer */}
        <footer className="shrink-0 border-t border-[#F0CBCB]/60 bg-[#FBF8F2] px-5 pb-3 pt-3 shadow-[0_-4px_12px_rgba(0,0,0,0.04)]">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                capture("order_invoice_downloaded", {
                  item_count: order.items.length,
                  payment_status: order.paymentStatus,
                });
                downloadPdf(order);
              }}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
            {order.buyer.phone && (
              <button
                type="button"
                onClick={() => openWa(order)}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1ebe57]"
              >
                <MessageCircle className="h-4 w-4" />
                Hubungi Pembeli
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50"
          >
            <X className="h-4 w-4" />
            Tutup
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
