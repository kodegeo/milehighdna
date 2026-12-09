import { useLocation } from "react-router-dom";
import { adminCopy } from "./copy";

export function useAdminPath() {
  const location = useLocation();
  const lang = location.pathname.startsWith("/es") ? "es" : "en";
  const base = lang === "es" ? "/es/admin" : "/admin";
  return { lang, base, t: adminCopy[lang], location };
}

export function swapAdminLanguage(pathname) {
  if (pathname.startsWith("/es/")) return pathname.replace(/^\/es/, "");
  return `/es${pathname}`;
}
