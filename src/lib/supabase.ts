import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// The publishable key is meant to ship inside the app, so it's safe to keep in the code.
// Never put the secret / service_role key here.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://qyowtohcaihuyjomptse.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_ufvkyj35Mi2LuA6ce0oOlQ_vR3jrg2L';

export const supabaseConfigured = Boolean(url && key);

export const supabase = createClient(url, key, {
  auth: { storage: AsyncStorage, persistSession: false },
});
