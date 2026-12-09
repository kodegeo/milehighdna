import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../infrastructure/supabaseClient";
import { adminCopy } from "../copy";
import { adminFetch, formatAdminError } from "../adminApi";
import { kioskChrome } from "../logic/kioskFlow";
import { beginCustomerScreen } from "./kioskApi";

const control = "min-h-11 min-w-11 rounded-lg px-4 py-3 text-lg";

export default function KioskHome() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState("en");
  const copy = kioskChrome(language);
  const [pinReady, setPinReady] = useState(null);
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch("/kiosk/pin")
      .then((payload) => setPinReady(Boolean(payload.set)))
      .catch((err) => setError(formatAdminError(err, adminCopy.en)));
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setMatches([]);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      adminFetch(`/customers?q=${encodeURIComponent(term)}&exclude_test=1`)
        .then((payload) => setMatches(payload.customers || []))
        .catch((err) => setError(formatAdminError(err, adminCopy[language])));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const savePin = async () => {
    if (pin !== again) {
      setError(copy.pinMismatch);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await adminFetch("/kiosk/pin", { method: "POST", body: JSON.stringify({ pin }) });
      setPin("");
      setAgain("");
      setPinReady(true);
    } catch (err) {
      setError(formatAdminError(err, adminCopy[language]));
    } finally {
      setBusy(false);
    }
  };

  const start = async (customerId) => {
    setBusy(true);
    setError("");
    try {
      const payload = await adminFetch("/kiosk/sessions", {
        method: "POST",
        body: JSON.stringify({ customer_id: customerId }),
      });
      beginCustomerScreen(payload.token);
      await supabase.auth.signOut();
      navigate("/kiosk/consent/sign", { replace: true });
    } catch (err) {
      setError(formatAdminError(err, adminCopy[language]));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900" style={{ overscrollBehavior: "none" }}>
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <div className="flex gap-3">
          <button type="button" className={`${control} border ${language === "en" ? "bg-blue-700 text-white" : "bg-white"}`} onClick={() => setLanguage("en")}>English</button>
          <button type="button" className={`${control} border ${language === "es" ? "bg-blue-700 text-white" : "bg-white"}`} onClick={() => setLanguage("es")}>Español</button>
        </div>
        {error ? <p className="text-lg text-red-700">{error}</p> : null}
        {pinReady === false ? (
          <div className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow">
            <p className="text-lg">{copy.pinSet}</p>
            <input className={`${control} border`} inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))} />
            <label className="text-lg">{copy.pinAgain}</label>
            <input className={`${control} border`} inputMode="numeric" autoComplete="off" value={again} onChange={(event) => setAgain(event.target.value.replace(/\D/g, "").slice(0, 8))} />
            <button type="button" className={`${control} bg-blue-700 text-white`} disabled={busy} onClick={savePin}>{copy.savePin}</button>
          </div>
        ) : null}
        {pinReady ? (
          <div className="flex flex-col gap-4">
            <label className="text-lg" htmlFor="kiosk-search">{copy.search}</label>
            <p className="text-lg text-slate-600">{copy.searchHelp}</p>
            <input
              id="kiosk-search"
              className={`${control} border bg-white`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)}
            />
            {query.trim().length >= 2 && matches.length === 0 ? <p className="text-lg">{copy.noMatches}</p> : null}
            <div className="flex flex-col gap-3">
              {matches.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  className={`${control} bg-white text-left shadow`}
                  disabled={busy}
                  onClick={() => start(customer.id)}
                >
                  {customer.first_name} {customer.last_name}
                  {customer.customer_code ? ` · ${customer.customer_code}` : ""}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
