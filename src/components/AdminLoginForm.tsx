"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { capture } from "@/lib/posthog";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  Star,
} from "lucide-react";

const cardShadow = "shadow-[0_24px_60px_-30px_rgba(150,86,86,0.55)]";

export function AdminLoginForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function onFieldChange() {
    setFormError(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");

    const res = await signIn("credentials", {
      redirect: false,
      mode: "admin",
      email,
      password,
    });

    if (res?.error) {
      setFormError("Email atau kata sandi salah. Coba lagi.");
      setLoading(false);
      return;
    }
    setFormError(null);
    capture("admin_login_succeeded", { login_mode: "admin" });
    router.push("/admin");
    router.refresh();
  }

  const inputTone = formError
    ? "border-[#E08C8C] focus:border-[#D97A7A] focus:ring-[#F8D7D7]"
    : "border-[#F0CBCB] focus:border-[#E39A9A] focus:ring-[#F6CFCF]/70";

  return (
    <section
      aria-labelledby="admin-login-heading"
      className={`relative w-full overflow-hidden rounded-[2rem] border border-white/80 bg-white/75 p-6 backdrop-blur-md sm:p-8 ${cardShadow}`}
    >
      {/* Soft shapes inside the card */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#FFE4E9]/80 blur-2xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-12 h-36 w-36 rounded-full bg-[#FFF1D6]/80 blur-2xl"
      />
      <Sparkles
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-6 h-4 w-4 text-[#E8A0B0]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-6 top-7 h-1.5 w-1.5 rounded-full bg-[#F2C078]"
      />

      <div className="relative">
        <div className="flex flex-col items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD6DD] bg-[#FFE9ED] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#964A58]">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            Admin Dashboard
          </span>

          <div className="relative mt-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE4E9] to-[#FFD3DB] shadow-[0_10px_24px_-12px_rgba(201,106,106,0.55)] ring-4 ring-white">
              <Lock
                aria-hidden="true"
                className="h-7 w-7 text-[#C96A6A]"
                strokeWidth={2.2}
              />
            </span>
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#D99A2B] shadow-sm ring-2 ring-[#FFE9ED]"
            >
              <Star className="h-3 w-3 fill-current" />
            </span>
          </div>

          <h1
            id="admin-login-heading"
            className="mt-3.5 text-center font-serif text-2xl font-bold tracking-tight text-[#3B2A2A] sm:text-3xl"
          >
            Selamat Datang, Admin
          </h1>
          <p className="mt-2 max-w-xs text-center text-sm leading-relaxed text-[#7E6565]">
            Masuk untuk mengelola katalog buku, pesanan, dan pembeli
            CuratedByDer.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="mt-5 space-y-3.5 sm:mt-6 sm:space-y-4"
        >
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-semibold text-[#3B2A2A]"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D9647A]"
              />
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="admin@example.com"
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? "admin-login-error" : undefined}
                onChange={onFieldChange}
                className={`h-12 w-full rounded-2xl border bg-white pl-11 pr-4 text-sm text-[#3B2A2A] shadow-sm outline-none transition placeholder:text-[#8A6F6F] focus:ring-4 ${inputTone}`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-semibold text-[#3B2A2A]"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D9647A]"
              />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? "admin-login-error" : undefined}
                onChange={onFieldChange}
                className={`h-12 w-full rounded-2xl border bg-white pl-11 pr-14 text-sm text-[#3B2A2A] shadow-sm outline-none transition placeholder:text-[#8A6F6F] focus:ring-4 ${inputTone}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[#964A58] transition-colors hover:bg-[#FFF1F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8B4B4]"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {formError ? (
            <p
              id="admin-login-error"
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[#F3B4B4] bg-[#FFF1F1] px-3.5 py-3 text-sm font-medium leading-snug text-[#A84343]"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span>{formError}</span>
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            className="group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D97A7A] to-[#C96A6A] px-5 text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(201,106,106,0.85)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E8B4B4]/70 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 disabled:active:scale-100"
          >
            {loading ? (
              "Memproses..."
            ) : (
              <>
                Masuk ke Dashboard
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                />
              </>
            )}
          </button>
        </form>

        <div className="mt-3.5">
          <Link
            href="/login"
            className="flex min-h-[3rem] w-full items-center justify-center gap-2 rounded-full border border-[#F0CBCB] bg-white px-4 py-3 text-center text-[13px] font-semibold leading-snug text-[#964A58] shadow-sm transition-colors hover:bg-[#FFF7F8] hover:text-[#7E3C49] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F6CFCF]/70 sm:text-sm"
          >
            <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
            Kunjungi Website Dashboard User
          </Link>
        </div>
      </div>
    </section>
  );
}
