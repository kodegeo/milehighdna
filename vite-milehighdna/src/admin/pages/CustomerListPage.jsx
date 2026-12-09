import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminShell from "../AdminShell";
import { adminFetch, formatAdminError } from "../adminApi";
import CustomerForm from "../CustomerForm";
import { emptyCustomer, prepareCustomerSubmit } from "../logic/customerForm";
import { attentionLabel } from "../copy";
import { useAdminPath } from "../useAdminPath";

export default function CustomerListPage() {
  const navigate = useNavigate();
  const { base, lang, t } = useAdminPath();
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [hideTest, setHideTest] = useState(false);
  const [draft, setDraft] = useState(emptyCustomer);

  const load = async (search, excludeTest = hideTest) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (excludeTest) params.set("exclude_test", "1");
      const queryString = params.toString();
      const payload = await adminFetch(`/customers${queryString ? `?${queryString}` : ""}`);
      setCustomers(payload.customers || []);
    } catch (err) {
      setError(formatAdminError(err, t));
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
    const prepared = prepareCustomerSubmit(draft, "create");
    if (prepared.problems) {
      setError(formatAdminError({ code: prepared.problems[0].code, detail: prepared.problems[0].detail }, t));
      return;
    }
    try {
      const created = await adminFetch("/customers", {
        method: "POST",
        body: JSON.stringify(prepared.payload),
      });
      setShowAdd(false);
      setDraft(emptyCustomer);
      navigate(`${base}/customers/${created.id}`);
    } catch (err) {
      setError(formatAdminError(err, t));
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
      <label className="flex items-center gap-2 text-sm text-slate-700 mb-4">
        <input
          type="checkbox"
          checked={hideTest}
          onChange={(event) => {
            setHideTest(event.target.checked);
            load(query, event.target.checked);
          }}
        />
        {t.hideTest}
      </label>

      {showAdd && (
        <CustomerForm t={t} draft={draft} onChange={setDraft} onSubmit={create} submitLabel={t.save} lockCode />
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
                  {customer.is_test && <p className="text-amber-800">{t.testRecord}</p>}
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
