"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function SortSelect({
  basePath,
  options,
  param = "sort",
  defaultValue = "desc",
  className,
}: {
  basePath: string;
  options: { value: string; label: string }[];
  param?: string;
  defaultValue?: string;
  className?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const current = searchParams.get(param);
  const value = options.some((o) => o.value === current) ? current! : defaultValue;

  function onChange(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === defaultValue) params.delete(param);
    else params.set(param, next);
    params.delete("page");
    startTransition(() => router.replace(`${basePath}?${params.toString()}`));
  }

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label="Urutkan"
        disabled={isPending}
        className={cn(
          "h-10 w-auto shrink-0 gap-1.5 rounded-full border-[#DCEEFB] bg-[#F0F8FF] px-3 text-xs font-semibold text-[#2B6A96] hover:bg-[#E3F2FC] hover:text-[#2B6A96] focus:ring-[#2B8AC6]/40 md:px-4",
          isPending && "cursor-wait opacity-70",
          className
        )}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#2B8AC6]" />
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 text-[#2B8AC6]" />
        )}
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-2xl border-[#DCEEFB] bg-white">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
