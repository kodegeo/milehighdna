import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminShell from "../AdminShell";
import { adminFetch } from "../adminApi";
import { prepareUploadFile } from "../prepareUploadFile";
import { useAdminPath } from "../useAdminPath";

const groups = ["result", "consent_signed", "id_document", "receipt", "other"];

export default function CustomerProfilePage() {
  const { id } = useParams();
  const { base, t } = useAdminPath();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [uploadType, setUploadType] = useState("id_document");
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [sendDocumentId, setSendDocumentId] = useState("");
  const [sendLanguage, setSendLanguage] = useState("en");

  const load = async () => {
    setError("");
    try {
      const next = await adminFetch(`/customers/${id}`);
      setPayload(next);
      setNotes(next.customer.notes || "");
      setSendLanguage(next.customer.preferred_language || "en");
      const firstResult = (next.documents || []).find((doc) => doc.doc_type === "result");
      if (firstResult) setSendDocumentId(firstResult.id);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const saveNotes = async () => {
    setMessage("");
    try {
      await adminFetch(`/customers/${id}`, { method: "PATCH", body: JSON.stringify({ notes }) });
      setMessage(t.saved);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const prepared = await prepareUploadFile(file);
      const body = new FormData();
      body.append("file", prepared);
      body.append("customer_id", id);
      body.append("doc_type", uploadType);
      await adminFetch("/documents", { method: "POST", body });
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const download = async (documentId) => {
    const days = Number(expiresInDays);
    try {
      const result = await adminFetch(`/documents/${documentId}/download`, {
        method: "POST",
        body: JSON.stringify({ expires_in_days: days }),
      });
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const replace = async (documentId, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const prepared = await prepareUploadFile(file);
      const body = new FormData();
      body.append("file", prepared);
      await adminFetch(`/documents/${documentId}/replace`, { method: "POST", body });
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const confirmRemove = async () => {
    try {
      await adminFetch(`/documents/${pendingDelete.id}/soft-delete`, {
        method: "POST",
        body: JSON.stringify({ confirm: true }),
      });
      setPendingDelete(null);
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const toggleVisible = async (document) => {
    try {
      await adminFetch(`/documents/${document.id}/visibility`, {
        method: "PATCH",
        body: JSON.stringify({ visible_to_customer: !document.visible_to_customer }),
      });
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const send = async () => {
    setMessage("");
    try {
      await adminFetch("/result-sends", {
        method: "POST",
        body: JSON.stringify({
          customer_id: id,
          document_id: sendDocumentId,
          expires_in_days: Number(expiresInDays),
          language: sendLanguage,
        }),
      });
      setMessage(t.sent);
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const resend = async () => {
    setMessage("");
    try {
      await adminFetch("/result-sends/resend", {
        method: "POST",
        body: JSON.stringify({ customer_id: id, expires_in_days: Number(expiresInDays) }),
      });
      setMessage(t.sent);
      await load();
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  if (!payload) {
    return <AdminShell><p>{error || t.loading}</p></AdminShell>;
  }

  const { customer, participants, consents, documents, sends, audit, legacyResults } = payload;
  const resultDocs = documents.filter((doc) => doc.doc_type === "result");

  return (
    <AdminShell>
      <Link to={`${base}/customers`} className="text-sm text-blue-700">{t.back}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mt-2 mb-4">
        <div>
          <h1 className="text-2xl font-semibold">{customer.first_name} {customer.last_name}</h1>
          <p className="text-slate-600">{customer.email} {customer.phone}</p>
          <p className="text-slate-600">{t.customerCode}: {customer.customer_code || "—"} · {t.accessCode}: {customer.access_code || "—"}</p>
          <p className="text-slate-600">{t.dob}: {customer.date_of_birth || "—"} · {t.testType}: {customer.test_type || "—"} · {t.participants}: {participants.length}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`${base}/customers/${id}/consent`} className="bg-blue-700 text-white px-4 py-2 rounded">{t.startConsent}</Link>
          <button type="button" className="bg-slate-800 text-white px-4 py-2 rounded" onClick={resend}>{t.resend}</button>
        </div>
      </div>

      {error && <p className="text-red-700 mb-3">{error}</p>}
      {message && <p className="text-green-700 mb-3">{message}</p>}

      <section className="bg-white rounded shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">{t.notes}</h2>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full border rounded p-2 min-h-24" />
        <button type="button" className="mt-2 bg-blue-700 text-white px-4 py-2 rounded" onClick={saveNotes}>{t.save}</button>
      </section>

      <section className="bg-white rounded shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">{t.participants}</h2>
        {participants.length === 0 ? <p className="text-slate-600">{t.none}</p> : (
          <ul className="space-y-1 text-sm">
            {participants.map((person) => (
              <li key={person.id}>{person.first_name} {person.last_name} · {person.date_of_birth || "—"} · {person.relationship || ""}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white rounded shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">{t.consent}</h2>
        {consents.length === 0 ? <p className="text-slate-600">{t.none}</p> : (
          <ul className="space-y-2 text-sm">
            {consents.map((consent) => (
              <li key={consent.id} className="flex flex-wrap justify-between gap-2 border-b pb-2">
                <span>{consent.template_id} v{consent.template_version} · {consent.language} · {consent.status}</span>
                {consent.status === "signed" && (
                  <Link className="text-blue-700" to={`${base}/customers/${id}/consent?void=${consent.id}`}>{t.correct}</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white rounded shadow p-4 mb-4">
        <div className="flex flex-wrap items-end gap-3 mb-3">
          <h2 className="font-semibold">{t.documents}</h2>
          <label className="text-sm">
            {t.docType}
            <select value={uploadType} onChange={(event) => setUploadType(event.target.value)} className="ml-2 border rounded px-2 py-1">
              {t.docTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm">
            {t.expiryDays}
            <input type="number" min="1" max="30" value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} className="ml-2 w-20 border rounded px-2 py-1" />
          </label>
          <label className="text-sm bg-slate-100 px-3 py-2 rounded cursor-pointer">
            {t.upload}
            <input type="file" accept="application/pdf,image/jpeg,image/png,.heic,.heif" className="hidden" onChange={upload} />
          </label>
        </div>
        {groups.map((group) => {
          const rows = documents.filter((doc) => doc.doc_type === group);
          if (!rows.length) return null;
          return (
            <div key={group} className="mb-4">
              <h3 className="text-sm font-semibold text-slate-500 mb-2">{group}</h3>
              <ul className="space-y-2">
                {rows.map((doc) => (
                  <li key={doc.id} className="border rounded p-3 text-sm">
                    <p className="font-medium">{doc.original_filename || doc.id} · v{doc.version}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <button type="button" className="px-3 py-1 rounded bg-slate-800 text-white" onClick={() => download(doc.id)}>{t.download}</button>
                      {doc.doc_type !== "consent_signed" && (
                        <label className="px-3 py-1 rounded bg-slate-200 cursor-pointer">
                          {t.replace}
                          <input type="file" className="hidden" accept="application/pdf,image/jpeg,image/png,.heic,.heif" onChange={(event) => replace(doc.id, event)} />
                        </label>
                      )}
                      {doc.doc_type !== "consent_signed" && (
                        <button type="button" className="px-3 py-1 rounded bg-red-100 text-red-800" onClick={() => setPendingDelete(doc)}>{t.remove}</button>
                      )}
                      <button type="button" className="px-3 py-1 rounded border" onClick={() => toggleVisible(doc)}>
                        {doc.visible_to_customer ? t.visible : t.hidden}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {legacyResults.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-slate-500 mb-2">results bucket</h3>
            <ul className="text-sm space-y-1">
              {legacyResults.map((row) => <li key={row.id}>{row.file_path}</li>)}
            </ul>
          </div>
        )}
      </section>

      <section className="bg-white rounded shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">{t.sendResults}</h2>
        <div className="grid md:grid-cols-3 gap-3">
          <label className="text-sm">
            {t.result}
            <select value={sendDocumentId} onChange={(event) => setSendDocumentId(event.target.value)} className="mt-1 w-full border rounded px-2 py-2">
              <option value="">{t.none}</option>
              {resultDocs.map((doc) => <option key={doc.id} value={doc.id}>{doc.original_filename || doc.id}</option>)}
            </select>
          </label>
          <label className="text-sm">
            {t.expiryDays}
            <input type="number" min="1" max="30" value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} className="mt-1 w-full border rounded px-2 py-2" />
          </label>
          <label className="text-sm">
            {t.languagePref}
            <select value={sendLanguage} onChange={(event) => setSendLanguage(event.target.value)} className="mt-1 w-full border rounded px-2 py-2">
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </label>
        </div>
        <button type="button" className="mt-3 bg-blue-700 text-white px-4 py-2 rounded" onClick={send} disabled={!sendDocumentId}>{t.send}</button>
        <h3 className="font-semibold mt-4 mb-2">{t.history}</h3>
        {sends.length === 0 ? <p className="text-sm text-slate-600">{t.noSends}</p> : (
          <ul className="text-sm space-y-1">
            {sends.map((sendRow) => (
              <li key={sendRow.id}>{sendRow.sent_at} · {sendRow.language} · {sendRow.status} · {sendRow.recipient_email}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white rounded shadow p-4">
        <h2 className="font-semibold mb-2">{t.audit}</h2>
        <ul className="text-sm space-y-1">
          {audit.map((row) => (
            <li key={row.id}>{row.created_at} · {row.action} · {row.target_table} {row.target_id || ""}</li>
          ))}
        </ul>
      </section>

      {pendingDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded p-5 max-w-md">
            <h2 className="font-semibold text-lg">{t.removeTitle}</h2>
            <p className="mt-2 text-sm text-slate-700">{t.removeBody}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="bg-red-700 text-white px-4 py-2 rounded" onClick={confirmRemove}>{t.confirmRemove}</button>
              <button type="button" className="px-4 py-2 rounded border" onClick={() => setPendingDelete(null)}>{t.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
