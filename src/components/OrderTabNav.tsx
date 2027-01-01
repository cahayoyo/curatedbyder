"use client";

import { useRef } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, Loader2, Truck, Wallet } from "lucide-react";
import { useBuyerNav } from "@/components/BuyerShell";

const TABS = [
  { value: "invoice", label: "Invoice", icon: FileText },
  { value: "payment", label: "Pembayaran", icon: Wallet },
  { value: "shipment", label: "Lacak", icon: Truck },
] as const;

export function OrderTabNav({
  basePath,
  defaultTab,
}: {
  basePath: string;
  defaultTab: string;
}) {
  const { active: pending, navigate } = useBuyerNav("tabs");
  const searchParams = useSearchParams();
  const lastRequested = useRef<string | null>(null);

  function selectTab(v: string) {
    if (v === defaultTab || v === lastRequested.current) return;
    lastRequested.current = v;
    const params = new URLSearchParams(searchParams.toString());
    if (v === "invoice") params.delete("tab");
    else params.set("tab", v);
    navigate(`${basePath}?${params.toString()}`);
  }

  const tabCls =
    "flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-1 py-2 text-xs font-semibold text-[#8A6F6F] transition-colors hover:bg-[#FFF4F6] hover:text-[#A35563] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97A7A]/50 focus-visible:ring-offset-2 sm:gap-1.5 sm:px-3 md:text-sm data-[active=true]:bg-[#B35663] data-[active=true]:font-bold data-[active=true]:text-white data-[active=true]:shadow-[0_10px_20px_-12px_rgba(179,86,99,0.9)] data-[active=true]:hover:bg-[#B35663] data-[active=true]:hover:text-white";

  return (
    <div className="flex w-full items-center gap-1 overflow-hidden rounded-full border border-[#FFE8E2] bg-white/90 p-1 shadow-[0_10px_24px_-20px_rgba(130,85,85,0.55)]">
      {TABS.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => selectTab(t.value)}
            data-active={t.value === defaultTab}
            aria-current={t.value === defaultTab ? "page" : undefined}
            className={tabCls}
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin md:h-4 md:w-4" />
            ) : (
              <Icon className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4" />
            )}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
