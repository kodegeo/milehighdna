export function isRecoveryUrl(href) {
  try {
    const url = new URL(href);
    const hash = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : '');
    return hash.get('type') === 'recovery' || url.searchParams.get('type') === 'recovery';
  } catch {
    return false;
  }
}

export function resetPasswordPath(pathname = '/') {
  return String(pathname).startsWith('/es') ? '/es/restablecer-contrasena' : '/reset-password';
}

export function resetRedirectUrl(origin) {
  return `${origin}/reset-password`;
}
