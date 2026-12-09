import { supabase } from "../infrastructure/supabaseClient.js";

export async function requireAdmin(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return res.status(401).json({ error: "signin_required" });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "signin_required" });

  const { data: row, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (adminError) return res.status(500).json({ error: "admin_check_failed" });
  if (!row) return res.status(403).json({ error: "staff_only" });

  req.staffUser = data.user;
  next();
}
