import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Heart,
  MessageCircle,
  Puzzle,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Truck,
  Wallet,
} from "lucide-react";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { withBuyer } from "@/lib/rls";
import {
  PAYMENT_BADGE,
  STATUS_BADGE,
  STATUS_LABEL,
  TRACKING_STAGES,
} from "@/lib/orderOptions";
import { dateLabel, formatIDR } from "@/lib/format";
import { ADMIN_WA, waLink } from "@/lib/wa";
import { OrderDTO } from "@/components/BuyerTabs";
import { buyerOrderInclude, toBuyerOrderDTO } from "@/lib/orderDto";
import type { CatalogItem } from "@/components/dashboard/CatalogCarousel";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97A7A]/50 focus-visible:ring-offset-2";

const seeAllCls = `inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F0CBCB] bg-[#FDF7F7] px-3 py-1.5 text-[11px] font-semibold text-[#B85C5C] transition-colors hover:bg-[#FBE6E6] ${focusRing} sm:text-xs`;

function firstTitle(o: OrderDTO) {
  const t = o.items[0]?.book.title ?? "—";
  return o.items.length > 1 ? `${t} +${o.items.length - 1} lainnya` : t;
}

function aggregateStatus(order: OrderDTO) {
  if (order.items.length > 0 && order.items.every((it) => it.status === "OUT_OF_STOCK")) {
    return "OUT_OF_STOCK";
  }
  return TRACKING_STAGES.find((s) => order.items.some((it) => it.status === s.value))?.value;
}

function StatusBadge({ order }: { order: OrderDTO }) {
  const badgeCls =
    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none";
  const dot = <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />;

  if (order.paymentStatus === "NO_PAYMENT") {
    return (
      <span className={`${badgeCls} ${PAYMENT_BADGE.NO_PAYMENT}`}>
        {dot}
        Unpaid
      </span>
    );
  }

  const current = aggregateStatus(order);
  return (
    <span
      className={`${badgeCls} ${STATUS_BADGE[current ?? ""] ?? "border-gray-300 bg-gray-100 text-gray-700"}`}
    >
      {dot}
      {current ? STATUS_LABEL[current] : "—"}
    </span>
  );
}

function CatalogCard({ item, buyerName }: { item: CatalogItem; buyerName: string }) {
  const isBook = item.kind === "BUKU";
  const kindLabel = isBook ? "Buku" : "Mainan";
  const waHref =
    waLink(
      ADMIN_WA,
      `Halo Admin CuratedByDer, saya ${buyerName} ingin memesan *${item.title}* (${kindLabel}) — ${formatIDR(item.price)}. Apakah stoknya tersedia?`
    ) ?? "/dashboard/catalog";

  return (
    <li className="min-w-0">
      <div className="group flex h-full min-w-0 flex-col rounded-2xl border border-[#F6E1E1] bg-[#FFFBFB] p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#EBC4C4] hover:bg-white hover:shadow-md">
        <Link href="/dashboard/catalog" className={`flex min-w-0 flex-1 flex-col rounded-xl ${focusRing}`}>
          <div
            className={`relative aspect-[4/5] w-full overflow-hidden rounded-xl ${
              isBook
                ? "bg-gradient-to-br from-[#FBE6E6] via-[#FDF3F3] to-[#F6E7DD]"
                : "bg-gradient-to-br from-amber-50 via-[#FEF7EC] to-[#F8E9DD]"
            }`}
          >
            {item.image ? (
              <Image
                src={item.image}
                alt={item.title}
                fill
                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 rounded-full bg-white/45"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-5 -left-4 h-14 w-14 rounded-full bg-white/35"
                />
                <span className="flex h-full items-center justify-center">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-full bg-white/85 shadow-sm ring-1 transition-transform duration-300 group-hover:scale-105 ${
                      isBook ? "text-[#C96A6A] ring-[#F3D4D4]" : "text-amber-600 ring-amber-100"
                    }`}
                  >
                    {isBook ? (
                      <BookOpen className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Puzzle className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                </span>
              </>
            )}
            <span
              className={`absolute left-2 top-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none backdrop-blur-sm ${
                isBook
                  ? "border-white/70 bg-white/85 text-[#B85C5C]"
                  : "border-amber-200/80 bg-amber-50/90 text-amber-700"
              }`}
            >
              {kindLabel}
            </span>
          </div>

          <div className="min-w-0 px-0.5">
            <p className="mt-2.5 line-clamp-2 min-h-[2.5rem] break-words text-[13px] font-semibold leading-snug text-neutral-800 transition-colors group-hover:text-[#B85C5C] sm:text-sm">
              {item.title}
            </p>
            <div className="mt-1.5 flex min-h-[20px] min-w-0 flex-wrap gap-1">
              {item.formats.map((f) => (
                <span
                  key={f}
                  className="rounded-md bg-[#FBE6E6] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#B85C5C]"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </Link>

        <div className="mt-2 flex flex-col gap-1.5 px-0.5 pb-0.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex self-start whitespace-nowrap rounded-full bg-[#FBE6E6] px-2 py-1 text-[12px] font-bold leading-none text-[#B85C5C] sm:self-center sm:px-2.5 sm:text-[13px]">
            {formatIDR(item.price)}
          </span>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Tanya ${item.title} via WhatsApp`}
            className="inline-flex h-8 w-full shrink-0 items-center justify-center gap-1 rounded-full bg-emerald-500 px-2.5 text-[11px] font-semibold leading-none text-white shadow-sm transition-colors hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:ring-offset-2 sm:h-7 sm:w-7 sm:px-0"
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Tanya</span>
          </a>
        </div>
      </div>
    </li>
  );
}

export default async function DashboardPage() {
  const session = await requireRole("USER");
  const userId = session.user.id;
  const name = session.user.name?.trim() || "Pembaca";

  const { activeCount, unpaidCount, shippingCount, doneCount, recent } = await withBuyer(
    userId,
    async (tx) => {
      const [activeCount, unpaidCount, shippingCount, doneCount, recent] = await Promise.all([
        tx.order.count({
          where: {
            buyerId: userId,
            items: { some: { status: { in: ["ORDER_PLACED", "ARRIVED_AT_WAREHOUSE"] } } },
          },
        }),
        tx.order.count({ where: { buyerId: userId, paymentStatus: { not: "LUNAS" } } }),
        tx.order.count({
          where: { buyerId: userId, items: { some: { status: "SHIPPED_TO_CUSTOMER" } } },
        }),
        tx.order.count({
          where: {
            buyerId: userId,
            items: { every: { status: { in: ["SHIPPED_TO_CUSTOMER", "OUT_OF_STOCK"] } } },
          },
        }),
        tx.order.findMany({
          where: { buyerId: userId },
          orderBy: { soldAt: "desc" },
          take: 3,
          include: buyerOrderInclude,
        }),
      ]);
      return { activeCount, unpaidCount, shippingCount, doneCount, recent };
    }
  );

  const [catalogBooks, catalogToys] = await Promise.all([
    db.book.findMany({
      where: { image: { not: null }, showOnDashboard: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, title: true, image: true, price: true, formats: true },
    }),
    db.toy.findMany({
      where: { image: { not: null }, showOnDashboard: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, title: true, image: true, price: true },
    }),
  ]);

  const recentOrders = recent.map(toBuyerOrderDTO);

  // Interleave books and toys so the 8-card slice keeps both kinds visible.
  const catalogItems: CatalogItem[] = [];
  for (let i = 0; i < Math.max(catalogBooks.length, catalogToys.length); i++) {
    const b = catalogBooks[i];
    if (b) {
      catalogItems.push({
        id: b.id,
        title: b.title,
        image: b.image,
        price: b.price,
        kind: "BUKU",
        formats: b.formats as string[],
      });
    }
    const t = catalogToys[i];
    if (t) {
      catalogItems.push({
        id: t.id,
        title: t.title,
        image: t.image,
        price: t.price,
        kind: "MAINAN",
        formats: [],
      });
    }
  }

  const initial = name.slice(0, 1).toUpperCase();
  const catalog = catalogItems.slice(0, 8);

  const stats = [
    {
      label: "Pesanan Aktif",
      caption: "Sedang diproses",
      value: activeCount,
      icon: ShoppingBag,
      bubble: "bg-[#FBE6E6] text-[#C05F5F]",
    },
    {
      label: "Sisa Tagihan",
      caption: "Segera diselesaikan",
      value: unpaidCount,
      icon: Wallet,
      bubble: "bg-amber-50 text-amber-600",
    },
    {
      label: "Dalam Pengiriman",
      caption: "Menuju alamatmu",
      value: shippingCount,
      icon: Truck,
      bubble: "bg-sky-50 text-sky-600",
    },
    {
      label: "Selesai",
      caption: "Pesanan diterima",
      value: doneCount,
      icon: CheckCircle2,
      bubble: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <div className="space-y-4 px-2 md:px-6">
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-5">
        <aside
          aria-label="Ringkasan pembaca"
          className="contents lg:sticky lg:top-4 lg:block lg:space-y-4"
        >
          <section className="relative order-1 overflow-hidden rounded-2xl border border-[#F5DADA] bg-white shadow-sm">
            <div className="relative h-20 bg-gradient-to-r from-[#FBE6E6] via-[#F6D5D5] to-[#FBE6E6]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/30"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-8 right-14 h-16 w-16 rounded-full bg-white/25"
              />
              <span className="absolute left-5 top-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B85C5C]">
                CuratedByDer
              </span>
              <Heart
                aria-hidden="true"
                className="absolute right-5 top-4 h-3.5 w-3.5 fill-[#D97A7A]/70 text-[#D97A7A]/70"
              />
            </div>

            <div className="relative px-5 pb-5">
              <div className="relative -mt-10 h-20 w-20 shrink-0">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#E58A8A] to-[#C96A6A] text-2xl font-bold text-white shadow-sm ring-4 ring-white">
                  {initial}
                </span>
                <span className="absolute bottom-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#FBE6E6] text-[#D97A7A]">
                  <Heart className="h-3 w-3 fill-current" aria-hidden="true" />
                </span>
              </div>

              <h2 className="mt-3 break-words text-xl font-bold leading-tight tracking-tight text-neutral-900">
                Halo, {name} <span aria-hidden="true">👋</span>
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-500">
                Terima kasih sudah menjadi bagian dari CuratedByDer. Temukan cerita baru dan buat
                harimu lebih bermakna!
              </p>
            </div>
          </section>

          <section className="order-2 rounded-2xl border border-[#F5DADA] bg-white p-3 shadow-sm lg:p-4">
            <h3 className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Ringkasan Pesanan
            </h3>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-[#F9ECEC]">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="flex min-w-0 flex-col items-start gap-1 rounded-xl bg-[#FDF7F7] p-3 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-x-3 lg:rounded-none lg:bg-transparent lg:px-1 lg:py-3.5"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lg:col-start-1 lg:row-start-1 lg:h-10 lg:w-10 ${s.bubble}`}
                  >
                    <s.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <p className="mt-0.5 text-2xl font-bold leading-none tabular-nums text-neutral-900 lg:col-start-3 lg:row-start-1 lg:mt-0 lg:justify-self-end lg:text-[26px]">
                    {s.value}
                  </p>
                  <div className="min-w-0 lg:col-start-2 lg:row-start-1">
                    <p className="text-[13px] font-semibold leading-snug text-neutral-700">
                      {s.label}
                    </p>
                    <p className="text-[11px] leading-snug text-neutral-400">{s.caption}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="order-5 overflow-hidden rounded-2xl border border-[#F3D4D4] bg-gradient-to-br from-[#FBE6E6] via-[#FDF4F4] to-white p-5 shadow-sm">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C96A6A]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Good Books, Brighter Days
            </div>
            <p className="mt-2.5 font-serif text-[15px] italic leading-relaxed text-[#7A4545]">
              &ldquo;Setiap halaman membawa cerita baru untuk hari yang lebih cerah.&rdquo;
            </p>
            <span
              aria-hidden="true"
              className="mt-3.5 block h-0.5 w-10 rounded-full bg-[#D97A7A]/50"
            />
          </section>

          <Link
            href="/dashboard/catalog"
            className={`order-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#D97A7A] px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-[#D97A7A]/25 transition-all hover:bg-[#C96A6A] active:scale-[0.99] ${focusRing}`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Jelajahi Katalog
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </aside>

        <div className="contents min-w-0 lg:block lg:space-y-4">
          <section className="order-3 overflow-hidden rounded-2xl border border-[#F5DADA] bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 pb-2 pt-4 md:px-5 md:pb-3 md:pt-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBE6E6] text-[#C96A6A] sm:flex">
                  <ReceiptText className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold tracking-tight text-neutral-900 md:text-base">
                    Pesanan Terbaru
                  </h3>
                  <p className="hidden text-xs text-neutral-400 sm:block">
                    Pantau perkembangan pesananmu.
                  </p>
                </div>
              </div>
              <Link href="/dashboard/orders" className={seeAllCls}>
                Lihat Semua
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 pb-8 pt-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FBE6E6] text-[#D97A7A]">
                  <ReceiptText className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-neutral-700">Belum ada pesanan</p>
                <p className="mt-1 text-xs text-neutral-400">
                  Pesanan pertamamu akan muncul di sini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F9ECEC] px-2 pb-2 md:px-3">
                {recentOrders.map((o) => {
                  const isToy = o.items[0]?.kind === "MAINAN";
                  return (
                    <li key={o.id}>
                      <Link
                        href={`/dashboard/orders/invoice/${o.id}`}
                        className="group flex items-center gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#FDF7F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D97A7A]/40 md:gap-3.5 md:px-3"
                      >
                        <span
                          className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex ${
                            isToy
                              ? "bg-amber-50 text-amber-600"
                              : "bg-[#FBE6E6] text-[#C96A6A]"
                          }`}
                        >
                          {isToy ? (
                            <Puzzle className="h-[18px] w-[18px]" aria-hidden="true" />
                          ) : (
                            <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-neutral-800 transition-colors group-hover:text-[#B85C5C]">
                            {firstTitle(o)}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-relaxed text-neutral-400">
                            <span className="font-mono text-[11px] font-medium tracking-tight text-neutral-500">
                              {o.invoiceNumber}
                            </span>
                            <span
                              aria-hidden="true"
                              className="hidden h-1 w-1 rounded-full bg-[#E9B5B5] sm:inline-block"
                            />
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <CalendarDays className="h-3 w-3" aria-hidden="true" />
                              {dateLabel(o.soldAt)}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <StatusBadge order={o} />
                          <p className="text-[13px] font-bold leading-none tabular-nums text-neutral-900">
                            {formatIDR(o.total)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="order-4 rounded-2xl border border-[#F5DADA] bg-white p-4 shadow-sm md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBE6E6] text-[#C96A6A] sm:flex">
                  <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold tracking-tight text-neutral-900 md:text-base">
                    Katalog Buku &amp; Mainan
                  </h3>
                  <p className="hidden text-xs text-neutral-400 sm:block">
                    Pilihan bacaan dan mainan untuk si kecil.
                  </p>
                </div>
              </div>
              <Link href="/dashboard/catalog" className={seeAllCls}>
                Lihat Semua
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {catalog.length === 0 ? (
              <p className="mt-4 rounded-xl bg-[#FDF7F7] px-4 py-8 text-center text-sm text-neutral-500">
                Katalog segera hadir.
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {catalog.map((item) => (
                  <CatalogCard key={`${item.kind}-${item.id}`} item={item} buyerName={name} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
