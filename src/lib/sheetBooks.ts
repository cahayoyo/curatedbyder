// Pure paste parsing and validation for the admin "Sheets Buku" bulk book entry.
// Client-safe: no server-only imports.

import { MAX_MONEY, MAX_NAME, MAX_SHEET_TEXT, MAX_STOCK } from "@/lib/limits";

export const BOOK_SHEET_FIELDS = [
  "title",
  "format",
  "price",
  "stock",
  "status",
] as const;

export type SheetBookEditableField = (typeof BOOK_SHEET_FIELDS)[number];
export type SheetBookFormat = "HC" | "PB" | "BB" | "SET" | "SB";
export type SheetBookStatus = "READY_STOCK" | "PRE_ORDER";

export type SheetBookRowInput = {
  title: string;
  format?: string;
  price: string | number;
  stock?: string | number;
  status?: string;
};

export type SheetBookRowPreview = {
  rowIndex: number;
  title: string | null;
  formats: SheetBookFormat[];
  price: number | null;
  stock: number | null;
  status: SheetBookStatus | null;
  errors: string[];
};

export type SheetBookRowError = {
  rowIndex: number;
  field: SheetBookEditableField | "row";
  message: string;
};

export type SheetBookValidationResult = {
  rows: SheetBookRowPreview[];
  errors: SheetBookRowError[];
  valid: boolean;
  summary: { bookCount: number; totalStock: number; totalValue: number };
};

export type SheetBookInsertResult =
  | { ok: true; data: { bookCount: number; totalStock: number; titles: string[] } }
  | { ok: false; error: string; errors?: SheetBookRowError[] };

const FORMAT_ORDER: readonly SheetBookFormat[] = ["HC", "PB", "BB", "SET", "SB"];

const FORMAT_ALIASES: Record<string, SheetBookFormat> = {
  hc: "HC",
  hardcover: "HC",
  pb: "PB",
  paperback: "PB",
  bb: "BB",
  bigbook: "BB",
  set: "SET",
  boxset: "SET",
  box: "SET",
  sb: "SB",
  softbook: "SB",
  softcover: "SB",
};

const FORMAT_PHRASES: Record<string, SheetBookFormat> = {
  "hard cover": "HC",
  "paper back": "PB",
  "big book": "BB",
  "box set": "SET",
  "soft book": "SB",
  "soft cover": "SB",
};

const READY_STOCK_ALIASES = new Set(["readystock", "readystok", "ready"]);
const PRE_ORDER_ALIASES = new Set(["preorder", "po"]);

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const norm = (v: unknown) => clean(v).toLowerCase();

function parsePrice(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= 0 && raw <= MAX_MONEY ? raw : null;
  }
  let s = String(raw ?? "").trim();
  if (!s) return null;
  s = s.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  let digits: string;
  if (/^\d+$/.test(s)) digits = s;
  else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) digits = s.replace(/[.,]/g, "");
  else return null;
  const n = Number(digits);
  if (!Number.isInteger(n) || n < 0 || n > MAX_MONEY) return null;
  return n;
}

function parseStock(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= 0 && raw <= MAX_STOCK ? raw : null;
  }
  const s = String(raw ?? "").trim().replace(/\s+/g, "");
  if (!s) return null;
  let digits: string;
  if (/^\d+$/.test(s)) digits = s;
  else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) digits = s.replace(/[.,]/g, "");
  else return null;
  const n = Number(digits);
  if (!Number.isInteger(n) || n < 0 || n > MAX_STOCK) return null;
  return n;
}

function parseStatus(raw: unknown): SheetBookStatus | null {
  const key = clean(raw).toLowerCase().replace(/[\s_-]+/g, "");
  if (READY_STOCK_ALIASES.has(key)) return "READY_STOCK";
  if (PRE_ORDER_ALIASES.has(key)) return "PRE_ORDER";
  return null;
}

function parseFormats(raw: string): { formats: SheetBookFormat[]; unknown: string[] } {
  const normalized = raw.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const words = normalized ? normalized.split(" ") : [];
  const found = new Set<SheetBookFormat>();
  const unknown: string[] = [];

  for (let i = 0; i < words.length; ) {
    const pair = i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : "";
    const phrase = pair ? FORMAT_PHRASES[pair] : undefined;
    if (phrase) {
      found.add(phrase);
      i += 2;
      continue;
    }
    const single = FORMAT_ALIASES[words[i]];
    if (single) {
      found.add(single);
      i += 1;
      continue;
    }
    unknown.push(words[i]);
    i += 1;
  }

  return {
    formats: FORMAT_ORDER.filter((format) => found.has(format)),
    unknown,
  };
}

export function parseBookSheetFormats(raw: string): SheetBookFormat[] {
  return parseFormats(raw).formats;
}

export function validateSheetBookRows(
  rows: SheetBookRowInput[],
  existingTitles: string[]
): SheetBookValidationResult {
  const existing = new Set(existingTitles.map(norm).filter(Boolean));
  const titleCounts = new Map<string, number>();
  for (const row of rows) {
    const key = norm(row?.title);
    if (!key) continue;
    titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
  }

  const previews: SheetBookRowPreview[] = [];
  const errors: SheetBookRowError[] = [];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] ?? ({} as SheetBookRowInput);
    const rowErrors: string[] = [];
    const addError = (field: SheetBookRowError["field"], message: string) => {
      rowErrors.push(message);
      errors.push({ rowIndex, field, message });
    };

    const titleRaw = clean(row.title);
    if (!titleRaw) {
      addError("title", "Judul buku wajib diisi");
    } else {
      if (titleRaw.length > MAX_NAME) {
        addError("title", `Judul maksimal ${MAX_NAME} karakter`);
      }
      const key = norm(titleRaw);
      if (existing.has(key)) {
        addError("title", `Judul buku "${titleRaw}" sudah ada`);
      }
      if ((titleCounts.get(key) ?? 0) > 1) {
        addError("title", `Judul "${titleRaw}" duplikat di dalam data`);
      }
    }

    const formatRaw = clean(row.format);
    let formats: SheetBookFormat[] = [];
    if (formatRaw.length > MAX_SHEET_TEXT) {
      addError("format", `Format maksimal ${MAX_SHEET_TEXT} karakter`);
    }
    if (formatRaw) {
      const parsed = parseFormats(formatRaw);
      formats = parsed.formats;
      if (parsed.unknown.length > 0 || parsed.formats.length === 0) {
        addError(
          "format",
          `Format "${formatRaw}" tidak dikenali. Gunakan: ${FORMAT_ORDER.join(", ")}`
        );
      }
    }

    const priceBlank = String(row.price ?? "").trim() === "";
    const price = parsePrice(row.price);
    if (priceBlank) addError("price", "Harga wajib diisi");
    else if (price === null) addError("price", `Harga "${clean(row.price)}" tidak valid`);

    const stockBlank =
      row.stock == null || (typeof row.stock === "string" && row.stock.trim() === "");
    const stock: number | null = stockBlank ? 0 : parseStock(row.stock);
    if (!stockBlank && stock === null) {
      addError("stock", `Stok "${clean(row.stock)}" tidak valid`);
    }

    const statusBlank = String(row.status ?? "").trim() === "";
    const status: SheetBookStatus | null = statusBlank
      ? "READY_STOCK"
      : parseStatus(row.status);
    if (!statusBlank && status === null) {
      addError(
        "status",
        `Status "${clean(row.status)}" tidak dikenali. Gunakan: READY_STOCK atau PRE_ORDER`
      );
    }

    previews.push({
      rowIndex,
      title: titleRaw || null,
      formats,
      price,
      stock,
      status,
      errors: rowErrors,
    });
  }

  const summary = previews.reduce(
    (acc, row) => {
      if (row.errors.length > 0) return acc;
      const price = row.price ?? 0;
      const stock = row.stock ?? 0;
      acc.bookCount += 1;
      acc.totalStock += stock;
      acc.totalValue = Math.min(Number.MAX_SAFE_INTEGER, acc.totalValue + price * stock);
      return acc;
    },
    { bookCount: 0, totalStock: 0, totalValue: 0 }
  );

  return {
    rows: previews,
    errors,
    valid: rows.length > 0 && errors.length === 0,
    summary,
  };
}

// ---- Clipboard/TSV paste parsing ----

export type SheetBookPasteUpdate = {
  rowOffset: number;
  field: SheetBookEditableField;
  value: string;
};

export type SheetBookPastePlan = {
  rowCount: number;
  updates: SheetBookPasteUpdate[];
};

type HeaderField = SheetBookEditableField | "no";
type PasteLayout = Partial<Record<SheetBookEditableField, number>>;
type FullPasteLayout = Record<SheetBookEditableField, number>;

const LAYOUT_FIELDS_ONLY: FullPasteLayout = {
  title: 0,
  format: 1,
  price: 2,
  stock: 3,
  status: 4,
};

const LAYOUT_NO_FIELDS: FullPasteLayout = {
  title: 1,
  format: 2,
  price: 3,
  stock: 4,
  status: 5,
};

const SINGLE_CELL_HEADER_FIELDS: Record<string, HeaderField> = {
  no: "no",
  nomor: "no",
  "#": "no",
  "judul buku": "title",
  judul: "title",
  title: "title",
  "nama buku": "title",
  buku: "title",
  produk: "title",
  format: "format",
  "format buku": "format",
  harga: "price",
  "harga (rp)": "price",
  "harga buku": "price",
  "harga buku (rp)": "price",
  "harga satuan": "price",
  "harga jual": "price",
  price: "price",
  stok: "stock",
  stock: "stock",
  "stok buku": "stock",
  "stok saat ini": "stock",
  "jumlah stok": "stock",
  status: "status",
  "status stok": "status",
  "status buku": "status",
};

function normalizeHeaderLabel(cell: string): string {
  return cell
    .trim()
    .toLowerCase()
    .replace(/[&/+\-_]/g, " ")
    .replace(/\s*\(\s*/g, " (")
    .replace(/\s*\)/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

const HEADER_LABELS: Record<string, HeaderField> = Object.fromEntries(
  Object.entries(SINGLE_CELL_HEADER_FIELDS).map(([label, field]) => [
    normalizeHeaderLabel(label),
    field,
  ])
);

function headerField(cell: string): HeaderField | null {
  const s = normalizeHeaderLabel(cell).replace(/[.:]+$/, "").trim();
  if (!s) return null;
  const direct = HEADER_LABELS[s];
  if (direct) return direct;
  const withoutUnit = s.replace(/\s*\([^()\d]+\)$/, "").trim();
  return withoutUnit !== s ? HEADER_LABELS[withoutUnit] ?? null : null;
}

function readHeaderRow(cells: string[]) {
  const fields: PasteLayout = {};
  let hits = 0;
  let nonEmpty = 0;
  cells.forEach((raw, idx) => {
    if (raw.trim() !== "") nonEmpty += 1;
    const field = headerField(raw);
    if (!field) return;
    hits += 1;
    if (field !== "no" && fields[field] == null) fields[field] = idx;
  });
  return { fields, hits, nonEmpty };
}

function hasMappedHeaderFields(fields: PasteLayout): boolean {
  return Object.keys(fields).length > 0;
}

function isBlankCells(row: string[]): boolean {
  return row.every((cell) => cell.trim() === "");
}

function trimBlankEdgeRows(rows: string[][]): string[][] {
  let start = 0;
  let end = rows.length;
  while (start < end && isBlankCells(rows[start])) start += 1;
  while (end > start && isBlankCells(rows[end - 1])) end -= 1;
  return rows.slice(start, end);
}

function headerlessRowInput(cells: string[], layout: FullPasteLayout): SheetBookRowInput {
  const cellAt = (field: SheetBookEditableField) => clean(cells[layout[field]]);
  return {
    title: cellAt("title"),
    format: cellAt("format"),
    price: cellAt("price"),
    stock: cellAt("stock"),
    status: cellAt("status"),
  };
}

function resolveHeaderlessLayout(dataRows: string[][]): FullPasteLayout | null {
  const width = dataRows.reduce((max, row) => Math.max(max, row.length), 0);
  // Extra trailing columns beyond each layout are ignored, so only the minimum
  // width gates each candidate layout.
  const fieldsLayout = width >= 5 ? LAYOUT_FIELDS_ONLY : null;
  const noLayout = width >= 6 ? LAYOUT_NO_FIELDS : null;
  if (!fieldsLayout) return noLayout;
  if (!noLayout) return fieldsLayout;

  const errorsFor = (layout: FullPasteLayout) =>
    validateSheetBookRows(
      dataRows.map((cells) => headerlessRowInput(cells, layout)),
      []
    ).errors.length;
  const fieldsErrors = errorsFor(fieldsLayout);
  const noErrors = errorsFor(noLayout);
  if (fieldsErrors !== noErrors) {
    return fieldsErrors < noErrors ? fieldsLayout : noLayout;
  }
  const firstCell = clean(dataRows[0]?.[0]);
  const looksLikeNo = firstCell === "" || /^\d+[.)]?$/.test(firstCell);
  const hasSixthColumn = dataRows.some((row) => clean(row[5]) !== "");
  return looksLikeNo && hasSixthColumn ? noLayout : fieldsLayout;
}

export function planBookSheetPaste(
  parsedRows: string[][],
  startColIndex: number
): SheetBookPastePlan | null {
  const matrix = trimBlankEdgeRows(parsedRows);
  const firstRow = matrix[0] ?? [];
  const headerInfo = readHeaderRow(firstRow);
  const singleCell =
    headerInfo.nonEmpty === 1 ? firstRow.find((cell) => cell.trim() !== "") : undefined;
  const singleCellField = singleCell != null ? headerField(singleCell) : null;
  // A single-cell header is only skipped when its label matches the destination
  // column, so a legitimate first value like "Info" at the title column is kept.
  const exactSingleHeader =
    headerInfo.hits === 1 &&
    headerInfo.nonEmpty === 1 &&
    singleCellField != null &&
    singleCellField === BOOK_SHEET_FIELDS[startColIndex];
  // Multi-cell headers allow one unrecognized cell, or unlimited extras when
  // title+price are both mapped. A single canonical header cell is skipped only
  // when data rows follow it.
  const fullHeaderRow =
    headerInfo.hits >= 2 &&
    (headerInfo.hits === headerInfo.nonEmpty ||
      headerInfo.hits >= headerInfo.nonEmpty - 1 ||
      (headerInfo.fields.title != null && headerInfo.fields.price != null));
  const isHeader = fullHeaderRow || (exactSingleHeader && matrix.length > 1);

  // Blank interior rows are skipped for full-row and header layouts.
  const dataRows = (isHeader ? matrix.slice(1) : matrix).filter(
    (row) => !isBlankCells(row)
  );
  const rawWidth = dataRows.reduce((max, row) => Math.max(max, row.length), 0);
  const fullRowAllowed = isHeader || startColIndex === 0 || rawWidth >= 5;

  let fullLayout: PasteLayout | null = null;
  if (fullRowAllowed && dataRows.length > 0) {
    fullLayout =
      isHeader && hasMappedHeaderFields(headerInfo.fields)
        ? headerInfo.fields
        : resolveHeaderlessLayout(dataRows);
  }

  const updates: SheetBookPasteUpdate[] = [];
  let rowCount = dataRows.length;

  if (fullLayout) {
    dataRows.forEach((cells, rowOffset) => {
      for (const field of BOOK_SHEET_FIELDS) {
        const idx = fullLayout[field];
        if (idx == null) continue;
        updates.push({
          rowOffset,
          field,
          value: clean(cells[idx]).slice(0, MAX_SHEET_TEXT),
        });
      }
    });
  } else {
    // Anchored partial-column paste keeps blank rows/cells as empty updates so
    // copied blank cells clear stale target values. An empty paste (single
    // blank cell) still maps to the focused cell.
    const source = parsedRows.length === 0 ? [[""]] : parsedRows;
    const anchoredRows = isHeader
      ? source.slice(source.findIndex((row) => !isBlankCells(row)) + 1)
      : source;
    rowCount = anchoredRows.length;
    anchoredRows.forEach((rawRow, rowOffset) => {
      const cells = rawRow.length > 0 ? rawRow : [""];
      cells.forEach((raw, c) => {
        const field = BOOK_SHEET_FIELDS[startColIndex + c];
        if (!field) return;
        updates.push({
          rowOffset,
          field,
          value: clean(raw).slice(0, MAX_SHEET_TEXT),
        });
      });
    });
  }

  if (updates.length === 0) return null;
  return { rowCount, updates };
}
