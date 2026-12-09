import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminShell from "../AdminShell";
import { adminFetch, formatAdminError } from "../adminApi";
import CustomerForm from "../CustomerForm";
import { draftFromCustomer, prepareCustomerSubmit } from "../logic/customerForm";
import { formatUsd, moneyReceivedCents, paymentStanding, validatePaymentDraft } from "../logic/payments";
import { prepareUploadFile } from "../prepareUploadFile";
import { useAdminPath } from "../useAdminPath";

const groups = ["result", "consent_signed", "id_document", "receipt", "other"];

export default function CustomerProfilePage() {
  const { id } = useParams();
  const { base, lang, t } = useAdminPath();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState(null);
  const [paymentDraft, setPaymentDraft] = useState({
    amount: "",
    method: "card",
    status: "paid",
    paid_at: "",
    notes: "",
  });
  const [receiptFile, setReceiptFile] = useState(null);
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
      setDraft(draftFromCustomer(next.customer));
      setSendLanguage(next.customer.preferred_language || "en");
      const firstResult = (next.documents || []).find((doc) => doc.doc_type === "result");
      if (firstResult) setSendDocumentId(firstResult.id);
    } catch (err) {
      setError(formatAdminError(err, t));
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const saveCustomer = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    const prepared = prepareCustomerSubmit(draft, "update");
    if (prepared.problems) {
      setError(formatAdminError({ code: prepared.problems[0].code, detail: prepared.problems[0].detail }, t));
      return;
    }
    try {
      await adminFetch(`/customers/${id}`, { method: "PATCH", body: JSON.stringify(prepared.payload) });
      setMessage(t.saved);
      await load();
    } catch (err) {
      setError(formatAdminError(err, t));
    }
  };

  const recordPayment = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    const checked = validatePaymentDraft(paymentDraft);
    if (checked.errors.length) {
      setError(formatAdminError({ code: checked.errors[0].code }, t));
      return;
    }
    try {
      let file = receiptFile;
      if (file) file = await prepareUploadFile(file);
      const body = new FormData();
      body.append("amount", paymentDraft.amount);
      body.append("method", paymentDraft.method);
      body.append("status", paymentDraft.status);
      body.append("currency", "USD");
      if (paymentDraft.paid_at) body.append("paid_at", paymentDraft.paid_at);
      if (paymentDraft.notes) body.append("notes", paymentDraft.notes);
      if (file) body.append("file", file);
      await adminFetch(`/customers/${id}/payments`, { method: "POST", body });
      setPaymentDraft({ amount: "", method: "card", status: "paid", paid_at: "", notes: "" });
      setReceiptFile(null);
      setMessage(t.paymentSaved);
      await load();
    } catch (err) {
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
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
      setError(formatAdminError(err, t));
    }
  };

  if (!payload) {
    return <AdminShell><p>{error || t.loading}</p></AdminShell>;
  }

  const { customer, participants, consents, documents, sends, audit, legacyResults, payments = [] } = payload;
  const resultDocs = documents.filter((doc) => doc.doc_type === "result");
  const standing = payload.payment_status || paymentStanding(payments);
  const standingLabel = standing === "paid" ? t.paid : standing === "partial" ? t.partiallyPaid : t.unpaid;

  return (
    <AdminShell>
      <Link to={`${base}/customers`} className="text-sm text-blue-700">{t.back}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mt-2 mb-4">
        <div>
          <h1 className="text-2xl font-semibold">{customer.first_name} {customer.last_name}</h1>
          {customer.is_test && <p className="text-amber-800 text-sm">{t.testRecord}</p>}
          <p className="text-slate-600">{customer.email} {customer.phone}</p>
          <p className="text-slate-600">{t.customerCode}: {customer.customer_code || "—"}</p>
          <label className="block text-sm text-slate-600 mt-2">
            {t.accessCode}
            <input readOnly value={customer.access_code || ""} className="mt-1 w-full max-w-md border rounded px-3 py-2 bg-slate-50 font-mono text-xs" />
            <span className="block text-xs text-slate-500 mt-1">{t.accessCodeHelp}</span>
          </label>
          <p className="text-slate-600">{t.address}: {customer.mailing_address || "—"}</p>
          <p className="text-slate-600">{t.dob}: {customer.date_of_birth || "—"} · {t.testType}: {customer.test_type || "—"} · {t.participantCount}: {customer.participant_count || "—"}</p>
          <p className="mt-1">
            <span className="text-slate-600">{t.paymentStanding}: </span>
            <span className={standing === "paid" ? "text-green-800 font-medium" : standing === "partial" ? "text-amber-800 font-medium" : "text-slate-800 font-medium"}>{standingLabel}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`${base}/customers/${id}/consent`} className="bg-blue-700 text-white px-4 py-2 rounded">{t.startConsent}</Link>
          <button type="button" className="bg-slate-800 text-white px-4 py-2 rounded" onClick={resend}>{t.resend}</button>
        </div>
      </div>

      {error && <p className="text-red-700 mb-3">{error}</p>}
      {message && <p className="text-green-700 mb-3">{message}</p>}

      {draft && (
        <CustomerForm t={t} draft={draft} onChange={setDraft} onSubmit={saveCustomer} submitLabel={t.save} />
      )}

      <section className="bg-white rounded shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">{t.payments}</h2>
        <p className="text-sm text-slate-700 mb-1">{t.received}: {formatUsd(moneyReceivedCents(payments), lang)}</p>
        <p className="text-sm text-slate-500 mb-3">{t.depositHelp}</p>
        {payload.payments_notice && <p className="text-sm text-amber-800 mb-2">{payload.payments_notice}</p>}
        {payments.length === 0 ? <p className="text-sm text-slate-600 mb-3">{t.noPayments}</p> : (
          <ul className="space-y-2 mb-4 text-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="border rounded p-3">
                <p className="font-medium">{formatUsd(payment.amount_cents, lang)} · {payment.method} · {payment.status}</p>
                <p className="text-slate-600">{String(payment.paid_at || "").slice(0, 10)}{payment.notes ? ` · ${payment.notes}` : ""}</p>
                {payment.receipt_document_id && (
                  <button type="button" className="mt-2 px-3 py-1 rounded bg-slate-800 text-white" onClick={() => download(payment.receipt_document_id)}>{t.receipt}</button>
                )}
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={recordPayment} className="grid md:grid-cols-2 gap-3">
          <label className="text-sm">
            {t.amount}
            <input required value={paymentDraft.amount} onChange={(event) => setPaymentDraft({ ...paymentDraft, amount: event.target.value })} className="mt-1 w-full border rounded px-3 py-2" placeholder="150.00" />
          </label>
          <label className="text-sm">
            {t.method}
            <select value={paymentDraft.method} onChange={(event) => setPaymentDraft({ ...paymentDraft, method: event.target.value })} className="mt-1 w-full border rounded px-3 py-2">
              {t.methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm">
            {t.paymentStanding}
            <select value={paymentDraft.status} onChange={(event) => setPaymentDraft({ ...paymentDraft, status: event.target.value })} className="mt-1 w-full border rounded px-3 py-2">
              {t.paymentStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm">
            {t.paidOn}
            <input type="date" value={paymentDraft.paid_at} onChange={(event) => setPaymentDraft({ ...paymentDraft, paid_at: event.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <label className="text-sm md:col-span-2">
            {t.notes}
            <input value={paymentDraft.notes} onChange={(event) => setPaymentDraft({ ...paymentDraft, notes: event.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <label className="text-sm">
            {t.receipt}
            <input type="file" accept="application/pdf,image/jpeg,image/png,.heic,.heif" onChange={(event) => setReceiptFile(event.target.files?.[0] || null)} className="mt-1 block w-full text-sm" />
          </label>
          <div className="md:col-span-2">
            <button type="submit" className="bg-blue-700 text-white px-4 py-2 rounded">{t.recordPayment}</button>
          </div>
        </form>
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
