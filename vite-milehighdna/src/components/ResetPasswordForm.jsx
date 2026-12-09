import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, watchPasswordRecovery } from '../infrastructure/supabaseClient';

const copy = {
  en: {
    title: 'Reset your password',
    password: 'New password',
    submit: 'Update password',
    checking: 'Checking the reset link…',
    expired: 'This reset link is invalid or expired. Request a new one from the staff login page.',
    saved: 'Password updated. You can sign in now.',
    signIn: 'Go to staff login',
    language: 'Español',
    otherPath: '/es/restablecer-contrasena',
    after: '/admin',
  },
  es: {
    title: 'Restablecer su contraseña',
    password: 'Nueva contraseña',
    submit: 'Actualizar contraseña',
    checking: 'Comprobando el enlace…',
    expired: 'Este enlace no es válido o venció. Solicite uno nuevo desde el inicio de sesión del personal.',
    saved: 'Contraseña actualizada. Ya puede iniciar sesión.',
    signIn: 'Ir al inicio de sesión',
    language: 'English',
    otherPath: '/reset-password',
    after: '/es/admin',
  },
};

export default function ResetPasswordForm({ lang }) {
  const text = copy[lang];
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const ready = () => {
      if (active) setStatus('ready');
    };
    const stop = watchPasswordRecovery(ready);
    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) ready();
    });
    const timer = window.setTimeout(() => {
      if (active) {
        setStatus((current) => (current === 'checking' ? 'expired' : current));
      }
    }, 1500);
    return () => {
      active = false;
      stop();
      window.clearTimeout(timer);
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setStatus('saved');
    window.setTimeout(() => navigate(text.after), 600);
  };

  return (
    <div className="max-w-md mx-auto mt-20 p-6 bg-white shadow rounded">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">{text.title}</h2>
        <Link to={text.otherPath} className="text-sm text-blue-700">{text.language}</Link>
      </div>
      {status === 'checking' && <p>{text.checking}</p>}
      {status === 'expired' && <p className="text-red-700">{text.expired}</p>}
      {error && <p className="text-red-700 mb-4">{error}</p>}
      {status === 'ready' && (
        <form onSubmit={handleSubmit}>
          <label className="block mb-2">{text.password}</label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full border px-4 py-2 rounded mb-4"
            required
            autoComplete="new-password"
          />
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            {text.submit}
          </button>
        </form>
      )}
      {status === 'saved' && (
        <p>
          {text.saved} <Link to={text.after} className="text-blue-700">{text.signIn}</Link>
        </p>
      )}
    </div>
  );
}
