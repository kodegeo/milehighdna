import { supabase } from "../infrastructure/supabaseClient.js";
import { writeAudit } from "./audit.js";

export async function listEmailImports(req, res) {
  const { data, error } = await supabase
    .from("email_imports")
    .select("id, mailbox, received_at, attachment_names, matched_customer_id, status, reviewed_at")
    .eq("status", "pending_review")
    .order("received_at", { ascending: false })
    .limit(100);

  if (error) return res.status(500).json({ error: "imports_unavailable" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "email_import.list",
    targetTable: "email_imports",
    metadata: { count: (data || []).length },
  });

  res.json({
    imports: data || [],
    note: "The mailbox agent is not connected. Approving a row only records the decision.",
  });
}

export async function reviewEmailImport(req, res) {
  const decision = req.body?.status;
  if (decision !== "approved" && decision !== "rejected") {
    return res.status(400).json({ error: "decision_invalid" });
  }

  const existing = await supabase
    .from("email_imports")
    .select("id, status")
    .eq("id", req.params.id)
    .maybeSingle();
  if (existing.error) return res.status(500).json({ error: "imports_unavailable" });
  if (!existing.data) return res.status(404).json({ error: "import_not_found" });
  if (existing.data.status !== "pending_review") return res.status(409).json({ error: "import_already_reviewed" });

  const update = await supabase
    .from("email_imports")
    .update({
      status: decision,
      reviewed_by: req.staffUser.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", existing.data.id)
    .eq("status", "pending_review");
  if (update.error) return res.status(500).json({ error: "import_save_failed" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "email_import.review",
    targetTable: "email_imports",
    targetId: existing.data.id,
    metadata: { status: decision },
  });

  res.json({ ok: true });
}
