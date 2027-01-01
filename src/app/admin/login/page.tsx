import { Sparkles, Star } from "lucide-react";
import { AdminLoginForm } from "@/components/AdminLoginForm";

export default function AdminLoginPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#FBE6E6] via-[#FDF0E6] to-[#F6D5D5] px-4 py-6 text-[#3B2A2A] sm:px-6 sm:py-10">
      {/* Decorative pastel backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute -left-24 -top-28 h-72 w-72 rounded-full bg-[#FFC2CF]/60 blur-3xl sm:h-96 sm:w-96" />
        <span className="absolute -right-28 top-1/3 h-80 w-80 rounded-full bg-[#FFD9A8]/50 blur-3xl sm:h-96 sm:w-96" />
        <span className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-[#F7C0CE]/60 blur-3xl" />
        <span className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-[#D8EEDF]/70 blur-3xl" />
        <span className="absolute left-[5%] top-1/2 h-24 w-24 rounded-full border border-dashed border-[#E8B4B4]/70 sm:h-32 sm:w-32" />
        <span className="absolute -bottom-6 right-[4%] h-20 w-20 rounded-full border border-dashed border-[#E8B4B4]/60 sm:h-28 sm:w-28" />
        <span className="absolute left-[10%] top-[14%] h-3 w-3 rounded-full bg-[#F7A8B8]" />
        <span className="absolute right-[12%] top-[20%] h-2 w-2 rounded-full bg-[#F2C078]" />
        <span className="absolute bottom-[18%] left-[16%] h-2 w-2 rounded-full bg-[#F2C078]" />
        <span className="absolute bottom-[12%] right-[18%] h-2.5 w-2.5 rounded-full bg-[#F7A8B8]" />
        <Sparkles className="absolute left-[7%] top-[26%] h-5 w-5 rotate-12 text-[#E8A0B0] sm:left-[12%] sm:h-6 sm:w-6" />
        <Star className="absolute right-[8%] top-[11%] h-4 w-4 -rotate-12 fill-[#F4C56A]/70 text-[#F4C56A]/70 sm:right-[14%] sm:h-5 sm:w-5" />
        <Sparkles className="absolute bottom-[9%] right-[10%] h-4 w-4 -rotate-6 text-[#D9647A]/50 sm:bottom-[15%] sm:right-[14%] sm:h-5 sm:w-5" />
      </div>

      {/* Brand */}
      <header className="relative z-10 mb-4 text-center sm:mb-6">
        <p className="font-serif text-3xl font-bold tracking-tight text-[#3B2A2A] sm:text-4xl">
          CuratedBy<span className="text-[#C96A6A]">Der</span>
        </p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#7A5F5F] sm:text-[11px]">
          Books · Stories · To You
        </p>
      </header>

      <main className="relative z-10 w-full max-w-md">
        <AdminLoginForm />

        <p className="mt-5 text-center text-xs font-medium text-[#7A5F5F]">
          © 2026 CuratedByDer. Semua hak dilindungi.
        </p>
      </main>
    </div>
  );
}
