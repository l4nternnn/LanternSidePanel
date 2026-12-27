import { BookOpenText, Check, Cpu, FileText, Globe, HardDrive, Palette } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SelectField, Tabs } from '../../src/components/ui';
import { outputLanguages } from '../../src/shared/i18n';
import type { SendShortcut, UiLanguage } from '../../src/shared/types';
import { Language, useSettings } from '../../src/shared/useSettings';
import BackupSection from './Backup';
import Profiles from './Profiles';
import Search from './Search';
import Templates from './Templates';

const sections = [
  ['models', 'modelsSection', 'navModels', Cpu],
  ['templates', 'templatesSection', 'navTemplates', BookOpenText],
  ['search', 'webSearch', 'navSearch', Globe],
  ['appearance', 'appearanceBackupSection', 'navAppearanceBackup', Palette],
] as const;

export default function Options() {
  const { settings, mutate, sync, language, tr, error } = useSettings('optionsTitle');
  const [revision, setRevision] = useState(0);
  const [section, setSection] = useState('models');
  const [languageSaved, setLanguageSaved] = useState(false);
  const [media] = useState(() => window.matchMedia?.('(max-width: 760px)'));
  const [compact, setCompact] = useState(media?.matches ?? false);
  useEffect(() => {
    if (!media) return;
    const resize = () => setCompact(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, [media]);

  if (!settings && !error) return null;
  return <Language value={language}>
    <main className="options mx-auto max-w-5xl">
      <header className="options-header">
        <span className="brand-mark"><FileText size={19} /></span>
        <span className="font-semibold">{tr('panelTitle')}</span>
        <h1>{tr('modelSettings')}</h1>
        <span className="local-status"><HardDrive size={15} />{tr('localSettings')}</span>
      </header>
      {settings && <Tabs.Root className="workbench" orientation={compact ? 'horizontal' : 'vertical'}
        value={section} onValueChange={value => {
          setSection(value);
          setLanguageSaved(false);
          window.scrollTo(0, 0);
        }}>
        <Tabs.List aria-label={tr('settingsSections')}>
          {sections.map(([value, title, short, Icon]) => <Tabs.Trigger key={value} value={value} aria-label={tr(title)}>
            <Icon size={17} />{tr(compact ? short : title)}
          </Tabs.Trigger>)}
        </Tabs.List>
        {/* Keep drafts and textarea selections alive; inactive panels must stay out of the tab order. */}
        <Tabs.Content value="models" forceMount hidden={section !== 'models'}>
          <Profiles key={revision} settings={settings} mutate={mutate} />
        </Tabs.Content>
        <Tabs.Content value="templates" forceMount hidden={section !== 'templates'}>
          <Templates key={revision} settings={settings} mutate={mutate} />
        </Tabs.Content>
        <Tabs.Content value="search" forceMount hidden={section !== 'search'}>
          <Search key={revision} settings={settings} mutate={mutate} />
        </Tabs.Content>
        <Tabs.Content value="appearance" forceMount hidden={section !== 'appearance'}>
          <div className="section-heading"><h2>{tr('appearanceBackupSection')}</h2></div>
          <div className="field-pair">
            <div>
              <label htmlFor="ui-language">{tr('uiLanguage')}</label>
              <SelectField id="ui-language" value={language}
                options={[{ value: 'zh-CN', label: tr('chineseUI') }, { value: 'en', label: tr('englishUI') }]}
                onValueChange={value => {
                  setLanguageSaved(false);
                  void sync({ type: 'set-ui-language', language: value as UiLanguage });
                }} />
            </div>
            <div>
              <label htmlFor="output-language">{tr('outputLanguage')}</label>
              <SelectField id="output-language" value={settings.outputLanguage}
                options={outputLanguages.map(([value, label]) => ({ value, label: tr(label) }))}
                onValueChange={async value => {
                  setLanguageSaved(false);
                  const result = await sync({ type: 'set-language', language: value });
                  setLanguageSaved(!('error' in result));
                }} />
              {languageSaved && <p className="accent mt-1 text-xs" role="status">{tr('languageSaved')}</p>}
            </div>
          </div>
          <section className="settings-group">
            <h3>{tr('theme')}</h3>
            <div className="theme-choices" role="group" aria-label={tr('theme')}>
              {(['system', 'light', 'dark'] as const).map(theme =>
                <button key={theme} aria-pressed={settings.theme === theme}
                  onClick={() => { setLanguageSaved(false); void sync({ type: 'set-theme', theme }); }}>
                  <span aria-hidden="true" className={`theme-preview ${theme}`}>
                    <span className="mini-light" /><span className="mini-dark" />
                  </span>
                  <span>{tr(theme)}<Check size={15} /></span>
                </button>)}
            </div>
          </section>
          <section className="settings-group">
            <label htmlFor="send-shortcut">{tr('sendShortcut')}</label>
            <SelectField id="send-shortcut" value={settings.sendShortcut}
              options={[{ value: 'enter', label: tr('sendEnter') }, { value: 'shift-enter', label: tr('sendShiftEnter') }]}
              onValueChange={value => {
                setLanguageSaved(false);
                void sync({ type: 'set-send-shortcut', sendShortcut: value as SendShortcut });
              }} />
          </section>
          <BackupSection mutate={mutate} restored={() => {
            setLanguageSaved(false);
            setRevision(n => n + 1);
          }} />
        </Tabs.Content>
      </Tabs.Root>}
      {error && <p role="alert">{error}</p>}
    </main>
  </Language>;
}
