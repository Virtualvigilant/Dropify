import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Validate if the URL is a correct HTTP/HTTPS format
const isValidUrl = (url: string) => {
  if (!url || url === 'your-supabase-project-url') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isConfigured =
  isValidUrl(supabaseUrl) &&
  supabaseAnonKey &&
  supabaseAnonKey !== 'your-supabase-anon-key';

if (!isConfigured) {
  console.warn(
    'Supabase URL or Anon Key is missing/invalid. Dropify is running in demo mode with local mock data.'
  );
}

// Export supabase instance only if configured, otherwise null
// (db.ts checks isSupabaseConfigured() first before querying)
export const supabase = isConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : (null as any);

export const getSupabaseAdmin = () => {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const isServiceConfigured =
    isValidUrl(supabaseUrl) &&
    serviceRoleKey &&
    serviceRoleKey !== 'your-supabase-service-role-key';

  if (!isServiceConfigured) {
    throw new Error('Supabase Service Role client is not configured (missing env variables).');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};
