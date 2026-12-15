import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const extra = (Constants.expoConfig?.extra || {}) as { supabaseUrl?: string; supabaseAnonKey?: string; siteUrl?: string };
const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || '';
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || extra.siteUrl || 'https://fitnstyle.fit').replace(/\/$/, '');

export const supabaseConfigured = () => !!(URL_ && KEY);

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!supabaseConfigured()) throw new Error('Supabase is not configured');
  if (!client) {
    client = createClient(URL_, KEY, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  }
  return client;
}
