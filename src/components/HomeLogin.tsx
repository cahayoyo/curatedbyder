"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { capture } from "@/lib/posthog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_PHONE } from "@/lib/limits";
import {
  ArrowRight,
  BookOpen,
  Camera,
  MessageCircle,
  Phone,
  ShoppingBag,
  Sparkles,
  UserRound,
} from "lucide-react";

const WA_URL =
  "https://wa.me/6281284605363?text=Halo%20Admin%20CuratedByDer%2C%0A%0ASaya%20lupa%20username%20untuk%20masuk%20ke%20Website%20CuratedByDer%0AMohon%20bantuannya%2C%20Terimakasih";

const PLATFORMS = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/curatedbyder/",
    icon: Camera,
    btn: "border-[#E6D9F7] bg-white/80 text-[#8A5BB8] hover:bg-[#F6F0FF]",
  },
  {
    label: "Shopee",
    href: "https://shopee.co.id/projectbyder",
    icon: ShoppingBag,
    btn: "border-[#F8DCC4] bg-white/80 text-[#C26B2A] hover:bg-[#FFF5EC]",
  },
];

const cardShadow = "shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)]";

export function HomeLogin() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function onFieldChange() {
    setFormError(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const res = await signIn("credentials", {
      redirect: false,
      mode: "buyer",
      username: String(form.get("username") || ""),
      phone: String(form.get("phone") || ""),
    });

    if (res?.error) {
      setFormError("Username atau nomor telepon salah. Coba lagi.");
      setLoading(false);
      return;
    }
    setFormError(null);
    capture("buyer_login_succeeded", { login_mode: "buyer" });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <section
        aria-labelledby="login-heading"
        className={`relative w-full overflow-hidden rounded-[2rem] border border-white/80 bg-white/75 p-6 backdrop-blur-sm sm:p-7 ${cardShadow}`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-[#FFDDE4]/70 blur-2xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-[#FFF1D6]/70 blur-2xl"
        />

        <div className="relative flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE0E6] bg-[#FFF4F6] px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#C96A6A]">
            <Sparkles aria-hidden className="h-3 w-3" />
            Portal Pembeli
          </span>
          <span className="mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFDDE4] to-[#FFE9DC] text-[#D9647A] shadow-sm ring-4 ring-white/70">
            <BookOpen aria-hidden className="h-7 w-7" />
          </span>
          <h1
            id="login-heading"
            className="mt-3 font-serif text-2xl font-bold leading-tight text-[#3B2A2A]"
          >
            Masuk ke Akunmu
          </h1>
          <p className="mt-1 text-xs text-[#8A6F6F]">
            Gunakan username dan nomor telepon dari admin.
          </p>
        </div>

        <form onSubmit={onSubmit} className="relative mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="login-username"
              className="text-xs font-semibold text-[#3B2A2A]"
            >
              Username
            </Label>
            <div className="relative">
              <UserRound
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D9647A]"
              />
              <Input
                id="login-username"
                name="username"
                required
                autoComplete="username"
                placeholder="Contoh: namamu1234"
                className="h-12 w-full rounded-2xl border border-[#FFE0E6] bg-white/90 pl-10 pr-4 text-sm text-[#3B2A2A] shadow-none placeholder:text-[#C4AFAF] focus-visible:border-[#F2A7B5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFDDE4]"
                onChange={onFieldChange}
              />
            </div>
            <p className="text-[11px] text-[#8A6F6F]">
              Username diberikan oleh admin saat akun dibuat.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="login-phone"
              className="text-xs font-semibold text-[#3B2A2A]"
            >
              Nomor Telepon
            </Label>
            <div className="relative">
              <Phone
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2B8AC6]"
              />
              <Input
                id="login-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                maxLength={MAX_PHONE}
                required
                autoComplete="tel"
                placeholder="Contoh: 08128312345"
                className="h-12 w-full rounded-2xl border border-[#D9E9F7] bg-white/90 pl-10 pr-4 text-sm text-[#3B2A2A] shadow-none placeholder:text-[#C4AFAF] focus-visible:border-[#9CC7E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E3F0FB]"
                onChange={(e) => {
                  e.target.value = e.target.value.replace(/\D/g, "");
                  onFieldChange();
                }}
              />
            </div>
            <p className="text-[11px] text-[#8A6F6F]">
              Nomor yang terdaftar di admin CuratedByDer.
            </p>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-600"
            >
              {formError}
            </p>
          )}

          <Button
            type="submit"
            variant="outline"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-none bg-gradient-to-r from-[#F29AA8] via-[#E9839A] to-[#D9647A] text-sm font-semibold text-white shadow-md shadow-[#E9839A]/30 transition-opacity hover:bg-transparent hover:text-white hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AA8] focus-visible:ring-offset-2 disabled:opacity-60"
            disabled={loading}
          >
            {loading ? (
              "Memproses..."
            ) : (
              <>
                Masuk &amp; Lihat Pesanan
                <ArrowRight aria-hidden className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="text-center text-xs text-[#8A6F6F]">
            Jika ada kendala,{" "}
            <a
              href={WA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#C96A6A] hover:underline"
            >
              <MessageCircle aria-hidden className="h-3.5 w-3.5" />
              Hubungi Admin
            </a>
          </p>
        </form>
      </section>

      <div className="grid w-full grid-cols-2 gap-3">
        {PLATFORMS.map((p) => (
          <a
            key={p.label}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              capture("social_link_clicked", { platform: p.label.toLowerCase() })
            }
            className={`flex h-11 items-center justify-center gap-2 rounded-full border text-sm font-semibold shadow-sm transition-colors ${p.btn}`}
          >
            <p.icon aria-hidden className="h-4 w-4" />
            {p.label}
          </a>
        ))}
      </div>
    </div>
  );
}
