import { translator } from './i18n';
import type { SubtitleTrack, SummaryRecord, ToolCall, UiLanguage } from './types';
import { promptUrl } from './url';

export function toolArgument({ name, arguments: args }: Pick<ToolCall, 'name' | 'arguments'>) {
  if (name === 'fetch_url' && typeof args.url === 'string') return promptUrl(args.url).slice(0, 200);
  if (name === 'web_search' && typeof args.query === 'string') return args.query.trim().slice(0, 200);
  return '';
}

export function trackLabel(track: Omit<SubtitleTrack, 'url'>, language: UiLanguage) {
  let label = track.label;
  if (language === 'en' && /\p{Script=Han}/u.test(label)) {
    const code = track.languageCode.replace(/^ai-/, '');
    try {
      label = new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
    } catch {
      // Some providers use non-standard language tags.
      label = code;
    }
  }
  return track.isAuto && !/自动|auto/i.test(label) ? label + translator(language)('automatic') : label;
}

export function selectionLabel(value: string, language: UiLanguage) {
  return !value || value === translator('zh-CN')('selection') || value === translator('en')('selection')
    ? translator(language)('selection') : value;
}

export function recordTitle(record: SummaryRecord, language: UiLanguage) {
  return record.recordType === 'selection' ? selectionLabel(record.title, language) : record.title;
}
