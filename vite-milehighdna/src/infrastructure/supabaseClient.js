// src/lib/supabaseClient.js
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

let passwordRecoveryReady = false;
const recoveryListeners = new Set();

supabase.auth.onAuthStateChange((event) => {
  if (event !== 'PASSWORD_RECOVERY') return;
  passwordRecoveryReady = true;
  recoveryListeners.forEach((listener) => listener());
});

export function watchPasswordRecovery(listener) {
  if (passwordRecoveryReady) listener();
  recoveryListeners.add(listener);
  return () => recoveryListeners.delete(listener);
}

