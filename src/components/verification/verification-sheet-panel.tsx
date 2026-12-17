"use client";

import * as React from "react";
import {
  CheckSquare,
  ClipboardList,
  Loader2,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  BillingSubmission,
  SubmissionDocument,
  Vendor,
  VerificationDocCheckItem,
  VerificationFindingItem,
  VerificationSummaryChecks,
} from "@/types";
import {
  formatDateWIB,
  formatRupiah,
  VERIFICATION_DOC_TEMPLATE,
} from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface VerificationSheetPanelProps {
  submission: BillingSubmission;
  vendor: Vendor | null;
  documents: SubmissionDocument[];
  roleLabel?: string;
}

const DOC_DETAIL_CHECKLIST = [
  { key: "no", label: "No" },
  { key: "tanggal", label: "Tanggal" },
  { key: "nominal", label: "Nominal" },
  { key: "nama_pekerjaan", label: "Nama Pekerjaan" },
  { key: "periode", label: "Durasi/Periode" },
  { key: "pejabat_ttd", label: "Pejabat TTD" },
] as const;

export function VerificationSheetPanel({
  submission,
  vendor,
  documents,
  roleLabel = "Admin Accelera",
}: VerificationSheetPanelProps) {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [receivedFromAcceleraDate, setReceivedFromAcceleraDate] =
    React.useState("");
  const [docChecks, setDocChecks] = React.useState<VerificationDocCheckItem[]>(
    []
  );
  const [summaryChecks, setSummaryChecks] =
    React.useState<VerificationSummaryChecks>({});
  const [findingsList, setFindingsList] = React.useState<
    VerificationFindingItem[]
  >([]);
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    async function loadSheet() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/submissions/${submission.id}/verification-sheet`,
          { cache: "no-store" }
        );
        const json = (await res.json()) as {
          ok: boolean;
          sheet?: {
            received_from_accelera_date?: string;
            doc_checks?: VerificationDocCheckItem[];
            summary_checks?: VerificationSummaryChecks;
            findings_list?: VerificationFindingItem[];
            updated_at?: string | null;
          };
        };
        if (!active) return;
        if (res.ok && json.ok && json.sheet) {
          setReceivedFromAcceleraDate(
            json.sheet.received_from_accelera_date ?? ""
          );
          setDocChecks(json.sheet.doc_checks ?? []);
          setSummaryChecks(json.sheet.summary_checks ?? {});
          setFindingsList(json.sheet.findings_list ?? []);
          setLastSavedAt(json.sheet.updated_at ?? null);
        }
      } catch {
        // Fallback default checklist bila tabel belum siap
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSheet();
    return () => {
      active = false;
    };
  }, [submission.id]);

  function handleAutoDetectUploads() {
    const uploadedSet = new Set(
      documents.filter((d) => d.is_latest).map((d) => d.category)
    );
    const today = new Date().toISOString().slice(0, 10);
    setDocChecks((prev) =>
      prev.map((item) => {
        const tmpl = VERIFICATION_DOC_TEMPLATE.find((t) => t.key === item.key);
        const hasDoc = tmpl?.docCategory
          ? uploadedSet.has(tmpl.docCategory)
          : item.ada;
        return {
          ...item,
          ada: hasDoc,
          tanggal: item.tanggal || today,
        };
      })
    );
    toast.success("Status 'Ada' disinkronkan dari dokumen yang sudah diunggah.");
  }

  function updateDocCheck(
    key: string,
    patch: Partial<VerificationDocCheckItem>
  ) {
    setDocChecks((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        // Mutual exclusion antara Sesuai & Tidak Sesuai
        if (patch.sesuai === true) next.tidak_sesuai = false;
        if (patch.tidak_sesuai === true) next.sesuai = false;
        return next;
      })
    );
  }

  function addFindingRow() {
    const today = new Date().toISOString().slice(0, 10);
    setFindingsList((prev) => [
      ...prev,
      {
        id: `finding-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        temuan: "",
        tindakan_perbaikan: "",
        pic: "Mitra / Vendor",
        target_penyelesaian: "",
        status: "Terbuka",
        tanggal: today,
        created_by_role: roleLabel,
      },
    ]);
  }

  function updateFindingRow(
    id: string,
    patch: Partial<VerificationFindingItem>
  ) {
    setFindingsList((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...patch } : f))
    );
  }

  function removeFindingRow(id: string) {
    setFindingsList((prev) => prev.filter((f) => f.id !== id));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/submissions/${submission.id}/verification-sheet`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            received_from_accelera_date: receivedFromAcceleraDate || null,
            doc_checks: docChecks,
            summary_checks: summaryChecks,
            findings_list: findingsList,
          }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        sheet?: { updated_at?: string };
      };

      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Gagal menyimpan Lembaran Verifikasi.");
        return;
      }

      setLastSavedAt(json.sheet?.updated_at ?? new Date().toISOString());
      toast.success("Lembaran Verifikasi berhasil disimpan.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan Lembaran Verifikasi."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleOpenPdf() {
    window.open(
      `/api/submissions/${submission.id}/verification-sheet/pdf`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <Card className="border-primary/25 shadow-xs">
      <CardHeader className="border-b bg-muted/20 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="size-4 text-brand-teal" />
              Form Hasil Verifikasi &amp; Validasi Dokumen Penagihan (O1)
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Checklist resmi 10 dokumen penagihan, 7 poin hasil verifikasi, dan
              catatan temuan lintas divisi (Usaha / Akuntansi / Keuangan).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAutoDetectUploads}
              disabled={loading || saving}
              className="gap-1.5 text-xs"
            >
              <Sparkles className="size-3.5 text-brand-teal" />
              Sinkron Upload
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenPdf}
              disabled={loading}
              className="gap-1.5 text-xs"
            >
              <Printer className="size-3.5" />
              Cetak PDF
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={loading || saving}
              className="gap-1.5 text-xs"
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              Simpan Lembaran
            </Button>
          </div>
        </div>
        {lastSavedAt && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Terakhir disimpan: {formatDateWIB(lastSavedAt)}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Memuat Lembaran Verifikasi...
          </div>
        ) : (
          <>
            {/* BAGIAN A: IDENTITAS PENAGIHAN */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold tracking-wide text-primary uppercase">
                  A. Identitas Penagihan
                </h4>
                <Badge variant="outline" className="text-[10px]">
                  Status Pajak: {vendor?.is_pkp ?? true ? "PKP" : "Non-PKP"}
                </Badge>
              </div>
              <div className="grid gap-3 rounded-xl border bg-muted/20 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Nama Vendor</span>
                  <p className="font-semibold">{vendor?.name || "-"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Pekerjaan</span>
                  <p className="font-semibold">{submission.work_type || "-"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Periode Penagihan</span>
                  <p className="font-semibold">
                    {submission.billing_period || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">No. Kontrak / SPK</span>
                  <p className="font-mono font-semibold">
                    {submission.contract_po_no || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    No. Addendum Terakhir
                  </span>
                  <p className="font-mono font-semibold">
                    {submission.addendum_no || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    No. &amp; Tanggal Invoice
                  </span>
                  <p className="font-mono font-semibold">
                    {submission.invoice_no} (
                    {submission.invoice_date
                      ? formatDateWIB(submission.invoice_date)
                      : "-"}
                    )
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Nilai Tagihan</span>
                  <p className="font-mono font-bold text-primary">
                    {formatRupiah(Number(submission.amount ?? 0))}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Tgl Diterima dari Mitra
                  </span>
                  <p className="font-semibold">
                    {formatDateWIB(submission.received_date)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="tgl-diterima-akselera"
                    className="text-xs text-muted-foreground"
                  >
                    Tgl Diterima dari Akselera
                  </Label>
                  <Input
                    id="tgl-diterima-akselera"
                    type="date"
                    value={receivedFromAcceleraDate}
                    onChange={(e) =>
                      setReceivedFromAcceleraDate(e.target.value)
                    }
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* BAGIAN B: HASIL VERIFIKASI & VALIDASI DOKUMEN */}
            <div className="space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary uppercase">
                <CheckSquare className="size-3.5" />
                B. Hasil Verifikasi &amp; Validasi Dokumen (10 Item)
              </h4>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                    <tr>
                      <th className="w-9 px-2.5 py-2 text-center">No</th>
                      <th className="px-2.5 py-2">Dokumen yang Diverifikasi</th>
                      <th className="w-36 px-2.5 py-2">Sifat Dokumen</th>
                      <th className="w-14 px-2 py-2 text-center">Ada</th>
                      <th className="w-16 px-2 py-2 text-center">Sesuai</th>
                      <th className="w-20 px-2 py-2 text-center">
                        Tdk Sesuai
                      </th>
                      <th className="px-2.5 py-2">Catatan / Hasil Verifikasi</th>
                      <th className="w-32 px-2.5 py-2">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docChecks.map((item, idx) => (
                      <tr key={item.key} className="hover:bg-muted/20">
                        <td className="px-2.5 py-2 text-center font-mono text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 font-medium text-foreground">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {item.label}
                            </span>
                            {(() => {
                              const checkedCount = DOC_DETAIL_CHECKLIST.filter(
                                (dc) => Boolean(item.detail_checks?.[dc.key])
                              ).length;
                              return checkedCount > 0 ? (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                                  {checkedCount}/{DOC_DETAIL_CHECKLIST.length}
                                </span>
                              ) : null;
                            })()}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {DOC_DETAIL_CHECKLIST.map((dc) => {
                              const checked = Boolean(
                                item.detail_checks?.[dc.key]
                              );
                              return (
                                <label
                                  key={dc.key}
                                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors select-none ${
                                    checked
                                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                                      : "border-border/70 bg-muted/30 text-muted-foreground hover:border-border hover:bg-muted/60 hover:text-foreground"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) =>
                                      updateDocCheck(item.key, {
                                        detail_checks: {
                                          ...(item.detail_checks ?? {}),
                                          [dc.key]: e.target.checked,
                                        },
                                      })
                                    }
                                    className="size-3 accent-emerald-500"
                                  />
                                  {dc.label}
                                </label>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            aria-label={`Sifat dokumen ${item.label}`}
                            value={item.requirement_type ?? "MANDATORI"}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                requirement_type: e.target.value as
                                  | "MANDATORI"
                                  | "NON_MANDATORI"
                                  | "KONDISIONAL",
                              })
                            }
                            className="h-7 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground"
                          >
                            <option value="MANDATORI">Mandatori</option>
                            <option value="NON_MANDATORI">Non-Mandatori</option>
                            <option value="KONDISIONAL">Kondisional</option>
                          </select>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={item.ada}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                ada: e.target.checked,
                              })
                            }
                            className="size-4 accent-primary"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={item.sesuai}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                sesuai: e.target.checked,
                              })
                            }
                            className="size-4 accent-emerald-600"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={item.tidak_sesuai}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                tidak_sesuai: e.target.checked,
                              })
                            }
                            className="size-4 accent-destructive"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <Input
                            value={item.catatan}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                catatan: e.target.value,
                              })
                            }
                            placeholder="Catatan..."
                            className="h-7 text-xs"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <Input
                            type="date"
                            value={item.tanggal}
                            onChange={(e) =>
                              updateDocCheck(item.key, {
                                tanggal: e.target.value,
                              })
                            }
                            className="h-7 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* BAGIAN C: HASIL VERIFIKASI (7 POIN) */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold tracking-wide text-primary uppercase">
                C. Hasil Verifikasi (Ringkasan)
              </h4>
              <div className="grid gap-3 rounded-xl border bg-muted/15 p-3.5 text-xs sm:grid-cols-2">
                {[
                  {
                    field: "kelengkapan_dokumen" as const,
                    dateField: "kelengkapan_dokumen_date" as const,
                    label: "1. Kelengkapan Dokumen",
                    options: ["Lengkap & Sesuai", "Tidak Lengkap"],
                  },
                  {
                    field: "kesesuaian_nilai" as const,
                    dateField: "kesesuaian_nilai_date" as const,
                    label: "2. Kesesuaian Nilai Tagihan",
                    options: ["Sesuai", "Tidak Sesuai"],
                  },
                  {
                    field: "kesesuaian_kontrak" as const,
                    dateField: "kesesuaian_kontrak_date" as const,
                    label: "3. Kesesuaian Kontrak / SPK",
                    options: ["Sesuai", "Tidak Sesuai"],
                  },
                  {
                    field: "kesesuaian_pekerjaan" as const,
                    dateField: "kesesuaian_pekerjaan_date" as const,
                    label: "4. Kesesuaian Pekerjaan / Barang",
                    options: ["Sesuai", "Tidak Sesuai"],
                  },
                  {
                    field: "kesesuaian_pajak" as const,
                    dateField: "kesesuaian_pajak_date" as const,
                    label: "5. Kesesuaian Data Pajak",
                    options: ["Sesuai", "Tidak Sesuai"],
                  },
                  {
                    field: "kelayakan_pembayaran" as const,
                    dateField: "kelayakan_pembayaran_date" as const,
                    label: "6. Kelayakan Diproses Pembayaran",
                    options: ["Layak", "Tidak Layak"],
                  },
                  {
                    field: "status_akhir" as const,
                    dateField: "status_akhir_date" as const,
                    label: "7. Status Akhir",
                    options: ["APPROVED", "REVISI", "DITOLAK"],
                  },
                ].map((row) => (
                  <div
                    key={row.field}
                    className="space-y-1.5 rounded-lg border bg-background p-2.5"
                  >
                    <Label className="text-xs font-semibold">{row.label}</Label>
                    <div className="flex gap-2">
                      <select
                        value={(summaryChecks[row.field] as string) ?? ""}
                        onChange={(e) =>
                          setSummaryChecks((prev) => ({
                            ...prev,
                            [row.field]: e.target.value,
                            [row.dateField]:
                              prev[row.dateField] ||
                              new Date().toISOString().slice(0, 10),
                          }))
                        }
                        className="flex h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="">-- Pilih Hasil --</option>
                        {row.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="date"
                        value={(summaryChecks[row.dateField] as string) ?? ""}
                        onChange={(e) =>
                          setSummaryChecks((prev) => ({
                            ...prev,
                            [row.dateField]: e.target.value,
                          }))
                        }
                        className="h-8 w-32 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* BAGIAN D: CATATAN / TEMUAN VERIFIKASI */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold tracking-wide text-primary uppercase">
                    D. Catatan / Temuan Verifikasi
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Dapat diisi oleh Usaha / Akuntansi / Keuangan bila ada
                    temuan untuk disampaikan ke Akselera.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addFindingRow}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="size-3.5" />
                  Tambah Temuan
                </Button>
              </div>

              {findingsList.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-muted/20 py-5 text-center text-xs text-muted-foreground">
                  Belum ada catatan temuan. Klik &ldquo;Tambah Temuan&rdquo;
                  bila ditemukan ketidaksesuaian.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {findingsList.map((f, idx) => (
                    <div
                      key={f.id}
                      className="grid gap-2 rounded-xl border bg-muted/15 p-3 text-xs sm:grid-cols-2 lg:grid-cols-6"
                    >
                      <div className="space-y-1 lg:col-span-2">
                        <Label className="text-[11px]">
                          #{idx + 1} Temuan / Ketidaksesuaian
                        </Label>
                        <Input
                          value={f.temuan}
                          onChange={(e) =>
                            updateFindingRow(f.id, { temuan: e.target.value })
                          }
                          placeholder="Uraian temuan..."
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1 lg:col-span-2">
                        <Label className="text-[11px]">
                          Tindakan Perbaikan
                        </Label>
                        <Input
                          value={f.tindakan_perbaikan}
                          onChange={(e) =>
                            updateFindingRow(f.id, {
                              tindakan_perbaikan: e.target.value,
                            })
                          }
                          placeholder="Tindakan yang diperlukan..."
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">PIC &amp; Status</Label>
                        <div className="flex gap-1.5">
                          <Input
                            value={f.pic}
                            onChange={(e) =>
                              updateFindingRow(f.id, { pic: e.target.value })
                            }
                            placeholder="PIC"
                            className="h-8 text-xs"
                          />
                          <select
                            value={f.status}
                            onChange={(e) =>
                              updateFindingRow(f.id, { status: e.target.value })
                            }
                            className="h-8 rounded-md border border-input bg-background px-1.5 text-xs"
                          >
                            <option value="Terbuka">Terbuka</option>
                            <option value="Proses">Proses</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex items-end gap-1.5">
                        <div className="flex-1 space-y-1">
                          <Label className="text-[11px]">Target Selesai</Label>
                          <Input
                            type="date"
                            value={f.target_penyelesaian}
                            onChange={(e) =>
                              updateFindingRow(f.id, {
                                target_penyelesaian: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => removeFindingRow(f.id)}
                          title="Hapus baris temuan"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
