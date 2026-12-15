import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { translate, type I18nKey, type Lang } from '@fitnstyle/core';

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: I18nKey, v?: Record<string, string | number>) => string; rtl: boolean };
const LangCtx = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setL] = useState<Lang>('en');
  useEffect(() => { AsyncStorage.getItem('fns-lang').then((v) => { if (v === 'ur' || v === 'en') setL(v); }); }, []);
  const setLang = useCallback((l: Lang) => { setL(l); void AsyncStorage.setItem('fns-lang', l); }, []);
  const t = useCallback((k: I18nKey, v?: Record<string, string | number>) => translate(lang, k, v), [lang]);
  return <LangCtx.Provider value={{ lang, setLang, t, rtl: lang === 'ur' }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const c = useContext(LangCtx);
  if (!c) throw new Error('useLang outside provider');
  return c;
}
