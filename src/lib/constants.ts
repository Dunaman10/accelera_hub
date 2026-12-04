import type { UserRole, SubmissionStage, DocCategory, FinalStatus, SlaStatus } from "@/types";

export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  mitra: "/mitra",
  admin_accelera: "/dashboard",
  pic_usaha: "/dashboard",
  akuntansi: "/dashboard",
  divisi_usaha: "/dashboard",
  super_admin: "/dashboard",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  mitra: "Mitra / Vendor",
  admin_accelera: "Admin Accelera",
  pic_usaha: "PIC Usaha",
  akuntansi: "Akuntansi",
  divisi_usaha: "Divisi Usaha (SPP)",
  super_admin: "Super Admin",
};

export const STAGE_LABELS: Record<SubmissionStage, string> = {
  SUBMITTED: "Input Softcopy",
  PRE_CHECK: "Pre-Check Softcopy",
  REVISION_SOFTCOPY: "Revisi Softcopy",
  WAITING_HARDCOPY: "Menunggu Kirim Fisik",
  PHYSICAL_CHECK: "Cek Fisik Hardcopy",
  REVISION_HARDCOPY: "Revisi Dokumen Fisik",
  PIC_APPROVAL: "Approval PIC Usaha",
  REVISION_PIC: "Revisi Substansi PIC",
  ACCOUNTING_APPROVAL: "Approval Akuntansi",
  REVISION_ACCOUNTING: "Revisi Pajak / Akuntansi",
  SPP_PROCESSING: "Penerbitan SPP",
  COMPLETED: "SPP Selesai",
  CANCELLED: "Dibatalkan",
};

export type DocRequirementType =
  | "MANDATORY_MUTLAK"
  | "MANDATORY"
  | "KONDISIONAL"
  | "OPSIONAL";

export interface DocCategoryMetaItem {
  category: DocCategory;
  label: string;
  required: boolean;
  requirementType: DocRequirementType;
  taxScope?: "ALL" | "PKP_ONLY" | "NON_PKP_ONLY";
  description: string;
}

export const ALL_DOC_CATEGORIES: DocCategory[] = [
  "SURAT_PERMOHONAN",
  "INVOICE",
  "KWITANSI",
  "BAPP",
  "BAST",
  "PO_KONTRAK",
  "SPK_PO_WO",
  "NPWP",
  "SPPKP",
  "FAKTUR_PAJAK",
  "SURAT_NON_PKP",
  "LAINNYA",
];

export const DOC_CATEGORY_META: DocCategoryMetaItem[] = [
  {
    category: "SURAT_PERMOHONAN",
    label: "Surat Permohonan Pembayaran",
    required: true,
    requirementType: "MANDATORY",
    taxScope: "ALL",
    description:
      "Surat permohonan pembayaran resmi yang mencantumkan nomor rekening sesuai kontrak (Wajib)",
  },
  {
    category: "INVOICE",
    label: "Invoice / Tagihan Resmi",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "ALL",
    description:
      "Dokumen invoice resmi bertandatangan & bermeterai (Wajib Mutlak)",
  },
  {
    category: "KWITANSI",
    label: "Kwitansi Bermeterai",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "ALL",
    description:
      "Kwitansi asli bermeterai Rp 10.000 bertandatangan & stempel perusahaan (Wajib Mutlak)",
  },
  {
    category: "BAPP",
    label: "Berita Acara Penyelesaian Pekerjaan (BAPP)",
    required: true,
    requirementType: "MANDATORY",
    taxScope: "ALL",
    description:
      "Dokumen BAPP yang telah ditandatangani Para Pihak sesuai syarat pembayaran (Wajib)",
  },
  {
    category: "BAST",
    label: "Berita Acara Serah Terima (BAST / BASTP)",
    required: true,
    requirementType: "MANDATORY",
    taxScope: "ALL",
    description:
      "BAST atau Berita Acara Serah Terima Pekerjaan yang ditandatangani Para Pihak (Wajib)",
  },
  {
    category: "PO_KONTRAK",
    label: "Perjanjian Kontrak / PKS",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "ALL",
    description:
      "Salinan Perjanjian Kerja Sama / Kontrak utama beserta addendum bila ada (Wajib Mutlak)",
  },
  {
    category: "SPK_PO_WO",
    label: "SPK / PO / WO",
    required: false,
    requirementType: "KONDISIONAL",
    taxScope: "ALL",
    description:
      "Surat Perintah Kerja / Purchase Order / Work Order — Wajib bila pekerjaan durasi singkat atau belum termuat di kontrak",
  },
  {
    category: "NPWP",
    label: "NPWP Perusahaan",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "ALL",
    description:
      "Salinan kartu / surat keterangan NPWP resmi perusahaan Mitra (Wajib Mutlak)",
  },
  {
    category: "SPPKP",
    label: "SPPKP (Surat Pengukuhan PKP)",
    required: true,
    requirementType: "MANDATORY",
    taxScope: "PKP_ONLY",
    description:
      "Salinan Surat Pengukuhan Pengusaha Kena Pajak — Wajib khusus Mitra berstatus PKP",
  },
  {
    category: "FAKTUR_PAJAK",
    label: "Faktur Pajak (e-Faktur)",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "PKP_ONLY",
    description:
      "Faktur pajak PPN / e-Faktur resmi — Wajib Mutlak khusus Mitra berstatus PKP",
  },
  {
    category: "SURAT_NON_PKP",
    label: "Surat Pernyataan Non-PKP Asli Direksi",
    required: true,
    requirementType: "MANDATORY_MUTLAK",
    taxScope: "NON_PKP_ONLY",
    description:
      "Surat pernyataan asli dari Direksi bahwa perusahaan Non-PKP — Wajib Mutlak khusus Mitra Non-PKP",
  },
  {
    category: "LAINNYA",
    label: "Dokumen Pendukung Lainnya",
    required: false,
    requirementType: "OPSIONAL",
    taxScope: "ALL",
    description:
      "Lampiran spesifik kontrak / pendukung (Daily Report, Statement of Fact, Outturn Report, BAR, Rekap Penimbangan, Bukti Bayar Subkon, Surat Kuasa, Laporan Assessment, dll.)",
  },
];

export function getDocCategoryMetaForTaxStatus(
  isPkp: boolean,
  requireSpkPoWo = false
): DocCategoryMetaItem[] {
  return DOC_CATEGORY_META.filter((item) => {
    if (item.taxScope === "PKP_ONLY") return isPkp;
    if (item.taxScope === "NON_PKP_ONLY") return !isPkp;
    return true;
  }).map((item) => {
    if (item.category === "SPK_PO_WO" && requireSpkPoWo) {
      return {
        ...item,
        required: true,
        requirementType: "MANDATORY" as DocRequirementType,
      };
    }
    return item;
  });
}

export const DOC_CATEGORY_LABELS: Record<DocCategory, string> = {
  SURAT_PERMOHONAN: "Surat Permohonan Pembayaran",
  INVOICE: "Invoice",
  KWITANSI: "Kwitansi",
  BAPP: "BAPP",
  BAST: "BAST / BASTP",
  PO_KONTRAK: "Perjanjian Kontrak",
  SPK_PO_WO: "SPK / PO / WO",
  NPWP: "NPWP",
  SPPKP: "SPPKP",
  FAKTUR_PAJAK: "Faktur Pajak",
  SURAT_NON_PKP: "Surat Pernyataan Non-PKP",
  LAINNYA: "Dokumen Pendukung",
};

export const INPUT_CHANNEL_LABELS: Record<string, string> = {
  PORTAL_MITRA: "Portal Mitra (Mandiri)",
  ADMIN_EMAIL: "Admin Accelera (via Email)",
  ADMIN_FLASHDISK: "Admin Accelera (via Flashdisk)",
  ADMIN_LOKET: "Admin Accelera (Loket / Hardcopy)",
};

export const VERIFICATION_DOC_TEMPLATE: Array<{
  key: string;
  label: string;
  docCategory?: DocCategory;
}> = [
  {
    key: "surat_permohonan",
    label: "Surat Permohonan Pembayaran",
    docCategory: "SURAT_PERMOHONAN",
  },
  { key: "invoice", label: "Invoice", docCategory: "INVOICE" },
  { key: "kwitansi", label: "Kwitansi", docCategory: "KWITANSI" },
  {
    key: "bapp",
    label: "BA Penyelesaian Pekerjaan",
    docCategory: "BAPP",
  },
  {
    key: "bastp",
    label: "BA Serah Terima Pekerjaan",
    docCategory: "BAST",
  },
  { key: "npwp", label: "NPWP", docCategory: "NPWP" },
  { key: "sppkp", label: "SPPKP", docCategory: "SPPKP" },
  { key: "faktur_pajak", label: "Faktur Pajak", docCategory: "FAKTUR_PAJAK" },
  {
    key: "surat_non_pkp",
    label: "Surat Pernyataan Non PKP Asli",
    docCategory: "SURAT_NON_PKP",
  },
  {
    key: "dokumen_lainnya",
    label: "Dokumen Lainnya (Kontrak / SPK / Pendukung)",
    docCategory: "LAINNYA",
  },
];

export function getHomeRouteForRole(role?: UserRole | null): string {
  if (!role) return "/login";
  return ROLE_DEFAULT_ROUTES[role] ?? "/login";
}

export function isRouteAllowedForRole(pathname: string, role: UserRole): boolean {
  if (role === "super_admin") {
    return true;
  }

  if (pathname === "/mitra" || pathname.startsWith("/mitra/")) {
    return role === "mitra";
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return role === "admin_accelera";
  }

  if (pathname === "/pic" || pathname.startsWith("/pic/")) {
    return role === "pic_usaha";
  }

  if (pathname === "/akuntansi" || pathname.startsWith("/akuntansi/")) {
    return role === "akuntansi";
  }

  if (pathname === "/spp" || pathname.startsWith("/spp/")) {
    return role === "divisi_usaha" || role === "akuntansi";
  }

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return role !== "mitra";
  }

  if (pathname === "/monitoring" || pathname.startsWith("/monitoring/")) {
    return role !== "mitra";
  }

  return true;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatNumberInputRupiah(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

export function parseRupiahToNumber(formatted: string): number {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return 0;
  return Number(digits);
}

export function formatDateTimeWIB(isoString?: string | null): string {
  if (!isoString) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatDateWIB(isoString?: string | null): string {
  if (!isoString) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const val = bytes / Math.pow(1024, idx);
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function getFinalStatusBadgeClass(status: FinalStatus): string {
  switch (status) {
    case "Selesai":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    case "Menunggu Mitra":
      return "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    case "Dibatalkan":
      return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
    case "Dalam Proses":
    default:
      return "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30";
  }
}

export function getSlaStatusBadgeClass(status: SlaStatus): string {
  switch (status) {
    case "Sesuai SLA":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    case "Perlu Perhatian":
      return "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    case "Terlambat":
      return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
    case "Dalam Proses":
    default:
      return "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30";
  }
}

export function getCheckStatusBadgeClass(status: string): string {
  switch (status) {
    case "Pass":
    case "Lengkap":
    case "Lulus":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    case "Revisi":
    case "Tidak Lengkap":
    case "Tidak Lulus":
      return "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
    case "Belum Diperiksa":
    default:
      return "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}
