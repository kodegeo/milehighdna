import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { watchPasswordRecovery } from '../infrastructure/supabaseClient';
import { isRecoveryUrl, resetPasswordPath } from '../auth/recovery';

export default function RecoveryRedirect() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const target = resetPasswordPath(location.pathname);
    const alreadyThere = location.pathname === target;
    if (!alreadyThere && isRecoveryUrl(window.location.href)) {
      navigate({ pathname: target, search: location.search, hash: location.hash }, { replace: true });
    }
    return watchPasswordRecovery(() => {
      if (window.location.pathname === '/reset-password' || window.location.pathname === '/es/restablecer-contrasena') return;
      navigate(resetPasswordPath(window.location.pathname), { replace: true });
    });
  }, [location.hash, location.pathname, location.search, navigate]);

  return null;
}
