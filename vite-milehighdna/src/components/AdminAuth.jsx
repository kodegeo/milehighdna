// src/components/auth/AdminAuth.jsx
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../infrastructure/supabaseClient';
import { swapAdminLanguage } from '../admin/useAdminPath';
import { resetRedirectUrl } from '../auth/recovery';

const loginCopy = {
  en: {
    title: 'Staff login',
    email: 'Email',
    password: 'Password',
    submit: 'Log in',
    language: 'Español',
    forgot: 'Forgot password?',
    send: 'Send reset link',
    back: 'Back to login',
    sent: 'If that email is registered, a reset link has been sent.',
  },
  es: {
    title: 'Inicio de sesión del personal',
    email: 'Correo',
    password: 'Contraseña',
    submit: 'Entrar',
    language: 'English',
    forgot: '¿Olvidó su contraseña?',
    send: 'Enviar enlace',
    back: 'Volver al inicio de sesión',
    sent: 'Si ese correo está registrado, se envió un enlace para restablecer la contraseña.',
  },
};

const AdminAuth = ({ onAuthSuccess }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const lang = location.pathname.startsWith('/es') ? 'es' : 'en';
  const copy = loginCopy[lang];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [mode, setMode] = useState('login');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(null);

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (signInError) {
      setError(signInError.message);
    } else {
      onAuthSuccess(data.user);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    setError(null);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: resetRedirectUrl(window.location.origin),
      });
    } catch {
      // The confirmation stays the same so the form does not reveal whether the account exists.
    }
    setMode('sent');
  };

  return (
    <form onSubmit={mode === 'forgot' ? handleReset : handleLogin} className="max-w-md mx-auto mt-16 p-6 bg-white border rounded shadow">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">{copy.title}</h2>
        <button
          type="button"
          className="text-sm text-blue-700"
          onClick={() => navigate(swapAdminLanguage(location.pathname))}
        >
          {copy.language}
        </button>
      </div>
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">{copy.email}</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border px-4 py-2 w-full rounded"
          required
        />
      </div>
      {mode === 'login' && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">{copy.password}</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border px-4 py-2 w-full rounded"
            required
          />
        </div>
      )}
      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
      {mode === 'sent' && <p className="text-sm text-slate-700 mb-4">{copy.sent}</p>}
      {mode === 'login' ? (
        <>
          <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded w-full">
            {copy.submit}
          </button>
          <button type="button" className="mt-3 text-sm text-blue-700" onClick={() => { setError(null); setMode('forgot'); }}>
            {copy.forgot}
          </button>
        </>
      ) : mode === 'forgot' ? (
        <>
          <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded w-full">
            {copy.send}
          </button>
          <button type="button" className="mt-3 text-sm text-blue-700" onClick={() => setMode('login')}>
            {copy.back}
          </button>
        </>
      ) : (
        <button type="button" className="text-sm text-blue-700" onClick={() => setMode('login')}>
          {copy.back}
        </button>
      )}
    </form>
  );
};

export default AdminAuth;
