'use client';
import { useLang } from '@/lib/lang';
import { useThemePick, type ThemePick } from '@/lib/theme';
import { Icon } from './ui';

const OPTS: [ThemePick, 'theme_system' | 'theme_light' | 'theme_dark', string][] = [['system', 'theme_system', 'phone'], ['light', 'theme_light', 'sun'], ['dark', 'theme_dark', 'moon']];

/** Light / dark / follow the phone. */
export function ThemeSwitch() {
  const { t } = useLang();
  const { pick, choose } = useThemePick();
  return (
    <span className="themeswitch" role="group" aria-label={t('theme')}>
      {OPTS.map(([k, l, ic]) => <button key={k} type="button" aria-pressed={pick === k} onClick={() => choose(k)} title={t(l)}><Icon name={ic} />{t(l)}</button>)}
    </span>
  );
}

/** One button for the phone top bar: switches between light and dark. */
export function ThemeButton() {
  const { t } = useLang();
  const { choose } = useThemePick();
  const flip = () => choose(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  return (
    <button type="button" className="themebtn" onClick={flip} aria-label={t('theme')}>
      <Icon name="moon" className="when-light" /><Icon name="sun" className="when-dark" />
    </button>
  );
}
