// src/components/AdminRoute.jsx
// Only renders children when the signed-in Supabase user is in admin_users (via is_admin()).
import React, { useEffect, useState } from 'react';
import { supabase } from '../infrastructure/supabaseClient';
import AdminAuth from './AdminAuth';

const AdminRoute = ({ children }) => {
  const [status, setStatus] = useState('checking'); // 'checking' | 'allowed' | 'denied'
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const check = async () => {
      setStatus('checking');
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        if (active) setStatus('denied');
        return;
      }
      const { data, error } = await supabase.rpc('is_admin');
      if (active) setStatus(!error && data === true ? 'allowed' : 'denied');
    };
    check();
    return () => { active = false; };
  }, [attempt]);

  if (status === 'checking') return <p className="p-6 text-gray-600">Checking access...</p>;
  if (status === 'denied') return <AdminAuth onAuthSuccess={() => setAttempt((a) => a + 1)} />;
  return children;
};

export default AdminRoute;
