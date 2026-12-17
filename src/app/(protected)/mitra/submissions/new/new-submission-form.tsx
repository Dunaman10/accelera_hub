"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileCheck,
  FileImage,
  FileText,
  HardDriveUpload,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import type { DocCategory, InputChannel, Vendor } from "@/types";
import {
  formatBytes,
  formatNumberInputRupiah,
  getDocCategoryMetaForTaxStatus,
  INPUT_CHANNEL_LABELS,
  parseRupiahToNumber,
} from "@/lib/constants";
import { formatTerbilangRupiah } from "@/lib/format-terbilang";
import {
  compressImageIfNeeded,
  uploadFileToGoogleDriveResumable,
} from "@/lib/image-compression";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PageGuide } from "@/components/layout/page-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

interface StagedDocumentItem {
  localId: string;
  category: DocCategory;
  file: File;
  originalSizeBytes: number;
  finalSizeBytes: number;
  wasCompressed: boolean;
  progress: number;
  status: "ready" | "uploading" | "done" | "error";
  driveFileId?: string;
  errorMessage?: string;
}

interface NewSubmissionFormProps {
  vendor: Vendor | null;
  availableVendors?: Vendor[];
  isInternalCreator?: boolean;
}

export function NewSubmissionForm({
  vendor,
  availableVendors = [],
  isInternalCreator = false,
}: NewSubmissionFormProps) {
  const router = useRouter();

  // Form Metadata Tagihan
  const [selectedVendorId, setSelectedVendorId] = React.useState<string>(
    vendor?.id ?? availableVendors[0]?.id ?? ""
  );
  const [inputChannel, setInputChannel] = React.useState<InputChannel>(
    isInternalCreator ? "ADMIN_EMAIL" : "PORTAL_MITRA"
  );
  const [invoiceNo, setInvoiceNo] = React.useState("");
  const [invoiceDate, setInvoiceDate] = React.useState("");
  const [billingPeriod, setBillingPeriod] = React.useState("");
  const [workType, setWorkType] = React.useState("");
  const [contractPoNo, setContractPoNo] = React.useState("");
  const [addendumNo, setAddendumNo] = React.useState("");
  const [amountFormatted, setAmountFormatted] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [requireSpkPoWo, setRequireSpkPoWo] = React.useState(false);

  const activeVendor = React.useMemo<Vendor | null>(() => {
    if (isInternalCreator) {
      return availableVendors.find((v) => v.id === selectedVendorId) ?? null;
    }
    return vendor;
  }, [isInternalCreator, availableVendors, selectedVendorId, vendor]);

  const activeIsPkp = activeVendor?.is_pkp ?? true;

  const activeDocCategories = React.useMemo(
    () => getDocCategoryMetaForTaxStatus(activeIsPkp, requireSpkPoWo),
    [activeIsPkp, requireSpkPoWo]
  );

  // Multi-File Uploader State per Kategori
  const [stagedFiles, setStagedFiles] = React.useState<StagedDocumentItem[]>(
    []
  );
  const [compressingCategory, setCompressingCategory] =
    React.useState<DocCategory | null>(null);
  const [draggingCategory, setDraggingCategory] =
    React.useState<DocCategory | null>(null);
  const [replacingItem, setReplacingItem] = React.useState<{
    localId: string;
    category: DocCategory;
  } | null>(null);
  const replaceInputRef = React.useRef<HTMLInputElement | null>(null);

  // Submit & Resumable Upload Pipeline State
  const [submitting, setSubmitting] = React.useState(false);
  const [submitStepText, setSubmitStepText] = React.useState<string | null>(
    null
  );

  // Draft Auto-Save & Session Keep-Alive
  const draftStorageKey = React.useMemo(
    () =>
      `accelera_submission_draft_${isInternalCreator ? "admin" : vendor?.id ?? "mitra"}`,
    [isInternalCreator, vendor?.id]
  );
  const [draftLoaded, setDraftLoaded] = React.useState(false);

  // 1. Session Keep-Alive: cegah logout otomatis saat mitra lama mengisi form
  React.useEffect(() => {
    const supabase = createClient();
    const keepSessionAlive = () => {
      supabase.auth.refreshSession().catch(() => {
        // Abaikan error jaringan sementara; akan dicoba lagi pada interval berikutnya
      });
    };

    const intervalId = window.setInterval(keepSessionAlive, 8 * 60 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        keepSessionAlive();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // 2. Restore Draft dari localStorage saat halaman dibuka
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          selectedVendorId: string;
          inputChannel: InputChannel;
          invoiceNo: string;
          invoiceDate: string;
          billingPeriod: string;
          workType: string;
          contractPoNo: string;
          addendumNo: string;
          amountFormatted: string;
          notes: string;
          requireSpkPoWo: boolean;
        }>;
        if (parsed.selectedVendorId && isInternalCreator) {
          setSelectedVendorId(parsed.selectedVendorId);
        }
        if (parsed.inputChannel && isInternalCreator) {
          setInputChannel(parsed.inputChannel);
        }
        if (typeof parsed.invoiceNo === "string") setInvoiceNo(parsed.invoiceNo);
        if (typeof parsed.invoiceDate === "string") setInvoiceDate(parsed.invoiceDate);
        if (typeof parsed.billingPeriod === "string") setBillingPeriod(parsed.billingPeriod);
        if (typeof parsed.workType === "string") setWorkType(parsed.workType);
        if (typeof parsed.contractPoNo === "string") setContractPoNo(parsed.contractPoNo);
        if (typeof parsed.addendumNo === "string") setAddendumNo(parsed.addendumNo);
        if (typeof parsed.amountFormatted === "string") setAmountFormatted(parsed.amountFormatted);
        if (typeof parsed.notes === "string") setNotes(parsed.notes);
        if (typeof parsed.requireSpkPoWo === "boolean") setRequireSpkPoWo(parsed.requireSpkPoWo);
        toast.info("Draft pengajuan sebelumnya dimuat otomatis.");
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia / rusak
    } finally {
      setDraftLoaded(true);
    }
  }, [draftStorageKey, isInternalCreator]);

  const saveDraftToStorage = React.useCallback(
    (showToast = false) => {
      try {
        const hasContent =
          invoiceNo.trim() !== "" ||
          invoiceDate !== "" ||
          billingPeriod.trim() !== "" ||
          workType.trim() !== "" ||
          contractPoNo.trim() !== "" ||
          addendumNo.trim() !== "" ||
          amountFormatted.trim() !== "" ||
          notes.trim() !== "";

        if (!hasContent) {
          if (showToast) {
            toast.info("Belum ada data isian untuk disimpan sebagai draft.");
          }
          return;
        }

        window.localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            selectedVendorId,
            inputChannel,
            invoiceNo,
            invoiceDate,
            billingPeriod,
            workType,
            contractPoNo,
            addendumNo,
            amountFormatted,
            notes,
            requireSpkPoWo,
            savedAt: new Date().toISOString(),
          })
        );
        if (showToast) {
          toast.success(
            "Draft berhasil disimpan. Anda dapat melanjutkannya kapan saja."
          );
        }
      } catch {
        if (showToast) {
          toast.error("Gagal menyimpan draft ke browser.");
        }
      }
    },
    [
      draftStorageKey,
      selectedVendorId,
      inputChannel,
      invoiceNo,
      invoiceDate,
      billingPeriod,
      workType,
      contractPoNo,
      addendumNo,
      amountFormatted,
      notes,
      requireSpkPoWo,
    ]
  );

  // 3. Auto-save setiap ada perubahan input & sebelum pindah/refresh halaman
  React.useEffect(() => {
    if (!draftLoaded) return;
    saveDraftToStorage(false);
  }, [draftLoaded, saveDraftToStorage]);

  const numericAmount = React.useMemo(
    () => parseRupiahToNumber(amountFormatted),
    [amountFormatted]
  );

  function getFilesByCategory(category: DocCategory): StagedDocumentItem[] {
    return stagedFiles.filter((f) => f.category === category);
  }

  async function handleSelectFiles(
    category: DocCategory,
    fileList: FileList | null
  ) {
    if (!fileList || fileList.length === 0) return;
    const rawFiles = Array.from(fileList);

    setCompressingCategory(category);
    try {
      const additions: StagedDocumentItem[] = [];

      for (const rawFile of rawFiles) {
        // Lakukan kompresi canvas otomatis bila file berupa foto (.jpg/.png) > 1 MB
        const compressedResult = await compressImageIfNeeded(rawFile);
        const processedFile = compressedResult.file;

        if (processedFile.size > MAX_FILE_SIZE_BYTES) {
          toast.error(
            `File "${rawFile.name}" (${formatBytes(
              processedFile.size
            )}) melebihi batas maksimal 5 MB per file.`
          );
          continue;
        }

        if (compressedResult.wasCompressed) {
          toast.success(
            `Foto "${rawFile.name}" otomatis dikompresi dari ${formatBytes(
              compressedResult.originalSizeBytes
            )} menjadi ${formatBytes(compressedResult.finalSizeBytes)}.`
          );
        }

        additions.push({
          localId: `${category}-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 7)}`,
          category,
          file: processedFile,
          originalSizeBytes: compressedResult.originalSizeBytes,
          finalSizeBytes: compressedResult.finalSizeBytes,
          wasCompressed: compressedResult.wasCompressed,
          progress: 0,
          status: "ready",
        });
      }

      if (additions.length > 0) {
        setStagedFiles((prev) => [...prev, ...additions]);
      }
    } finally {
      setCompressingCategory(null);
    }
  }

  function handleRemoveFile(localId: string) {
    if (submitting) return;
    setStagedFiles((prev) => prev.filter((item) => item.localId !== localId));
  }

  function triggerReplaceFile(item: StagedDocumentItem) {
    if (submitting || compressingCategory !== null) return;
    setReplacingItem({ localId: item.localId, category: item.category });
    replaceInputRef.current?.click();
  }

  async function handleReplaceFileChange(fileList: FileList | null) {
    if (!replacingItem || !fileList || fileList.length === 0) {
      setReplacingItem(null);
      return;
    }

    const rawFile = fileList[0];

    setCompressingCategory(replacingItem.category);
    try {
      const compressedResult = await compressImageIfNeeded(rawFile);
      const processedFile = compressedResult.file;

      if (processedFile.size > MAX_FILE_SIZE_BYTES) {
        toast.error(
          `File "${rawFile.name}" (${formatBytes(
            processedFile.size
          )}) melebihi batas maksimal 5 MB per file.`
        );
        return;
      }

      if (compressedResult.wasCompressed) {
        toast.success(
          `Foto "${rawFile.name}" otomatis dikompresi dari ${formatBytes(
            compressedResult.originalSizeBytes
          )} menjadi ${formatBytes(compressedResult.finalSizeBytes)}.`
        );
      }

      setStagedFiles((prev) =>
        prev.map((item) =>
          item.localId === replacingItem.localId
            ? {
                ...item,
                file: processedFile,
                originalSizeBytes: compressedResult.originalSizeBytes,
                finalSizeBytes: compressedResult.finalSizeBytes,
                wasCompressed: compressedResult.wasCompressed,
                progress: 0,
                status: "ready",
                errorMessage: undefined,
              }
            : item
        )
      );
      toast.success(`File berhasil diganti dengan "${processedFile.name}".`);
    } finally {
      setCompressingCategory(null);
      setReplacingItem(null);
    }
  }

  function updateStagedItem(
    localId: string,
    patch: Partial<StagedDocumentItem>
  ) {
    setStagedFiles((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      )
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedVendorId) {
      toast.error(
        "Akun Anda belum terhubung ke Perusahaan Mitra. Hubungi Admin Accelera."
      );
      return;
    }

    if (!invoiceNo.trim()) {
      toast.error("Nomor Invoice wajib diisi.");
      return;
    }

    if (!workType.trim()) {
      toast.error("Jenis Pekerjaan / Tagihan wajib diisi.");
      return;
    }

    if (numericAmount <= 0) {
      toast.error("Nilai Tagihan (Rp) harus lebih besar dari Rp 0.");
      return;
    }

    // Dokumen bebas disesuaikan dengan tata cara pembayaran pada Perjanjian (minimal 1 file diunggah)
    if (stagedFiles.length === 0) {
      toast.error(
        "Unggah minimal 1 dokumen penagihan sesuai tata cara pembayaran pada Perjanjian."
      );
      return;
    }

    setSubmitting(true);
    setSubmitStepText(
      "Membuat Nomor Agenda & menyiapkan folder Google Drive..."
    );

    try {
      // LANGKAH 1: POST /api/submissions
      const createResp = await fetch("/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          invoice_no: invoiceNo.trim(),
          invoice_date: invoiceDate.trim() || null,
          billing_period: billingPeriod.trim() || null,
          work_type: workType.trim(),
          contract_po_no: contractPoNo.trim() || null,
          addendum_no: addendumNo.trim() || null,
          input_channel: isInternalCreator ? inputChannel : "PORTAL_MITRA",
          amount: numericAmount,
          notes: notes.trim() || null,
          vendor_id: selectedVendorId,
        }),
      });

      const createJson = (await createResp.json()) as {
        ok: boolean;
        error?: string;
        submission?: {
          id: string;
          agenda_no: string;
          drive_folder_id: string | null;
        };
      };

      if (!createResp.ok || !createJson.ok || !createJson.submission) {
        toast.error(
          createJson.error ?? "Gagal membuat pengajuan tagihan baru."
        );
        setSubmitting(false);
        setSubmitStepText(null);
        return;
      }

      const submission = createJson.submission;

      // LANGKAH 2, 3, 4: Unggah setiap file lewat Google Drive Resumable Upload & simpan metadata
      for (let i = 0; i < stagedFiles.length; i++) {
        const item = stagedFiles[i];
        setSubmitStepText(
          `Mengunggah dokumen (${i + 1}/${stagedFiles.length}): ${
            item.file.name
          }...`
        );
        updateStagedItem(item.localId, {
          status: "uploading",
          progress: 5,
          errorMessage: undefined,
        });

        // 2. Minta Resumable Upload Session URL dari POST /api/uploads/session
        const sessionResp = await fetch("/api/uploads/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            submission_id: submission.id,
            category: item.category,
            file_name: item.file.name,
            mime_type: item.file.type || "application/pdf",
            file_size_bytes: item.file.size,
          }),
        });

        const sessionJson = (await sessionResp.json()) as {
          ok: boolean;
          uploadUrl?: string;
          error?: string;
        };

        if (!sessionResp.ok || !sessionJson.ok || !sessionJson.uploadUrl) {
          const errMsg =
            sessionJson.error ??
            `Gagal mendapatkan sesi upload Google Drive untuk ${item.file.name}`;
          updateStagedItem(item.localId, {
            status: "error",
            errorMessage: errMsg,
          });
          throw new Error(errMsg);
        }

        // 3. Unggah biner langsung (PUT) ke Google Drive dengan progress bar
        const driveFile = await uploadFileToGoogleDriveResumable({
          uploadUrl: sessionJson.uploadUrl,
          file: item.file,
          onProgress: (pct) => {
            updateStagedItem(item.localId, { progress: pct });
          },
        });

        // 4. Simpan drive_file_id ke POST /api/submissions/[id]/documents
        const docResp = await fetch(
          `/api/submissions/${submission.id}/documents`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              category: item.category,
              file_name: item.file.name,
              mime_type: item.file.type || "application/pdf",
              file_size_bytes: item.file.size,
              drive_file_id: driveFile.id,
            }),
          }
        );

        const docJson = (await docResp.json()) as {
          ok: boolean;
          error?: string;
        };

        if (!docResp.ok || !docJson.ok) {
          const errMsg =
            docJson.error ??
            `Gagal menyimpan metadata dokumen ${item.file.name}`;
          updateStagedItem(item.localId, {
            status: "error",
            errorMessage: errMsg,
          });
          throw new Error(errMsg);
        }

        updateStagedItem(item.localId, {
          status: "done",
          progress: 100,
          driveFileId: driveFile.id,
        });
      }

      try {
        window.localStorage.removeItem(draftStorageKey);
      } catch {
        // Abaikan error localStorage
      }

      toast.success(
        `Pengajuan Tagihan berhasil dikirim dengan Nomor Agenda: ${submission.agenda_no}`
      );
      router.push(
        isInternalCreator
          ? `/admin/submissions/${submission.id}`
          : `/mitra/submissions/${submission.id}`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengunggah dokumen penagihan."
      );
      setSubmitting(false);
      setSubmitStepText(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageGuide
        eyebrow={
          isInternalCreator
            ? "Input Tagihan Atas Nama Mitra (Admin Accelera)"
            : "Formulir Pengajuan Tagihan"
        }
        title={
          isInternalCreator
            ? "Input Dokumen Tagihan Mitra (Email / Flashdisk / Loket)"
            : "Ajukan Dokumen Tagihan Baru"
        }
        purpose={
          isInternalCreator
            ? "Gunakan formulir ini untuk membantu menginput dan mengunggah dokumen tagihan dari Mitra yang menyerahkan berkas melalui email, flashdisk, atau loket fisik."
            : "Gunakan formulir ini untuk mendaftarkan tagihan baru dan mengunggah berkas softcopy pendukung. Setelah terkirim, sistem langsung menerbitkan Nomor Agenda unik dan mengantrekan berkas ke Admin Accelera."
        }
        tip="Semua dokumen utama bersifat wajib (termasuk 6 dokumen mutlak & penyesuaian status PKP/Non-PKP) kecuali SPK/PO/WO kondisional & Dokumen Pendukung Lainnya."
        topSlot={
          <Link
            href={isInternalCreator ? "/admin/queue" : "/mitra"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {isInternalCreator
              ? "Kembali ke Antrean Pemeriksaan"
              : "Kembali ke Daftar Tagihan Mitra"}
          </Link>
        }
        steps={[
          {
            title: "Isi Metadata Tagihan",
            description:
              "Masukkan No. Invoice unik, No. PO/Kontrak, jenis pekerjaan, dan nominal tagihan (Rp).",
            badge: "Langkah 1",
            status: "active",
          },
          {
            title: "Unggah Softcopy Wajib",
            description:
              "Lampirkan file Invoice & BAST (serta Faktur Pajak / PO bila ada). Foto > 1 MB otomatis dikompresi.",
            badge: "Langkah 2",
          },
          {
            title: "Dapat Nomor Agenda",
            description:
              "Klik Kirim Pengajuan untuk menyimpan file ke Google Drive Private dan menerbitkan No. Agenda.",
            badge: "Langkah 3",
          },
          {
            title: "Tunggu Pre-Check (1 HK)",
            description:
              "Admin memeriksa softcopy Anda. Bila Pass, Anda akan menerima instruksi mengirim berkas fisik.",
            badge: "Langkah 4",
          },
        ]}
        actions={
          vendor ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-subtle/80 px-4 py-2.5 text-xs">
              <Building2 className="size-4 text-brand-teal" />
              <div>
                <p className="font-semibold text-foreground">{vendor.name}</p>
                <p className="text-muted-foreground">
                  NPWP: {vendor.npwp || "-"}
                </p>
              </div>
            </div>
          ) : undefined
        }
      />

      {!vendor && !isInternalCreator && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <strong>Akun Belum Terhubung ke Vendor:</strong> Profil Anda belum
            memiliki relasi <code>vendor_id</code>. Silakan hubungi Admin
            Accelera untuk mengaitkan akun Anda dengan Perusahaan Mitra.
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* BAGIAN 1: METADATA TAGIHAN */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-4 text-brand-teal" />
              1. Informasi &amp; Metadata Tagihan
            </CardTitle>
            <CardDescription>
              Pastikan Nomor Invoice belum pernah digunakan pada pengajuan aktif
              di perusahaan Anda.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {isInternalCreator && availableVendors.length > 0 && (
              <div className="grid gap-4 rounded-xl border border-brand-teal/30 bg-brand-teal/5 p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="select-vendor">
                    Perusahaan Mitra / Vendor{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="select-vendor"
                    required
                    disabled={submitting}
                    value={selectedVendorId}
                    onChange={(e) => setSelectedVendorId(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/35 dark:bg-card/70"
                  >
                    <option value="">-- Pilih Perusahaan Mitra --</option>
                    {availableVendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} — {v.is_pkp ?? true ? "PKP" : "Non-PKP"}{" "}
                        {v.npwp ? `(${v.npwp})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="select-channel">
                    Saluran Penerimaan Berkas{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="select-channel"
                    disabled={submitting}
                    value={inputChannel}
                    onChange={(e) =>
                      setInputChannel(e.target.value as InputChannel)
                    }
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/35 dark:bg-card/70"
                  >
                    <option value="ADMIN_EMAIL">
                      {INPUT_CHANNEL_LABELS.ADMIN_EMAIL}
                    </option>
                    <option value="ADMIN_FLASHDISK">
                      {INPUT_CHANNEL_LABELS.ADMIN_FLASHDISK}
                    </option>
                    <option value="ADMIN_LOKET">
                      {INPUT_CHANNEL_LABELS.ADMIN_LOKET}
                    </option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="invoice-no">
                  No. Invoice <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="invoice-no"
                  required
                  disabled={submitting}
                  placeholder="Contoh: INV/2026/XI/0042"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Segmen pertama digunakan untuk Nomor Agenda otomatis.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="invoice-date">Tanggal Invoice</Label>
                <Input
                  id="invoice-date"
                  type="date"
                  disabled={submitting}
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="billing-period">Periode Penagihan</Label>
                <Input
                  id="billing-period"
                  disabled={submitting}
                  placeholder="Contoh: Agustus 2026"
                  value={billingPeriod}
                  onChange={(e) => setBillingPeriod(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contract-po-no">No. Kontrak / SPK</Label>
                <Input
                  id="contract-po-no"
                  disabled={submitting}
                  placeholder="Contoh: PKS-ACC/2026/089"
                  value={contractPoNo}
                  onChange={(e) => setContractPoNo(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="addendum-no">
                  No. Addendum / Amendemen Terakhir (Opsional)
                </Label>
                <Input
                  id="addendum-no"
                  disabled={submitting}
                  placeholder="Contoh: ADD-01/PKS-ACC/2026"
                  value={addendumNo}
                  onChange={(e) => setAddendumNo(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="work-type">
                  Jenis Pekerjaan / Tagihan{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="work-type"
                  required
                  disabled={submitting}
                  placeholder="Contoh: Jasa Pemeliharaan Infrastruktur IT Q4"
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount-rp">
                  Nilai Tagihan (Rp) <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                    Rp
                  </span>
                  <Input
                    id="amount-rp"
                    type="text"
                    inputMode="numeric"
                    required
                    disabled={submitting}
                    placeholder="125.000.000"
                    value={amountFormatted}
                    onChange={(e) =>
                      setAmountFormatted(
                        formatNumberInputRupiah(e.target.value)
                      )
                    }
                    className="pl-10 font-mono font-semibold"
                  />
                </div>
                {numericAmount > 0 && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Terbilang: {formatTerbilangRupiah(numericAmount)}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="submission-notes">Catatan Tambahan</Label>
              <Textarea
                id="submission-notes"
                rows={3}
                disabled={submitting}
                placeholder="Tambahkan keterangan termin pembayaran, periode layanan, atau informasi penting lainnya..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* BAGIAN 2: MULTI-FILE UPLOADER TERSTRUKTUR */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <HardDriveUpload className="size-4 text-brand-teal" />
                  2. Multi-File Uploader Dokumen Penagihan
                </CardTitle>
                <CardDescription>
                  Format yang didukung: <code>.pdf</code>, <code>.jpg</code>,{" "}
                  <code>.jpeg</code>, <code>.png</code> (Maksimal 5 MB per
                  file).
                </CardDescription>
              </div>
              <Badge variant="secondary" className="gap-1.5 text-xs">
                <Sparkles className="size-3.5 text-brand-teal" />
                Auto-Compress Foto &gt; 1 MB
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground">
                    Status Perpajakan Mitra:
                  </span>
                  <Badge
                    variant="outline"
                    className={
                      activeIsPkp
                        ? "border-blue-500/35 bg-blue-500/12 text-blue-700 dark:text-blue-300"
                        : "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    }
                  >
                    {activeIsPkp
                      ? "PKP (Pengusaha Kena Pajak)"
                      : "Non-PKP"}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  {activeIsPkp
                    ? "Wajib melampirkan Faktur Pajak (e-Faktur) & SPPKP."
                    : "Wajib melampirkan Surat Pernyataan Non-PKP Asli dari Direksi (menggantikan Faktur Pajak)."}
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                <input
                  type="checkbox"
                  checked={requireSpkPoWo}
                  disabled={submitting}
                  onChange={(e) => setRequireSpkPoWo(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <span className="font-medium text-foreground">
                  Pekerjaan durasi singkat (Wajib SPK/PO/WO)
                </span>
              </label>
            </div>

            <input
              ref={replaceInputRef}
              type="file"
              className="sr-only"
              onChange={(e) => {
                handleReplaceFileChange(e.target.files);
                e.target.value = "";
              }}
            />

            {activeDocCategories.map((meta) => {
              const categoryFiles = getFilesByCategory(meta.category);
              const isCompressing = compressingCategory === meta.category;
              const isDragging = draggingCategory === meta.category;
              const inputId = `file-input-${meta.category}`;

              return (
                <div
                  key={meta.category}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!submitting && !isCompressing) {
                      setDraggingCategory(meta.category);
                    }
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    if (draggingCategory === meta.category) {
                      setDraggingCategory(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingCategory(null);
                    if (!submitting && !isCompressing) {
                      handleSelectFiles(meta.category, e.dataTransfer.files);
                    }
                  }}
                  className={cn(
                    "rounded-2xl border-2 border-dashed p-5 transition-all",
                    isDragging
                      ? "border-brand-teal bg-brand-teal/10 ring-2 ring-brand-teal/25"
                      : categoryFiles.length > 0
                      ? "border-emerald-500/45 bg-emerald-500/6"
                      : "border-border bg-surface-subtle/60 hover:border-brand-teal/50 hover:bg-surface-subtle"
                  )}
                >
                  <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={cn(
                          "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl",
                          isDragging
                            ? "bg-brand-teal text-brand-teal-foreground"
                            : categoryFiles.length > 0
                            ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-brand-teal/12 text-brand-teal"
                        )}
                      >
                        <UploadCloud className="size-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {meta.label}
                          </span>
                          <Badge variant="outline">Sesuai Perjanjian</Badge>
                          {categoryFiles.length > 0 && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/35 bg-emerald-500/12 text-emerald-700 tabular-nums dark:text-emerald-300"
                            >
                              {categoryFiles.length} file dipilih
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {meta.description}
                        </p>
                        <p className="text-xs text-muted-foreground/90">
                          Seret &amp; lepas file ke area ini, atau klik tombol
                          pilih file (maks. 5 MB).
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <input
                        id={inputId}
                        type="file"
                        multiple
                        disabled={submitting || isCompressing}
                        onChange={(e) => {
                          handleSelectFiles(meta.category, e.target.files);
                          e.target.value = "";
                        }}
                        className="sr-only"
                      />
                      <label htmlFor={inputId}>
                        <span className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition hover:border-brand-teal/60 hover:bg-accent hover:text-accent-foreground">
                          {isCompressing ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin text-brand-teal" />
                              Mengompresi...
                            </>
                          ) : categoryFiles.length > 0 ? (
                            <>
                              <Plus className="size-3.5 text-brand-teal" />
                              Tambah File
                            </>
                          ) : (
                            <>
                              <Upload className="size-3.5 text-brand-teal" />
                              Pilih File {meta.category}
                            </>
                          )}
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Daftar file yang sudah dipilih pada kategori ini */}
                  {categoryFiles.length > 0 && (
                    <div className="mt-4 space-y-2.5 border-t border-border/80 pt-3.5">
                      {categoryFiles.map((item) => {
                        const savedPct =
                          item.wasCompressed && item.originalSizeBytes > 0
                            ? Math.max(
                                1,
                                Math.round(
                                  ((item.originalSizeBytes -
                                    item.finalSizeBytes) /
                                    item.originalSizeBytes) *
                                    100
                                )
                              )
                            : 0;

                        return (
                          <div
                            key={item.localId}
                            className="rounded-xl border border-border bg-card p-3 text-xs shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                {item.file.type.startsWith("image/") ? (
                                  <FileImage className="size-4 shrink-0 text-brand-teal" />
                                ) : (
                                  <FileCheck className="size-4 shrink-0 text-primary" />
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-foreground">
                                    {item.file.name}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                                    <span className="font-medium text-foreground">
                                      {formatBytes(item.finalSizeBytes)}
                                    </span>
                                    {item.wasCompressed && (
                                      <Badge
                                        variant="outline"
                                        className="border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                      >
                                        Kompresi -{savedPct}% (dari{" "}
                                        {formatBytes(item.originalSizeBytes)})
                                      </Badge>
                                    )}
                                    {item.driveFileId && (
                                      <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                                        • Drive ID:{" "}
                                        {item.driveFileId.slice(0, 10)}...
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {item.status === "done" && (
                                  <Badge
                                    variant="outline"
                                    className="gap-1 border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                  >
                                    <CheckCircle2 className="size-3" />
                                    Terunggah
                                  </Badge>
                                )}
                                {item.status === "uploading" && (
                                  <span className="font-mono text-xs font-bold text-brand-teal tabular-nums">
                                    {item.progress}%
                                  </span>
                                )}
                                {!submitting && (
                                  <>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={() => triggerReplaceFile(item)}
                                        className="gap-1"
                                        title="Revisi atau ganti file ini sebelum dikirim"
                                      >
                                        <RefreshCw className="size-3" />
                                        Revisi / Ganti
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={() =>
                                          handleRemoveFile(item.localId)
                                        }
                                        className="gap-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                        title="Batalkan / hapus file ini sebelum dikirim"
                                      >
                                        <Trash2 className="size-3" />
                                        Batal
                                      </Button>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Progress Bar Resumable Upload */}
                            {(item.status === "uploading" ||
                              item.status === "done") && (
                              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full bg-brand-teal transition-all duration-200"
                                  style={{ width: `${item.progress}%` }}
                                />
                              </div>
                            )}

                            {item.errorMessage && (
                              <p className="mt-1.5 text-xs font-medium text-destructive">
                                {item.errorMessage}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>

          <CardFooter className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-sm text-muted-foreground">
              {submitStepText ? (
                <span className="inline-flex items-center gap-2 font-semibold text-primary">
                  <Loader2 className="size-4 animate-spin" />
                  {submitStepText}
                </span>
              ) : (
                <span>
                  Total dokumen siap diunggah:{" "}
                  <strong className="text-foreground">
                    {stagedFiles.length} file
                  </strong>{" "}
                  (Sesuaikan dengan tata cara pembayaran pada Perjanjian)
                </span>
              )}
            </div>

            <div className="flex w-full flex-col-reverse items-stretch gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
              <Link href="/mitra" className="w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
              </Link>
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => saveDraftToStorage(true)}
                className="w-full gap-2 sm:w-auto"
              >
                <Save className="size-4" />
                Simpan Draft
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={submitting || (!vendor && !isInternalCreator)}
                className="w-full gap-2 sm:w-auto"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Mengirim &amp; Mengunggah...
                  </>
                ) : (
                  <>
                    <HardDriveUpload className="size-4" />
                    Kirim Pengajuan Tagihan
                  </>
                )}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
