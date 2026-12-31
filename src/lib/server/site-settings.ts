import {createClient} from '@supabase/supabase-js';
import {SITE_PHONE_DISPLAY} from '@/lib/site-contact';

// الرقم الرسمي: بيتقرأ من إعدادات الموقع (لوحة الإدارة) ويرجع للثابت لو مش متاح.
export async function readSitePhone(): Promise<string> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return SITE_PHONE_DISPLAY;
  try {
    const client = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});
    const {data} = await client.rpc('yn_settings_get');
    const value = (data as Record<string, string> | null)?.site_phone;
    return typeof value === 'string' && /^01[0125]\d{8}$/.test(value) ? value : SITE_PHONE_DISPLAY;
  } catch {
    return SITE_PHONE_DISPLAY;
  }
}
