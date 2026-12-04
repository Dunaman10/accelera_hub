import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Vendor } from "@/types";
import { NewSubmissionForm } from "@/app/(protected)/mitra/submissions/new/new-submission-form";

async function AdminNewSubmissionContent() {
  await requireRole(["admin_accelera", "super_admin"]);

  const supabase = await createClient();
  const { data } = await supabase
    .from("vendors")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  const availableVendors: Vendor[] = data ?? [];

  return (
    <NewSubmissionForm
      vendor={null}
      availableVendors={availableVendors}
      isInternalCreator={true}
    />
  );
}

export default function AdminNewSubmissionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Memuat Formulir Input Tagihan Mitra...
        </div>
      }
    >
      <AdminNewSubmissionContent />
    </Suspense>
  );
}
