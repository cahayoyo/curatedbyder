"use client";

import { Fragment, useMemo, useRef, useState, useTransition, type ClipboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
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
  type SheetSuggestionOption,
} from "@/components/SheetSuggestionInput";
import { useSuccessModal } from "@/components/SuccessModal";
import { insertSheetBooks } from "@/server/actions/sheetBooks";
import {
  BOOK_SHEET_FIELDS,
  parseBookSheetFormats,
  planBookSheetPaste,
  validateSheetBookRows,
  type SheetBookEditableField as EditableField,
  type SheetBookFormat,
  type SheetBookRowError,
  type SheetBookRowInput,
  type SheetBookStatus,
} from "@/lib/sheetBooks";
import { parseTsv } from "@/lib/sheetOrders";
import { MAX_NAME, MAX_SHEET_ROWS, MAX_SHEET_TEXT } from "@/lib/limits";
import { FORMATS, FORMAT_BADGE } from "@/lib/orderOptions";
import { formatIDR, formatRp } from "@/lib/format";
import { capture } from "@/lib/posthog";
import { cn } from "@/lib/utils";

type RowState = Record<EditableField, string> & { key: number };

type ServerErrorEntry = {
  rowKey: number | null;
  rowNumber: number;
  field: SheetBookRowError["field"];
  message: string;
};

type DisplayError = {
  rowKey: number | null;
  rowNumber: number | null;
  field: SheetBookRowError["field"];
  message: string;
};

const INITIAL_ROWS = 10;

// Column order must match BOOK_SHEET_FIELDS so paste offsets line up.
const EDITABLE_COLUMNS: ReadonlyArray<{
  key: EditableField;
  letter: string;
  label: string;
  width: string;
  numeric?: boolean;
}> = [
  { key: "title", letter: "B", label: "Judul Buku", width: "340px" },
  { key: "format", letter: "C", label: "Format", width: "280px" },
  { key: "price", letter: "D", label: "Harga (Rp)", width: "160px", numeric: true },
  { key: "stock", letter: "E", label: "Stok", width: "110px", numeric: true },
  { key: "status", letter: "F", label: "Status", width: "160px" },
];

const COLUMN_COUNT = EDITABLE_COLUMNS.length + 1;

const SUGGESTIONS_BY_FIELD: Partial<Record<EditableField, SheetSuggestionOption[]>> = {
  status: [
    { key: "READY_STOCK", value: "Ready Stok", hint: "READY_STOCK", tone: "green" },
    { key: "PRE_ORDER", value: "Pre Order", hint: "PRE_ORDER", tone: "amber" },
  ],
};

function priceDisplay(value: string): string {
  const formatted = formatRp(value);
  return formatted ? `Rp ${formatted}` : "";
}

let nextRowKey = 0;

function makeRow(): RowState {
  nextRowKey += 1;
  return {
    key: nextRowKey,
    title: "",
    format: "",
    price: "",
    stock: "",
    status: "",
  };
}

function makeBlankRows(count = INITIAL_ROWS): RowState[] {
  return Array.from({ length: count }, () => makeRow());
}

function isBlankRow(row: RowState): boolean {
  return EDITABLE_COLUMNS.every((col) => row[col.key].trim() === "");
}

function statusMeta(status: SheetBookStatus | null) {
  if (status === "READY_STOCK") {
    return { label: "Ready Stok", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  }
  if (status === "PRE_ORDER") {
    return { label: "Pre Order", cls: "border-amber-200 bg-amber-50 text-amber-700" };
  }
  return { label: "—", cls: "border-gray-200 bg-gray-50 text-gray-600" };
}

const CARD_SHADOW =
  "shadow-[0_1px_2px_rgba(60,40,40,0.04),0_12px_32px_-24px_rgba(60,40,40,0.35)]";

export function BookSheet({ existingTitles }: { existingTitles: string[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { success, error } = useSuccessModal();
  const [rows, setRows] = useState<RowState[]>(() => makeBlankRows());
  const [serverErrors, setServerErrors] = useState<ServerErrorEntry[] | null>(null);
  const insertInFlightRef = useRef(false);

  const filled = useMemo(() => {
    const out: { key: number; rowNumber: number; input: SheetBookRowInput }[] = [];
    rows.forEach((row, index) => {
      if (isBlankRow(row)) return;
      out.push({
        key: row.key,
        rowNumber: index + 1,
        input: {
          title: row.title,
          format: row.format,
          price: row.price,
          stock: row.stock,
          status: row.status,
        },
      });
    });
    return out;
  }, [rows]);

  const validation = useMemo(
    () => validateSheetBookRows(filled.map((f) => f.input), existingTitles),
    [filled, existingTitles]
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

  const validPreviews = useMemo(
    () => validation.rows.filter((row) => row.errors.length === 0),
    [validation.rows]
  );

  const ready = filled.length > 0 && validation.valid && displayErrors.length === 0;

  function updateCell(key: number, field: EditableField, value: string) {
    if (pending) return;
    setServerErrors(null);
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }

  function toggleFormat(key: number, value: SheetBookFormat) {
    if (pending) return;
    setServerErrors(null);
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const current = parseBookSheetFormats(row.format);
        const next = current.includes(value)
          ? current.filter((format) => format !== value)
          : [...current, value];
        const ordered = FORMATS.map((format) => format.value).filter((format) =>
          next.includes(format as SheetBookFormat)
        );
        return { ...row, format: ordered.join(", ") };
      })
    );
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
    if (pending) return;
    setServerErrors(null);
    setRows(makeBlankRows());
  }

  function applyPaste(startRowIndex: number, startColIndex: number, parsedRows: string[][]) {
    if (pending) return;
    const plan = planBookSheetPaste(parsedRows, startColIndex);
    if (!plan) return;
    if (startRowIndex + plan.rowCount > MAX_SHEET_ROWS) {
      error(`Maksimal ${MAX_SHEET_ROWS} baris data. Tempelan melebihi batas.`, {
        title: "Batas baris tercapai",
      });
      return;
    }

    capture("sheet_paste_applied", { sheet: "books", rows: plan.rowCount });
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
    const startColIndex = BOOK_SHEET_FIELDS.indexOf(field);
    if (startColIndex < 0) return;
    e.preventDefault();
    const parsedRows = text ? parseTsv(text) : [];
    applyPaste(rowIndex, startColIndex, parsedRows.length > 0 ? parsedRows : [[""]]);
  }

  function handleFormatCellPaste(e: ClipboardEvent<HTMLDivElement>, rowIndex: number) {
    if (pending) {
      e.preventDefault();
      return;
    }
    const text = e.clipboardData.getData("text/plain");
    const hasPlainText = Array.from(e.clipboardData.types ?? []).includes("text/plain");
    if (!text && !hasPlainText) return;
    e.preventDefault();
    const parsedRows = text ? parseTsv(text) : [];
    applyPaste(
      rowIndex,
      BOOK_SHEET_FIELDS.indexOf("format"),
      parsedRows.length > 0 ? parsedRows : [[""]]
    );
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
        sheet: "books",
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
        const res = await insertSheetBooks(submitted.map((f) => f.input));
        if (!res.ok) {
          capture("sheet_insert_failed", {
            sheet: "books",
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
          sheet: "books",
          row_count: submitted.length,
          duration_ms: Date.now() - startedAt,
        });
        const titles = res.data.titles;
        const titleHint = titles.length
          ? `Judul: ${titles.slice(0, 3).join(", ")}${
              titles.length > 3 ? ` (+${titles.length - 3} lainnya)` : ""
            }`
          : undefined;
        success(`${res.data.bookCount} buku berhasil dibuat.`, {
          title: "Insert berhasil",
          hint: titleHint,
        });
        clearGrid();
        router.refresh();
      } catch (err) {
        capture("sheet_insert_failed", { sheet: "books", error_count: 1 });
        error(err instanceof Error ? err.message : "Gagal menyimpan buku");
      } finally {
        insertInFlightRef.current = false;
      }
    });
  }

  const statusLine =
    filled.length === 0
      ? "Belum ada baris terisi"
      : ready
        ? `${filled.length} baris · ${validation.summary.bookCount} buku siap dibuat`
        : `${filled.length} baris · ${displayErrors.length} kesalahan`;

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "min-w-0 overflow-hidden rounded-2xl border border-[#EADDDD] bg-white",
          CARD_SHADOW
        )}
      >
        <div className="flex flex-col gap-3 border-b border-[#F1E7E7] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#0F9D58] ring-1 ring-inset ring-[#CEEAD6]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-gray-900">Buku Baru</h3>
              <p className="text-xs text-muted-foreground">{statusLine}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addRow}
              disabled={pending}
              className="h-9 border-[#EADDDD] bg-white text-xs font-medium text-gray-700 shadow-sm hover:bg-[#F3F8F5] hover:text-[#0B6B3A]"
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
              className="h-9 border-[#EADDDD] bg-white text-xs font-medium text-gray-700 shadow-sm hover:bg-red-50 hover:text-red-700"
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

        <div className="border-b border-[#F1E7E7] bg-[#FBF9F9] px-4 py-3 sm:px-5">
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F9D58]" aria-hidden="true" />
            <span>Klik sel lalu tempel (Ctrl+V) dari Google Sheets atau Excel.</span>
          </p>
          <details className="group mt-2">
            <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1.5 rounded-md py-1.5 text-xs font-semibold text-[#0B6B3A] transition-colors hover:text-[#0B6B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F9D58] focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
              <ChevronDown
                className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
              Panduan tempel &amp; format kolom
            </summary>
            <div className="mt-2 rounded-xl border border-[#CEEAD6] bg-white p-3 text-xs leading-relaxed text-gray-600">
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Lima kolom: Judul, Format, Harga, Stok, Status. Kolom No di depan opsional.
                </li>
                <li>
                  Baris header (mis. &ldquo;Judul Buku&rdquo;, &ldquo;Harga&rdquo;,
                  &ldquo;Stok&rdquo;) otomatis dikenali dan dilewati.
                </li>
                <li>
                  Tempelan penuh mulai dari kolom Judul; tempelan parsial mengikuti sel yang aktif.
                </li>
                <li>Stok kosong dianggap 0; Status kosong dianggap Ready Stok.</li>
                <li>
                  Format bisa dipilih lebih dari satu lewat checkbox: HC, PB, BB, SET, SB. Harga
                  memakai format Rp (contoh: Rp 50.000).
                </li>
                <li>Judul duplikat (dengan buku yang sudah ada atau di dalam grid) ditolak.</li>
                <li>
                  Gambar sampul dan harga per batch dapat ditambahkan lewat Edit Buku setelah
                  insert.
                </li>
              </ul>
            </div>
          </details>
        </div>

        <div className="max-h-[65vh] min-w-0 overflow-auto overscroll-contain">
          <table className="w-full min-w-[1114px] table-fixed border-separate border-spacing-0 text-sm">
            <caption className="sr-only">
              Grid input buku. Kolom A nomor baris, kolom B sampai F dapat diisi: judul, format,
              harga, stok, dan status.
            </caption>
            <colgroup>
              <col style={{ width: "64px" }} />
              {EDITABLE_COLUMNS.map((col) => (
                <col key={col.key} style={{ width: col.width }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th
                  scope="col"
                  aria-hidden="true"
                  className="sticky left-0 top-0 z-50 h-5 border-b border-r border-[#F1E7E7] bg-[#FCFCFC] px-2 text-center text-[10px] font-medium text-gray-500"
                >
                  A
                </th>
                {EDITABLE_COLUMNS.map((col, index) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-hidden="true"
                    className={cn(
                      "sticky top-0 z-30 h-5 border-b bg-[#FCFCFC] px-2 text-center text-[10px] font-medium text-gray-500",
                      index === EDITABLE_COLUMNS.length - 1
                        ? "border-[#F1E7E7]"
                        : "border-r border-[#F1E7E7]"
                    )}
                  >
                    {col.letter}
                  </th>
                ))}
              </tr>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 top-5 z-40 h-9 border-b border-r border-[#CEEAD6] bg-[#F1F8F4] px-2 text-center text-xs font-semibold text-[#0B6B3A]"
                >
                  No
                </th>
                {EDITABLE_COLUMNS.map((col, index) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      "sticky top-5 z-20 h-9 whitespace-nowrap border-b bg-[#F1F8F4] px-2 text-center text-xs font-semibold text-[#0B6B3A]",
                      index === EDITABLE_COLUMNS.length - 1
                        ? "border-[#CEEAD6]"
                        : "border-r border-[#CEEAD6]"
                    )}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const rowNumber = rowIndex + 1;
                const rowErrors = errorsByRowKey.get(row.key) ?? [];
                const rowHasError = rowErrors.length > 0;
                const errorStripId = `book-sheet-row-${row.key}-errors`;
                const selectedFormats = parseBookSheetFormats(row.format);

                return (
                  <Fragment key={row.key}>
                    <tr>
                      <th
                        scope="row"
                        className={cn(
                          "sticky left-0 z-10 h-9 border-b border-r border-[#F1E7E7] px-1 text-xs font-medium",
                          rowHasError ? "bg-red-50 text-red-700" : "bg-[#FCFCFC] text-gray-500"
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
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F9D58] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                      {EDITABLE_COLUMNS.map((col, colIndex) => {
                        const fieldErrors = rowErrors.filter((err) => err.field === col.key);
                        const hasError = fieldErrors.length > 0;
                        return (
                          <td
                            key={col.key}
                            className={cn(
                              "h-9 border-b bg-white p-0 align-middle",
                              colIndex === EDITABLE_COLUMNS.length - 1
                                ? "border-[#EEF0F2]"
                                : "border-r border-[#EEF0F2]"
                            )}
                          >
                            {col.key === "format" ? (
                              <div
                                tabIndex={0}
                                onPaste={(e) => handleFormatCellPaste(e, rowIndex)}
                                title={
                                  hasError
                                    ? fieldErrors.map((err) => err.message).join("; ")
                                    : undefined
                                }
                                aria-describedby={hasError ? errorStripId : undefined}
                                className={cn(
                                  "flex h-9 w-full items-center overflow-hidden px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B8043]",
                                  hasError &&
                                    "bg-red-50 ring-1 ring-inset ring-red-400 focus-visible:ring-red-500"
                                )}
                              >
                                <div
                                  role="group"
                                  aria-label={`Format baris ${rowNumber}`}
                                  className="flex w-full items-center justify-center gap-1"
                                >
                                  {FORMATS.map((format) => {
                                    const checked = selectedFormats.includes(format.value);
                                    return (
                                      <label
                                        key={format.value}
                                        className={cn(
                                          "inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold transition-colors",
                                          checked
                                            ? "border-[#0B8043] bg-[#F1F8F4] text-[#0B6B3A]"
                                            : "border-[#EADDDD] bg-white text-gray-600 hover:bg-[#FBF9F9]",
                                          pending && "cursor-not-allowed opacity-60"
                                        )}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          disabled={pending}
                                          onChange={() => toggleFormat(row.key, format.value)}
                                          aria-label={`Format ${format.value} baris ${rowNumber}`}
                                          className="h-3 w-3 accent-[#0B8043]"
                                        />
                                        {format.label}
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : (
                              <SheetSuggestionInput
                                value={
                                  col.key === "price" ? priceDisplay(row.price) : row[col.key]
                                }
                                onChange={(value) =>
                                  updateCell(
                                    row.key,
                                    col.key,
                                    col.key === "price" ? value.replace(/\D/g, "") : value
                                  )
                                }
                                onPaste={(e) => handleCellPaste(e, rowIndex, col.key)}
                                options={SUGGESTIONS_BY_FIELD[col.key]}
                                readOnly={pending}
                                maxLength={col.key === "title" ? MAX_NAME : MAX_SHEET_TEXT}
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
                            )}
                          </td>
                        );
                      })}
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
      </div>

      <div className={cn("rounded-2xl border border-[#EADDDD] bg-white p-4 sm:p-5", CARD_SHADOW)}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                ready
                  ? "bg-[#E6F4EA] text-[#0F9D58]"
                  : filled.length > 0
                    ? "bg-red-50 text-red-600"
                    : "bg-[#FCFBFB] text-gray-500 ring-1 ring-inset ring-[#F1E7E7]"
              )}
              aria-hidden="true"
            >
              {filled.length > 0 && !ready ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </span>
            Validasi &amp; Pratinjau Buku
          </h3>
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
              filled.length === 0
                ? "border-gray-200 bg-gray-50 text-gray-600"
                : ready
                  ? "border-[#CEEAD6] bg-[#F1F8F4] text-[#0B6B3A]"
                  : "border-red-200 bg-red-50 text-red-700"
            )}
          >
            {filled.length === 0
              ? "Belum ada data"
              : ready
                ? `Valid · ${validation.summary.bookCount} buku`
                : `${displayErrors.length} kesalahan`}
          </span>
        </div>

        {displayErrors.length > 0 && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50/70 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {displayErrors.length} kesalahan — perbaiki sebelum insert
            </p>
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto overscroll-contain pr-1 text-xs text-red-700">
              {displayErrors.map((err, index) => (
                <li
                  key={`${err.field}-${err.rowNumber ?? "x"}-${index}`}
                  className="flex items-start gap-1.5"
                >
                  {err.rowNumber != null && (
                    <span className="shrink-0 rounded border border-red-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                      Baris {err.rowNumber}
                    </span>
                  )}
                  <span className="min-w-0 break-words pt-0.5">{err.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3">
          {filled.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#EADDDD] bg-[#FCFBFB] px-4 py-8 text-center">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E6F4EA] text-[#0F9D58] ring-1 ring-inset ring-[#CEEAD6]"
                aria-hidden="true"
              >
                <BookOpen className="h-5 w-5" />
              </span>
              <p className="max-w-md text-xs text-muted-foreground">
                Belum ada baris terisi. Ketik langsung di grid atau tempel data dari Google Sheets.
              </p>
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">Buku siap</dt>
                  <dd className="mt-0.5 text-base font-bold tabular-nums text-gray-900">
                    {validation.summary.bookCount}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">Total stok</dt>
                  <dd className="mt-0.5 text-base font-bold tabular-nums text-gray-900">
                    {validation.summary.totalStock}
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl border border-[#F1E7E7] bg-[#FCFBFB] px-3 py-2.5 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">Nilai stok</dt>
                  <dd className="mt-0.5 break-words text-base font-bold tabular-nums text-gray-900">
                    {formatIDR(validation.summary.totalValue)}
                  </dd>
                </div>
              </dl>

              <div className="mt-3">
                {validPreviews.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {validPreviews.map((preview) => {
                      const status = statusMeta(preview.status);
                      return (
                        <article
                          key={preview.rowIndex}
                          className="rounded-xl border border-[#EADDDD] bg-[#FCFBFB] p-3.5"
                        >
                          <h4
                            className="truncate text-sm font-semibold text-gray-900"
                            title={preview.title ?? undefined}
                          >
                            {preview.title ?? "—"}
                          </h4>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {preview.formats.length > 0 ? (
                              preview.formats.map((format) => (
                                <span
                                  key={format}
                                  className={cn(
                                    "rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                                    FORMAT_BADGE[format] ??
                                      "border-gray-200 bg-gray-50 text-gray-600"
                                  )}
                                >
                                  {format}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#F1E7E7] pt-2.5 text-xs">
                            <div>
                              <dt className="text-muted-foreground">Harga</dt>
                              <dd className="font-semibold tabular-nums text-gray-900">
                                {formatIDR(preview.price)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-muted-foreground">Stok</dt>
                              <dd className="font-semibold tabular-nums text-gray-900">
                                {preview.stock ?? "—"}
                              </dd>
                            </div>
                            <div className="col-span-2">
                              <dt className="text-muted-foreground">Status</dt>
                              <dd className="mt-0.5">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                    status.cls
                                  )}
                                >
                                  {status.label}
                                </span>
                              </dd>
                            </div>
                          </dl>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#EADDDD] bg-[#FCFBFB] p-3 text-xs text-muted-foreground">
                    Belum ada buku yang bisa dipratinjau. Perbaiki kesalahan pada grid.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {ready && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-[#CEEAD6] bg-[#F1F8F4] p-2.5 text-xs text-[#0B6B3A]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Siap di-insert. Semua buku valid akan dibuat sekaligus. Gambar sampul dan harga per
              batch bisa ditambahkan lewat menu Edit setelah buku tersimpan.
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
