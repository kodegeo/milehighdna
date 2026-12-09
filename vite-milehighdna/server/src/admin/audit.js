import { supabase } from "../infrastructure/supabaseClient.js";

export async function writeAudit({ userId, action, targetTable, targetId, customerId, metadata }) {
  const { error } = await supabase.from("audit_log").insert({
    user_id: userId,
    action,
    target_table: targetTable || null,
    target_id: targetId == null ? null : String(targetId),
    customer_id: customerId == null ? null : String(customerId),
    metadata: metadata || {},
  });
  if (error) console.error("audit_log insert failed:", error.message);
}
