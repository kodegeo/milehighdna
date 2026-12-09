import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../../infrastructure/supabaseClient";
import { adminFetch, formatAdminError } from "../adminApi";
import { useAdminPath } from "../useAdminPath";
import ConsentSigningPage from "../pages/ConsentSigningPage";
import { beginCustomerScreen } from "./kioskApi";

export default function ConsentEntry() {
  const [params] = useSearchParams();
  if (params.get("void")) return <ConsentSigningPage />;
  return <StartConsentFromProfile />;
}

function StartConsentFromProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useAdminPath();
  const [error, setError] = useState("");

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const payload = await adminFetch("/kiosk/sessions", {
          method: "POST",
          body: JSON.stringify({ customer_id: id }),
        });
        beginCustomerScreen(payload.token);
        await supabase.auth.signOut();
        if (!gone) navigate("/kiosk/consent/sign", { replace: true });
      } catch (err) {
        if (!gone) setError(formatAdminError(err, t));
      }
    })();
    return () => {
      gone = true;
    };
  }, [id, navigate, t]);

  return (
    <div className="min-h-screen bg-slate-50 p-8 text-lg text-slate-800">
      {error ? <p>{error}</p> : <p>Starting consent…</p>}
    </div>
  );
}
