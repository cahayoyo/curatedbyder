import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { BookSheet } from "@/components/BookSheet";
import { SheetPageShell } from "@/components/SheetPageShell";

export default async function BookSheetsPage() {
  await requireRole("SUPER_ADMIN");
  const books = await db.book.findMany({
    select: { title: true },
    orderBy: { title: "asc" },
  });

  return (
    <SheetPageShell
      backHref="/admin/books"
      backLabel="Kembali ke daftar buku"
      title="Sheets Buku"
      subtitle="Ketik atau tempel data buku dari Google Sheets, periksa pratinjau, lalu klik Insert untuk menambahkan semuanya sekaligus."
      steps={[
        {
          title: "Tempel data",
          description:
            "Salin kolom dari Google Sheets atau Excel lalu tempel (Ctrl+V) di sel grid.",
        },
        {
          title: "Periksa validasi",
          description: "Cek judul duplikat, format, harga, stok, dan status sebelum disimpan.",
        },
        {
          title: "Insert buku",
          description: "Semua buku valid dibuat sekaligus dalam satu transaksi.",
        },
      ]}
    >
      <BookSheet existingTitles={books.map((b) => b.title)} />
    </SheetPageShell>
  );
}
