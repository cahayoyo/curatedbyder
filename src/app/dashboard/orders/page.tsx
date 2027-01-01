import { Suspense } from "react";
import Link from "next/link";
import { Prisma, PaymentStatus, OrderStatus } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { withBuyer } from "@/lib/rls";
import { BuyerTabs, OrderDTO } from "@/components/BuyerTabs";
import { buyerOrderInclude, toBuyerOrderDTO } from "@/lib/orderDto";
import { SearchInput } from "@/components/SearchInput";
import { SortSelect } from "@/components/SortSelect";
import { BuyerFilter } from "@/components/BuyerFilter";
import { BuyerShell, PendingDim } from "@/components/BuyerShell";
import { OrderTabNav } from "@/components/OrderTabNav";
import { ListLoader } from "@/components/ListLoader";
import { PAYMENT_STATUSES, ITEM_STATUSES } from "@/lib/orderOptions";
import { BUYER_DEFAULT_PAGE_SIZE, scalarize } from "@/lib/pagination";
import { ArrowLeft, ChevronRight, FileText, Sparkles, Truck, Wallet } from "lucide-react";

const cardShadow = "shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)]";

type DashboardSearchParams = {
  q?: string;
  batch?: string;
  status?: string;
  paymentStatus?: string;
  tab?: string;
  sort?: string;
  page?: string;
};

const TAB_KEYS = ["invoice", "payment", "shipment"] as const;

const TAB_META = {
  invoice: {
    crumb: "Invoice",
    title: "Invoice",
    subtitle: "Daftar invoice dari pesanan kamu di CuratedByDer.",
    icon: FileText,
  },
  payment: {
    crumb: "Pembayaran",
    title: "Pembayaran",
    subtitle: "Pantau status pembayaran pesananmu.",
    icon: Wallet,
  },
  shipment: {
    crumb: "Lacak Pesanan",
    title: "Lacak Pesanan",
    subtitle: "Pantau perjalanan buku dan pesananmu.",
    icon: Truck,
  },
} as const;

function tabMeta(v: string | undefined) {
  return TAB_META[
    (TAB_KEYS as readonly string[]).includes(v ?? "") ? (v as keyof typeof TAB_META) : "invoice"
  ];
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<DashboardSearchParams>;
}) {
  const sp = scalarize(await searchParams, ["paymentStatus"]) as DashboardSearchParams;
  const session = await requireRole("USER");
  const userId = session.user.id;

  const batches = await db.batch.findMany({
    where: { items: { some: { order: { buyerId: userId } } } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const meta = tabMeta(sp?.tab);
  const TabIcon = meta.icon;
  const tab = (TAB_KEYS as readonly string[]).includes(sp?.tab ?? "")
    ? (sp!.tab as string)
    : "invoice";

  return (
    <BuyerShell>
      <div className="space-y-4 px-2 md:px-6">
        {/* Soft pastel header */}
        <section
          className={`relative overflow-hidden rounded-[1.75rem] border border-white/80 bg-gradient-to-br from-[#FFDDE4] via-[#FFE9DC] to-[#FFF7E8] p-4 md:p-5 ${cardShadow}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-[#FFC2CF]/60 blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 right-16 h-32 w-32 rounded-full bg-[#FFD9A8]/60 blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-4 h-14 w-14 rounded-full bg-white/40 blur-xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-4 right-10 h-1.5 w-1.5 rounded-full bg-[#F2C078]"
          />
          <div className="relative">
            {/* Mobile: back arrow + generic title */}
            <div className="flex items-start gap-2.5 md:hidden">
              <Link
                href="/dashboard"
                aria-label="Kembali ke dashboard"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-[#C96A6A] shadow-sm transition-colors hover:bg-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E3F4C]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Buku Besar Pesanan
                </p>
                <h2 className="mt-1 text-xl font-extrabold leading-tight tracking-tight text-[#3B2A2A]">
                  Pesanan Saya
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#7A6262]">
                  Riwayat pesanan dan invoice kamu, urut dari yang terbaru.
                </p>
              </div>
            </div>

            {/* Desktop: breadcrumb + per-tab title */}
            <div className="hidden md:block">
              <p className="flex items-center gap-1 text-xs text-[#8A6F6F]">
                <Link href="/dashboard/orders" className="transition-colors hover:text-[#B35663]">
                  Pesanan
                </Link>
                <ChevronRight className="h-3 w-3" />
                <span className="font-semibold text-[#A35563]">{meta.crumb}</span>
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E3F4C]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Buku Besar Pesanan
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold leading-tight tracking-tight text-[#3B2A2A]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#D9647A] shadow-sm">
                  <TabIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                {meta.title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#7A6262]">{meta.subtitle}</p>
            </div>
          </div>
        </section>

        <OrderTabNav basePath="/dashboard/orders" defaultTab={tab} />

        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <SearchInput
              basePath="/dashboard/orders"
              placeholder="Cari invoice / judul buku..."
              className="[&>svg]:text-[#C99A9A] [&_input::placeholder]:text-[#9A8484]"
              inputClassName="h-10 rounded-full border-[#FFE0E6] bg-white pl-10 pr-9 text-sm text-[#3B2A2A] focus-visible:border-[#E9A8B4] focus-visible:ring-[#E9A8B4]/40"
            />
          </div>
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <BuyerFilter
              basePath="/dashboard/orders"
              batches={batches}
              className="min-w-0 flex-1 md:flex-none"
            />
            <SortSelect
              basePath="/dashboard/orders"
              options={[
                { value: "desc", label: "Terbaru" },
                { value: "asc", label: "Terlama" },
              ]}
            />
          </div>
        </div>

        <PendingDim>
          <Suspense fallback={<ListLoader label="Memuat pesanan..." />}>
            <OrdersSection userId={userId} searchParams={sp} />
          </Suspense>
        </PendingDim>
      </div>
    </BuyerShell>
  );
}

async function OrdersSection({
  userId,
  searchParams,
}: {
  userId: string;
  searchParams: DashboardSearchParams;
}) {
  const q = (searchParams?.q ?? "").trim().toLowerCase();
  const batchId = searchParams?.batch?.trim();
  const status = searchParams?.status?.trim();
  const statusValid = ITEM_STATUSES.some((opt) => opt.value === status) ? status : undefined;
  const paymentStatuses = (searchParams?.paymentStatus ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => PAYMENT_STATUSES.some((opt) => opt.value === s));
  const page = Math.max(1, Number(searchParams?.page ?? 1) || 1);
  const per = BUYER_DEFAULT_PAGE_SIZE;
  const sort = searchParams?.sort === "asc" ? "asc" : "desc";
  const tab = (TAB_KEYS as readonly string[]).includes(searchParams?.tab ?? "")
    ? searchParams.tab!
    : "invoice";

  const where: Prisma.OrderWhereInput = { buyerId: userId };
  if (q) {
    where.OR = [
      { invoiceNumber: { contains: q, mode: "insensitive" as const } },
      { items: { some: { batch: { name: { contains: q, mode: "insensitive" as const } } } } },
      { items: { some: { book: { title: { contains: q, mode: "insensitive" as const } } } } },
      { items: { some: { toy: { title: { contains: q, mode: "insensitive" as const } } } } },
    ];
  }
  if (batchId) {
    where.items = { some: { batchId } };
  }
  if (statusValid) {
    where.items = { some: { status: statusValid as OrderStatus } };
  }
  if (paymentStatuses.length > 0) {
    where.paymentStatus = { in: paymentStatuses as PaymentStatus[] };
  }

  const { total, orders } = await withBuyer(userId, async (tx) => {
    const total = await tx.order.count({ where });

    const orders = await tx.order.findMany({
      where,
      include: buyerOrderInclude,
      orderBy: { soldAt: sort },
      skip: (page - 1) * per,
      take: per,
    });

    return { total, orders };
  });

  const dto: OrderDTO[] = orders.map(toBuyerOrderDTO);

  const paginationQuery = {
    q: searchParams?.q ?? "",
    batch: searchParams?.batch ?? "",
    status: searchParams?.status ?? "",
    paymentStatus: searchParams?.paymentStatus ?? "",
    tab: tab === "invoice" ? undefined : tab,
    sort: sort === "desc" ? undefined : sort,
  };

  return (
    <BuyerTabs
      orders={dto}
      total={total}
      page={page}
      pageSize={per}
      basePath="/dashboard/orders"
      query={paginationQuery}
      defaultTab={tab}
    />
  );
}