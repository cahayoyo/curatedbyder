import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { formatIDR } from "@/lib/format";
import { getOverviewStats, type Delta } from "@/server/queries/overview";
import { requireAdmin, requireRole } from "@/lib/session";
import { RangePicker, RangeProvider } from "./range-provider";
import { StatValue } from "./stat-value";
import { FinancialDonut } from "./financial-donut";
import { cn } from "@/lib/utils";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Blocks,
  FileText,
  LayoutDashboard,
  ImageIcon,
  PackageCheck,
  PackageX,
  PieChart,
  ReceiptText,
  Settings,
  ShoppingCart,
  Trophy,
  ToyBrick,
  TrendingUp,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { STATUS_BADGE } from "@/lib/orderOptions";

const STEPS = [
  {
    key: "ORDER_PLACED",
    label: "Order Placed",
    icon: ClipboardList,
    tile: "border-teal-200/80 bg-teal-50 text-teal-600",
  },
  {
    key: "ARRIVED_AT_WAREHOUSE",
    label: "Arrived at Warehouse",
    icon: Warehouse,
    tile: "border-violet-200/80 bg-violet-50 text-violet-600",
  },
  {
    key: "SHIPPED_TO_CUSTOMER",
    label: "Shipped to Customer",
    icon: PackageCheck,
    tile: "border-orange-200/80 bg-orange-50 text-orange-600",
  },
  {
    key: "OUT_OF_STOCK",
    label: "Out of Stock",
    icon: PackageX,
    tile: "border-red-200/80 bg-red-50 text-red-500",
  },
] as const;

const AVATAR_TONES = [
  "bg-[#FBE6E6] text-[#C96A6A]",
  "bg-sky-100 text-sky-600",
  "bg-violet-100 text-violet-600",
  "bg-emerald-100 text-emerald-600",
  "bg-amber-100 text-amber-600",
] as const;

function buyerInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

function BuyerAvatar({ name, index }: { name: string; index: number }) {
  return (
    <span
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold shadow-sm ring-2 ring-white",
        AVATAR_TONES[index % AVATAR_TONES.length]
      )}
    >
      {buyerInitials(name)}
    </span>
  );
}

function ItemThumb({ image, title }: { image: string | null; title: string }) {
  if (!image) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#D97A7A]/45 bg-[#FBE6E6]/60 text-[#C96A6A]/80">
        <ImageIcon className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#F0CBCB]/70 bg-white p-0.5 shadow-sm">
      <div className="relative h-full w-full overflow-hidden rounded-lg">
        <Image src={image} alt={title} fill sizes="48px" className="object-cover object-center" />
      </div>
    </div>
  );
}

function DeltaLine({ delta }: { delta: Delta }) {
  if (delta.percentChange == null) return null;
  const up = delta.percentChange >= 0;
  const ArrowIcon = up ? ArrowUp : ArrowDown;
  return (
    <p
      className={cn(
        "mt-2.5 inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset",
        up
          ? "bg-emerald-50 text-emerald-700 ring-emerald-200/80"
          : "bg-red-50 text-red-600 ring-red-200/80"
      )}
    >
      <ArrowIcon className="h-3 w-3 shrink-0" />
      <span className="min-w-0">
        {up ? "+" : ""}
        {delta.percentChange}% dari bulan lalu
      </span>
    </p>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  href,
  linkLabel = "Lihat detail",
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  href: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-x-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F0CBCB]/70 bg-white text-[#C96A6A] shadow-sm">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight tracking-tight text-gray-900">
            {title}
          </h2>
          <p className="hidden text-xs text-[#8A6A6A] sm:block">{subtitle}</p>
        </div>
      </div>
      <Link
        href={href}
        className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#F0CBCB] bg-white/90 px-3 text-[13px] font-semibold text-[#B04A4A] shadow-sm transition-all duration-200 hover:border-[#DFA6A6] hover:bg-[#FFF9F9] hover:text-[#8F3A3A] hover:shadow-[0_6px_16px_-8px_rgba(176,74,74,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A6A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF1F1] active:scale-[0.98] active:bg-[#FBE6E6] sm:gap-1.5 sm:px-3.5 sm:text-sm"
      >
        {linkLabel}
        <ArrowRight className="h-4 w-4 shrink-0 text-[#C96A6A]" />
      </Link>
    </div>
  );
}

const ORDER_TONES = {
  rose: {
    card: "to-[#FFF5F5]",
    tile: "bg-gradient-to-br from-[#D97A7A] to-[#B04A4A] text-white shadow-[0_6px_14px_-6px_rgba(176,74,74,0.6)]",
    bar: "from-[#D97A7A]/70 to-[#D97A7A]/10",
    glow: "bg-[#F3CFCF]/70",
  },
  gold: {
    card: "to-[#FFFAF0]",
    tile: "border border-[#EFD9A8] bg-gradient-to-br from-[#FCF5E3] to-[#F5E4BC] text-[#A9782B]",
    bar: "from-[#D9B25F]/60 to-[#D9B25F]/10",
    glow: "bg-[#F3E3B8]/60",
  },
  blue: {
    card: "to-[#F5FAFE]",
    tile: "border border-[#CFE2F0] bg-gradient-to-br from-[#EEF5FB] to-[#D7E9F6] text-[#4A82B0]",
    bar: "from-[#7FB5E6]/60 to-[#7FB5E6]/10",
    glow: "bg-[#CBE2F5]/60",
  },
} as const;

type OrderTone = keyof typeof ORDER_TONES;

const ORDER_BAR_HEIGHTS = ["h-2", "h-4", "h-3", "h-6", "h-8", "h-4"] as const;

function OrderBars({ barClass }: { barClass: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none flex shrink-0 items-end gap-0.5 sm:absolute sm:right-4 sm:top-4 sm:h-10 sm:gap-1 lg:right-5 lg:top-5"
    >
      {ORDER_BAR_HEIGHTS.map((h, i) => (
        <span
          key={i}
          className={cn("w-1 rounded-full bg-gradient-to-t sm:w-1.5", barClass, h)}
        />
      ))}
    </div>
  );
}

function OrderStatCard({
  icon: Icon,
  label,
  value,
  delta,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  delta: Delta;
  tone: OrderTone;
}) {
  const t = ORDER_TONES[tone];
  return (
    <article
      className={cn(
        "relative isolate flex items-center gap-2 overflow-hidden rounded-2xl border border-[#F0CBCB]/70 bg-gradient-to-br from-white via-[#FFFDFD] p-3 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)] transition-all duration-200 hover:border-[#E7BFBF] hover:shadow-[0_14px_32px_-20px_rgba(176,74,74,0.65)] sm:block sm:p-3.5 lg:p-5",
        t.card
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-8 -top-10 -z-10 h-24 w-24 rounded-full blur-2xl",
          t.glow
        )}
      />
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          t.tile
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 sm:mt-3">
        <p className="text-[13px] font-medium leading-tight text-[#7A5C5C] sm:text-sm">
          {label}
        </p>
        <StatValue
          value={value}
          className="mt-1.5 text-2xl font-bold leading-none tracking-tight text-[#3B2424] lg:text-3xl"
        />
        <DeltaLine delta={delta} />
      </div>
      <OrderBars barClass={t.bar} />
    </article>
  );
}

const FINANCE_TONES = {
  green: {
    card: "to-[#F3FBF6]",
    tile: "border border-[#CDEBDA] bg-gradient-to-br from-[#EEF8F1] to-[#D7EFE0] text-[#3E8E63]",
    glow: "bg-[#CDEBDA]/60",
    wave: "#6FBD8E",
  },
  blue: {
    card: "to-[#F5FAFE]",
    tile: "border border-[#CFE2F0] bg-gradient-to-br from-[#EEF5FB] to-[#D7E9F6] text-[#4A82B0]",
    glow: "bg-[#CBE2F5]/60",
    wave: "#7FB5E6",
  },
  gold: {
    card: "to-[#FFFAF0]",
    tile: "border border-[#EFD9A8] bg-gradient-to-br from-[#FCF5E3] to-[#F5E4BC] text-[#A9782B]",
    glow: "bg-[#F3E3B8]/60",
    wave: "#D9B25F",
  },
} as const;

type FinanceTone = keyof typeof FINANCE_TONES;

function FinanceWave({ stroke, className }: { stroke: string; className?: string }) {
  const line = "M2 32 C10 22 16 34 24 26 C32 18 36 30 44 20 C52 10 58 18 62 8";
  return (
    <svg viewBox="0 0 64 40" className={cn("shrink-0", className)} aria-hidden fill="none">
      <path d={`${line} L62 40 L2 40 Z`} fill={stroke} opacity="0.18" stroke="none" />
      <path d={line} stroke={stroke} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function FinanceStatCard({
  icon: Icon,
  label,
  value,
  delta,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  delta: Delta;
  tone: FinanceTone;
}) {
  const t = FINANCE_TONES[tone];
  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[#F0CBCB]/70 bg-gradient-to-br from-white via-[#FFFDFD] p-3.5 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)] transition-all duration-200 hover:border-[#E7BFBF] hover:shadow-[0_14px_32px_-20px_rgba(176,74,74,0.65)] sm:p-4 xl:p-5",
        t.card
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full blur-2xl",
          t.glow
        )}
      />
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 sm:flex sm:items-center sm:gap-3.5">
        <span
          className={cn(
            "col-start-1 row-start-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            t.tile
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="col-span-3 row-start-2 min-w-0 sm:col-span-1 sm:flex-1">
          <p className="text-[13px] font-medium leading-tight text-[#7A5C5C] sm:text-sm">
            {label}
          </p>
          <StatValue
            value={value}
            className="mt-1.5 whitespace-nowrap text-xl font-bold leading-none tracking-tight text-[#3B2424] xl:text-2xl"
          />
          <DeltaLine delta={delta} />
        </div>
        <FinanceWave
          stroke={t.wave}
          className="col-start-3 row-start-1 h-8 w-16 justify-self-end sm:h-10 sm:w-14 xl:h-12 xl:w-20"
        />
      </div>
    </article>
  );
}

const TOP_TONES = {
  rose: {
    card: "to-[#FFF5F5]",
    tile: "border-[#F3CFCF] bg-gradient-to-br from-[#FDF1F1] to-[#F8DEDE] text-[#B04A4A]",
    glow: "bg-[#F3CFCF]/60",
  },
  gold: {
    card: "to-[#FFFAF0]",
    tile: "border-[#EFD9A8] bg-gradient-to-br from-[#FCF5E3] to-[#F5E4BC] text-[#A9782B]",
    glow: "bg-[#F3E3B8]/60",
  },
  blue: {
    card: "to-[#F5FAFE]",
    tile: "border-[#CFE2F0] bg-gradient-to-br from-[#EEF5FB] to-[#D7E9F6] text-[#4A82B0]",
    glow: "bg-[#CBE2F5]/60",
  },
} as const;

type TopTone = keyof typeof TOP_TONES;

function TopListCard({
  icon: Icon,
  title,
  href,
  tone,
  isEmpty,
  emptyText,
  children,
}: {
  icon: LucideIcon;
  title: string;
  href: string;
  tone: TopTone;
  isEmpty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  const t = TOP_TONES[tone];
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[#F0CBCB]/70 bg-gradient-to-br from-white via-[#FFFDFD] p-4 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)]",
        t.card
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full blur-2xl",
          t.glow
        )}
      />
      <div className="relative">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-sm",
                t.tile
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold leading-tight tracking-tight text-gray-900">
              {title}
            </h2>
          </div>
          <Link
            href={href}
            className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-1.5 text-xs font-semibold text-[#B04A4A] transition-colors duration-200 hover:bg-[#FBE6E6] hover:text-[#8F3A3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A6A] focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-[#F6D5D5]"
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C96A6A]" />
          </Link>
        </div>
        {isEmpty ? (
          <p className="py-6 text-center text-sm text-[#8A6A6A]">{emptyText}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function GreetingCard({ dateLabel, name }: { dateLabel: string; name: string }) {
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[#F0CBCB]/80 bg-gradient-to-br from-white via-[#FFF9F9] to-[#F9E4E4] px-3.5 py-2.5 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)] sm:flex-auto sm:px-4 xl:flex-none">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[#F3CFCF]/70 blur-2xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-12 right-16 h-20 w-20 rounded-full bg-white/70 blur-xl"
      />
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D97A7A] to-[#B04A4A] text-white shadow-[0_6px_14px_-6px_rgba(176,74,74,0.6)]">
        <CalendarDays className="h-5 w-5" />
      </span>
      <div className="relative min-w-0">
        <p className="whitespace-nowrap text-[13px] font-semibold leading-tight tracking-tight text-[#3B2424] sm:text-sm">
          {dateLabel}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#B04A4A]">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97A7A]" />
          Selamat Datang, {name}!
        </p>
      </div>
    </div>
  );
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ r?: string | string[] }>;
}) {
  await requireRole("SUPER_ADMIN");
  await connection();
  const params = await searchParams;
  const r = Number(typeof params.r === "string" ? params.r : undefined);
  const range = r === 7 || r === 14 || r === 30 ? { days: r } : undefined;
  const [stats, session] = await Promise.all([getOverviewStats(range), requireAdmin()]);

  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const financialBase = stats.totalDp + stats.totalRemaining;
  const greetingName = session?.user?.role === "SUPER_ADMIN" ? "Admin" : "Pengguna";

  return (
    <RangeProvider>
      <div className="space-y-6 px-2 md:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F0CBCB]/70 bg-white text-[#C96A6A] shadow-sm">
            <LayoutDashboard className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Overview</h1>
            <p className="text-sm text-muted-foreground">
              Ringkasan Aktivitas CuratedByDer.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center xl:flex-nowrap xl:justify-end">
          <GreetingCard dateLabel={dateLabel} name={greetingName} />
          <div className="flex items-stretch gap-2 sm:ml-auto sm:shrink-0 sm:gap-2.5">
            <Link
              href="/admin/settings"
              aria-label="Pengaturan"
              title="Pengaturan"
              className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#F0CBCB] bg-white/90 px-3 text-[13px] font-semibold text-[#B04A4A] shadow-sm transition-all duration-200 hover:-translate-y-px hover:border-[#DFA6A6] hover:bg-[#FFF9F9] hover:text-[#8F3A3A] hover:shadow-[0_6px_16px_-8px_rgba(176,74,74,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A6A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF1F1] active:translate-y-0 active:scale-[0.98] active:bg-[#FBE6E6] sm:px-3.5 sm:text-sm"
            >
              <Settings className="h-4 w-4 shrink-0 text-[#C96A6A] transition-transform duration-300 group-hover:rotate-45" />
              <span className="whitespace-nowrap">Pengaturan</span>
            </Link>
            <RangePicker value={range?.days} />
          </div>
        </div>
      </div>

      {/* Orders */}
      <section>
        <SectionHeader
          icon={ShoppingCart}
          title="Orders"
          subtitle="Ringkasan pesanan"
          href="/admin/orders"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-4">
          <OrderStatCard
            icon={FileText}
            label="Total Invoice"
            value={stats.totalOrders}
            delta={stats.orderDeltas.total}
            tone="rose"
          />
          <OrderStatCard
            icon={BookOpen}
            label="Pesanan Buku"
            value={stats.bookOrders}
            delta={stats.orderDeltas.book}
            tone="gold"
          />
          <OrderStatCard
            icon={Blocks}
            label="Pesanan Mainan"
            value={stats.toyOrders}
            delta={stats.orderDeltas.toy}
            tone="blue"
          />
        </div>
      </section>

      {/* Financial */}
      <section>
        <SectionHeader
          icon={TrendingUp}
          title="Financial"
          subtitle="Ringkasan keuangan"
          href="/admin/orders"
        />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-4 xl:items-stretch">
          <div className="relative overflow-hidden rounded-2xl border border-[#F0CBCB]/70 bg-gradient-to-br from-white via-[#FFFDFD] to-[#FFF8F8] p-4 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)] sm:p-5 xl:p-6">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#F3CFCF]/50 blur-3xl"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-[#F3E3B8]/35 blur-3xl"
            />
            <div className="relative flex flex-col items-center gap-5 xl:flex-row xl:items-center xl:gap-8">
              <FinancialDonut
                revenue={stats.revenue}
                dp={stats.totalDp}
                remaining={stats.totalRemaining}
              />
              <div className="w-full min-w-0 flex-1">
                <h3 className="text-lg font-bold tracking-tight text-[#3B2424]">
                  Distribusi Keuangan
                </h3>
                <p className="mt-0.5 text-sm text-[#8A6A6A]">
                  Proporsi DP dan sisa tagihan.
                </p>
                <ul className="mt-4 space-y-2.5">
                  {(
                    [
                      { name: "Revenue", desc: "Total nilai semua transaksi", value: stats.revenue, color: "#7FC49A", pct: false },
                      { name: "DP (Uang Muka)", desc: "Uang muka yang sudah diterima", value: stats.totalDp, color: "#7FB5E6", pct: true },
                      { name: "Sisa Tagihan", desc: "Menunggu pelunasan pembeli", value: stats.totalRemaining, color: "#F6D88C", pct: true },
                    ] as const
                  ).map((row) => (
                    <li
                      key={row.name}
                      className="flex flex-col gap-1.5 rounded-xl border border-[#F0CBCB]/50 bg-white/80 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className="mt-1 h-3 w-3 shrink-0 rounded-full shadow-sm ring-2 ring-white"
                          style={{ backgroundColor: row.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-snug text-[#3B2424]">
                            {row.name}
                          </p>
                          <p className="mt-0.5 text-xs leading-snug text-[#8A6A6A]">
                            {row.desc}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 pl-6 sm:block sm:shrink-0 sm:pl-0 sm:text-right">
                        <StatValue
                          value={formatIDR(row.value)}
                          className="whitespace-nowrap text-sm font-bold text-[#3B2424] sm:text-base"
                        />
                        {row.pct && (
                          <StatValue
                            value={`${financialBase ? Math.round((row.value / financialBase) * 100) : 0}%`}
                            className="whitespace-nowrap text-xs font-medium text-[#8A6A6A] sm:mt-0.5 sm:block"
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-2.5 lg:gap-3">
            <FinanceStatCard
              icon={ReceiptText}
              label="Total Revenue"
              value={formatIDR(stats.revenue)}
              delta={stats.financialDeltas.revenue}
              tone="green"
            />
            <FinanceStatCard
              icon={Wallet}
              label="Total DP"
              value={formatIDR(stats.totalDp)}
              delta={stats.financialDeltas.dp}
              tone="blue"
            />
            <FinanceStatCard
              icon={PieChart}
              label="Total Sisa Tagihan"
              value={formatIDR(stats.totalRemaining)}
              delta={stats.financialDeltas.remaining}
              tone="gold"
            />
          </div>
        </div>
      </section>

      {/* Operational */}
      <section>
        <SectionHeader
          icon={PackageCheck}
          title="Operational"
          subtitle="Status pesanan"
          href="/admin/orders"
        />
        <div className="relative overflow-hidden rounded-2xl border border-[#F0CBCB]/70 bg-gradient-to-br from-white via-[#FFFDFD] to-[#FFF8F8] p-3.5 shadow-[0_10px_28px_-20px_rgba(176,74,74,0.55)] sm:p-5">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#F3CFCF]/50 blur-3xl"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-[#F3E3B8]/35 blur-3xl"
          />
          <div className="relative">
            <span
              aria-hidden
              className="absolute left-[12.5%] right-[12.5%] top-[22px] hidden h-0.5 rounded-full bg-[#EBC6C6] lg:block"
            />
            <ol className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
              {STEPS.map((step) => (
                <li
                  key={step.key}
                  className="flex items-center gap-3 rounded-xl border border-[#F0CBCB]/60 bg-white/80 p-3 lg:flex-col lg:gap-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-center"
                >
                  <span
                    className={cn(
                      "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border lg:h-11 lg:w-11",
                      step.tile
                    )}
                  >
                    <step.icon className="h-5 w-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 lg:flex-none lg:items-center lg:gap-0">
                    <StatValue
                      value={stats.statusCount[step.key] ?? 0}
                      className="text-2xl font-bold leading-none tracking-tight text-[#3B2424] lg:mt-2.5 lg:text-3xl"
                    />
                    <span
                      className={cn(
                        "whitespace-nowrap rounded-full border px-2.5 py-1 text-center text-[11px] font-semibold leading-tight lg:mt-2",
                        STATUS_BADGE[step.key]
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Top products + buyers */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TopListCard
          icon={Trophy}
          title="Buku Terlaris"
          href="/admin/books"
          tone="rose"
          isEmpty={stats.topBooks.length === 0}
          emptyText="Belum ada penjualan buku"
        >
          <ol className="divide-y divide-[#F0CBCB]/45">
            {stats.topBooks.map((book) => (
              <li key={book.id} className="flex items-center gap-3 py-2.5 first:pt-0.5 last:pb-0">
                <ItemThumb image={book.image} title={book.title} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium leading-snug text-[#4A3030]">
                    {book.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A6A6A]">
                    <span className="font-semibold text-[#B04A4A]">{book.sold}</span> terjual
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </TopListCard>

        <TopListCard
          icon={ToyBrick}
          title="Mainan Terlaris"
          href="/admin/toys"
          tone="gold"
          isEmpty={stats.topToys.length === 0}
          emptyText="Belum ada penjualan mainan"
        >
          <ol className="divide-y divide-[#F0CBCB]/45">
            {stats.topToys.map((toy) => (
              <li key={toy.id} className="flex items-center gap-3 py-2.5 first:pt-0.5 last:pb-0">
                <ItemThumb image={toy.image} title={toy.title} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium leading-snug text-[#4A3030]">
                    {toy.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A6A6A]">
                    <span className="font-semibold text-[#B04A4A]">{toy.sold}</span> terjual
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </TopListCard>

        <TopListCard
          icon={Users}
          title="Pembeli Terbanyak"
          href="/admin/buyers"
          tone="blue"
          isEmpty={stats.topBuyers.length === 0}
          emptyText="Belum ada transaksi"
        >
          <ol className="divide-y divide-[#F0CBCB]/45">
            {stats.topBuyers.map((buyer, i) => (
              <li key={buyer.id} className="flex items-center gap-3 py-2.5 first:pt-0.5 last:pb-0">
                <BuyerAvatar name={buyer.name} index={i} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium leading-snug text-[#4A3030]">
                    {buyer.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8A6A6A]">
                    <span className="font-semibold text-[#B04A4A]">{buyer.transactions}</span> transaksi
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </TopListCard>
      </section>
      </div>
    </RangeProvider>
  );
}
