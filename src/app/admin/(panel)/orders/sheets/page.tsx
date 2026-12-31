import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import type { SheetCatalogSnapshot } from "@/lib/sheetOrders";
import { OrderSheet } from "@/components/OrderSheet";
import { SheetPageShell } from "@/components/SheetPageShell";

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
    <SheetPageShell
      backHref="/admin/orders"
      backLabel="Kembali ke daftar pesanan"
      title="Sheets Pesanan"
      subtitle="Ketik atau tempel data pesanan dari Google Sheets, periksa pratinjau invoice, lalu klik Insert untuk menyimpan semuanya sekaligus."
      steps={[
        {
          title: "Tempel data",
          description:
            "Salin data dari Google Sheets atau Excel lalu tempel (Ctrl+V) di sel grid.",
        },
        {
          title: "Periksa validasi",
          description: "Cek error per sel dan pratinjau invoice yang akan dibuat.",
        },
        {
          title: "Insert pesanan",
          description:
            "Semua invoice dan item dibuat sekaligus, stok otomatis berkurang.",
        },
      ]}
    >
      <OrderSheet catalog={catalog} />
    </SheetPageShell>
  );
}
