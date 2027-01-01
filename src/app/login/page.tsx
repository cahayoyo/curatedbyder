import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Image from "next/image";
import { Heart, Package, Sparkles, Truck } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getStoreSettings } from "@/lib/store-settings";
import { BookxcessCalculator } from "@/components/BookxcessCalculator";
import { HomeLogin } from "@/components/HomeLogin";
import logo from "@/assets/img/logoderbaru.jpeg";

const FEATURES = [
  {
    icon: Package,
    title: "Original Products",
    sub: "Curated with love",
    tile: "bg-[#FFF4F6]",
    iconCls: "text-[#D9647A]",
  },
  {
    icon: Truck,
    title: "Safe Delivery",
    sub: "From our shelf to yours",
    tile: "bg-[#F0F8FF]",
    iconCls: "text-[#2B8AC6]",
  },
  {
    icon: Heart,
    title: "A Happier You",
    sub: "One book at a time",
    tile: "bg-[#FFF8EA]",
    iconCls: "text-[#B8791C]",
  },
];

export default async function LoginPage() {
  const settings = await getStoreSettings();

  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfAuthed />
      </Suspense>
      <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFDDE4] via-[#FFE9DC] to-[#FFF7E8] px-4 py-10 sm:px-6">
        {/* Pastel backdrop blobs + dots */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-full bg-[#FFC2CF]/60 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-[#FFD9A8]/50 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-28 left-1/4 h-80 w-80 rounded-full bg-[#E7D9FF]/50 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-6 top-10 h-2 w-2 rounded-full bg-[#F7A8B8]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-10 top-16 h-1.5 w-1.5 rounded-full bg-[#F2C078]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-24 right-8 h-2.5 w-2.5 rounded-full bg-[#BFD9F2]"
        />
        <Sparkles
          aria-hidden
          className="pointer-events-none absolute left-10 top-1/3 hidden h-5 w-5 rotate-12 text-[#F0A8B6] sm:block"
        />
        <Sparkles
          aria-hidden
          className="pointer-events-none absolute bottom-16 right-10 hidden h-4 w-4 text-[#F2C078] sm:block"
        />

        <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-5">
          {/* Brand header */}
          <header className="flex flex-col items-center text-center">
            <div className="mb-2 flex items-center gap-2.5">
              <Image
                src={logo}
                alt="CuratedByDer logo"
                priority
                className="h-14 w-14 rounded-full object-cover shadow-md ring-4 ring-white/80 sm:h-16 sm:w-16"
              />
              <span className="font-serif text-3xl font-bold tracking-tight text-[#3B2A2A] sm:text-4xl">
                CuratedBy<span className="text-[#D9647A]">Der</span>
              </span>
            </div>
            <p className="text-sm font-bold text-[#3B2A2A] sm:text-base">
              Welcome back! Your next read is waiting 📦
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8A6F6F] sm:text-sm">
              Lacak pesanan bukumu dari konfirmasi sampai tiba di tanganmu.
            </p>
          </header>

          {/* Login card + social pills */}
          <HomeLogin />

          {/* Bookxcess estimate card */}
          <BookxcessCalculator settings={settings} />

          {/* Features row */}
          <div className="grid w-full grid-cols-3 gap-2">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border border-white/80 bg-white/70 px-2 py-3 text-center shadow-sm"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${f.tile} ${f.iconCls}`}
                >
                  <f.icon aria-hidden className="h-4 w-4" />
                </span>
                <p className="text-[11px] font-semibold leading-tight text-[#3B2A2A]">
                  {f.title}
                </p>
                <p className="text-[10px] leading-tight text-[#8A6F6F]">{f.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}

async function RedirectIfAuthed() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");
  return null;
}
