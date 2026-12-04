import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VERIFICATION_DOC_TEMPLATE } from "@/lib/constants";
import { generateVerificationSheetPdf } from "@/lib/pdf/verification-sheet-pdf";
import type {
  VerificationDocCheckItem,
  VerificationFindingItem,
  VerificationSummaryChecks,
} from "@/types";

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

    const { data: submission, error: subError } = await supabase
      .from("billing_submissions")
      .select("*")
      .eq("id", submissionId)
      .maybeSingle();

    if (subError || !submission) {
      return NextResponse.json(
        { ok: false, error: "Pengajuan tagihan tidak ditemukan." },
        { status: 404 }
      );
    }

    const [{ data: vendor }, { data: sheet }, { data: docs }] =
      await Promise.all([
        supabase
          .from("vendors")
          .select("*")
          .eq("id", submission.vendor_id)
          .maybeSingle(),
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

    const savedDocChecks =
      sheet && Array.isArray(sheet.doc_checks)
        ? (sheet.doc_checks as unknown as VerificationDocCheckItem[])
        : [];

    const docChecks: VerificationDocCheckItem[] =
      savedDocChecks.length > 0
        ? savedDocChecks
        : VERIFICATION_DOC_TEMPLATE.map((item) => ({
            key: item.key,
            label: item.label,
            ada: item.docCategory ? uploadedCats.has(item.docCategory) : false,
            sesuai: false,
            tidak_sesuai: false,
            catatan: "",
            tanggal: todayIso,
          }));

    const summaryChecks: VerificationSummaryChecks = sheet?.summary_checks
      ? (sheet.summary_checks as unknown as VerificationSummaryChecks)
      : {};

    const findingsList: VerificationFindingItem[] =
      sheet && Array.isArray(sheet.findings_list)
        ? (sheet.findings_list as unknown as VerificationFindingItem[])
        : [];

    const pdfBytes = await generateVerificationSheetPdf({
      submission,
      vendor: vendor ?? null,
      receivedFromAcceleraDate: sheet?.received_from_accelera_date ?? null,
      docChecks,
      summaryChecks,
      findingsList,
    });

    const safeAgenda = submission.agenda_no.replace(/[^a-zA-Z0-9_-]/g, "_");

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Lembaran-Verifikasi-${safeAgenda}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat PDF Lembaran Verifikasi.",
      },
      { status: 500 }
    );
  }
}
