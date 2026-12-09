import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminShell from "../AdminShell";
import { adminFetch } from "../adminApi";
import { attentionLabel } from "../copy";
import { useAdminPath } from "../useAdminPath";

const emptyCustomer = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  date_of_birth: "",
  test_type: "",
  customer_code: "",
  access_code: "",
  preferred_language: "en",
};

export default function CustomerListPage() {
  const navigate = useNavigate();
  const { base, lang, t } = useAdminPath();
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState(emptyCustomer);

  const load = async (search) => {
    setLoading(true);
    setError("");
    try {
      const params = search ? `?q=${encodeURIComponent(search)}` : "";
      const payload = await adminFetch(`/customers${params}`);
      setCustomers(payload.customers || []);
    } catch (err) {
      setError(err.code || t.failed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load("");
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const created = await adminFetch("/customers", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      setShowAdd(false);
      setDraft(emptyCustomer);
      navigate(`${base}/customers/${created.id}`);
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const statusLabel = (value, kind) => {
    if (kind === "consent") {
      if (value === "signed") return t.signed;
      if (value === "voided") return t.voided;
      if (value === "draft") return t.draft;
      return t.none;
    }
    return value === "on_file" ? t.onFile : t.none;
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-semibold text-slate-900">{t.customers}</h1>
        <button type="button" className="bg-blue-700 text-white px-4 py-2 rounded" onClick={() => setShowAdd((open) => !open)}>
          {t.addCustomer}
        </button>
      </div>

      <form
        className="flex gap-2 mb-4"
        onSubmit={(event) => {
          event.preventDefault();
          load(query);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">{t.search}</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            className="w-full border rounded px-3 py-2"
          />
        </label>
        <button type="submit" className="bg-slate-800 text-white px-4 py-2 rounded">{t.searchButton}</button>
      </form>

      {showAdd && (
        <form onSubmit={create} className="bg-white rounded shadow p-4 mb-4 grid md:grid-cols-2 gap-3">
          {[
            ["first_name", t.firstName],
            ["last_name", t.lastName],
            ["email", t.email],
            ["phone", t.phone],
            ["customer_code", t.customerCode],
            ["access_code", t.accessCode],
            ["test_type", t.testType],
          ].map(([name, label]) => (
            <label key={name} className="text-sm text-slate-700">
              {label}
              <input
                required={name === "first_name" || name === "last_name"}
                value={draft[name]}
                onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}
                className="mt-1 w-full border rounded px-3 py-2"
              />
            </label>
          ))}
          <label className="text-sm text-slate-700">
            {t.dob}
            <input type="date" value={draft.date_of_birth} onChange={(event) => setDraft({ ...draft, date_of_birth: event.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <label className="text-sm text-slate-700">
            {t.languagePref}
            <select value={draft.preferred_language} onChange={(event) => setDraft({ ...draft, preferred_language: event.target.value })} className="mt-1 w-full border rounded px-3 py-2">
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </label>
          <div className="md:col-span-2">
            <button type="submit" className="bg-blue-700 text-white px-4 py-2 rounded">{t.save}</button>
          </div>
        </form>
      )}

      {error && <p className="text-red-700 mb-3">{error}</p>}
      {loading ? <p>{t.loading}</p> : null}
      {!loading && customers.length === 0 ? <p className="text-slate-600">{t.empty}</p> : null}

      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="p-3">{t.customers}</th>
              <th className="p-3">{t.consent}</th>
              <th className="p-3">{t.result}</th>
              <th className="p-3">{t.needsAttention}</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id} className="border-t">
                <td className="p-3">
                  <Link className="text-blue-700 font-medium" to={`${base}/customers/${customer.id}`}>
                    {customer.first_name} {customer.last_name}
                  </Link>
                  <p className="text-slate-500">{customer.customer_code || customer.email || customer.phone}</p>
                </td>
                <td className="p-3">{statusLabel(customer.consent_status, "consent")}</td>
                <td className="p-3">{statusLabel(customer.result_status, "result")}</td>
                <td className="p-3">
                  {customer.attention?.length
                    ? customer.attention.map((flag) => attentionLabel[lang][flag]).join(", ")
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
