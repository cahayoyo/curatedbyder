"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  STATUS_LABEL,
  TRACKING_STAGES,
  PAYMENT_LABEL,
  PAYMENT_BADGE,
  STATUS_BADGE,
  FORMAT_BADGE,
  etaLabel,
} from "@/lib/orderOptions";
import { formatIDR, dateLabel, dateShortLabel, timeShortLabel } from "@/lib/format";
import { ADMIN_WA, waLink } from "@/lib/wa";
import { StageTimeline, StageTimelineVertical, StageStatusBanner } from "@/components/TrackingTimeline";
import {
  aggregateStamp,
  allOutOfStock,
  currentStageIndex,
  earliestEta,
  stageDateParts,
} from "@/lib/tracking";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Download,
  FileText,
  ImageIcon,
  ListOrdered,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  PiggyBank,
  Puzzle,
  ShieldCheck,
  Truck,
  UserRound,
  Wallet,
  Calculator,
  type LucideIcon,
} from "lucide-react";

type OrderItemDTO = {
  quantity: number;
  unitPrice: number;
  subtotal: number;
  status: string;
  batchId: string;
  batchName: string | null;
  eta: string;
  kind?: "BUKU" | "MAINAN" | "LAINNYA";
  image: string | null;
  stages: (string | null)[];
  book: { title: string; formats: string[] };
};

export type OrderDTO = {
  id: string;
  invoiceNumber: string;
  paymentStatus: string;
  total: number;
  soldAt: string;
  dp: number | null;
  remaining: number | null;
  shippingCost: number | null;
  trackingNumber: string | null;
  buyerName: string;
  buyerPhone: string | null;
  buyerContact: string | null;
  items: OrderItemDTO[];
};

function BadgeGroup({ payment }: { payment: string }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
      <Badge variant="outline" className={`whitespace-nowrap px-2 py-0.5 text-xs ${PAYMENT_BADGE[payment] ?? ""}`}>
        {PAYMENT_LABEL[payment] || payment}
      </Badge>
    </div>
  );
}

function ProductTag({ kind }: { kind?: string }) {
  if (kind === "BUKU")
    return (
      <span className="inline-flex items-center rounded-full bg-[#FFE4E9] px-2 py-0.5 text-[10px] font-bold text-[#A35563]">
        Buku
      </span>
    );
  if (kind === "MAINAN")
    return (
      <span className="inline-flex items-center rounded-full bg-[#FFF3D6] px-2 py-0.5 text-[10px] font-bold text-[#96703A]">
        Mainan
      </span>
    );
  return null;
}

const cardShadow = "shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)]";
const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97A7A]/50 focus-visible:ring-offset-2";

const STEPS = ["Dipesan", "Gudang", "Dikirim"] as const;

const KIND_CHIP: Record<string, string> = {
  BUKU: "bg-[#FFE4E9] text-[#A35563]",
  MAINAN: "bg-[#FFF3D6] text-[#96703A]",
  LAINNYA: "bg-[#EAF6FF] text-[#2B6A96]",
};

const KIND_LABEL: Record<string, string> = {
  BUKU: "Buku",
  MAINAN: "Mainan",
  LAINNYA: "Lainnya",
};

function paymentPillClass(payment: string) {
  return PAYMENT_BADGE[payment] ?? "border-[#FFE0E6] bg-[#FFF4F6] text-[#A35563]";
}

function progressFor(item: OrderItemDTO) {
  if (item.status === "OUT_OF_STOCK") return 0;
  const byStatus =
    item.status === "SHIPPED_TO_CUSTOMER"
      ? 3
      : item.status === "ARRIVED_AT_WAREHOUSE"
        ? 2
        : 1;
  const byStages = (item.stages ?? []).filter(Boolean).length;
  return Math.min(3, Math.max(byStatus, byStages));
}

function railDotClass(order: OrderDTO) {
  if (order.paymentStatus === "REFUNDED") return "bg-violet-400";
  if (order.paymentStatus === "NO_PAYMENT") return "bg-rose-400";
  if (order.items.some((it) => it.status === "OUT_OF_STOCK")) return "bg-rose-400";
  if (
    order.items.length > 0 &&
    order.items.every((it) => it.status === "SHIPPED_TO_CUSTOMER")
  )
    return "bg-emerald-400";
  if (order.items.some((it) => it.status === "ARRIVED_AT_WAREHOUSE"))
    return "bg-violet-400";
  return "bg-[#E58A9A]";
}

function OrderCard({ order }: { order: OrderDTO }) {
  const href = `/dashboard/orders/invoice/${order.id}`;
  const firstItem = order.items[0];
  const reached = firstItem ? progressFor(firstItem) : 1;

  return (
    <article
      className={`min-w-0 flex-1 overflow-hidden rounded-[1.75rem] border border-[#FFE8E2] bg-gradient-to-br from-white via-white to-[#FFF9F4] ${cardShadow}`}
    >
      {/* Invoice + date/time + payment status */}
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 md:px-5 md:pt-5">
        <div className="min-w-[170px] flex-1">
          <p className="break-all font-mono text-[11px] font-semibold leading-snug tracking-tight text-[#8A6F6F] md:text-xs">
            {order.invoiceNumber}
          </p>
          <p className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-[#FFF4F6] px-2 py-1 text-[10px] font-semibold leading-none text-[#A35563]">
            <CalendarDays className="h-3 w-3 shrink-0 text-[#D9647A]" aria-hidden="true" />
            <span className="truncate">{dateShortLabel(order.soldAt)}</span>
            <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-[#E9B5B5]" />
            <Clock3 className="h-3 w-3 shrink-0 text-[#D9647A]" aria-hidden="true" />
            <span className="truncate">{timeShortLabel(order.soldAt)}</span>
          </p>
          <div className="mt-2 hidden flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-[#8A6F6F] md:flex">
            <span className="inline-flex min-w-0 items-center gap-1">
              <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{order.buyerName}</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{order.buyerPhone || "—"}</span>
            </span>
          </div>
        </div>
        <span
          className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold leading-none ${paymentPillClass(order.paymentStatus)}`}
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
          {PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus}
        </span>
      </div>

      {/* Items */}
      <ul className="mt-3 space-y-2.5 px-4 md:px-5">
        {order.items.map((it, idx) => {
          const kind = it.kind ?? "LAINNYA";
          const isToy = kind === "MAINAN";
          const statusBadge =
            STATUS_BADGE[it.status] ?? "border-[#FFE0E6] bg-[#FFF4F6] text-[#A35563]";
          return (
            <li key={`${it.batchId}-${idx}`} className="flex min-w-0 gap-2.5">
              <span
                className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl shadow-sm ${
                  isToy
                    ? "bg-[#FFF3D6] text-[#B8791C]"
                    : "bg-[#FFE4E9] text-[#D9647A]"
                }`}
              >
                {it.image ? (
                  <Image
                    src={it.image}
                    alt={it.book.title}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                ) : isToy ? (
                  <Puzzle className="h-5 w-5" aria-hidden="true" />
                ) : kind === "BUKU" ? (
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Package className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                  <p className="min-w-0 break-words text-sm font-bold leading-snug text-[#3B2A2A]">
                    {it.book.title}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none ${statusBadge}`}
                  >
                    {STATUS_LABEL[it.status] || it.status}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${KIND_CHIP[kind] ?? KIND_CHIP.LAINNYA}`}
                  >
                    {KIND_LABEL[kind] ?? kind}
                  </span>
                  {it.book.formats.map((f) => (
                    <span
                      key={f}
                      className="rounded-full border border-[#DCEEFB] bg-[#F0F8FF] px-2 py-0.5 text-[10px] font-semibold leading-none text-[#2B6A96]"
                    >
                      {f}
                    </span>
                  ))}
                  {it.batchName ? (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-[#FFF8EA] px-2 py-0.5 text-[10px] font-medium leading-none text-[#96703A]">
                      <Package className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 break-all">{it.batchName}</span>
                    </span>
                  ) : null}
                  {it.eta ? (
                    <span className="whitespace-nowrap text-[10px] font-medium text-[#7A6262]">
                      ETA {etaLabel(it.eta)}
                    </span>
                  ) : null}
                  <span className="max-w-full break-words text-[10px] font-medium text-[#8A6F6F] tabular-nums">
                    {it.quantity}× {formatIDR(it.unitPrice)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Mini 3-step indicator */}
      {firstItem && firstItem.status !== "OUT_OF_STOCK" ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 border-t border-dashed border-[#FFE8E2] px-4 pt-3 md:px-5">
          {STEPS.map((label, idx) => {
            const done = idx < reached;
            return (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] leading-none ${
                  done
                    ? "bg-[#FFE9EE] font-bold text-[#A35563]"
                    : "bg-[#F8F3F3] font-medium text-[#8A6F6F]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    done ? "bg-[#D9647A]" : "bg-[#E7D6D6]"
                  }`}
                />
                {label}
              </span>
            );
          })}
          {order.items.length > 1 ? (
            <span className="ml-auto whitespace-nowrap text-[10px] font-medium text-[#8A6F6F]">
              {order.items.length} item
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#FFF0EB] bg-white/70 px-4 py-3 md:px-5 md:py-3.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6F6F]">
            Total
          </p>
          <p className="max-w-full break-words text-lg font-extrabold leading-tight tracking-tight text-[#3B2A2A] tabular-nums md:text-xl">
            {formatIDR(order.total)}
          </p>
        </div>
        <Link
          href={href}
          aria-label={`Lihat detail ${order.invoiceNumber}`}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#B35663] px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(179,86,99,0.95)] transition-colors hover:bg-[#9E4754] ${focusRing}`}
        >
          Lihat Detail
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function EmptyState({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[1.75rem] border border-dashed border-[#FFE0E6] bg-white px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE4E9] text-[#D9647A]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-[#3B2A2A]">{title}</p>
      <p className="text-xs text-[#8A6F6F]">{subtitle}</p>
    </div>
  );
}

function InvoiceTimeline({ orders }: { orders: OrderDTO[] }) {
  const groups: { date: string; orders: OrderDTO[] }[] = [];
  for (const order of orders) {
    const date = dateShortLabel(order.soldAt);
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.orders.push(order);
    else groups.push({ date, orders: [order] });
  }

  return (
    <div className="space-y-5">
      {groups.map((group, groupIdx) => (
        <section key={`${group.date}-${groupIdx}`} aria-label={`Pesanan ${group.date}`}>
          {/* Date label */}
          <div className="flex min-w-0 items-center gap-2 pb-2.5 pl-[30px] md:pl-[40px]">
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FFE0E6] bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] leading-none text-[#A35563] shadow-sm">
              <CalendarDays className="h-3 w-3 shrink-0 text-[#D9647A]" aria-hidden="true" />
              {group.date}
            </span>
            <span
              aria-hidden="true"
              className="h-px min-w-0 flex-1 rounded-full bg-gradient-to-r from-[#FFD9E0] via-[#FFE8DC] to-transparent"
            />
            <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF8EA] px-2 py-1 text-[10px] font-semibold leading-none text-[#96703A]">
              {group.orders.length} pesanan
            </span>
          </div>

          <div>
            {group.orders.map((order, rowIdx) => {
              const isFirst = rowIdx === 0;
              const isLast = rowIdx === group.orders.length - 1;
              const lineCls =
                isFirst && isLast
                  ? "hidden"
                  : isFirst
                    ? "top-[28px] bottom-0 md:top-[30px]"
                    : isLast
                      ? "top-0 h-[28px] md:h-[30px]"
                      : "top-0 bottom-0";

              return (
                <div
                  key={order.id}
                  className={`relative flex min-w-0 gap-2.5 md:gap-3 ${isLast ? "" : "pb-4"}`}
                >
                  {/* Rail */}
                  <div className="relative w-5 shrink-0 md:w-7" aria-hidden="true">
                    <span
                      className={`absolute left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-[#FFE0E6] ${lineCls}`}
                    />
                    <span
                      className={`absolute left-1/2 top-[20px] h-4 w-4 -translate-x-1/2 rounded-full ring-4 ring-[#FFF6F7] shadow-[0_4px_10px_-4px_rgba(179,86,99,0.55)] md:top-[22px] ${railDotClass(order)}`}
                    />
                  </div>
                  <OrderCard order={order} />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function buildAdminWaText(order: OrderDTO): string {
  return `Halo Admin CuratedByDer,

Saya ${order.buyerName} ingin menanyakan terkait invoice pembelian berikut ${order.invoiceNumber}

Terimakasih`;
}

export function openAdminWa(order: OrderDTO) {
  const link = waLink(ADMIN_WA, buildAdminWaText(order));
  if (link) window.open(link, "_blank");
}

export function BuyerOrderDetail({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDTO;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[80vh] w-[92%] max-w-md overflow-y-auto"
        style={{ backgroundColor: "#F6F1E7" }}
      >
        <DialogHeader>
          <DialogTitle>Detail Pesanan</DialogTitle>
          <DialogDescription className="font-mono text-xs">{order.invoiceNumber}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 text-sm">
          <div className="flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Tanggal</span>
            <span className="ml-auto font-medium">{dateLabel(order.soldAt)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <UserRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Pembeli</span>
            <span className="ml-auto text-right font-medium">{order.buyerName}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">No. HP</span>
            <span className="ml-auto text-right font-medium">{order.buyerPhone || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Alamat</span>
            <span className="ml-auto text-right font-medium">{order.buyerContact || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Ongkir</span>
            <span className="ml-auto font-medium">{order.shippingCost != null ? formatIDR(order.shippingCost) : "—"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">No Resi</span>
            <span className="ml-auto text-right font-mono font-medium">{order.trackingNumber || "—"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Status Pembayaran</span>
            <span className="ml-auto font-medium">{PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus}</span>
          </div>
        </div>

        <div className="my-1 h-px w-full bg-black/15" />

        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <ListOrdered className="h-4 w-4" />
          Item
        </p>
        <div className="space-y-2 text-sm">
          {order.items.map((it, i) => (
            <div key={i} className="rounded-lg border p-2">
              <p className="line-clamp-1 min-w-0 flex-1 font-medium">{it.book.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1">
                <ProductTag kind={it.kind} />
                {it.book.formats.length
                  ? it.book.formats.map((f) => (
                      <span
                        key={f}
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${FORMAT_BADGE[f] ?? "border-gray-300 bg-gray-100 text-gray-700"}`}
                      >
                        {f}
                      </span>
                    ))
                  : ""}
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[it.status] ?? "border-gray-300 bg-gray-100 text-gray-700"}`}
                >
                  {STATUS_LABEL[it.status] || it.status}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {it.batchName ?? "—"} · ETA {etaLabel(it.eta)}
              </p>
              <div className="mt-1 grid grid-cols-3 gap-1 text-xs">
                <span>Qty: {it.quantity}</span>
                <span>Harga: {formatIDR(it.unitPrice)}</span>
                <span className="text-right font-medium">{formatIDR(it.subtotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="my-1 h-px bg-black/15" />

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" />
              DP
            </span>
            <span className="font-medium">{formatIDR(order.dp ?? 0)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <PiggyBank className="h-3.5 w-3.5" />
              Sisa Tagihan
            </span>
            <span className="font-medium">{formatIDR(order.remaining ?? 0)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Truck className="h-3.5 w-3.5" />
              Ongkir
            </span>
            <span className="font-medium">{order.shippingCost != null ? formatIDR(order.shippingCost) : "—"}</span>
          </div>
          <div className="h-px w-full bg-black/15" />
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Calculator className="h-3.5 w-3.5" />
              Total
            </span>
            <span className="font-semibold">{formatIDR(order.total)}</span>
          </div>
        </div>

        <DialogFooter className="flex-row gap-2">
          <Button
            onClick={() => window.open(`/api/download/orders/${order.id}`, "_blank")}
            className="flex-1"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
          <Button
            type="button"
            onClick={() => openAdminWa(order)}
            className="flex-1 bg-[#25D366] hover:bg-[#1ebe57]"
          >
            <MessageCircle className="h-4 w-4" />
            Hubungi Admin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentCard({ order }: { order: OrderDTO }) {
  const paid = Math.max(0, order.total - (order.remaining ?? 0));
  const pct = order.total > 0 ? Math.min(100, Math.round((paid / order.total) * 100)) : 0;
  const href = `/dashboard/orders/payment/${order.id}`;

  return (
    <article
      className={`min-w-0 overflow-hidden rounded-[1.75rem] border border-[#FFE8E2] bg-gradient-to-br from-white via-white to-[#FFF9F4] ${cardShadow}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 md:px-5 md:pt-5">
        <div className="flex min-w-[190px] flex-1 items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE4E9] text-[#D9647A] shadow-sm">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="break-all font-mono text-[11px] font-semibold leading-snug tracking-tight text-[#8A6F6F] md:text-xs">
              {order.invoiceNumber}
            </p>
            <p className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-[#FFF4F6] px-2 py-1 text-[10px] font-semibold leading-none text-[#A35563]">
              <CalendarDays className="h-3 w-3 shrink-0 text-[#D9647A]" aria-hidden="true" />
              <span className="truncate">{dateShortLabel(order.soldAt)}</span>
              <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-[#E9B5B5]" />
              <Clock3 className="h-3 w-3 shrink-0 text-[#D9647A]" aria-hidden="true" />
              <span className="truncate">{timeShortLabel(order.soldAt)}</span>
            </p>
          </div>
        </div>
        <span
          className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold leading-none ${paymentPillClass(order.paymentStatus)}`}
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
          {PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus}
        </span>
      </div>

      <div className="mx-4 mt-3 rounded-2xl bg-[#FFF9F4] p-3 md:mx-5">
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6F6F]">
              Sisa Tagihan
            </p>
            <p className="max-w-full break-words text-xl font-extrabold leading-tight tracking-tight text-[#B35663] tabular-nums">
              {formatIDR(order.remaining ?? 0)}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6F6F]">
              Total
            </p>
            <p className="max-w-full break-words text-sm font-bold text-[#3B2A2A] tabular-nums">
              {formatIDR(order.total)}
            </p>
          </div>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#FFE4E9]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E58A9A] to-[#B35663]"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-[#8A6F6F]">
          <span className="font-semibold text-[#B35663]">{formatIDR(paid)}</span> terbayar ({pct}%)
        </p>
      </div>

      <div className="mx-4 mt-3 grid grid-cols-3 gap-2 text-center md:mx-5">
        <div className="min-w-0 rounded-2xl bg-[#FFF8EA] p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#96703A]">DP</p>
          <p className="mt-1 break-words text-[11px] font-bold leading-tight text-[#3B2A2A] tabular-nums sm:text-xs">
            {formatIDR(order.dp ?? 0)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl bg-[#F0F8FF] p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#2B6A96]">
            Ongkir
          </p>
          <p className="mt-1 break-words text-[11px] font-bold leading-tight text-[#3B2A2A] tabular-nums sm:text-xs">
            {order.shippingCost != null ? formatIDR(order.shippingCost) : "—"}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl bg-[#FFF4F6] p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A35563]">
            Dibayar
          </p>
          <p className="mt-1 break-words text-[11px] font-bold leading-tight text-[#3B2A2A] tabular-nums sm:text-xs">
            {formatIDR(paid)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex px-4 pb-4 md:px-5 md:pb-5">
        <Link
          href={href}
          aria-label={`Lihat detail pembayaran ${order.invoiceNumber}`}
          className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#B35663] px-4 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(179,86,99,0.95)] transition-colors hover:bg-[#9E4754] md:ml-auto md:w-auto ${focusRing}`}
        >
          Lihat Detail
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function CopyResi({
  value,
  label = "Copy nomor resi",
  valueClassName = "font-mono text-xs font-semibold break-all",
}: {
  value: string | null;
  label?: string;
  valueClassName?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable (insecure context) — ignore
    }
  }

  if (!value) return <span className="font-mono text-xs font-semibold">—</span>;

  return (
    <span className="flex items-center gap-1">
      <span className={valueClassName}>{value}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        className="text-black/60 transition-colors hover:text-black/80"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </span>
  );
}

export function TrackCard({
  order,
  variant = "list",
}: {
  order: OrderDTO;
  variant?: "list" | "detail";
}) {
  const [expanded, setExpanded] = useState(false);
  const cover = order.items.find((it) => it.image)?.image ?? null;
  const eta = earliestEta(order.items);
  const done = currentStageIndex(order.items);
  const allOos = allOutOfStock(order.items);
  const isFinal = !allOos && done === TRACKING_STAGES.length - 1;
  const currentStamp = allOos ? null : aggregateStamp(order.items, done);
  const currentParts = currentStamp ? stageDateParts(currentStamp) : null;
  const currentStageLabel = allOos
    ? STATUS_LABEL.OUT_OF_STOCK
    : (STATUS_LABEL[TRACKING_STAGES[done].value] ?? TRACKING_STAGES[done].value);
  const statusBanner = (
    <StageStatusBanner
      items={order.items}
      action={
        <Button
          asChild
          className="h-9 gap-1.5 rounded-full bg-[#B35663] px-4 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(179,86,99,0.95)] hover:bg-[#9E4754] hover:text-white"
        >
          <Link href={`/dashboard/orders/tracking/${order.id}`}>
            Lihat Detail Pengiriman
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      }
    />
  );

  return (
    <div
      className={`rounded-[1.75rem] border border-[#FFE8E2] p-3 sm:p-4 ${
        variant === "list"
          ? `bg-gradient-to-br from-white via-white to-[#FFF9F4] ${cardShadow}`
          : `bg-white ${cardShadow}`
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-1 gap-3">
          <div className="relative h-[92px] w-[66px] shrink-0 overflow-hidden rounded-2xl border border-[#FFE8E2] bg-[#FFF4F6]">
            {cover ? (
              <Image
                src={cover}
                alt={order.items[0]?.book.title ?? "Item pesanan"}
                fill
                sizes="66px"
                className="object-cover object-center"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <ImageIcon className="h-5 w-5 text-black/30" />
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 gap-2">
            <div className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-2">
                {variant === "detail" ? (
                  <CopyResi value={order.invoiceNumber} label="Copy nomor invoice" />
                ) : (
                  <span className="font-mono text-xs font-semibold break-all text-[#8A6F6F]">
                    {order.invoiceNumber}
                  </span>
                )}
              </span>

              <div className="mt-3 space-y-2.5">
                {order.items.map((it, i) => (
                  <div key={i}>
                    <p className="line-clamp-1 text-sm font-bold text-[#3B2A2A]">
                      {it.book.title}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-1">
                      <ProductTag kind={it.kind} />
                      {it.status === "OUT_OF_STOCK" && (
                        <span
                          className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${STATUS_BADGE.OUT_OF_STOCK}`}
                        >
                          {STATUS_LABEL.OUT_OF_STOCK}
                        </span>
                      )}
                      {it.book.formats.map((f) => (
                        <span
                          key={f}
                          className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${FORMAT_BADGE[f] ?? "border-gray-300 bg-gray-100 text-gray-700"}`}
                        >
                          {f}
                        </span>
                      ))}
                    </p>
                    <p className="mt-1 text-[11px] text-[#7A6262]">
                      {it.quantity} × {formatIDR(it.unitPrice)} · ETA {etaLabel(it.eta)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {variant === "list" && (
              <div className="flex shrink-0 flex-col items-end justify-between gap-2 md:hidden">
                <BadgeGroup payment={order.paymentStatus} />
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className={`flex h-8 items-center gap-1 rounded-full bg-[#FFF4F6] px-3 text-[11px] font-semibold text-[#A35563] transition-colors hover:bg-[#FFE9EE] ${focusRing}`}
                >
                  {expanded ? "Sembunyikan" : "Tampilkan"}
                  {expanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {variant === "list" && (
          <div className="hidden flex-col gap-1.5 text-xs text-[#7A6262] md:flex md:flex-1">
            <p className="flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 shrink-0 text-[#C99A9A]" />
              <span className="text-[#8A6F6F]">No. Resi:</span>
              <CopyResi value={order.trackingNumber} />
            </p>
            <p className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#C99A9A]" />
              <span className="text-[#8A6F6F]">Estimasi Tiba:</span>
              <span className="font-semibold text-[#3B2A2A]">{etaLabel(eta)}</span>
            </p>
          </div>
        )}

        <div className="hidden shrink-0 flex-col items-start gap-4 md:flex md:items-end">
          <BadgeGroup payment={order.paymentStatus} />

          {variant === "detail" ? (
            <Link
              href={`/dashboard/orders/invoice/${order.id}`}
              className={`inline-flex items-center gap-1 text-xs font-semibold text-[#B35663] transition-colors hover:text-[#9E4754] ${focusRing}`}
            >
              Lihat Invoice
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Button
              asChild
              className="h-9 gap-1.5 rounded-full bg-[#B35663] px-4 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(179,86,99,0.95)] hover:bg-[#9E4754] hover:text-white"
            >
              <Link href={`/dashboard/orders/tracking/${order.id}`}>
                Lihat Detail Pengiriman
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {variant === "detail" && (
        <div className="mt-2 flex justify-end md:hidden">
          <BadgeGroup payment={order.paymentStatus} />
        </div>
      )}

      {variant === "list" ? (
        <>
          <div className="mt-3 hidden border-t border-dashed border-[#FFE8E2] pt-3 md:block">
            {allOos ? statusBanner : <StageTimeline items={order.items} />}
          </div>

          <div className="mt-3 border-t border-dashed border-[#FFE8E2] pt-3 md:hidden">
            {expanded ? (
              <StageTimelineVertical items={order.items} currentExtra={statusBanner} />
            ) : (
              <div className="flex w-full items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    allOos
                      ? "bg-red-500 text-white"
                      : isFinal
                        ? "bg-emerald-500 text-white"
                        : "bg-[#B35663] text-white ring-4 ring-[#FFE4E9]"
                  }`}
                >
                  {allOos ? (
                    <AlertCircle className="h-3.5 w-3.5" />
                  ) : isFinal ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Truck className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#3B2A2A]">
                    {currentStageLabel}
                  </span>
                  {currentParts && (
                    <span className="block text-[11px] text-[#8A6F6F]">
                      {currentParts.date}, {currentParts.time}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {(!expanded || isFinal) && <div className="mt-3 md:hidden">{statusBanner}</div>}
        </>
      ) : (
        <div className="mt-3 hidden border-t border-dashed border-[#FFE8E2] pt-3 md:block">
          <StageTimeline items={order.items} />
        </div>
      )}
    </div>
  );
}

export function BuyerTabs({
  orders,
  total,
  page,
  pageSize,
  basePath,
  query,
  defaultTab,
}: {
  orders: OrderDTO[];
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  query: Record<string, string | undefined>;
  defaultTab: string;
}) {
  const tab = defaultTab;
  const current = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const start = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, total);

  return (
    <div className="min-w-0">
      {tab === "invoice" &&
        (orders.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Belum ada pesanan tercatat."
            subtitle="Pesanan pertamamu akan muncul di sini."
          />
        ) : (
          <InvoiceTimeline orders={orders} />
        ))}

      {tab === "payment" &&
        (orders.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Belum ada data pembayaran."
            subtitle="Status pembayaran pesananmu akan muncul di sini."
          />
        ) : (
          <div className="space-y-4">
            {orders.map((s) => (
              <PaymentCard key={s.id} order={s} />
            ))}
          </div>
        ))}

      {tab === "shipment" &&
        (orders.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="Belum ada pengiriman tercatat."
            subtitle="Perjalanan pesananmu akan muncul di sini."
          />
        ) : (
          <div className="space-y-4">
            {orders.map((s) => (
              <TrackCard key={s.id} order={s} />
            ))}
          </div>
        ))}

      <div className="mt-5 flex flex-col items-center gap-3 md:flex-row md:justify-between">
        <p className="text-center text-xs text-[#8A6F6F] md:text-left">
          Menampilkan {start} - {end} dari {total} {tab === "invoice" ? "invoice" : "pesanan"}
        </p>
        <div className="max-w-full overflow-x-auto pb-1">
          <Pagination
            total={total}
            page={page}
            pageSize={pageSize}
            basePath={basePath}
            query={query}
            variant="rose"
          />
        </div>
      </div>
    </div>
  );
}