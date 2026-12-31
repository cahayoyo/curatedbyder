import Link from "next/link";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

const softBorders = {
  "--border": "211 15% 73%",
  "--input": "211 15% 73%",
} as CSSProperties;

export type SheetStep = {
  title: string;
  description: string;
};

export function SheetPageShell({
  backHref,
  backLabel,
  title,
  subtitle,
  steps = [],
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle: string;
  steps?: SheetStep[];
  children: ReactNode;
}) {
  return (
    <div className="-mx-5 -mt-4 -mb-24 bg-[#F8F5F5] md:-mx-8 xl:-mb-4" style={softBorders}>
      <div className="mx-auto w-full max-w-[1560px] space-y-4 px-5 pt-4 pb-24 md:px-8 xl:pb-4">
        <header className="overflow-hidden rounded-2xl border border-[#EADDDD] bg-white shadow-[0_1px_2px_rgba(60,40,40,0.04),0_12px_32px_-24px_rgba(60,40,40,0.35)]">
          <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <Link
                href={backHref}
                aria-label={backLabel}
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F0CBCB] bg-white text-[#C96A6A] transition-colors hover:bg-[#FDF1F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97A7A] focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#0F9D58] ring-1 ring-inset ring-[#CEEAD6]">
                    <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-500">
                      Import Spreadsheet
                    </p>
                    <h2 className="text-xl font-bold leading-tight tracking-tight text-gray-900 sm:text-2xl">
                      {title}
                    </h2>
                  </div>
                </div>
                <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {subtitle}
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[#CEEAD6] bg-[#F1F8F4] px-3 py-1.5 text-xs font-semibold text-[#0B6B3A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D58]" aria-hidden="true" />
              Google Sheets / Excel
            </span>
          </div>
          {steps.length > 0 && (
            <ol className="grid border-t border-[#F1E7E7] bg-[#FBF9F9] sm:grid-cols-3">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className={cn(
                    "flex items-start gap-2.5 px-4 py-3 sm:px-5",
                    index > 0 &&
                      "border-t border-[#F1E7E7] sm:border-l sm:border-t-0"
                  )}
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B8043] text-[11px] font-bold text-white"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-900">{step.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
