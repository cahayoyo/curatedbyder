import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  AtSign,
  BookOpen,
  CalendarDays,
  ChevronRight,
  IdCard,
  MapPin,
  Phone,
  Quote,
  Sparkles,
  Star,
  Truck,
  User,
} from "lucide-react";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/db";
import { dateLabel } from "@/lib/format";
import { avatarClass, initials } from "@/lib/avatar";
import { EditAddressButton } from "@/components/dashboard/EditAddressButton";

const cardShadow = "shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)]";

export default async function ProfilePage() {
  const session = await requireRole("USER");
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, username: true, phone: true, contact: true, createdAt: true },
  });
  if (!user) notFound();

  const hasAddress = Boolean(user.contact?.trim());

  const tiles = [
    {
      label: "Nama Lengkap",
      value: user.name || "-",
      icon: User,
      tileCls: "bg-[#FFF4F6]",
      iconCls: "text-[#D9647A]",
    },
    {
      label: "Username",
      value: user.username || "-",
      icon: AtSign,
      tileCls: "bg-[#FFF8EA]",
      iconCls: "text-[#B8791C]",
    },
    {
      label: "Nomor WhatsApp",
      value: user.phone || "-",
      icon: Phone,
      tileCls: "bg-[#F0F8FF]",
      iconCls: "text-[#2B8AC6]",
    },
  ];

  return (
    <div className="space-y-4 px-2 md:px-6">
      <div className="flex items-center">
        <Link
          href="/dashboard"
          aria-label="Kembali"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#FFE0E6] bg-white text-[#C96A6A] shadow-sm transition-colors hover:bg-[#FFF1F4] md:hidden"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <nav className="hidden items-center gap-1 text-xs text-[#8A6F6F] md:flex">
          <Link href="/dashboard/profile" className="text-[#C96A6A] hover:underline">
            Profil
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-[#3B2A2A]">Informasi Profil</span>
        </nav>
      </div>

      {/* Hero */}
      <section
        className={`relative overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-br from-[#FFDDE4] via-[#FFE9DC] to-[#FFF7E8] p-5 sm:p-7 ${cardShadow}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-[#FFC2CF]/60 blur-2xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 right-24 h-44 w-44 rounded-full bg-[#FFD9A8]/60 blur-2xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-5 h-20 w-20 rounded-full bg-white/45 blur-xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-4 h-2 w-2 rounded-full bg-[#F7A8B8]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 left-8 h-1.5 w-1.5 rounded-full bg-[#F2C078]"
        />
        <Star
          aria-hidden="true"
          className="pointer-events-none absolute right-[38%] top-5 hidden h-4 w-4 rotate-12 fill-white/70 text-white/70 lg:block"
        />
        <Sparkles
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 right-[30%] hidden h-5 w-5 text-[#F0A8B6] lg:block"
        />

        <div className="relative flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="relative shrink-0">
              <span
                className={`flex h-20 w-20 items-center justify-center rounded-full text-2xl font-extrabold shadow-md ring-4 ring-white sm:h-24 sm:w-24 sm:text-3xl ${avatarClass(
                  user.name,
                )}`}
              >
                {initials(user.name)}
              </span>
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#E8849A] shadow-sm ring-2 ring-[#FFE9DC]"
              >
                <BookOpen className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#A35563]">
                <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="break-words">Halo, {user.name}! 👋</span>
              </p>
              <h1 className="mt-1 break-words text-2xl font-extrabold capitalize tracking-tight text-[#3B2A2A] md:text-3xl">
                {user.name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {user.username ? (
                  <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-[#5B4646] shadow-sm">
                    <AtSign
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-[#D9647A]"
                    />
                    <span className="truncate">{user.username}</span>
                  </span>
                ) : null}
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-[#5B4646] shadow-sm">
                  <CalendarDays
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-[#D99A2B]"
                  />
                  <span className="break-words">
                    Bergabung sejak {dateLabel(user.createdAt)}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <Image
            src="/illustrations/reading.svg"
            alt=""
            width={170}
            height={150}
            unoptimized
            priority
            className="hidden shrink-0 lg:block"
          />
        </div>
      </section>

      {/* Cards */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Left column */}
        <div className="space-y-4">
          <section
            className={`rounded-[1.75rem] border border-[#FFE8E2] bg-white p-5 ${cardShadow}`}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFE4E9] text-[#D9647A]">
                <IdCard aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-tight text-[#3B2A2A]">
                  Informasi Pribadi
                </h2>
                <p className="text-xs text-[#8A6F6F]">
                  Data akun yang terdaftar di CuratedByDer
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              {tiles.map((tile) => {
                const Icon = tile.icon;
                return (
                  <div
                    key={tile.label}
                    className={`min-w-0 rounded-2xl p-3.5 ${tile.tileCls}`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl bg-white shadow-sm ${tile.iconCls}`}
                    >
                      <Icon aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8A6F6F]">
                      {tile.label}
                    </p>
                    <p className="mt-0.5 break-words text-sm font-bold text-[#3B2A2A]">
                      {tile.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            className={`relative overflow-hidden rounded-[1.75rem] border border-[#FFEBC7] bg-gradient-to-br from-[#FFF8E8] via-[#FFF3DA] to-[#FFEBD0] p-5 ${cardShadow}`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/40 blur-xl"
            />
            <Star
              aria-hidden="true"
              className="pointer-events-none absolute right-5 top-5 h-4 w-4 rotate-12 fill-[#F4C56A]/60 text-[#F4C56A]/60"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 right-10 h-1.5 w-1.5 rounded-full bg-[#F2B95C]"
            />
            <div className="relative flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#D99A2B] shadow-sm">
                <Quote aria-hidden="true" className="h-5 w-5 fill-current" />
              </span>
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold italic leading-relaxed text-[#5A4326] md:text-base">
                  &ldquo;Buku adalah jendela kecil untuk melihat dunia yang lebih
                  besar.&rdquo;
                </p>
                <span className="mt-3 block h-1 w-10 rounded-full bg-[#EBB45A]" />
                <p className="mt-2 text-xs font-semibold text-[#96703A]">
                  Catatan kecil untukmu
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <section
            className={`rounded-[1.75rem] border border-[#DFF3E8] bg-white p-5 ${cardShadow}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCF7E7] text-[#1F9D61]">
                  <MapPin aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold leading-tight text-[#3B2A2A]">
                    Alamat Utama
                  </h2>
                  {hasAddress ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCF7E7] px-2.5 py-0.5 text-[11px] font-bold text-[#1B7A4C]">
                      <Star
                        aria-hidden="true"
                        className="h-3 w-3 fill-current"
                      />
                      Utama
                    </span>
                  ) : null}
                </div>
              </div>
              <EditAddressButton contact={user.contact} />
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#F3FBF7] p-4">
              <MapPin
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-[#1F9D61]"
              />
              <p
                className={
                  hasAddress
                    ? "min-w-0 whitespace-pre-line break-words text-sm font-medium leading-relaxed text-[#3B2A2A]"
                    : "min-w-0 text-sm leading-relaxed text-[#8A6F6F]"
                }
              >
                {hasAddress
                  ? user.contact?.trim()
                  : "Belum ada alamat tersimpan."}
              </p>
            </div>
          </section>

          <section
            className={`rounded-[1.75rem] border border-[#DFEEFB] bg-white p-5 ${cardShadow}`}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#2B8AC6]">
                <Truck aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-tight text-[#3B2A2A]">
                  Metode Pengiriman
                </h2>
                <p className="text-xs text-[#8A6F6F]">
                  Kurir andalan untuk pesananmu
                </p>
              </div>
            </div>

            <div className="relative mt-4 flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#F0F8FF] via-[#F7FBFF] to-[#FFF8EA] p-4">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#2B8AC6] shadow-sm"
              >
                <Truck className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <p className="break-words text-sm font-bold text-[#3B2A2A]">
                  Kurir Pilihan CuratedByDer
                </p>
                <p className="break-words text-xs leading-relaxed text-[#7A6262]">
                  Dipakai untuk pengiriman buku favoritmu.
                </p>
              </div>
              <Sparkles
                aria-hidden="true"
                className="ml-auto hidden h-5 w-5 shrink-0 text-[#F2C078] sm:block"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
