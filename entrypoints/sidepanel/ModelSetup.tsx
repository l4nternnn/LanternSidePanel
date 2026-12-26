import { KeyRound, Settings } from 'lucide-react';
import { browser } from 'wxt/browser';
import { requiresApiKey } from '../../src/shared/profiles';
import type { PublicProfile } from '../../src/shared/types';
import { useLanguage } from '../../src/shared/useSettings';

export function needsKey(profile: PublicProfile) {
  return !profile.hasApiKey && requiresApiKey(profile.baseUrl, profile.protocol);
}

export function ModelSetup({ compact = false }: { compact?: boolean }) {
  const { tr } = useLanguage();
  const open = () => void browser.runtime.openOptionsPage();
  if (compact) return <div className="key-notice" role="alert">
    <span>{tr('missingKey')}</span>
    <button className="ghost" onClick={open}>{tr('setupKeyAction')}</button>
  </div>;
  return <section className="model-setup">
    <KeyRound className="accent" size={24} />
    <h2 className="text-base font-semibold">{tr('setupKeyTitle')}</h2>
    <p className="muted">{tr('setupKeyDescription')}</p>
    <button className="primary" onClick={open}><Settings size={16} />{tr('setupKeyAction')}</button>
  </section>;
}
