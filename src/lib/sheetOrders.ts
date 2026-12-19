// Pure paste parsing, validation, and grouping for the admin "Sheets Pesanan" order entry.
// Client-safe: no server-only imports.

import { MAX_SHEET_TEXT } from "@/lib/limits";

export type SheetRowInput = {
  batch: string;
  eta: string;
  buyer: string;
  title: string;
  format: string;
  qty: string | number;
  price: string | number;
};

export type SheetCatalogSnapshot = {
  buyers: { id: string; name: string }[];
  books: { id: string; title: string; stock: number }[];
  toys: { id: string; title: string; stock: number }[];
  batches: { id: string; name: string }[];
};

export type SheetRowError = {
  rowIndex: number;
  field: "batch" | "eta" | "buyer" | "title" | "format" | "qty" | "price" | "stock" | "row";
  message: string;
};

export type SheetRowPreview = {
  rowIndex: number;
  kind: "book" | "toy" | null;
  bookId: string | null;
  toyId: string | null;
  productTitle: string | null;
  buyerId: string | null;
  buyerName: string | null;
  batchId: string | null;
  batchName: string | null;
  eta: string | null;
  qty: number | null;
  unitPrice: number | null;
  subtotal: number | null;
  dp: number | null;
  errors: string[];
};

export type SheetOrderGroup = {
  buyerId: string;
  buyerName: string;
  batchId: string;
  batchName: string;
  eta: string;
  items: Array<{
    rowIndex: number;
    kind: "book" | "toy";
    productId: string;
    productTitle: string;
    qty: number;
    unitPrice: number;
    subtotal: number;
    dp: number;
  }>;
  total: number;
  dp: number;
  remaining: number;
};

export type SheetValidationResult = {
  rows: SheetRowPreview[];
  groups: SheetOrderGroup[];
  errors: SheetRowError[];
  valid: boolean;
};

export type SheetInsertResult =
  | {
      ok: true;
      data: {
        orderCount: number;
        itemCount: number;
        orders: Array<{
          invoiceNumber: string;
          buyerName: string;
          batchName: string;
          eta: string;
          itemCount: number;
          total: number;
          dp: number;
        }>;
      };
    }
  | { ok: false; error: string; errors?: SheetRowError[] };

// Keep in sync with MAX_QTY / MAX_MONEY in src/lib/limits.ts and Postgres Int32.
const MAX_QTY = 10_000;
const MAX_PRICE = 1_000_000_000;
const MAX_INT = 2_147_483_647;

const LENGTH_CHECKED_FIELDS: Array<[keyof SheetRowInput, string]> = [
  ["batch", "Batch"],
  ["eta", "ETA"],
  ["buyer", "Nama pembeli"],
  ["title", "Judul buku/mainan"],
  ["format", "Format buku"],
  ["qty", "Qty"],
  ["price", "Harga"],
];

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const norm = (v: unknown) => clean(v).toLowerCase();

const ETA_ALIASES: Record<string, string> = {
  jan: "JAN", january: "JAN", januari: "JAN",
  feb: "FEB", february: "FEB", februari: "FEB", pebruari: "FEB", peb: "FEB",
  mar: "MAR", march: "MAR", maret: "MAR",
  apr: "APR", april: "APR",
  may: "MAY", mei: "MAY",
  jun: "JUN", june: "JUN", juni: "JUN",
  jul: "JUL", july: "JUL", juli: "JUL",
  aug: "AUG", august: "AUG", agustus: "AUG", agu: "AUG", agt: "AUG", ags: "AUG",
  sep: "SEP", sept: "SEP", september: "SEP",
  oct: "OCT", october: "OCT", oktober: "OCT", okt: "OCT",
  nov: "NOV", november: "NOV", nopember: "NOV", nop: "NOV",
  dec: "DEC", december: "DEC", desember: "DEC", des: "DEC",
};

function parseEta(raw: unknown): string | null {
  const key = norm(raw).replace(/\./g, "");
  return ETA_ALIASES[key] ?? null;
}

function parseQty(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw < 0 || raw > MAX_QTY) return null;
    return raw;
  }
  const s = String(raw ?? "").trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0 || n > MAX_QTY) return null;
  return n;
}

function parsePrice(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw < 0 || raw > MAX_PRICE) return null;
    return raw;
  }
  let s = String(raw ?? "").trim();
  if (!s) return null;
  s = s.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  let digits: string;
  if (/^\d+$/.test(s)) digits = s;
  else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) digits = s.replace(/[.,]/g, "");
  else return null;
  const n = Number(digits);
  if (!Number.isInteger(n) || n < 0 || n > MAX_PRICE) return null;
  return n;
}

function lineDp(kind: "book" | "toy", subtotal: number, unitPrice: number, qty: number) {
  return kind === "book" ? Math.min(30_000, unitPrice) * qty : Math.round(subtotal * 0.3);
}

function indexBy<T>(items: T[], getName: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = norm(getName(item));
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return map;
}

type GroupAcc = {
  buyerId: string;
  buyerName: string;
  batchId: string;
  batchName: string;
  eta: string;
  items: SheetOrderGroup["items"];
  total: number;
  dpSum: number;
};

export function validateSheetRows(
  rows: SheetRowInput[],
  catalog: SheetCatalogSnapshot
): SheetValidationResult {
  const buyerIndex = indexBy(catalog.buyers, (b) => b.name);
  const batchIndex = indexBy(catalog.batches, (b) => b.name);
  const bookIndex = indexBy(catalog.books, (b) => b.title);
  const toyIndex = indexBy(catalog.toys, (t) => t.title);
  const bookStock = new Map(catalog.books.map((b) => [b.id, b.stock]));
  const toyStock = new Map(catalog.toys.map((t) => [t.id, t.stock]));

  const previews: SheetRowPreview[] = [];
  const errors: SheetRowError[] = [];
  const groupMap = new Map<string, GroupAcc>();

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] ?? ({} as SheetRowInput);
    const rowErrors: string[] = [];
    const addError = (field: SheetRowError["field"], message: string) => {
      rowErrors.push(message);
      errors.push({ rowIndex, field, message });
    };

    for (const [field, label] of LENGTH_CHECKED_FIELDS) {
      if (String(row[field] ?? "").length > MAX_SHEET_TEXT) {
        addError(field, `${label} maksimal ${MAX_SHEET_TEXT} karakter`);
      }
    }

    const batchRaw = clean(row.batch);
    const batchMatches = batchRaw ? batchIndex.get(norm(batchRaw)) ?? [] : [];
    let batchId: string | null = null;
    let batchName: string | null = null;
    if (!batchRaw) addError("batch", "Batch wajib diisi");
    else if (batchMatches.length === 0) addError("batch", `Batch "${batchRaw}" tidak ditemukan`);
    else if (batchMatches.length > 1) addError("batch", `Batch "${batchRaw}" cocok dengan lebih dari satu data batch`);
    else {
      batchId = batchMatches[0].id;
      batchName = batchMatches[0].name;
    }

    const etaRaw = clean(row.eta);
    const eta = parseEta(row.eta);
    if (!etaRaw) addError("eta", "ETA wajib diisi");
    else if (!eta) addError("eta", `ETA "${etaRaw}" tidak dikenali`);

    const buyerRaw = clean(row.buyer);
    const buyerMatches = buyerRaw ? buyerIndex.get(norm(buyerRaw)) ?? [] : [];
    let buyerId: string | null = null;
    let buyerName: string | null = null;
    if (!buyerRaw) addError("buyer", "Nama pembeli wajib diisi");
    else if (buyerMatches.length === 0) addError("buyer", `Pembeli "${buyerRaw}" tidak ditemukan`);
    else if (buyerMatches.length > 1) addError("buyer", `Pembeli "${buyerRaw}" cocok dengan lebih dari satu data pembeli`);
    else {
      buyerId = buyerMatches[0].id;
      buyerName = buyerMatches[0].name;
    }

    const titleRaw = clean(row.title);
    const bookMatches = titleRaw ? bookIndex.get(norm(titleRaw)) ?? [] : [];
    const toyMatches = titleRaw ? toyIndex.get(norm(titleRaw)) ?? [] : [];
    let kind: "book" | "toy" | null = null;
    let bookId: string | null = null;
    let toyId: string | null = null;
    let productId: string | null = null;
    let productTitle: string | null = null;
    if (!titleRaw) addError("title", "Judul buku/mainan wajib diisi");
    else if (bookMatches.length + toyMatches.length === 0) addError("title", `Judul "${titleRaw}" tidak ditemukan`);
    else if (bookMatches.length > 0 && toyMatches.length > 0) addError("title", `Judul "${titleRaw}" cocok dengan buku dan mainan sekaligus`);
    else if (bookMatches.length > 1 || toyMatches.length > 1) addError("title", `Judul "${titleRaw}" cocok dengan lebih dari satu produk`);
    else if (bookMatches.length === 1) {
      const book = bookMatches[0];
      kind = "book";
      bookId = book.id;
      productId = book.id;
      productTitle = book.title;
    } else {
      const toy = toyMatches[0];
      kind = "toy";
      toyId = toy.id;
      productId = toy.id;
      productTitle = toy.title;
    }

    const qtyBlank = typeof row.qty === "string" ? row.qty.trim() === "" : row.qty == null;
    const qty = parseQty(row.qty);
    if (qtyBlank) addError("qty", "Qty wajib diisi");
    else if (qty === null) addError("qty", `Qty "${clean(row.qty)}" harus bilangan bulat 0–10000`);

    const priceBlank = String(row.price ?? "").trim() === "";
    const unitPrice = parsePrice(row.price);
    if (priceBlank) addError("price", "Harga wajib diisi");
    else if (unitPrice === null) addError("price", `Harga "${clean(row.price)}" tidak valid`);

    let subtotal: number | null = null;
    let dp: number | null = null;
    if (qty !== null && unitPrice !== null) {
      const lineTotal = qty * unitPrice;
      if (!Number.isSafeInteger(lineTotal) || lineTotal > MAX_INT) {
        addError("price", "Subtotal harga baris melebihi batas maksimum");
      } else {
        subtotal = lineTotal;
        if (kind) dp = lineDp(kind, lineTotal, unitPrice, qty);
      }
    }

    if (
      rowErrors.length === 0 &&
      kind &&
      productId &&
      productTitle &&
      buyerId &&
      buyerName &&
      batchId &&
      batchName &&
      eta &&
      qty !== null &&
      unitPrice !== null &&
      subtotal !== null &&
      dp !== null
    ) {
      const key = `${buyerId}|${batchId}|${eta}`;
      const existing = groupMap.get(key);
      if ((existing?.total ?? 0) + subtotal > MAX_INT) {
        addError("row", "Total invoice melebihi batas maksimum");
      } else {
        const stockMap = kind === "book" ? bookStock : toyStock;
        const available = stockMap.get(productId) ?? 0;
        if (available < qty) {
          addError("stock", `Stok tidak cukup untuk "${productTitle}" (tersedia ${available}, diminta ${qty})`);
        } else {
          if (qty > 0) stockMap.set(productId, available - qty);
          const acc = existing ?? {
            buyerId,
            buyerName,
            batchId,
            batchName,
            eta,
            items: [],
            total: 0,
            dpSum: 0,
          };
          if (!existing) groupMap.set(key, acc);
          acc.items.push({
            rowIndex,
            kind,
            productId,
            productTitle,
            qty,
            unitPrice,
            subtotal,
            dp,
          });
          acc.total += subtotal;
          acc.dpSum += dp;
        }
      }
    }

    previews.push({
      rowIndex,
      kind,
      bookId,
      toyId,
      productTitle,
      buyerId,
      buyerName,
      batchId,
      batchName,
      eta,
      qty,
      unitPrice,
      subtotal,
      dp,
      errors: rowErrors,
    });
  }

  const groups: SheetOrderGroup[] = Array.from(groupMap.values()).map((g) => {
    const dp = Math.min(g.total, g.dpSum);
    return {
      buyerId: g.buyerId,
      buyerName: g.buyerName,
      batchId: g.batchId,
      batchName: g.batchName,
      eta: g.eta,
      items: g.items,
      total: g.total,
      dp,
      remaining: g.total - dp,
    };
  });

  return {
    rows: previews,
    groups,
    errors,
    valid: rows.length > 0 && errors.length === 0,
  };
}

// ---- Clipboard/TSV paste parsing ----

export type SheetEditableField =
  | "batch"
  | "eta"
  | "buyer"
  | "title"
  | "format"
  | "qty"
  | "price";

const PASTE_FIELDS: readonly SheetEditableField[] = [
  "batch",
  "eta",
  "buyer",
  "title",
  "format",
  "qty",
  "price",
];

export type SheetPasteUpdate = {
  rowOffset: number;
  field: SheetEditableField;
  value: string;
};

export type SheetPastePlan = {
  rowCount: number;
  updates: SheetPasteUpdate[];
};

type HeaderField = SheetEditableField | "no" | "total";
type PasteLayout = Partial<Record<SheetEditableField, number>>;
type FullPasteLayout = Record<SheetEditableField, number>;

// 7 fields only (no No/Total) — also the fields+Total 8-col layout.
const LAYOUT_FIELDS_ONLY: FullPasteLayout = {
  batch: 0,
  eta: 1,
  buyer: 2,
  title: 3,
  format: 4,
  qty: 5,
  price: 6,
};
// No + 7 fields — also the 9-col No + fields + Total layout (Total ignored).
const LAYOUT_NO_FIELDS: FullPasteLayout = {
  batch: 1,
  eta: 2,
  buyer: 3,
  title: 4,
  format: 5,
  qty: 6,
  price: 7,
};

const SINGLE_CELL_HEADER_FIELDS: Record<string, HeaderField> = {
  no: "no",
  nomor: "no",
  batch: "batch",
  "batch pesanan": "batch",
  eta: "eta",
  "nama pembeli": "buyer",
  nama: "buyer",
  pembeli: "buyer",
  buyer: "buyer",
  "nama buyer": "buyer",
  "judul buku": "title",
  judul: "title",
  "judul buku mainan": "title",
  "judul mainan": "title",
  title: "title",
  "format buku": "format",
  format: "format",
  qty: "qty",
  quantity: "qty",
  jumlah: "qty",
  kuantitas: "qty",
  "harga buku (rp)": "price",
  "harga buku": "price",
  harga: "price",
  price: "price",
  "harga satuan": "price",
  "total harga (rp)": "total",
  "total harga": "total",
  total: "total",
  subtotal: "total",
  "jumlah harga": "total",
};

const REQUIRED_HEADER_FIELDS: SheetEditableField[] = [
  "batch",
  "eta",
  "buyer",
  "title",
  "qty",
  "price",
];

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

function parseTsvRows(
  src: string,
  handleQuotes: boolean
): { rows: string[][]; unclosedQuote: boolean } {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (handleQuotes && inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (handleQuotes && ch === '"' && cell === "") {
      inQuotes = true;
    } else if (ch === "\t") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return { rows, unclosedQuote: inQuotes };
}

export function parseTsv(text: string): string[][] {
  const src = text.replace(/\r\n?/g, "\n");
  let parsed = parseTsvRows(src, true);
  // An unmatched quote should not swallow tabs/newlines into one cell.
  if (parsed.unclosedQuote) parsed = parseTsvRows(src, false);
  const rows = parsed.rows;
  while (rows.length > 0 && isBlankCells(rows[rows.length - 1])) rows.pop();
  return rows;
}

function normalizeHeaderLabel(cell: string): string {
  return cell
    .trim()
    .toLowerCase()
    .replace(/[&/+-]/g, " ")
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

function exactSingleCellHeader(cell: string): HeaderField | null {
  return headerField(cell);
}

function headerField(cell: string): HeaderField | null {
  const s = normalizeHeaderLabel(cell).replace(/[.:]+$/, "").trim();
  if (!s) return null;
  const direct = HEADER_LABELS[s];
  if (direct) return direct;
  // Allow a non-numeric unit/note suffix, e.g. "Harga Buku (Rp)" or "Qty (pcs)".
  const withoutUnit = s.replace(/\s*\([^()\d]+\)$/, "").trim();
  return withoutUnit !== s ? HEADER_LABELS[withoutUnit] ?? null : null;
}

function readHeaderRow(cells: string[]) {
  const fields: PasteLayout = {};
  const matched = new Set<HeaderField>();
  let hits = 0;
  let nonEmpty = 0;
  cells.forEach((raw, idx) => {
    if (raw.trim() !== "") nonEmpty += 1;
    const field = headerField(raw);
    if (!field) return;
    hits += 1;
    matched.add(field);
    if (field !== "no" && field !== "total" && fields[field] == null) {
      fields[field] = idx;
    }
  });
  return { fields, hits, distinctHits: matched.size, nonEmpty };
}

function hasFullHeader(fields: PasteLayout): boolean {
  return REQUIRED_HEADER_FIELDS.every((field) => fields[field] != null);
}

function rowInputForLayout(cells: string[], layout: FullPasteLayout): SheetRowInput {
  return {
    batch: clean(cells[layout.batch]),
    eta: clean(cells[layout.eta]),
    buyer: clean(cells[layout.buyer]),
    title: clean(cells[layout.title]),
    format: clean(cells[layout.format]),
    qty: clean(cells[layout.qty]),
    price: clean(cells[layout.price]),
  };
}

function resolveAmbiguousLayout(
  dataRows: string[][],
  catalog?: SheetCatalogSnapshot
): FullPasteLayout {
  if (catalog) {
    const errorsFor = (layout: FullPasteLayout) =>
      validateSheetRows(
        dataRows.map((cells) => rowInputForLayout(cells, layout)),
        catalog
      ).errors.length;
    const noFieldsErrors = errorsFor(LAYOUT_NO_FIELDS);
    const fieldsTotalErrors = errorsFor(LAYOUT_FIELDS_ONLY);
    if (noFieldsErrors !== fieldsTotalErrors) {
      return noFieldsErrors < fieldsTotalErrors ? LAYOUT_NO_FIELDS : LAYOUT_FIELDS_ONLY;
    }
  }
  // Fallback: a numeric/blank first cell is the "No" column; otherwise the
  // first cell is Batch and the last column is the read-only Total.
  const firstCell = clean(dataRows[0]?.[0]);
  return firstCell === "" || /^\d+$/.test(firstCell)
    ? LAYOUT_NO_FIELDS
    : LAYOUT_FIELDS_ONLY;
}

// A layout can ignore trailing blank columns after its last meaningful column
// (price/total): fields-only handles 7 cols + optional Total; no-fields handles
// 8 cols + optional Total.
function hasOnlyTrailingBlanksAfter(dataRows: string[][], maxIndex: number): boolean {
  return dataRows.every((row) =>
    row.every((cell, idx) => idx <= maxIndex || cell.trim() === "")
  );
}

function resolveHeaderlessLayout(
  dataRows: string[][],
  catalog?: SheetCatalogSnapshot
): FullPasteLayout | null {
  const width = dataRows.reduce((max, row) => Math.max(max, row.length), 0);
  const fieldsOnlyAllowed = width >= 7 && hasOnlyTrailingBlanksAfter(dataRows, 7);
  const noFieldsAllowed = width >= 8 && hasOnlyTrailingBlanksAfter(dataRows, 8);
  if (!fieldsOnlyAllowed && !noFieldsAllowed) {
    if (width >= 9) return LAYOUT_NO_FIELDS;
    if (width === 7) return LAYOUT_FIELDS_ONLY;
    return null;
  }
  if (fieldsOnlyAllowed && !noFieldsAllowed) return LAYOUT_FIELDS_ONLY;
  if (!fieldsOnlyAllowed && noFieldsAllowed) return LAYOUT_NO_FIELDS;
  return resolveAmbiguousLayout(dataRows, catalog);
}

export function planSheetPaste(
  parsedRows: string[][],
  startColIndex: number,
  catalog?: SheetCatalogSnapshot
): SheetPastePlan | null {
  const matrix = trimBlankEdgeRows(parsedRows);
  if (matrix.length === 0) return null;

  const firstRow = matrix[0] ?? [];
  const headerInfo = readHeaderRow(firstRow);
  const singleCell =
    headerInfo.nonEmpty === 1 ? firstRow.find((cell) => cell.trim() !== "") : undefined;
  const exactSingleHeader =
    headerInfo.hits === 1 &&
    headerInfo.nonEmpty === 1 &&
    singleCell != null &&
    exactSingleCellHeader(singleCell) != null;
  // Multi-cell header detections require every non-empty cell to be a known
  // header label; a single canonical header cell is only skipped when data
  // rows follow it.
  const fullHeaderRow =
    headerInfo.hits >= 2 && headerInfo.hits === headerInfo.nonEmpty;
  const headerCandidate =
    fullHeaderRow || (exactSingleHeader && matrix.length > 1);
  const isHeader = headerCandidate;
  const dataRows = (isHeader ? matrix.slice(1) : matrix).filter((row) => !isBlankCells(row));
  if (dataRows.length === 0) return null;

  const rawWidth = dataRows.reduce((max, row) => Math.max(max, row.length), 0);
  const fullRowAllowed = isHeader || startColIndex === 0 || rawWidth >= 8;
  let fullLayout: PasteLayout | null = null;
  if (fullRowAllowed) {
    fullLayout =
      isHeader && hasFullHeader(headerInfo.fields)
        ? headerInfo.fields
        : resolveHeaderlessLayout(dataRows, catalog);
  }

  const updates: SheetPasteUpdate[] = [];
  if (fullLayout) {
    dataRows.forEach((cells, rowOffset) => {
      for (const field of PASTE_FIELDS) {
        const idx = fullLayout[field];
        if (idx == null) {
          if (field === "format") updates.push({ rowOffset, field, value: "" });
          continue;
        }
        updates.push({
          rowOffset,
          field,
          value: clean(cells[idx]).slice(0, MAX_SHEET_TEXT),
        });
      }
    });
  } else {
    dataRows.forEach((cells, rowOffset) => {
      cells.forEach((raw, c) => {
        const field = PASTE_FIELDS[startColIndex + c];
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
  return { rowCount: dataRows.length, updates };
}
