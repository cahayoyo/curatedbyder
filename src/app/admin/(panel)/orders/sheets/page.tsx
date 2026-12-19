import Link from "next/link";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import type { CSSProperties } from "react";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import type { SheetCatalogSnapshot } from "@/lib/sheetOrders";
import { OrderSheet } from "@/components/OrderSheet";

const softBorders = {
  "--border": "211 15% 73%",
  "--input": "211 15% 73%",
} as CSSProperties;

export default async function OrderSheetsPage() {
  await requireRole("SUPER_ADMIN");
  const [buyers, books, toys, batches] = await Promise.all([
    db.user.findMany({
      where: { role: "USER" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.book.findMany({
      select: { id: true, title: true, stock: true },
      orderBy: { title: "asc" },
    }),
    db.toy.findMany({
      select: { id: true, title: true, stock: true },
      orderBy: { title: "asc" },
    }),
    db.batch.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const catalog: SheetCatalogSnapshot = { buyers, books, toys, batches };

  return (
    <div className="-mx-5 -mt-4 -mb-24 bg-[#FBF9F9] md:-mx-8 xl:-mb-4" style={softBorders}>
      <div className="w-full space-y-4 px-5 pt-4 pb-24 md:px-8 xl:pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/orders"
            aria-label="Kembali ke daftar pesanan"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-input bg-[#D97A7A] text-white transition-colors hover:bg-[#c96666] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97A7A] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-xl font-bold leading-tight sm:text-2xl">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#0F9D58]" aria-hidden="true" />
              Sheets Pesanan
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Ketik atau tempel data pesanan dari Google Sheets, periksa pratinjau invoice, lalu
              klik Insert untuk menyimpan semuanya sekaligus.
            </p>
          </div>
        </div>
        <OrderSheet catalog={catalog} />
      </div>
    </div>
  );
}
