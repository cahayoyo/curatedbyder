"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowUpRight, Check, ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type SheetSuggestionTone = "green" | "amber";

export type SheetSuggestionOption = {
  value: string;
  hint?: string;
  key?: string;
  tone?: SheetSuggestionTone;
};

const OPTION_TONE: Record<
  SheetSuggestionTone,
  { idle: string; active: string; hint: string }
> = {
  green: {
    idle: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
    active: "bg-emerald-100 text-emerald-900 ring-1 ring-inset ring-emerald-300",
    hint: "bg-white/70 text-emerald-800",
  },
  amber: {
    idle: "bg-amber-50 text-amber-900 hover:bg-amber-100",
    active: "bg-amber-100 text-amber-950 ring-1 ring-inset ring-amber-300",
    hint: "bg-white/70 text-amber-800",
  },
};

export type SheetSuggestionEmptyAction = {
  label: string;
  href: string;
};

type PopupRect = {
  left: number;
  top: number;
  bottom: number;
  width: number;
};

type SheetSuggestionInputProps = {
  value: string;
  onChange: (value: string) => void;
  onPaste: (e: ClipboardEvent<HTMLInputElement>) => void;
  options?: SheetSuggestionOption[];
  emptyActions?: SheetSuggestionEmptyAction[];
  readOnly?: boolean;
  maxLength?: number;
  inputMode?: "numeric" | "text";
  ariaLabel: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  title?: string;
  numeric?: boolean;
  hasError?: boolean;
};

const POPUP_GUTTER = 8;
const POPUP_MIN_WIDTH = 228;
const POPUP_MAX_WIDTH = 360;
const POPUP_MAX_HEIGHT = 272;

export function SheetSuggestionInput({
  value,
  onChange,
  onPaste,
  options,
  emptyActions = [],
  readOnly = false,
  maxLength,
  inputMode,
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  title,
  numeric = false,
  hasError = false,
}: SheetSuggestionInputProps) {
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rect, setRect] = useState<PopupRect | null>(null);

  const hasOptions = !!options && options.length > 0;
  const selectedTone = hasOptions
    ? options?.find(
        (option) => option.tone && (option.value === value || option.hint === value)
      )?.tone ?? null
    : null;
  const query = value.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!options) return [];
    if (!filtering || !query) return options;
    return options.filter(
      (option) =>
        option.value.toLowerCase().includes(query) ||
        (option.hint?.toLowerCase().includes(query) ?? false)
    );
  }, [filtering, options, query]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (inputRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setOpen(false);
      setActiveIndex(-1);
    }
    function handleScroll(event: Event) {
      const target = event.target as Node | null;
      if (target && popupRef.current?.contains(target)) return;
      setOpen(false);
      setActiveIndex(-1);
    }
    document.addEventListener("mousedown", handlePointerDown, true);
    window.addEventListener("resize", handleScroll);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown, true);
      window.removeEventListener("resize", handleScroll);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    document
      .getElementById(`${listboxId}-opt-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listboxId, open]);

  function measureInput() {
    const el = inputRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    setRect({ left: box.left, top: box.top, bottom: box.bottom, width: box.width });
  }

  function openList(nextFiltering: boolean) {
    if (readOnly || !hasOptions) return;
    measureInput();
    setFiltering(nextFiltering);
    setActiveIndex(-1);
    setOpen(true);
  }

  function selectOption(nextValue: string) {
    onChange(nextValue);
    setFiltering(false);
    setActiveIndex(-1);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!hasOptions) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openList(false);
        setActiveIndex(0);
      } else if (filtered.length > 0) {
        setActiveIndex((index) => (index + 1) % filtered.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList(false);
        const total = options?.length ?? 0;
        setActiveIndex(total > 0 ? total - 1 : -1);
      } else if (filtered.length > 0) {
        setActiveIndex((index) => (index <= 0 ? filtered.length - 1 : index - 1));
      }
      return;
    }
    if (event.key === "Enter") {
      if (open && activeIndex >= 0 && filtered[activeIndex]) {
        event.preventDefault();
        selectOption(filtered[activeIndex].value);
      }
      return;
    }
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
      return;
    }
    if (event.key === "Tab") {
      const firstAction =
        open && !event.shiftKey && filtered.length === 0 && emptyActions.length > 0
          ? popupRef.current?.querySelector<HTMLAnchorElement>("a[data-empty-action]")
          : null;
      if (firstAction) {
        event.preventDefault();
        firstAction.focus();
        return;
      }
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  function handlePopupKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
      return;
    }
    if (event.key !== "Tab") return;
    const links = Array.from(
      popupRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-empty-action]") ?? []
    );
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (current < 0) return;
    if (event.shiftKey && current === 0) {
      event.preventDefault();
      inputRef.current?.focus();
    } else if (!event.shiftKey && current === links.length - 1) {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
    }
  }

  const popupLayout = rect ? getPopupLayout(rect) : null;

  return (
    <div className="relative flex h-9 w-full items-center">
      <input
        ref={inputRef}
        type="text"
        value={value}
        role={hasOptions ? "combobox" : undefined}
        aria-autocomplete={hasOptions ? "list" : undefined}
        aria-expanded={hasOptions ? open : undefined}
        aria-controls={hasOptions && open ? listboxId : undefined}
        aria-activedescendant={
          hasOptions && open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
        }
        aria-haspopup={hasOptions ? "listbox" : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          if (!readOnly && hasOptions) {
            if (!open) {
              measureInput();
              setOpen(true);
            }
            setFiltering(true);
            setActiveIndex(-1);
          }
        }}
        onFocus={() => {
          if (!readOnly && hasOptions && !open) openList(false);
        }}
        onClick={() => {
          if (!readOnly && hasOptions && !open) openList(false);
        }}
        onKeyDown={handleKeyDown}
        onPaste={(event) => {
          setOpen(false);
          setActiveIndex(-1);
          onPaste(event);
        }}
        readOnly={readOnly}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        title={title}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "h-9 w-full rounded-none border-0 bg-transparent text-center text-sm text-gray-900 outline-none ring-inset placeholder:text-gray-400 focus:ring-2 focus:ring-[#0F9D58]",
          hasOptions ? "pl-6 pr-6" : "px-2",
          numeric && "tabular-nums",
          selectedTone === "green" && "bg-emerald-50 font-semibold text-emerald-800",
          selectedTone === "amber" && "bg-amber-50 font-semibold text-amber-900",
          hasError && "bg-red-50 text-red-900 ring-1 ring-red-400 focus:ring-red-500"
        )}
      />
      {hasOptions && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Tampilkan pilihan ${ariaLabel}`}
          disabled={readOnly}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (readOnly) return;
            if (open) {
              setOpen(false);
              setActiveIndex(-1);
            } else {
              openList(false);
              inputRef.current?.focus();
            }
          }}
          className={cn(
            "absolute right-0.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-[#E6F4EA] hover:text-[#0B6B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F9D58] disabled:pointer-events-none disabled:opacity-40",
            selectedTone === "green" &&
              "text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800",
            selectedTone === "amber" &&
              "text-amber-700 hover:bg-amber-100 hover:text-amber-800"
          )}
        >
          <ChevronDown
            className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      )}
      {open &&
        !readOnly &&
        hasOptions &&
        popupLayout &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            style={popupLayout.containerStyle}
            onKeyDown={handlePopupKeyDown}
            className="fixed z-[120] rounded-xl border border-[#DADCE0] bg-white p-1 text-gray-800 shadow-[0_10px_30px_rgba(60,64,67,0.2)]"
          >
            <ul
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              style={{ maxHeight: popupLayout.maxListHeight }}
              className="overflow-y-auto overscroll-contain"
            >
              {filtered.length === 0 ? (
                <li role="presentation">
                  <p className="px-3 py-3 text-center text-xs text-gray-500">
                    Tidak ada pilihan yang cocok
                  </p>
                  {emptyActions.length > 0 && (
                    <div className="mt-0.5 border-t border-[#DADCE0] px-0.5 pt-1">
                      {emptyActions.map((action) => (
                        <Link
                          key={`${action.href}-${action.label}`}
                          href={action.href}
                          data-empty-action
                          onClick={() => {
                            setOpen(false);
                            setActiveIndex(-1);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-gray-800 transition-colors hover:bg-[#E6F4EA] hover:text-[#0B6B3A] focus-visible:bg-[#E6F4EA] focus-visible:text-[#0B6B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F9D58]"
                        >
                          <Plus
                            className="h-3.5 w-3.5 shrink-0 text-[#0F9D58]"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 truncate">{action.label}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 shrink-0 text-gray-500"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>
                  )}
                </li>
              ) : (
                filtered.map((option, index) => {
                  const selected = option.value === value;
                  const active = index === activeIndex;
                  const tone = option.tone ? OPTION_TONE[option.tone] : null;
                  return (
                    <li key={option.key ?? `${option.value}-${index}`} role="presentation">
                      <button
                        id={`${listboxId}-opt-${index}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        tabIndex={-1}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => selectOption(option.value)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                          tone
                            ? active || selected
                              ? tone.active
                              : tone.idle
                            : active || selected
                              ? "bg-[#E6F4EA] text-[#0B6B3A]"
                              : "text-gray-800 hover:bg-[#F1F3F4]"
                        )}
                      >
                        {selected ? (
                          <Check
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              tone ? "text-current" : "text-[#0F9D58]"
                            )}
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="min-w-0 flex-1 truncate">{option.value}</span>
                        {option.hint && (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                              tone ? tone.hint : "bg-black/[0.04] text-gray-600"
                            )}
                          >
                            {option.hint}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}

function getPopupLayout(rect: PopupRect): {
  containerStyle: CSSProperties;
  maxListHeight: number;
} {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(
    Math.max(rect.width, POPUP_MIN_WIDTH),
    POPUP_MAX_WIDTH,
    viewportWidth - POPUP_GUTTER * 2
  );
  const left = Math.max(
    POPUP_GUTTER,
    Math.min(rect.left, viewportWidth - width - POPUP_GUTTER)
  );
  const spaceBelow = viewportHeight - rect.bottom - POPUP_GUTTER;
  const spaceAbove = rect.top - POPUP_GUTTER;
  const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
  const available = Math.max(120, openAbove ? spaceAbove : spaceBelow);
  const maxListHeight = Math.min(POPUP_MAX_HEIGHT, available);
  return {
    containerStyle: openAbove
      ? { left, width, bottom: viewportHeight - rect.top + 4 }
      : { left, width, top: rect.bottom + 4 },
    maxListHeight,
  };
}
