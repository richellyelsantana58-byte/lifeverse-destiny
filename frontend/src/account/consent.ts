import { useUi } from '../store';

const CONSENT = 'lv-consent', PREFS = 'lv-prefs';
export type Consent = 'essential' | 'preferences';
const safe = <T>(f: () => T, fallback: T) => { try { return f(); } catch { return fallback; } };

export const getConsent = () => safe(() => localStorage.getItem(CONSENT) as Consent | null, null);
export function setConsent(c: Consent) {
  safe(() => { localStorage.setItem(CONSENT, c); if (c === 'essential') localStorage.removeItem(PREFS); }, undefined);
  if (c === 'preferences') save();
}
function save() {
  const { rain, lowQuality } = useUi.getState();
  safe(() => localStorage.setItem(PREFS, JSON.stringify({ rain, lowQuality })), undefined);
}
/** Restaura e mantém as preferências gráficas somente com consentimento. */
export function bindPreferences() {
  if (getConsent() === 'preferences') {
    const p = safe(() => JSON.parse(localStorage.getItem(PREFS) ?? '{}'), {});
    useUi.getState().set({ rain: !!p.rain, lowQuality: !!p.lowQuality });
  }
  return useUi.subscribe((s, prev) => {
    if (getConsent() === 'preferences' && (s.rain !== prev.rain || s.lowQuality !== prev.lowQuality)) save();
  });
}
