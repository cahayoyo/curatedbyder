import { jsPDF } from "jspdf";
import { formatIDR, dateLabel } from "@/lib/format";
import { PAYMENT_LABEL, etaLabel } from "@/lib/orderOptions";

type OrderPdfDTO = {
  invoiceNumber: string;
  soldAt: Date;
  logoBase64?: string;
  buyer: { name: string; phone: string | null };
  items: {
    title: string;
    formats: string[];
    batchName: string | null;
    eta: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  total: number;
  dp: number | null;
  remaining: number | null;
  shippingCost: number | null;
  trackingNumber: string | null;
  paymentStatus: string;
  payments?: { amount: number }[];
};

type RGB = [number, number, number];

// Layout is measured in reference pixels (page width 921px) and converted to mm.
const U = 210 / 921;
const mm = (px: number) => px * U;
const PT = 0.352778; // 1pt in mm

const C = {
  wordmark: [5, 19, 38] as RGB,
  slate: [71, 85, 105] as RGB,
  muted: [100, 116, 139] as RGB,
  summaryLabel: [84, 95, 110] as RGB,
  body: [55, 65, 81] as RGB,
  batchBody: [45, 56, 72] as RGB,
  value: [31, 41, 55] as RGB,
  headerText: [23, 32, 51] as RGB,
  headerFill: [240, 245, 248] as RGB,
  totalFill: [246, 250, 251] as RGB,
  line: [226, 232, 240] as RGB,
  tableBorder: [71, 85, 105] as RGB,
  tableTop: [203, 213, 225] as RGB,
  bankLine: [203, 213, 225] as RGB,
  bankLabel: [30, 41, 59] as RGB,
  holder: [51, 65, 85] as RGB,
  green: [8, 102, 48] as RGB,
  footer: [111, 127, 149] as RGB,
  red: [220, 38, 38] as RGB,
  amber: [180, 83, 9] as RGB,
  violet: [109, 40, 217] as RGB,
};

const STATUS_COLOR: Record<string, RGB> = {
  LUNAS: C.green,
  DONE_DP: C.amber,
  NO_PAYMENT: C.red,
  REFUNDED: C.violet,
};

const ROMANS = [
  "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
];

function pembayaranLabel(i: number): string {
  return `Pembayaran ${ROMANS[i] ?? String(i + 2)}`;
}

function rp(v: number | null | undefined) {
  return formatIDR(v).replace(/\u00a0/g, " ");
}

// Page geometry (reference px).
const LEFT = 64;
const RIGHT = 858.5;
const RULE_L = 63.4;
const RULE_R = 858.2;
const CONTENT_W = RULE_R - RULE_L;
const FOOTER_LINE_Y = 1232.8;
const FOOTER_BASELINE = 1258.73;
const BLOCK_GAP = 11.55;
const FIRST_TABLE_TOP = 179.3;
const CONT_TABLE_TOP = 112;
const HEADER_H = 27.02;
const ROW_H = 37.07;
const BATCH_LEAD = 13.5;
const TABLE_BOTTOM_LIMIT = 1180;
const BLOCK_BOTTOM_LIMIT = FOOTER_LINE_Y - 10;

const COL = {
  idx: 78.5,
  title: 101,
  format: 395.7,
  batch: 431.5,
  eta: 580,
  qty: 665,
  harga: 765.7,
  subtotal: 852,
};
const TITLE_WRAP = mm(263);
const BATCH_WRAP = mm(138);

const INFO_Y = [112.7, 135.7, 158.7];
const INFO_LABEL_X = 469.2;
const INFO_LEFT_VAL_X = 192.5;
const INFO_LEFT_COLON_X = 181.8;
const INFO_LEFT_MAX = mm(455 - INFO_LEFT_VAL_X);
const INFO_RIGHT_VAL_X = 597.5;
const INFO_RIGHT_COLON_X = 587.5;
const INFO_RIGHT_MAX = mm(856 - INFO_RIGHT_VAL_X);

function setFont(doc: jsPDF, size: number, style: "normal" | "bold", color: RGB) {
  doc.setFont("helvetica", style);
  doc.setFontSize(size);
  doc.setTextColor(color[0], color[1], color[2]);
}

function hline(doc: jsPDF, x1: number, x2: number, y: number, color: RGB, widthPt: number) {
  doc.setDrawColor(color[0], color[1], color[2]);
  doc.setLineWidth(widthPt * PT);
  doc.line(mm(x1), mm(y), mm(x2), mm(y));
}

function vline(doc: jsPDF, x: number, y1: number, y2: number, color: RGB, widthPt: number) {
  doc.setDrawColor(color[0], color[1], color[2]);
  doc.setLineWidth(widthPt * PT);
  doc.line(mm(x), mm(y1), mm(x), mm(y2));
}

function truncateToWidth(doc: jsPDF, value: string, maxWidthMm: number): string {
  if (doc.getTextWidth(value) <= maxWidthMm) return value;
  const ellipsis = "\u2026";
  const ellipsisW = doc.getTextWidth(ellipsis);
  let lo = 0;
  let hi = value.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (doc.getTextWidth(value.slice(0, mid)) + ellipsisW <= maxWidthMm) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? value.slice(0, lo).trimEnd() + ellipsis : ellipsis;
}

function wrapText(doc: jsPDF, value: string, maxWidthMm: number): string[] {
  const words = String(value || "\u2014").split(/\s+/).filter(Boolean);
  if (!words.length) return ["\u2014"];
  const lines: string[] = [];
  let line = "";
  const pushWord = (word: string) => {
    const cand = line ? `${line} ${word}` : word;
    if (doc.getTextWidth(cand) <= maxWidthMm) {
      line = cand;
      return;
    }
    if (line) {
      lines.push(line);
      line = "";
    }
    if (doc.getTextWidth(word) <= maxWidthMm) {
      line = word;
      return;
    }
    let chunk = "";
    for (const ch of word) {
      if (chunk && doc.getTextWidth(chunk + ch) > maxWidthMm) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    line = chunk;
  };
  for (const word of words) pushWord(word);
  if (line) lines.push(line);
  return lines.length ? lines : ["\u2014"];
}

function drawBrand(doc: jsPDF) {
  setFont(doc, 17.4, "bold", C.wordmark);
  doc.setCharSpace(-0.77 * PT);
  doc.text("curatedbyder.", mm(63.0), mm(70.9));
  doc.setCharSpace(0);

  setFont(doc, 9.75, "bold", [80, 93, 112]);
  doc.setCharSpace(0.28 * PT);
  doc.text("DETAIL PESANAN", mm(852.2), mm(71.3), { align: "right" });
  doc.setCharSpace(0);

  hline(doc, RULE_L, RULE_R, 85.17, C.wordmark, 1.45);
}

function drawInfo(doc: jsPDF, order: OrderPdfDTO) {
  // Missing-value dash is drawn as a small rule: jsPDF's horizontalScale text
  // state leaks into later text, and the em dash glyph is wider than the reference.
  const missingDash = (x: number, y: number) => {
    doc.setFillColor(C.value[0], C.value[1], C.value[2]);
    doc.rect(mm(x), mm(y - 4.83), mm(9), mm(0.72), "F");
  };
  const leftValue = (text: string | null | undefined, size: number, y: number, x = INFO_LEFT_VAL_X) => {
    if (!text || !text.trim()) return missingDash(x + 0.5, y);
    setFont(doc, size, "normal", C.value);
    doc.text(truncateToWidth(doc, text, INFO_LEFT_MAX), mm(x), mm(y));
  };
  const rightValue = (
    text: string | null | undefined,
    size: number,
    y: number,
    x = INFO_RIGHT_VAL_X,
    cs = 0
  ) => {
    if (!text || !text.trim()) return missingDash(x + 0.5, y);
    setFont(doc, size, "normal", C.value);
    doc.setCharSpace(cs * PT);
    doc.text(truncateToWidth(doc, text, INFO_RIGHT_MAX), mm(x), mm(y));
    doc.setCharSpace(0);
  };
  const label = (text: string, x: number, y: number) => {
    setFont(doc, 8.25, "normal", C.muted);
    doc.text(text, mm(x), mm(y));
  };
  const colon = (x: number, y: number) => {
    setFont(doc, 8.25, "normal", C.value);
    doc.text(":", mm(x), mm(y));
  };

  label("Invoice", 63.2, INFO_Y[0]);
  colon(INFO_LEFT_COLON_X, INFO_Y[0]);
  leftValue(order.invoiceNumber, 8.22, INFO_Y[0], 192.3);

  label("Tanggal", 63.2, INFO_Y[1]);
  colon(INFO_LEFT_COLON_X, INFO_Y[1]);
  leftValue(dateLabel(order.soldAt), 8.4, INFO_Y[1], 192.4);

  label("Status Bayar", 63.2, INFO_Y[2]);
  colon(INFO_LEFT_COLON_X, INFO_Y[2]);
  const stLabel = PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus;
  const stColor = STATUS_COLOR[order.paymentStatus] ?? C.slate;
  setFont(doc, 7.9, "bold", stColor);
  doc.text(truncateToWidth(doc, stLabel, INFO_LEFT_MAX), mm(INFO_LEFT_VAL_X), mm(INFO_Y[2]));

  label("Pembeli", INFO_LABEL_X, INFO_Y[0]);
  colon(INFO_RIGHT_COLON_X, INFO_Y[0]);
  rightValue(order.buyer.name, 8.4, INFO_Y[0]);

  label("No HP", INFO_LABEL_X, INFO_Y[1]);
  colon(INFO_RIGHT_COLON_X, INFO_Y[1]);
  rightValue(order.buyer.phone, 8.5, INFO_Y[1] + 0.55, 597.8, 0.05);

  label("No Resi", INFO_LABEL_X, INFO_Y[2]);
  colon(INFO_RIGHT_COLON_X, INFO_Y[2]);
  rightValue(order.trackingNumber, 8.25, INFO_Y[2]);
}

function drawTableHeader(doc: jsPDF, top: number) {
  doc.setFillColor(C.headerFill[0], C.headerFill[1], C.headerFill[2]);
  doc.rect(mm(RULE_L), mm(top), mm(CONTENT_W), mm(HEADER_H), "F");
  hline(doc, RULE_L, RULE_R, top, C.tableTop, 0.68);
  hline(doc, RULE_L, RULE_R, top + HEADER_H, C.tableBorder, 1.0);

  const y = top + 16.78;
  setFont(doc, 7.25, "bold", C.headerText);
  doc.text("#", mm(COL.idx + 0.6), mm(y), { align: "center" });
  doc.text("NAMA PRODUK", mm(COL.title), mm(y));
  doc.text("FORMAT", mm(COL.format), mm(y), { align: "center" });
  doc.text("BATCH", mm(COL.batch), mm(y));
  doc.text("ETA", mm(COL.eta - 0.4), mm(y));
  doc.text("QTY", mm(COL.qty), mm(y), { align: "center" });
  doc.text("HARGA", mm(COL.harga), mm(y), { align: "right" });
  setFont(doc, 7.1, "bold", C.headerText);
  doc.text("SUBTOTAL", mm(COL.subtotal), mm(y), { align: "right" });
}

function itemMetrics(doc: jsPDF, item: OrderPdfDTO["items"][number]) {
  setFont(doc, 7.8, "normal", C.body);
  const titleLines = wrapText(doc, item.title, TITLE_WRAP);
  setFont(doc, 6.85, "normal", C.batchBody);
  const batchLines = wrapText(doc, item.batchName?.trim() || "\u2014", BATCH_WRAP);
  const height = Math.max(
    ROW_H + (titleLines.length - 1) * 1.75,
    15 + (titleLines.length - 1) * 15 + 8.33,
    15 + (batchLines.length - 1) * BATCH_LEAD + 8.33
  );
  return { titleLines, batchLines, height };
}

function drawItemRow(
  doc: jsPDF,
  item: OrderPdfDTO["items"][number],
  index: number,
  top: number,
  height: number,
  titleLines: string[],
  batchLines: string[]
) {
  const base = top + 14.45;

  setFont(doc, 7.5, "normal", C.body);
  doc.text(String(index + 1), mm(COL.idx), mm(base), { align: "center" });

  setFont(doc, 7.8, "normal", C.body);
  titleLines.forEach((line, i) => doc.text(line, mm(COL.title), mm(base + i * 15)));

  setFont(doc, 7.5, "normal", C.body);
  const format = item.formats.length ? item.formats.join(", ") : "\u2014";
  doc.text(format, mm(COL.format), mm(base), { align: "center" });

  setFont(doc, 6.85, "normal", C.batchBody);
  batchLines.forEach((line, i) => doc.text(line, mm(COL.batch), mm(base + i * BATCH_LEAD)));

  setFont(doc, 7.8, "normal", C.body);
  doc.text(etaLabel(item.eta), mm(COL.eta), mm(base));
  doc.text(String(item.quantity), mm(COL.qty), mm(base), { align: "center" });
  doc.text(rp(item.unitPrice), mm(COL.harga), mm(base), { align: "right" });
  doc.text(rp(item.subtotal), mm(COL.subtotal), mm(base), { align: "right" });

  hline(doc, RULE_L, RULE_R, top + height, C.line, 0.63);
}

type SummaryRow = {
  label: string;
  value: string;
  kind: "normal" | "total" | "sisa";
  color?: RGB;
  height?: number;
};

function summaryRowHeight(row: SummaryRow) {
  if (row.height != null) return row.height;
  if (row.kind === "total") return 36.93;
  if (row.kind === "sisa") return 30;
  return 29;
}

function drawBank(doc: jsPDF, top: number) {
  setFont(doc, 8, "bold", [8, 16, 36]);
  doc.text("Transfer hanya melalui rekening:", mm(LEFT - 1), mm(top + 13.15));

  const boxTop = top + 24.46;
  const rowH = 29;
  const boxBottom = boxTop + rowH * 2;
  const colX = [64.3, 191.0, 352.8, 489.8];

  // Column 1 is filled, columns 2/3 stay white.
  doc.setFillColor(C.totalFill[0], C.totalFill[1], C.totalFill[2]);
  doc.rect(mm(colX[0]), mm(boxTop), mm(colX[1] - colX[0]), mm(rowH * 2), "F");

  doc.setDrawColor(C.bankLine[0], C.bankLine[1], C.bankLine[2]);
  doc.setLineWidth(0.78 * PT);
  doc.rect(mm(colX[0]), mm(boxTop), mm(colX[3] - colX[0]), mm(rowH * 2), "S");
  hline(doc, colX[0], colX[3], boxTop + rowH, C.bankLine, 0.78);
  vline(doc, colX[1], boxTop, boxBottom, C.bankLine, 0.78);
  vline(doc, colX[2], boxTop, boxBottom, C.bankLine, 0.78);

  const banks = [
    ["BANK BCA", "8990789330", "Adera Nurul"],
    ["BANK JAGO", "103600160006", "Adera Nurul"],
  ];
  banks.forEach(([bank, account, holder], i) => {
    const rowTop = boxTop + rowH * i;
    setFont(doc, 7.8, "bold", C.bankLabel);
    doc.text(bank, mm(71.2), mm(rowTop + 17.25));
    setFont(doc, 8, "bold", C.bankLabel);
    doc.setCharSpace(0.87 * PT);
    doc.text(account, mm(colX[1] + 9), mm(rowTop + 17.28));
    doc.setCharSpace(0);
    setFont(doc, 8.4, "normal", C.holder);
    doc.text(holder, mm(361.0), mm(rowTop + 18.23));
  });

  return boxBottom - top;
}

function drawSummaryRow(doc: jsPDF, row: SummaryRow, top: number) {
  const h = summaryRowHeight(row);
  const panelX = 507.5;
  const labelX = 516;
  const valueX = 851;

  if (row.kind === "total") {
    doc.setFillColor(C.totalFill[0], C.totalFill[1], C.totalFill[2]);
    doc.rect(mm(panelX), mm(top + 0.5), mm(RIGHT - panelX), mm(h - 0.5), "F");
    hline(doc, panelX, RIGHT, top, C.line, 0.63);
    const y = top + 23.41;
    setFont(doc, 10.5, "bold", C.bankLabel);
    doc.setCharSpace(-0.43 * PT);
    doc.text(row.label, mm(labelX), mm(y));
    doc.setCharSpace(0);
    doc.text(row.value, mm(valueX), mm(y), { align: "right" });
    hline(doc, panelX, RIGHT, top + h, C.tableBorder, 0.8);
    return;
  }

  if (row.kind === "sisa") {
    const y = top + 20.11;
    const color = row.color ?? C.green;
    setFont(doc, 7.9, "bold", color);
    doc.text(row.label, mm(labelX), mm(y));
    doc.text(row.value, mm(valueX), mm(y), { align: "right" });
    return;
  }

  const y = top + 18.08;
  setFont(doc, 8.35, "normal", C.summaryLabel);
  doc.text(row.label, mm(labelX), mm(y));
  setFont(doc, 8.35, "normal", C.value);
  doc.text(row.value, mm(valueX), mm(y), { align: "right" });
  hline(doc, panelX, RIGHT, top + h, C.line, 0.63);
}

export function buildOrderPdf(order: OrderPdfDTO) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const productSubtotal = order.items.reduce((n, it) => n + it.subtotal, 0);

  // Page 1
  drawBrand(doc);
  drawInfo(doc, order);
  drawTableHeader(doc, FIRST_TABLE_TOP);
  let rowTop = FIRST_TABLE_TOP + HEADER_H;

  const items = order.items;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const { titleLines, batchLines, height } = itemMetrics(doc, item);
    if (rowTop + height > TABLE_BOTTOM_LIMIT) {
      hline(doc, RULE_L, RULE_R, rowTop, C.tableBorder, 1.0);
      doc.addPage();
      drawBrand(doc);
      drawTableHeader(doc, CONT_TABLE_TOP);
      rowTop = CONT_TABLE_TOP + HEADER_H;
    }
    drawItemRow(doc, item, i, rowTop, height, titleLines, batchLines);
    rowTop += height;
  }
  hline(doc, RULE_L, RULE_R, rowTop, C.tableBorder, 1.0);
  const tableBottom = rowTop;

  // Bottom block (bank + summary), kept together when possible.
  const payments = order.payments ?? [];
  const remaining = order.remaining ?? 0;
  const summaryRows: SummaryRow[] = [
    { label: "Subtotal Produk", value: rp(productSubtotal), kind: "normal", height: 29.03 },
    {
      label: "Ongkos Kirim",
      value: order.shippingCost != null ? rp(order.shippingCost) : "\u2014",
      kind: "normal",
    },
    { label: "Total", value: rp(order.total), kind: "total" },
    { label: "DP", value: rp(order.dp ?? 0), kind: "normal" },
    ...payments.map((p, i) => ({
      label: pembayaranLabel(i),
      value: rp(p.amount),
      kind: "normal" as const,
    })),
    {
      label: "Sisa Tagihan",
      value: rp(order.remaining ?? 0),
      kind: "sisa" as const,
      color: remaining <= 0 ? C.green : C.red,
    },
  ];
  const summaryHeight = summaryRows.reduce((n, r) => n + summaryRowHeight(r), 0);
  const BANK_HEIGHT = 82.5;
  const blockHeight = Math.max(BANK_HEIGHT, summaryHeight);

  let blockTop = tableBottom + BLOCK_GAP;
  if (blockTop + blockHeight > BLOCK_BOTTOM_LIMIT) {
    doc.addPage();
    drawBrand(doc);
    blockTop = CONT_TABLE_TOP;
  }

  drawBank(doc, blockTop);

  let sumTop = blockTop;
  let firstOnPage = true;
  for (const row of summaryRows) {
    const h = summaryRowHeight(row);
    if (sumTop + h > BLOCK_BOTTOM_LIMIT && !firstOnPage) {
      doc.addPage();
      drawBrand(doc);
      sumTop = CONT_TABLE_TOP;
      firstOnPage = true;
    }
    drawSummaryRow(doc, row, sumTop);
    sumTop += h;
    firstOnPage = false;
  }

  // Footer on every page (Page X of Y requires the final page count).
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    hline(doc, RULE_L, RULE_R, FOOTER_LINE_Y, C.line, 0.75);
    setFont(doc, 7.9, "normal", C.footer);
    doc.text("curatedbyder.store", mm(63.3), mm(FOOTER_BASELINE));
    doc.text(`Page ${p} of ${totalPages}`, mm(RIGHT), mm(FOOTER_BASELINE), { align: "right" });
  }

  return doc;
}
