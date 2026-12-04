-- ==============================================================================
-- ACCELERA HUB — MIGRATION 004
-- Penambahan:
-- 1. Status Pajak Mitra (PKP / Non-PKP) pada tabel `vendors`
-- 2. Identitas Penagihan tambahan (`billing_period`, `invoice_date`, `addendum_no`, `input_channel`)
-- 3. Ekspansi enum `doc_category` (6 Wajib Mutlak + PKP/Non-PKP + BAPP + SPK/PO/WO)
-- 4. Tabel `verification_sheets` untuk Checklist & Cetak Lembaran Verifikasi (O1)
-- ==============================================================================

-- 1. Ekspansi enum doc_category (idempotent)
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'SURAT_PERMOHONAN';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'KWITANSI';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'BAPP';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'NPWP';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'SPPKP';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'SURAT_NON_PKP';
ALTER TYPE public.doc_category ADD VALUE IF NOT EXISTS 'SPK_PO_WO';

-- 2. Tambah status PKP pada master vendors (default true = PKP)
ALTER TABLE public.vendors
  ADD COLUMN IF NOT EXISTS is_pkp BOOLEAN NOT NULL DEFAULT true;

-- 3. Tambah field Identitas Penagihan (sesuai Lembaran Verifikasi Bagian A) & saluran input
ALTER TABLE public.billing_submissions
  ADD COLUMN IF NOT EXISTS billing_period TEXT,
  ADD COLUMN IF NOT EXISTS invoice_date DATE,
  ADD COLUMN IF NOT EXISTS addendum_no TEXT,
  ADD COLUMN IF NOT EXISTS input_channel TEXT NOT NULL DEFAULT 'PORTAL_MITRA';

-- 4. Tabel verification_sheets (1-to-1 per billing_submission)
CREATE TABLE IF NOT EXISTS public.verification_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES public.billing_submissions(id) ON DELETE CASCADE,
  received_from_accelera_date DATE,
  doc_checks JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary_checks JSONB NOT NULL DEFAULT '{}'::jsonb,
  findings_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_sheets_submission_id
  ON public.verification_sheets(submission_id);

-- 5. Enable RLS pada verification_sheets
ALTER TABLE public.verification_sheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Internal users can read verification sheets" ON public.verification_sheets;
CREATE POLICY "Internal users can read verification sheets"
  ON public.verification_sheets
  FOR SELECT
  USING (public.is_internal_user());

DROP POLICY IF EXISTS "Mitra can read own verification sheets" ON public.verification_sheets;
CREATE POLICY "Mitra can read own verification sheets"
  ON public.verification_sheets
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.billing_submissions bs
      WHERE bs.id = verification_sheets.submission_id
        AND bs.vendor_id = public.current_user_vendor_id()
    )
  );

DROP POLICY IF EXISTS "Internal users can insert verification sheets" ON public.verification_sheets;
CREATE POLICY "Internal users can insert verification sheets"
  ON public.verification_sheets
  FOR INSERT
  WITH CHECK (public.is_internal_user());

DROP POLICY IF EXISTS "Internal users can update verification sheets" ON public.verification_sheets;
CREATE POLICY "Internal users can update verification sheets"
  ON public.verification_sheets
  FOR UPDATE
  USING (public.is_internal_user())
  WITH CHECK (public.is_internal_user());
