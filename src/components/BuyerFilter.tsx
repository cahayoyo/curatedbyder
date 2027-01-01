"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal, Loader2 } from "lucide-react";
import { ITEM_STATUSES, PAYMENT_STATUSES } from "@/lib/orderOptions";
import { useBuyerNav } from "@/components/BuyerShell";
import { cn } from "@/lib/utils";

type Batch = { id: string; name: string };

export function BuyerFilter({
  basePath,
  batches,
  className,
}: {
  basePath: string;
  batches: Batch[];
  className?: string;
}) {
  const { active: pending, navigate } = useBuyerNav("filter");
  const searchParams = useSearchParams();

  const [open, setOpen] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [batch, setBatch] = useState("");

  const urlList = (key: string) =>
    searchParams.get(key)?.split(",").filter(Boolean) ?? [];

  const activeCount =
    urlList("paymentStatus").length +
    (searchParams.get("status") ? 1 : 0) +
    (searchParams.get("batch") ? 1 : 0);

  function toggleOpen() {
    const next = !open;
    if (next) {
      setPaymentStatus(urlList("paymentStatus"));
      setStatus(searchParams.get("status") ?? "");
      setBatch(searchParams.get("batch") ?? "");
    }
    setOpen(next);
  }

  function pushParams(params: URLSearchParams) {
    params.delete("page");
    navigate(`${basePath}?${params.toString()}`);
  }

  function togglePayment(v: string) {
    const next = paymentStatus.includes(v)
      ? paymentStatus.filter((x) => x !== v)
      : [...paymentStatus, v];
    setPaymentStatus(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next.length) params.set("paymentStatus", next.join(","));
    else params.delete("paymentStatus");
    pushParams(params);
  }

  function pushSingle(key: "status" | "batch", next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set(key, next);
    else params.delete(key);
    pushParams(params);
  }

  function reset() {
    setPaymentStatus([]);
    setStatus("");
    setBatch("");
    const params = new URLSearchParams(searchParams.toString());
    ["paymentStatus", "status", "batch"].forEach((k) => params.delete(k));
    pushParams(params);
    setOpen(false);
  }

  return (
    <div className={cn("relative", className)}>
      <Button
        type="button"
        onClick={toggleOpen}
        disabled={pending}
        className="h-10 w-full gap-1.5 rounded-full border border-[#FFE0E6] bg-[#FFF4F6] px-3 text-xs font-semibold text-[#A35563] shadow-none transition-colors hover:bg-[#FFE9EE] hover:text-[#A35563] md:px-4"
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#D9647A]" />
        ) : (
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#D9647A]" />
        )}
        Filter
        {activeCount > 0 && (
          <span className="ml-1 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-[#B35663] px-1 text-[10px] font-bold text-white">
            {activeCount}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-full z-[60] mt-1 max-h-[70vh] w-[min(20rem,calc(100vw-4rem))] overflow-y-auto rounded-2xl border border-[#FFE0E6] bg-[#FFFDFB] p-3 shadow-[0_16px_36px_-26px_rgba(130,85,85,0.55)] md:left-1/2 md:w-96 md:-translate-x-1/2"
          >
            <p className="mb-2 text-sm font-semibold text-[#3B2A2A]">Status Pembayaran</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-[#5B4646]">
              {PAYMENT_STATUSES.map((opt) => (
                <label key={opt.value} className="flex min-w-0 cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={paymentStatus.includes(opt.value)}
                    onChange={() => togglePayment(opt.value)}
                    disabled={pending}
                    className="h-4 w-4 shrink-0 accent-[#D9647A]"
                  />
                  <span className="min-w-0 break-words">{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="my-3 h-px w-full bg-[#FFE8E2]" />

            <p className="mb-2 text-sm font-semibold text-[#3B2A2A]">Status Pesanan</p>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                pushSingle("status", e.target.value);
              }}
              disabled={pending}
              className="h-10 w-full rounded-xl border border-[#FFE0E6] bg-white px-3 text-sm text-[#3B2A2A]"
            >
              <option value="">Semua Status</option>
              {ITEM_STATUSES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="my-3 h-px w-full bg-[#FFE8E2]" />

            <p className="mb-2 text-sm font-semibold text-[#3B2A2A]">Batch</p>
            <select
              value={batch}
              onChange={(e) => {
                setBatch(e.target.value);
                pushSingle("batch", e.target.value);
              }}
              disabled={pending}
              className="h-10 w-full rounded-xl border border-[#FFE0E6] bg-white px-3 text-sm text-[#3B2A2A]"
            >
              <option value="">Semua Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <div className="my-3 h-px w-full bg-[#FFE8E2]" />

            <Button
              type="button"
              onClick={reset}
              disabled={pending}
              className="h-10 w-full rounded-full bg-[#B35663] px-3 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(179,86,99,0.95)] transition-colors hover:bg-[#9E4754] hover:text-white"
            >
              Reset Filter
            </Button>
          </div>
        </>
      )}
    </div>
  );
}