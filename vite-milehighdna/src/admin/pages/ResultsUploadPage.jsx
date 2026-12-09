import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminShell from "../AdminShell";
import { adminFetch } from "../adminApi";
import { prepareUploadFile } from "../prepareUploadFile";
import { useAdminPath } from "../useAdminPath";

export default function ResultsUploadPage() {
  const { base, t } = useAdminPath();
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [participantId, setParticipantId] = useState("");
  const [participants, setParticipants] = useState([]);
  const [history, setHistory] = useState([]);
  const [legacy, setLegacy] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    adminFetch("/customers")
      .then((payload) => setCustomers(payload.customers || []))
      .catch((err) => setError(err.code || t.failed));
  }, []);

  const loadHistory = async (nextId) => {
    if (!nextId) return;
    const payload = await adminFetch(`/customers/${nextId}`);
    setParticipants(payload.participants || []);
    setHistory((payload.documents || []).filter((doc) => doc.doc_type === "result"));
    setLegacy(payload.legacyResults || []);
  };

  const chooseCustomer = async (nextId) => {
    setCustomerId(nextId);
    setParticipantId("");
    setError("");
    try {
      await loadHistory(nextId);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !customerId) return;
    setError("");
    setMessage("");
    try {
      const prepared = await prepareUploadFile(file);
      if (prepared.type !== "application/pdf") {
        setError("file_type");
        return;
      }
      const body = new FormData();
      body.append("file", prepared);
      body.append("customer_id", customerId);
      body.append("doc_type", "result");
      if (participantId) body.append("participant_id", participantId);
      await adminFetch("/documents", { method: "POST", body });
      setMessage(t.saved);
      await loadHistory(customerId);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold mb-4">{t.uploadResult}</h1>
      {error && <p className="text-red-700 mb-3">{error}</p>}
      {message && <p className="text-green-700 mb-3">{message}</p>}
      <div className="bg-white rounded shadow p-4 space-y-3 mb-4">
        <label className="block text-sm">
          {t.chooseCustomer}
          <select value={customerId} onChange={(event) => chooseCustomer(event.target.value)} className="mt-1 w-full border rounded px-3 py-2">
            <option value="" />
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.first_name} {customer.last_name} {customer.customer_code || ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          {t.chooseParticipant}
          <select value={participantId} onChange={(event) => setParticipantId(event.target.value)} className="mt-1 w-full border rounded px-3 py-2">
            <option value="" />
            {participants.map((person) => (
              <option key={person.id} value={person.id}>{person.first_name} {person.last_name}</option>
            ))}
          </select>
        </label>
        <label className="inline-block bg-blue-700 text-white px-4 py-2 rounded cursor-pointer">
          {t.upload}
          <input type="file" accept="application/pdf" className="hidden" onChange={upload} disabled={!customerId} />
        </label>
      </div>
      <section className="bg-white rounded shadow p-4">
        <h2 className="font-semibold mb-2">{t.uploadHistory}</h2>
        <ul className="text-sm space-y-2">
          {history.map((doc) => (
            <li key={doc.id}>
              <Link className="text-blue-700" to={`${base}/customers/${customerId}`}>{doc.original_filename}</Link>
              {" "}· v{doc.version} · {doc.uploaded_at}
            </li>
          ))}
          {legacy.map((row) => <li key={row.id}>{row.file_path} · {row.created_at}</li>)}
        </ul>
      </section>
    </AdminShell>
  );
}
