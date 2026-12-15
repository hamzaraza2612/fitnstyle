'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { translate, type I18nKey, type Lang } from '@fitnstyle/core';

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: I18nKey, v?: Record<string, string | number>) => string;
};

const LangCtx = createContext<Ctx | null>(null);

export function LangProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      document.cookie = `fns-lang=${l}; path=/; max-age=31536000; samesite=lax`;
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const t = useCallback((k: I18nKey, v?: Record<string, string | number>) => translate(lang, k, v), [lang]);
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const c = useContext(LangCtx);
  if (!c) throw new Error('useLang outside LangProvider');
  return c;
}

export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`langswitch ${className}`} role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
      <button type="button" aria-pressed={lang === 'ur'} onClick={() => setLang('ur')} lang="ur">اردو</button>
    </div>
  );
}
