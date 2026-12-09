import React, { useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import i18n from "../i18n";
import { supabase } from "../infrastructure/supabaseClient";
import { swapAdminLanguage, useAdminPath } from "./useAdminPath";

const linkClass = ({ isActive }) =>
  `px-3 py-2 rounded text-sm font-medium ${isActive ? "bg-blue-700 text-white" : "text-blue-100 hover:bg-blue-800"}`;

export default function AdminShell({ children }) {
  const navigate = useNavigate();
  const { lang, base, t, location } = useAdminPath();

  useEffect(() => {
    i18n.changeLanguage(lang);
  }, [lang]);

  const logout = async () => {
    await supabase.auth.signOut();
    navigate(`${base}/customers`);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-950 text-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center gap-3">
          <p className="font-semibold mr-4">{t.brand}</p>
          <nav className="flex flex-wrap gap-2">
            <NavLink to={`${base}/customers`} className={linkClass}>{t.customers}</NavLink>
            <NavLink to={`${base}/results`} className={linkClass}>{t.results}</NavLink>
            <NavLink to={`${base}/email-imports`} className={linkClass}>{t.imports}</NavLink>
          </nav>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              className="bg-white text-blue-950 px-3 py-2 rounded text-sm"
              onClick={() => navigate(swapAdminLanguage(location.pathname))}
            >
              {t.language}
            </button>
            <button type="button" className="bg-red-600 px-3 py-2 rounded text-sm" onClick={logout}>
              {t.logout}
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
