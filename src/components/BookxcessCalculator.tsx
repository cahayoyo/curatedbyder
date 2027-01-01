"use client";

import { useState } from "react";
import { Calculator, Check, Copy } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatIDR } from "@/lib/format";
import type { StoreSettings } from "@/lib/store-settings";

function toNumber(value: string) {
  const n = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function BookxcessCalculator({ settings }: { settings: StoreSettings }) {
  const { fixedCost, serviceFee, myrToIdr, shippingPerKg } = settings;
  const [priceMyr, setPriceMyr] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [copied, setCopied] = useState(false);

  const hasInput = priceMyr.trim() !== "" || weightKg.trim() !== "";

  const total = hasInput
    ? fixedCost +
      serviceFee +
      toNumber(priceMyr) * myrToIdr +
      toNumber(weightKg) * shippingPerKg
    : 0;

  function sanitize(value: string) {
    return value.replace(/[^\d.,]/g, "");
  }

  async function copyTotal() {
    try {
      await navigator.clipboard.writeText(formatIDR(total));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ponytail: clipboard permission denied — no-op, user can select manually
    }
  }

  return (
    <div className="relative w-full overflow-hidden rounded-[1.75rem] border border-white/80 bg-gradient-to-br from-white/90 via-[#FFF4F6]/90 to-[#FFF7E8]/90 p-5 shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)]">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#FFDDE4]/70 blur-2xl"
      />

      <div className="relative">
        <div className="flex items-center justify-center gap-2 text-center">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF4F6] text-[#D9647A]">
            <Calculator aria-hidden className="h-4 w-4" />
          </span>
          <h2 className="font-serif text-sm font-bold leading-tight text-[#3B2A2A] sm:text-base">
            Estimasi Harga Buku dari{" "}
            <span className="text-[#D9647A]">Bookxcess</span>
          </h2>
        </div>
        <p className="mt-1 text-center text-[11px] text-[#8A6F6F]">
          Masukkan harga dan berat buku untuk mengetahui estimasi harga.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label
              htmlFor="calc-myr"
              className="text-[11px] font-semibold text-[#3B2A2A]"
            >
              Harga Buku (MYR)
            </Label>
            <div className="relative">
              <Input
                id="calc-myr"
                inputMode="decimal"
                value={priceMyr}
                onChange={(e) => setPriceMyr(sanitize(e.target.value))}
                placeholder="8"
                className="h-11 w-full rounded-xl border border-[#FFE0E6] bg-white/90 pl-3 pr-11 text-sm text-[#3B2A2A] shadow-none placeholder:text-[#C4AFAF] focus-visible:border-[#F2A7B5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFDDE4]"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#B49A9A]">
                MYR
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="calc-kg"
              className="text-[11px] font-semibold text-[#3B2A2A]"
            >
              Berat Buku (KG)
            </Label>
            <div className="relative">
              <Input
                id="calc-kg"
                inputMode="decimal"
                value={weightKg}
                onChange={(e) => setWeightKg(sanitize(e.target.value))}
                placeholder="4"
                className="h-11 w-full rounded-xl border border-[#D9E9F7] bg-white/90 pl-3 pr-9 text-sm text-[#3B2A2A] shadow-none placeholder:text-[#C4AFAF] focus-visible:border-[#9CC7E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E3F0FB]"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#B49A9A]">
                KG
              </span>
            </div>
          </div>
        </div>

        <div className="relative mt-3 rounded-2xl bg-gradient-to-r from-[#FFDDE4] via-[#FFE9DC] to-[#FFF1D6] px-4 py-3 text-center">
          <button
            type="button"
            onClick={copyTotal}
            aria-label="Salin estimasi total"
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B85C5C]/70 transition-colors hover:bg-white/70 hover:text-[#B85C5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C9A8]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#B85C5C]/80">
            Estimasi Total Bayar
          </p>
          <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#B85C5C] sm:text-2xl">
            {formatIDR(total)}
          </p>
        </div>
      </div>
    </div>
  );
}
