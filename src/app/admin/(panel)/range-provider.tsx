"use client";

import { CalendarDays, Check, ChevronDown, Loader2 } from "lucide-react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const RangeContext = createContext<{ pending: boolean; select: (v: string) => void }>({
  pending: false,
  select: () => {},
});

const RANGE_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "7", label: "Last 7 Days" },
  { value: "14", label: "Last 14 Days" },
  { value: "30", label: "Last 30 Days" },
] as const;

export const useRangePending = () => useContext(RangeContext).pending;

export function RangeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const select = (v: string) =>
    startTransition(() =>
      router.replace(v ? `/admin?r=${v}` : "/admin", { scroll: false })
    );

  return (
    <RangeContext.Provider value={{ pending, select }}>{children}</RangeContext.Provider>
  );
}

export function RangePicker({ value }: { value?: number }) {
  const { pending, select } = useContext(RangeContext);
  const current = value ? String(value) : "all";

  return (
    <SelectPrimitive.Root
      value={current}
      onValueChange={(next) => select(next === "all" ? "" : next)}
      disabled={pending}
    >
      <SelectPrimitive.Trigger
        aria-label="Pilih rentang statistik"
        aria-busy={pending || undefined}
        className={cn(
          "group inline-flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-xl border border-[#F0CBCB] bg-white/90 px-2.5 text-left text-[13px] font-semibold text-[#B04A4A] shadow-sm transition-all duration-200 sm:min-w-[170px] sm:flex-none sm:gap-2 sm:px-3.5 sm:text-sm",
          "focus-visible:border-[#C96A6A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A6A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF1F1]",
          "data-[state=open]:border-[#C96A6A] data-[state=open]:bg-[#FFF9F9] data-[state=open]:ring-2 data-[state=open]:ring-[#C96A6A]/40 data-[state=open]:ring-offset-2 data-[state=open]:ring-offset-[#FDF1F1]",
          "disabled:cursor-wait disabled:opacity-75",
          !pending && "hover:border-[#DFA6A6] hover:bg-[#FFF9F9]"
        )}
      >
        {pending ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#C96A6A]" />
        ) : (
          <CalendarDays className="h-4 w-4 shrink-0 text-[#C96A6A]" />
        )}
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[#C96A6A] transition-transform duration-200 group-data-[state=open]:rotate-180",
              pending && "opacity-40"
            )}
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          align="end"
          collisionPadding={8}
          className={cn(
            "z-50 max-h-[var(--radix-select-content-available-height)] w-max min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-[#F0CBCB] bg-[#FFFDFD] text-[#3B2424] shadow-[0_18px_44px_-18px_rgba(176,74,74,0.5),0_2px_6px_rgba(176,74,74,0.08)]",
            "origin-[var(--radix-select-content-transform-origin)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2"
          )}
        >
          <SelectPrimitive.Viewport className="min-h-0 overflow-y-auto p-1.5 pt-0.5">
            <SelectPrimitive.Group>
              <SelectPrimitive.Label className="select-none px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#C96A6A]">
                Rentang waktu
              </SelectPrimitive.Label>
              {RANGE_OPTIONS.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="relative flex min-h-10 w-full cursor-pointer select-none items-center rounded-lg py-2 pl-3 pr-9 text-left text-[13px] font-medium text-[#5C3A3A] outline-none transition-colors duration-150 data-[highlighted]:bg-[#FBE6E6] data-[highlighted]:text-[#8F3A3A] data-[state=checked]:font-semibold data-[state=checked]:text-[#B04A4A] sm:text-sm"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="absolute right-3 flex h-4 w-4 items-center justify-center">
                    <Check className="h-4 w-4 text-[#C96A6A]" strokeWidth={2.5} />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Group>
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
