import {createClient} from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
/** No service-role key may ever be used in browser code. */
export const hasConfiguredSupabase = Boolean(url && anonKey);
export const supabase = hasConfiguredSupabase
  ? createClient(url, anonKey, {auth: {autoRefreshToken: true, persistSession: true, detectSessionInUrl: true}})
  : null;
