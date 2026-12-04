/**
 * Generator PDF Resmi "FORM HASIL VERIFIKASI & VALIDASI DOKUMEN PENAGIHAN PEMBAYARAN"
 * Mengikuti format standar 20261127 LEMBARAN VERIFIKASI.O1.xlsx
 * Kompatibel penuh dengan Cloudflare Workers (menggunakan pdf-lib tanpa Chromium).
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type {
  BillingSubmission,
  Vendor,
  VerificationDocCheckItem,
  VerificationFindingItem,
  VerificationSummaryChecks,
} from "@/types";
import { formatDateWIB, formatRupiah } from "@/lib/constants";

export interface GenerateVerificationSheetPdfParams {
  submission: BillingSubmission;
  vendor: Vendor | null;
  receivedFromAcceleraDate?: string | null;
  docChecks: VerificationDocCheckItem[];
  summaryChecks: VerificationSummaryChecks;
  findingsList: VerificationFindingItem[];
}

const COLOR_NAVY = rgb(0.08, 0.22, 0.46);
const COLOR_DARK = rgb(0.12, 0.14, 0.18);
const COLOR_MUTED = rgb(0.42, 0.46, 0.52);
const COLOR_BORDER = rgb(0.76, 0.8, 0.85);
const COLOR_HEADER_BG = rgb(0.93, 0.96, 0.99);
const COLOR_ZEBRA = rgb(0.98, 0.985, 0.995);

function cleanText(input?: string | null): string {
  if (!input) return "-";
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string {
  const safe = cleanText(text);
  if (font.widthOfTextAtSize(safe, size) <= maxWidth) return safe;
  let out = safe;
  while (out.length > 3 && font.widthOfTextAtSize(`${out}...`, size) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
}

function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return formatDateWIB(dateStr);
}

export async function generateVerificationSheetPdf(
  params: GenerateVerificationSheetPdfParams
): Promise<Uint8Array> {
  const {
    submission,
    vendor,
    receivedFromAcceleraDate,
    docChecks,
    summaryChecks,
    findingsList,
  } = params;

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 Portrait
  const PAGE_H = 841.89;
  const MARGIN = 34;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < MARGIN + 20) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
  };

  // HEADER BANNER
  page.drawRectangle({
    x: MARGIN,
    y: y - 42,
    width: CONTENT_W,
    height: 42,
    color: COLOR_NAVY,
  });
  page.drawText("FORM HASIL VERIFIKASI & VALIDASI DOKUMEN PENAGIHAN PEMBAYARAN", {
    x: MARGIN + 12,
    y: y - 19,
    size: 10.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(
    cleanText(
      `ACCELERA HUB  |  No. Agenda: ${submission.agenda_no}  |  Status Pajak: ${
        vendor?.is_pkp ?? true ? "PKP" : "Non-PKP"
      }`
    ),
    {
      x: MARGIN + 12,
      y: y - 34,
      size: 8,
      font: fontRegular,
      color: rgb(0.86, 0.92, 0.99),
    }
  );
  y -= 54;

  // Helper Section Title
  const drawSectionTitle = (title: string, note?: string) => {
    ensureSpace(26);
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_W,
      height: 18,
      color: COLOR_HEADER_BG,
      borderColor: COLOR_BORDER,
      borderWidth: 0.7,
    });
    page.drawText(title, {
      x: MARGIN + 6,
      y: y - 13,
      size: 8.5,
      font: fontBold,
      color: COLOR_NAVY,
    });
    if (note) {
      const noteW = fontRegular.widthOfTextAtSize(note, 7);
      page.drawText(note, {
        x: MARGIN + CONTENT_W - noteW - 6,
        y: y - 12.5,
        size: 7,
        font: fontRegular,
        color: COLOR_MUTED,
      });
    }
    y -= 18;
  };

  // =========================================================================
  // A. IDENTITAS PENAGIHAN
  // =========================================================================
  drawSectionTitle("A. IDENTITAS PENAGIHAN", "*diisi oleh Akselera");

  const identityRows: Array<[string, string, string]> = [
    ["1", "Nama Vendor", vendor?.name || "-"],
    ["2", "Pekerjaan", submission.work_type || "-"],
    ["3", "Periode Penagihan", submission.billing_period || "-"],
    ["4", "No. Kontrak / SPK", submission.contract_po_no || "-"],
    ["5", "No. Addendum / Amendemen Terakhir", submission.addendum_no || "-"],
    ["6", "No. Invoice", submission.invoice_no || "-"],
    ["7", "Tanggal Invoice", formatDateShort(submission.invoice_date)],
    ["8", "Nilai Tagihan", formatRupiah(Number(submission.amount ?? 0))],
    [
      "9",
      "Tanggal Dokumen Diterima dari Mitra",
      formatDateShort(submission.received_date),
    ],
    [
      "10",
      "Tanggal Dokumen Diterima dari Akselera",
      formatDateShort(receivedFromAcceleraDate || submission.hardcopy_date),
    ],
  ];

  const colNoW = 24;
  const colLabelW = 190;
  const colValW = CONTENT_W - colNoW - colLabelW;
  const rowH = 16;

  for (let i = 0; i < identityRows.length; i++) {
    const [no, label, val] = identityRows[i];
    ensureSpace(rowH);
    const bg = i % 2 === 1 ? COLOR_ZEBRA : rgb(1, 1, 1);
    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: CONTENT_W,
      height: rowH,
      color: bg,
      borderColor: COLOR_BORDER,
      borderWidth: 0.5,
    });
    page.drawLine({
      start: { x: MARGIN + colNoW, y },
      end: { x: MARGIN + colNoW, y: y - rowH },
      thickness: 0.5,
      color: COLOR_BORDER,
    });
    page.drawLine({
      start: { x: MARGIN + colNoW + colLabelW, y },
      end: { x: MARGIN + colNoW + colLabelW, y: y - rowH },
      thickness: 0.5,
      color: COLOR_BORDER,
    });

    page.drawText(no, {
      x: MARGIN + 8,
      y: y - 11.5,
      size: 7.8,
      font: fontRegular,
      color: COLOR_DARK,
    });
    page.drawText(truncateText(label, fontBold, 7.8, colLabelW - 10), {
      x: MARGIN + colNoW + 6,
      y: y - 11.5,
      size: 7.8,
      font: fontBold,
      color: COLOR_DARK,
    });
    page.drawText(truncateText(val, fontRegular, 7.8, colValW - 10), {
      x: MARGIN + colNoW + colLabelW + 6,
      y: y - 11.5,
      size: 7.8,
      font: fontRegular,
      color: COLOR_DARK,
    });
    y -= rowH;
  }

  y -= 10;

  // =========================================================================
  // B. HASIL VERIFIKASI & VALIDASI DOKUMEN
  // =========================================================================
  drawSectionTitle(
    "B. HASIL VERIFIKASI & VALIDASI DOKUMEN",
    "*diisi oleh Akselera"
  );

  const bCols = [22, 165, 34, 42, 54, 150, CONTENT_W - (22 + 165 + 34 + 42 + 54 + 150)];
  const bHeaders = [
    "No",
    "Dokumen yang Diverifikasi",
    "Ada",
    "Sesuai",
    "Tdk Sesuai",
    "Catatan / Hasil Verifikasi",
    "Tanggal",
  ];

  const drawTableRow = (
    cols: number[],
    cells: string[],
    isHeader = false,
    rowHeight = 16
  ) => {
    ensureSpace(rowHeight);
    let cx = MARGIN;
    page.drawRectangle({
      x: MARGIN,
      y: y - rowHeight,
      width: CONTENT_W,
      height: rowHeight,
      color: isHeader ? COLOR_HEADER_BG : rgb(1, 1, 1),
      borderColor: COLOR_BORDER,
      borderWidth: 0.5,
    });
    for (let idx = 0; idx < cols.length; idx++) {
      const cw = cols[idx];
      if (idx > 0) {
        page.drawLine({
          start: { x: cx, y },
          end: { x: cx, y: y - rowHeight },
          thickness: 0.5,
          color: COLOR_BORDER,
        });
      }
      const txt = truncateText(
        cells[idx] ?? "-",
        isHeader ? fontBold : fontRegular,
        7.3,
        cw - 6
      );
      page.drawText(txt, {
        x: cx + 3.5,
        y: y - 11.2,
        size: 7.3,
        font: isHeader ? fontBold : fontRegular,
        color: isHeader ? COLOR_NAVY : COLOR_DARK,
      });
      cx += cw;
    }
    y -= rowHeight;
  };

  drawTableRow(bCols, bHeaders, true, 17);

  docChecks.forEach((item, idx) => {
    drawTableRow(
      bCols,
      [
        String(idx + 1),
        item.label,
        item.ada ? "[V]" : "[ ]",
        item.sesuai ? "[V]" : "[ ]",
        item.tidak_sesuai ? "[V]" : "[ ]",
        item.catatan || "-",
        item.tanggal ? formatDateShort(item.tanggal) : "-",
      ],
      false,
      16
    );
  });

  y -= 10;

  // =========================================================================
  // C. HASIL VERIFIKASI
  // =========================================================================
  drawSectionTitle("C. HASIL VERIFIKASI");

  const cCols = [24, 195, 228, CONTENT_W - (24 + 195 + 228)];
  drawTableRow(cCols, ["No", "Item", "Hasil", "Tanggal"], true, 17);

  const summaryRows: Array<[string, string, string, string]> = [
    [
      "1",
      "Kelengkapan Dokumen",
      summaryChecks.kelengkapan_dokumen || "-",
      formatDateShort(summaryChecks.kelengkapan_dokumen_date),
    ],
    [
      "2",
      "Kesesuaian Nilai Tagihan",
      summaryChecks.kesesuaian_nilai || "-",
      formatDateShort(summaryChecks.kesesuaian_nilai_date),
    ],
    [
      "3",
      "Kesesuaian Kontrak / SPK",
      summaryChecks.kesesuaian_kontrak || "-",
      formatDateShort(summaryChecks.kesesuaian_kontrak_date),
    ],
    [
      "4",
      "Kesesuaian Pekerjaan / Barang",
      summaryChecks.kesesuaian_pekerjaan || "-",
      formatDateShort(summaryChecks.kesesuaian_pekerjaan_date),
    ],
    [
      "5",
      "Kesesuaian Data Pajak",
      summaryChecks.kesesuaian_pajak || "-",
      formatDateShort(summaryChecks.kesesuaian_pajak_date),
    ],
    [
      "6",
      "Kelayakan Diproses Pembayaran",
      summaryChecks.kelayakan_pembayaran || "-",
      formatDateShort(summaryChecks.kelayakan_pembayaran_date),
    ],
    [
      "7",
      "Status Akhir",
      summaryChecks.status_akhir || "-",
      formatDateShort(summaryChecks.status_akhir_date),
    ],
  ];

  for (const r of summaryRows) {
    drawTableRow(cCols, r, false, 16);
  }

  y -= 10;

  // =========================================================================
  // D. CATATAN / TEMUAN VERIFIKASI
  // =========================================================================
  drawSectionTitle(
    "D. CATATAN / TEMUAN VERIFIKASI",
    "*dapat diisi oleh Usaha / Akuntansi / Keuangan"
  );

  const dCols = [22, 130, 125, 72, 62, 58, CONTENT_W - (22 + 130 + 125 + 72 + 62 + 58)];
  drawTableRow(
    dCols,
    [
      "No",
      "Temuan / Ketidaksesuaian",
      "Tindakan Perbaikan",
      "PIC",
      "Target",
      "Status",
      "Tanggal",
    ],
    true,
    17
  );

  const displayFindings: VerificationFindingItem[] =
    findingsList.length > 0
      ? findingsList
      : [
          {
            id: "empty-1",
            temuan: "-",
            tindakan_perbaikan: "-",
            pic: "-",
            target_penyelesaian: "",
            status: "-",
            tanggal: "",
          },
        ];

  displayFindings.forEach((f, idx) => {
    drawTableRow(
      dCols,
      [
        String(idx + 1),
        f.temuan || "-",
        f.tindakan_perbaikan || "-",
        f.pic || "-",
        f.target_penyelesaian ? formatDateShort(f.target_penyelesaian) : "-",
        f.status || "-",
        f.tanggal ? formatDateShort(f.tanggal) : "-",
      ],
      false,
      17
    );
  });

  // Footer
  ensureSpace(24);
  page.drawText(
    cleanText(
      `Dicetak otomatis oleh Accelera HUB pada ${formatDateShort(
        new Date().toISOString()
      )}`
    ),
    {
      x: MARGIN,
      y: MARGIN - 6,
      size: 7,
      font: fontRegular,
      color: COLOR_MUTED,
    }
  );

  return pdfDoc.save();
}
