"use client";

import { Fragment, useMemo, useRef, useState, useTransition, type ClipboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Eraser,
  FileSpreadsheet,
  Info,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SheetSuggestionInput,
  type SheetSuggestionEmptyAction,
  type SheetSuggestionOption,
} from "@/components/SheetSuggestionInput";
import { useSuccessModal } from "@/components/SuccessModal";
import { insertSheetOrders } from "@/server/actions/sheetOrders";
import {
  parseTsv,
  planSheetPaste,
  validateSheetRows,
  type SheetCatalogSnapshot,
  type SheetEditableField as EditableField,
  type SheetRowError,
  type SheetRowInput,
} from "@/lib/sheetOrders";
import { MAX_SHEET_ROWS, MAX_SHEET_TEXT } from "@/lib/limits";
import { ETAS, FORMATS, etaLabel } from "@/lib/orderOptions";
import { formatIDR } from "@/lib/format";
import { capture } from "@/lib/posthog";
import { cn } from "@/lib/utils";

type RowState = Record<EditableField, string> & { key: number };

type ServerErrorEntry = {
  rowKey: number | null;
  rowNumber: number;
  field: SheetRowError["field"];
  message: string;
};

type DisplayError = {
  rowKey: number | null;
  rowNumber: number | null;
  field: SheetRowError["field"];
  message: string;
};

const INITIAL_ROWS = 10;

const EDITABLE_COLUMNS: ReadonlyArray<{
  key: EditableField;
  letter: string;
  label: string;
  width: string;
  numeric?: boolean;
}> = [
  { key: "batch", letter: "B", label: "Batch", width: "140px" },
  { key: "eta", letter: "C", label: "ETA", width: "100px" },
  { key: "buyer", letter: "D", label: "Nama Pembeli", width: "165px" },
  { key: "title", letter: "E", label: "Judul Buku", width: "260px" },
  { key: "format", letter: "F", label: "Format Buku", width: "110px" },
  { key: "qty", letter: "G", label: "Qty", width: "78px", numeric: true },
  { key: "price", letter: "H", label: "Harga Buku (Rp)", width: "140px", numeric: true },
  { key: "shippingCost", letter: "I", label: "Ongkir (Rp)", width: "135px", numeric: true },
];

const COLUMN_COUNT = EDITABLE_COLUMNS.length + 2;

const PASTE_COLUMN_GUIDE = [
  "A · No",
  ...EDITABLE_COLUMNS.map((col) => `${col.letter} · ${col.label}`),
  "J · Total Harga (Rp)",
];

const emptyActionsByField: Partial<Record<EditableField, SheetSuggestionEmptyAction[]>> = {
  batch: [{ label: "Tambah Batch Baru", href: "/admin/orders?newBatch=1" }],
  buyer: [{ label: "Tambah Pembeli Baru", href: "/admin/buyers/new" }],
  title: [{ label: "Tambah Buku Baru", href: "/admin/books/new" }],
};

let nextRowKey = 0;

function makeRow(): RowState {
  nextRowKey += 1;
  return {
    key: nextRowKey,
    batch: "",
    eta: "",
    buyer: "",
    title: "",
    format: "",
    qty: "",
    price: "",
    shippingCost: "",
  };
}

function makeBlankRows(count = INITIAL_ROWS): RowState[] {
  return Array.from({ length: count }, () => makeRow());
}

function isBlankRow(row: RowState): boolean {
  return EDITABLE_COLUMNS.every((col) => row[col.key].trim() === "");
}

function parseQtyValue(raw: string): number | null {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

function parsePriceValue(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  s = s.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  let digits: string;
  if (/^\d+$/.test(s)) digits = s;
  else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) digits = s.replace(/[.,]/g, "");
  else return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

function computeRowTotal(qtyRaw: string, priceRaw: string): number | null {
  const qty = parseQtyValue(qtyRaw);
  const price = parsePriceValue(priceRaw);
  if (qty == null || price == null) return null;
  const total = qty * price;
  return Number.isSafeInteger(total) ? total : null;
}

function optionKey(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

function uniqueByName<T extends { id: string; name: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = optionKey(item.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function OrderSheet({ catalog }: { catalog: SheetCatalogSnapshot }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { success, error } = useSuccessModal();
  const [rows, setRows] = useState<RowState[]>(() => makeBlankRows());
  const [serverErrors, setServerErrors] = useState<ServerErrorEntry[] | null>(null);
  const insertInFlightRef = useRef(false);

  const filled = useMemo(() => {
    const out: { key: number; rowNumber: number; input: SheetRowInput }[] = [];
    rows.forEach((row, index) => {
      if (isBlankRow(row)) return;
      out.push({
        key: row.key,
        rowNumber: index + 1,
        input: {
          batch: row.batch,
          eta: row.eta,
          buyer: row.buyer,
          title: row.title,
          format: row.format,
          qty: row.qty,
          price: row.price,
          shippingCost: row.shippingCost,
        },
      });
    });
    return out;
  }, [rows]);

  const validation = useMemo(
    () => validateSheetRows(filled.map((f) => f.input), catalog),
    [filled, catalog]
  );

  const keyToRowNumber = useMemo(
    () => new Map(rows.map((row, index) => [row.key, index + 1])),
    [rows]
  );

  const displayErrors = useMemo<DisplayError[]>(() => {
    if (serverErrors) {
      return serverErrors.map((err) => ({
        rowKey: err.rowKey,
        rowNumber: err.rowKey != null ? keyToRowNumber.get(err.rowKey) ?? err.rowNumber : null,
        field: err.field,
        message: err.message,
      }));
    }
    return validation.errors.map((err) => {
      const key = filled[err.rowIndex]?.key ?? null;
      return {
        rowKey: key,
        rowNumber: key != null ? keyToRowNumber.get(key) ?? null : null,
        field: err.field,
        message: err.message,
      };
    });
  }, [serverErrors, validation.errors, filled, keyToRowNumber]);

  const errorsByRowKey = useMemo(() => {
    const map = new Map<number, DisplayError[]>();
    for (const err of displayErrors) {
      if (err.rowKey == null) continue;
      const list = map.get(err.rowKey);
      if (list) list.push(err);
      else map.set(err.rowKey, [err]);
    }
    return map;
  }, [displayErrors]);

  const batchOptions = useMemo(() => uniqueByName(catalog.batches), [catalog.batches]);
  const buyerOptions = useMemo(() => uniqueByName(catalog.buyers), [catalog.buyers]);
  const bookOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { key: string; title: string; hint: string }[] = [];
    for (const b of catalog.books) {
      const key = optionKey(b.title);
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ key: `book-${b.id}`, title: b.title, hint: `Stok ${b.stock}` });
    }
    for (const t of catalog.toys) {
      const key = optionKey(t.title);
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({
        key: `toy-${t.id}`,
        title: t.title,
        hint: `Mainan · Stok ${t.stock}`,
      });
    }
    return options;
  }, [catalog.books, catalog.toys]);

  const suggestions = useMemo<Partial<Record<EditableField, SheetSuggestionOption[]>>>(
    () => ({
      batch: batchOptions.map((b) => ({ key: b.id, value: b.name })),
      eta: ETAS.map((e) => ({
        key: e.value,
        value: e.label,
        hint: e.value,
      })),
      buyer: buyerOptions.map((b) => ({ key: b.id, value: b.name })),
      title: bookOptions.map((o) => ({ key: o.key, value: o.title, hint: o.hint })),
      format: FORMATS.map((f) => ({ key: f.value, value: f.value })),
    }),
    [batchOptions, buyerOptions, bookOptions]
  );

  const groupTotals = useMemo(
    () =>
      validation.groups.reduce(
        (acc, group) => ({
          total: acc.total + group.total,
          dp: acc.dp + group.dp,
          remaining: acc.remaining + group.remaining,
        }),
        { total: 0, dp: 0, remaining: 0 }
      ),
    [validation.groups]
  );

  const ready = filled.length > 0 && validation.valid && displayErrors.length === 0;
  const hasErrors = filled.length > 0 && !ready;

  function updateCell(key: number, field: EditableField, value: string) {
    if (pending) return;
    setServerErrors(null);
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }

  function addRow() {
    if (pending) return;
    if (rows.length >= MAX_SHEET_ROWS) {
      error(`Maksimal ${MAX_SHEET_ROWS} baris data.`, { title: "Batas baris tercapai" });
      return;
    }
    setRows((prev) =>
      prev.length >= MAX_SHEET_ROWS ? prev : [...prev, ...makeBlankRows(1)]
    );
  }

  function deleteRow(key: number) {
    if (pending) return;
    setServerErrors(null);
    setRows((prev) => {
      const next = prev.filter((row) => row.key !== key);
      return next.length > 0 ? next : makeBlankRows(1);
    });
  }

  function clearGrid() {
    setServerErrors(null);
    setRows(makeBlankRows());
  }

  function applyPaste(startRowIndex: number, startColIndex: number, parsedRows: string[][]) {
    if (pending) return;
    const plan = planSheetPaste(parsedRows, startColIndex, catalog);
    if (!plan) return;
    if (startRowIndex + plan.rowCount > MAX_SHEET_ROWS) {
      error(`Maksimal ${MAX_SHEET_ROWS} baris data. Tempelan melebihi batas.`, {
        title: "Batas baris tercapai",
      });
      return;
    }

    capture("sheet_paste_applied", { sheet: "orders", rows: plan.rowCount });
    const targetEnd = startRowIndex + plan.rowCount;
    setServerErrors(null);
    setRows((prev) => {
      const needed =
        targetEnd >= prev.length ? Math.min(targetEnd + 1, MAX_SHEET_ROWS) : prev.length;
      const next =
        prev.length >= needed ? [...prev] : [...prev, ...makeBlankRows(needed - prev.length)];
      for (let i = startRowIndex; i < targetEnd; i++) {
        next[i] = { ...next[i] };
      }
      for (const update of plan.updates) {
        next[startRowIndex + update.rowOffset][update.field] = update.value;
      }
      return next;
    });
  }

  function handleCellPaste(
    e: ClipboardEvent<HTMLInputElement>,
    rowIndex: number,
    field: EditableField
  ) {
    if (pending) {
      e.preventDefault();
      return;
    }
    const text = e.clipboardData.getData("text/plain");
    const hasPlainText = Array.from(e.clipboardData.types ?? []).includes("text/plain");
    if (!text && !hasPlainText) return;
    const startColIndex = EDITABLE_COLUMNS.findIndex((col) => col.key === field);
    if (startColIndex < 0) return;
    e.preventDefault();
    const parsedRows = text ? parseTsv(text) : [];
    applyPaste(rowIndex, startColIndex, parsedRows.length > 0 ? parsedRows : [[""]]);
  }

  function handleInsert() {
    if (pending || insertInFlightRef.current) return;
    setServerErrors(null);
    if (filled.length === 0) {
      error("Belum ada baris yang diisi. Ketik atau tempel data terlebih dahulu.", {
        title: "Insert gagal",
      });
      return;
    }
    if (filled.length > MAX_SHEET_ROWS) {
      error(`Maksimal ${MAX_SHEET_ROWS} baris data per insert.`, {
        title: "Batas baris tercapai",
      });
      return;
    }
    if (!validation.valid) {
      capture("sheet_insert_failed", {
        sheet: "orders",
        error_count: validation.errors.length,
      });
      error(`Terdapat ${validation.errors.length} kesalahan. Perbaiki sel yang ditandai merah.`, {
        title: "Data belum valid",
      });
      return;
    }

    insertInFlightRef.current = true;
    const submitted = filled;
    const startedAt = Date.now();
    startTransition(async () => {
      try {
        const res = await insertSheetOrders(submitted.map((f) => f.input));
        if (!res.ok) {
          capture("sheet_insert_failed", {
            sheet: "orders",
            error_count: res.errors?.length ?? 1,
          });
          if (res.errors?.length) {
            setServerErrors(
              res.errors.map((err) => {
                const hit = submitted[err.rowIndex];
                return {
                  rowKey: hit?.key ?? null,
                  rowNumber: hit?.rowNumber ?? err.rowIndex + 1,
                  field: err.field,
                  message: err.message,
                };
              })
            );
          }
          error(res.error, { title: "Insert gagal" });
          return;
        }
        capture("sheet_insert_succeeded", {
          sheet: "orders",
          row_count: submitted.length,
          duration_ms: Date.now() - startedAt,
        });
        const invoices = res.data.orders.map((o) => o.invoiceNumber);
        const invoiceHint = invoices.length
          ? `Invoice: ${invoices.slice(0, 3).join(", ")}${
              invoices.length > 3 ? ` (+${invoices.length - 3} lainnya)` : ""
            }`
          : undefined;
        success(`${res.data.orderCount} pesanan berhasil dibuat (${res.data.itemCount} item).`, {
          title: "Insert berhasil",
          hint: invoiceHint,
        });
        clearGrid();
        router.refresh();
      } catch (err) {
        capture("sheet_insert_failed", { sheet: "orders", error_count: 1 });
        error(err instanceof Error ? err.message : "Gagal menyimpan pesanan");
      } finally {
        insertInFlightRef.current = false;
      }
    });
  }

  return (
    <div className="space-y-4">
      <section className="min-w-0 overflow-hidden rounded-2xl border border-[#EADDDD] bg-white shadow-[0_1px_2px_rgba(60,40,40,0.04),0_12px_32px_-24px_rgba(60,40,40,0.35)]">
        <div className="border-b border-[#F1E7E7] p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#0F9D58] ring-1 ring-inset ring-[#CEEAD6]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold tracking-tight text-gray-900">
                  Pesanan Baru
                </h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground sm:text-[13px]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      filled.length === 0
                        ? "bg-gray-300"
                        : ready
                          ? "bg-[#0F9D58]"
                          : "bg-red-500"
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    {filled.length === 0
                      ? "Belum ada baris terisi"
                      : ready
                        ? `${filled.length} baris · ${validation.groups.length} invoice siap di-insert`
                        : `${filled.length} baris · ${displayErrors.length} kesalahan`}
                  </span>
                </p>
                {filled.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#F1E7E7] bg-[#FCFBFB] px-2 py-0.5 text-[11px] font-medium text-gray-600">
                      <span className="font-semibold tabular-nums text-gray-900">
                        {filled.length}
                      </span>
                      baris terisi
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        validation.groups.length > 0
                          ? "border-[#CEEAD6] bg-[#F1F8F4] text-[#0B6B3A]"
                          : "border-[#F1E7E7] bg-[#FCFBFB] text-gray-500"
                      )}
                    >
                      <span className="font-semibold tabular-nums">
                        {validation.groups.length}
                      </span>
                      invoice
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        displayErrors.length > 0
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-[#CEEAD6] bg-[#F1F8F4] text-[#0B6B3A]"
                      )}
                    >
                      <span className="font-semibold tabular-nums">
                        {displayErrors.length}
                      </span>
                      kesalahan
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRow}
                disabled={pending}
                className="h-9 rounded-lg border-[#EADDDD] bg-white px-3 text-xs font-medium text-gray-700 shadow-sm hover:bg-[#F1F8F4] hover:text-[#0B6B3A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah Baris
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearGrid}
                disabled={pending}
                className="h-9 rounded-lg border-[#EADDDD] bg-white px-3 text-xs font-medium text-gray-700 shadow-sm hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Bersihkan
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleInsert}
                disabled={pending}
                className="h-9 rounded-lg border border-[#0B8043] bg-[#0B8043] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#096B38] hover:text-white focus-visible:ring-[#0B8043] focus-visible:ring-offset-2"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                {pending ? "Menyimpan..." : "Insert"}
              </Button>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
            <p className="flex items-start gap-2 text-xs text-gray-600 sm:text-[13px]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F9D58]" aria-hidden="true" />
              <span>Klik sel lalu tempel (Ctrl+V) dari Google Sheets atau Excel.</span>
            </p>
            <p className="mt-1 pl-6 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
              Kolom: No · Batch · ETA · Pembeli · Judul · Format · Qty · Harga · Ongkir · Total —
              format lama 9/8/7 kolom tetap didukung.
            </p>
            <details className="group mt-1.5">
              <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1.5 rounded-md px-0.5 py-1.5 text-xs font-semibold text-[#0B6B3A] outline-none transition-colors hover:text-[#0B6B3A] focus-visible:ring-2 focus-visible:ring-[#0F9D58] focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
                Panduan tempel &amp; format kolom
              </summary>
              <div className="mt-2 space-y-2.5 rounded-lg border border-[#CEEAD6] bg-[#F1F8F4] p-3 text-xs leading-relaxed text-[#0B6B3A]">
                <p>
                  Data <strong className="font-semibold">10 kolom</strong> (dengan No, Ongkir &amp;
                  Total) langsung terisi; format lama{" "}
                  <strong className="font-semibold">9, 8, atau 7 kolom</strong> tetap didukung.
                </p>
                <div className="flex flex-wrap gap-1">
                  {PASTE_COLUMN_GUIDE.map((col) => (
                    <span
                      key={col}
                      className="inline-flex items-center rounded-md border border-[#CEEAD6] bg-white/70 px-1.5 py-0.5 text-[11px] font-medium text-[#0B6B3A]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
                <ul className="space-y-1">
                  <li>Tempelan parsial mengikuti sel aktif.</li>
                  <li>Baris header dilewati otomatis.</li>
                  <li>
                    Kolom No &amp; Total diabaikan; Total Harga (Rp) dihitung otomatis dari Qty ×
                    Harga Buku.
                  </li>
                </ul>
              </div>
            </details>
          </div>
        </div>

        <div className="max-h-[65vh] min-w-0 overflow-auto overscroll-contain">
          <table className="w-full min-w-[1345px] table-fixed border-separate border-spacing-0 text-sm">
            <caption className="sr-only">
              Grid input pesanan. Kolom A nomor baris, kolom B sampai I dapat diisi, kolom J total
              harga dihitung otomatis.
            </caption>
            <colgroup>
              <col style={{ width: "64px" }} />
              {EDITABLE_COLUMNS.map((col) => (
                <col key={col.key} style={{ width: col.width }} />
              ))}
              <col style={{ width: "150px" }} />
            </colgroup>
            <thead>
              <tr>
                <th
                  scope="col"
                  aria-hidden="true"
                  className="sticky left-0 top-0 z-50 h-5 border-b border-r border-[#F1E7E7] bg-[#FCFCFC] px-2 text-center text-[10px] font-semibold uppercase leading-none tracking-wide text-gray-500"
                >
                  A
                </th>
                {EDITABLE_COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-hidden="true"
                    className="sticky top-0 z-30 h-5 border-b border-r border-[#F1E7E7] bg-[#FCFCFC] px-2 text-center text-[10px] font-semibold uppercase leading-none tracking-wide text-gray-500"
                  >
                    {col.letter}
                  </th>
                ))}
                <th
                  scope="col"
                  aria-hidden="true"
                  className="sticky top-0 z-30 h-5 border-b border-[#F1E7E7] bg-[#FCFCFC] px-2 text-center text-[10px] font-semibold uppercase leading-none tracking-wide text-gray-500"
                >
                  J
                </th>
              </tr>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 top-5 z-40 h-9 border-b border-r border-[#CEEAD6] bg-[#F1F8F4] px-2 text-center text-xs font-semibold tracking-tight text-[#0B6B3A]"
                >
                  No
                </th>
                {EDITABLE_COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className="sticky top-5 z-20 h-9 whitespace-nowrap border-b border-r border-[#CEEAD6] bg-[#F1F8F4] px-2 text-center text-xs font-semibold tracking-tight text-[#0B6B3A]"
                  >
                    {col.label}
                  </th>
                ))}
                <th
                  scope="col"
                  className="sticky top-5 z-20 h-9 whitespace-nowrap border-b border-r border-[#CEEAD6] bg-[#F1F8F4] px-2 text-center text-xs font-semibold tracking-tight text-[#0B6B3A]"
                >
                  Total Harga (Rp)
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const rowNumber = rowIndex + 1;
                const rowErrors = errorsByRowKey.get(row.key) ?? [];
                const rowHasError = rowErrors.length > 0;
                const errorStripId = `sheet-row-${row.key}-errors`;
                const rowTotal = computeRowTotal(row.qty, row.price);

                return (
                  <Fragment key={row.key}>
                    <tr>
                      <th
                        scope="row"
                        className={cn(
                          "sticky left-0 z-10 h-9 border-b border-r border-[#EEF0F2] px-1 text-xs font-medium",
                          rowHasError ? "bg-red-50 text-red-700" : "bg-[#FAFAFA] text-gray-500"
                        )}
                      >
                        <div className="flex items-center justify-between gap-0.5">
                          <span className="w-4 text-center tabular-nums">{rowNumber}</span>
                          <button
                            type="button"
                            onClick={() => deleteRow(row.key)}
                            disabled={pending}
                            aria-label={`Hapus baris ${rowNumber}`}
                            title="Hapus baris"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F9D58] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                      {EDITABLE_COLUMNS.map((col) => {
                        const fieldErrors = rowErrors.filter((err) => err.field === col.key);
                        const hasError = fieldErrors.length > 0;
                        return (
                          <td
                            key={col.key}
                            className="h-9 border-b border-r border-[#EEF0F2] bg-white p-0 align-middle"
                          >
                            <SheetSuggestionInput
                              value={row[col.key]}
                              onChange={(value) => updateCell(row.key, col.key, value)}
                              onPaste={(e) => handleCellPaste(e, rowIndex, col.key)}
                              options={suggestions[col.key]}
                              emptyActions={emptyActionsByField[col.key]}
                              readOnly={pending}
                              maxLength={MAX_SHEET_TEXT}
                              inputMode={col.numeric ? "numeric" : undefined}
                              ariaLabel={`${col.label} baris ${rowNumber}`}
                              ariaInvalid={hasError || undefined}
                              ariaDescribedBy={hasError ? errorStripId : undefined}
                              title={
                                hasError
                                  ? fieldErrors.map((err) => err.message).join("; ")
                                  : undefined
                              }
                              numeric={col.numeric}
                              hasError={hasError}
                            />
                          </td>
                        );
                      })}
                      <td
                        className="h-9 border-b border-r border-[#EEF0F2] bg-[#FAFAFA] px-2 text-center align-middle text-sm tabular-nums text-gray-700"
                        title="Dihitung otomatis = Qty × Harga Buku; Ongkir dihitung per invoice saat pratinjau"
                      >
                        {rowTotal == null ? (
                          <span className="text-gray-500">—</span>
                        ) : (
                          <span className="inline-flex items-center justify-center gap-1 font-medium">
                            <span
                              className="text-[10px] font-normal text-gray-500"
                              aria-hidden="true"
                            >
                              =
                            </span>
                            {formatIDR(rowTotal)}
                          </span>
                        )}
                      </td>
                    </tr>
                    {rowHasError && (
                      <tr>
                        <td
                          colSpan={COLUMN_COUNT}
                          id={errorStripId}
                          className="border-b border-red-100 bg-red-50/70 px-3 py-1.5"
                        >
                          <ul className="space-y-0.5 text-xs text-red-700">
                            {rowErrors.map((err, index) => (
                              <li
                                key={`${err.field}-${index}`}
                                className="flex items-start gap-1.5"
                              >
                                <AlertCircle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{err.message}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-[#EADDDD] bg-white p-4 shadow-[0_1px_2px_rgba(60,40,40,0.04),0_12px_32px_-24px_rgba(60,40,40,0.35)] sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-gray-900 sm:text-base">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset",
                ready
                  ? "bg-[#E6F4EA] text-[#0F9D58] ring-[#CEEAD6]"
                  : hasErrors
                    ? "bg-red-50 text-red-500 ring-red-200"
                    : "bg-[#FCFBFB] text-gray-500 ring-[#F1E7E7]"
              )}
            >
              {hasErrors ? (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            Validasi &amp; Pratinjau Invoice
          </h3>
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
              filled.length === 0
                ? "border-[#F1E7E7] bg-[#FAFAFA] text-gray-600"
                : ready
                  ? "border-[#CEEAD6] bg-[#E6F4EA] text-[#0B6B3A]"
                  : "border-red-200 bg-red-50 text-red-700"
            )}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
            {filled.length === 0
              ? "Belum ada data"
              : ready
                ? `Valid · ${validation.groups.length} invoice`
                : `${displayErrors.length} kesalahan`}
          </span>
        </div>

        {displayErrors.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-xl border border-red-200 bg-red-50/70">
            <p className="flex items-center gap-2 border-b border-red-100 px-3 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {displayErrors.length} kesalahan — perbaiki sebelum insert
            </p>
            <ul className="max-h-48 space-y-1.5 overflow-y-auto p-3 text-xs text-red-700">
              {displayErrors.map((err, index) => (
                <li
                  key={`${err.field}-${err.rowNumber ?? "x"}-${index}`}
                  className="flex items-start gap-2"
                >
                  {err.rowNumber != null && (
                    <span className="shrink-0 rounded-md border border-red-200 bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-red-700">
                      Baris {err.rowNumber}
                    </span>
                  )}
                  <span className="min-w-0 break-words leading-relaxed">{err.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4">
          {validation.groups.length > 0 ? (
            <>
              <p className="text-xs text-muted-foreground">
                Dikelompokkan per pembeli + batch + ETA — {validation.groups.length} invoice akan
                dibuat.
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Invoice</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900">
                    {validation.groups.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Total</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900">
                    {formatIDR(groupTotals.total)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">DP</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900">
                    {formatIDR(groupTotals.dp)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Sisa</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900">
                    {formatIDR(groupTotals.remaining)}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {validation.groups.map((group) => (
                  <div
                    key={`${group.buyerId}-${group.batchId}-${group.eta}`}
                    className="rounded-xl border border-[#EADDDD] bg-[#FCFBFB] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className="truncate text-sm font-semibold text-gray-900"
                          title={group.buyerName}
                        >
                          {group.buyerName}
                        </p>
                        <p
                          className="mt-0.5 truncate text-xs text-muted-foreground"
                          title={`${group.batchName} · ${etaLabel(group.eta)}`}
                        >
                          {group.batchName} · ETA {etaLabel(group.eta)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-semibold text-[#0B6B3A]">
                        {group.items.length} item
                      </span>
                    </div>
                    {group.items.length > 0 && (
                      <ul className="mt-2.5 space-y-1 border-t border-[#F1E7E7] pt-2.5 text-xs">
                        {group.items.slice(0, 2).map((item) => (
                          <li
                            key={item.rowIndex}
                            className="flex items-baseline justify-between gap-2"
                          >
                            <span
                              className="min-w-0 truncate text-gray-700"
                              title={item.productTitle}
                            >
                              {item.productTitle}
                            </span>
                            <span className="shrink-0 font-medium tabular-nums text-gray-900">
                              ×{item.qty}
                            </span>
                          </li>
                        ))}
                        {group.items.length > 2 && (
                          <li className="text-[11px] font-medium text-[#0B6B3A]">
                            +{group.items.length - 2} lainnya
                          </li>
                        )}
                      </ul>
                    )}
                    <dl className="mt-2.5 space-y-1 border-t border-[#F1E7E7] pt-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Subtotal</dt>
                        <dd className="font-medium tabular-nums text-gray-900">
                          {formatIDR(group.subtotal)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Ongkir</dt>
                        <dd className="font-medium tabular-nums text-gray-900">
                          {formatIDR(group.shippingCost)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-[#F1E7E7] pt-1.5">
                        <dt className="font-semibold text-gray-900">Total</dt>
                        <dd className="font-bold tabular-nums text-gray-900">
                          {formatIDR(group.total)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">DP</dt>
                        <dd className="font-medium tabular-nums text-gray-900">
                          {formatIDR(group.dp)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Sisa</dt>
                        <dd className="font-semibold tabular-nums text-gray-900">
                          {formatIDR(group.remaining)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#EADDDD] bg-[#FCFBFB] px-4 py-8 text-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0F9D58] ring-1 ring-inset ring-[#CEEAD6]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                {filled.length === 0
                  ? "Belum ada baris terisi. Ketik langsung di grid atau tempel data dari Google Sheets."
                  : "Belum ada invoice yang bisa dipratinjau. Perbaiki kesalahan pada grid."}
              </p>
            </div>
          )}
        </div>

        {ready && (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-[#CEEAD6] bg-[#F1F8F4] px-3 py-2.5 text-xs leading-relaxed text-[#0B6B3A]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Siap di-insert. Qty 0 disimpan sebagai Out of Stock; DP dihitung otomatis (buku s.d.
              Rp30.000/buku, mainan 30%).
            </span>
          </p>
        )}
      </section>
    </div>
  );
}
