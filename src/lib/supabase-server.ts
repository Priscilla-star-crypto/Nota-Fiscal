import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://bzvgvkcwywihlkvfplcn.supabase.co';

export function normalizeSupabaseUrl(rawUrl?: string): string {
  const candidate = (rawUrl || DEFAULT_SUPABASE_URL).trim();
  return candidate.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

export function isSupabaseConfigured(): boolean {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(url && serviceKey);
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseAdminClient(): SupabaseClient {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !serviceKey) {
    throw new Error('Credenciais do Supabase não configuradas no servidor.');
  }

  const signature = `${url}:${serviceKey.slice(0, 8)}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSignature = signature;
  }

  return cachedClient;
}
