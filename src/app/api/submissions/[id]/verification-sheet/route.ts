import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { VERIFICATION_DOC_TEMPLATE } from "@/lib/constants";
import type {
  Json,
  VerificationDocCheckItem,
  VerificationFindingItem,
  VerificationSummaryChecks,
} from "@/types";

const DocCheckItemSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  requirement_type: z
    .enum(["MANDATORI", "NON_MANDATORI", "KONDISIONAL"])
    .optional(),
  ada: z.boolean().default(false),
  sesuai: z.boolean().default(false),
  tidak_sesuai: z.boolean().default(false),
  detail_checks: z.record(z.string(), z.boolean()).optional(),
  catatan: z.string().default(""),
  tanggal: z.string().default(""),
});

const SummaryChecksSchema = z.object({
  kelengkapan_dokumen: z
    .enum(["Lengkap & Sesuai", "Tidak Lengkap", ""])
    .optional(),
  kelengkapan_dokumen_date: z.string().optional(),
  kesesuaian_nilai: z.enum(["Sesuai", "Tidak Sesuai", ""]).optional(),
  kesesuaian_nilai_date: z.string().optional(),
  kesesuaian_kontrak: z.enum(["Sesuai", "Tidak Sesuai", ""]).optional(),
  kesesuaian_kontrak_date: z.string().optional(),
  kesesuaian_pekerjaan: z.enum(["Sesuai", "Tidak Sesuai", ""]).optional(),
  kesesuaian_pekerjaan_date: z.string().optional(),
  kesesuaian_pajak: z.enum(["Sesuai", "Tidak Sesuai", ""]).optional(),
  kesesuaian_pajak_date: z.string().optional(),
  kelayakan_pembayaran: z.enum(["Layak", "Tidak Layak", ""]).optional(),
  kelayakan_pembayaran_date: z.string().optional(),
  status_akhir: z.enum(["APPROVED", "REVISI", "DITOLAK", ""]).optional(),
  status_akhir_date: z.string().optional(),
});

const FindingItemSchema = z.object({
  id: z.string().min(1),
  temuan: z.string().default(""),
  tindakan_perbaikan: z.string().default(""),
  pic: z.string().default(""),
  target_penyelesaian: z.string().default(""),
  status: z.string().default("Terbuka"),
  tanggal: z.string().default(""),
  created_by_role: z.string().optional(),
});

const SaveVerificationSheetSchema = z.object({
  received_from_accelera_date: z.string().trim().nullable().optional(),
  doc_checks: z.array(DocCheckItemSchema),
  summary_checks: SummaryChecksSchema,
  findings_list: z.array(FindingItemSchema),
});

function buildDefaultDocChecks(
  uploadedCategories: Set<string>,
  todayIso: string
): VerificationDocCheckItem[] {
  return VERIFICATION_DOC_TEMPLATE.map((item) => {
    const hasDoc = item.docCategory
      ? uploadedCategories.has(item.docCategory)
      : false;
    return {
      key: item.key,
      label: item.label,
      ada: hasDoc,
      sesuai: false,
      tidak_sesuai: false,
      catatan: "",
      tanggal: todayIso,
    };
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: submissionId } = await context.params;
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const [{ data: existingSheet }, { data: docs }] = await Promise.all([
      supabase
        .from("verification_sheets")
        .select("*")
        .eq("submission_id", submissionId)
        .maybeSingle(),
      supabase
        .from("submission_documents")
        .select("category")
        .eq("submission_id", submissionId)
        .eq("is_latest", true),
    ]);

    const uploadedCats = new Set((docs ?? []).map((d) => d.category));
    const todayIso = new Date().toISOString().slice(0, 10);

    if (existingSheet) {
      const savedDocChecks = Array.isArray(existingSheet.doc_checks)
        ? (existingSheet.doc_checks as unknown as VerificationDocCheckItem[])
        : [];
      return NextResponse.json({
        ok: true,
        sheet: {
          received_from_accelera_date:
            existingSheet.received_from_accelera_date ?? "",
          doc_checks:
            savedDocChecks.length > 0
              ? savedDocChecks
              : buildDefaultDocChecks(uploadedCats, todayIso),
          summary_checks:
            (existingSheet.summary_checks as unknown as VerificationSummaryChecks) ??
            {},
          findings_list: Array.isArray(existingSheet.findings_list)
            ? (existingSheet.findings_list as unknown as VerificationFindingItem[])
            : [],
          updated_at: existingSheet.updated_at,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      sheet: {
        received_from_accelera_date: todayIso,
        doc_checks: buildDefaultDocChecks(uploadedCats, todayIso),
        summary_checks: {} as VerificationSummaryChecks,
        findings_list: [] as VerificationFindingItem[],
        updated_at: null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat Lembaran Verifikasi.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: submissionId } = await context.params;
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || !profile.is_active || profile.role === "mitra") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Forbidden: Hanya tim internal (Admin Accelera, PIC Usaha, Akuntansi, Divisi Usaha) yang dapat mengisi Lembaran Verifikasi.",
        },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = SaveVerificationSheetSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            "Data Lembaran Verifikasi tidak valid.",
        },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const nowIso = new Date().toISOString();

    const { data: saved, error: upsertError } = await supabase
      .from("verification_sheets")
      .upsert(
        {
          submission_id: submissionId,
          received_from_accelera_date:
            payload.received_from_accelera_date || null,
          doc_checks: payload.doc_checks as unknown as Json,
          summary_checks: payload.summary_checks as unknown as Json,
          findings_list: payload.findings_list as unknown as Json,
          updated_by: user.id,
          updated_at: nowIso,
        },
        { onConflict: "submission_id" }
      )
      .select("*")
      .single();

    if (upsertError || !saved) {
      return NextResponse.json(
        {
          ok: false,
          error:
            upsertError?.message ??
            "Gagal menyimpan Lembaran Verifikasi. Pastikan migrasi 004 sudah dijalankan di Supabase.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      sheet: saved,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyimpan Lembaran Verifikasi.",
      },
      { status: 500 }
    );
  }
}
