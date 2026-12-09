import React, { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { adminFetch } from "../adminApi";
import { useAdminPath } from "../useAdminPath";

export default function EmailImportPage() {
  const { t } = useAdminPath();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const payload = await adminFetch("/email-imports");
      setRows(payload.imports || []);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const review = async (id, status) => {
    setError("");
    try {
      await adminFetch(`/email-imports/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold mb-2">{t.importsTitle}</h1>
      <p className="text-slate-700 mb-4 max-w-3xl">{t.importsBody}</p>
      {error && <p className="text-red-700 mb-3">{error}</p>}
      {rows.length === 0 ? <p>{t.importsEmpty}</p> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="bg-white rounded shadow p-4">
              <p className="font-medium">{(row.attachment_names || []).join(", ") || t.none}</p>
              <p className="text-sm text-slate-600">{row.mailbox} · {row.received_at || "—"}</p>
              <p className="text-sm text-slate-600">{t.proposedMatch}: {row.matched_customer_id || t.none}</p>
              <div className="flex gap-2 mt-3">
                <button type="button" className="bg-blue-700 text-white px-3 py-2 rounded" onClick={() => review(row.id, "approved")}>{t.approve}</button>
                <button type="button" className="bg-slate-200 px-3 py-2 rounded" onClick={() => review(row.id, "rejected")}>{t.reject}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
