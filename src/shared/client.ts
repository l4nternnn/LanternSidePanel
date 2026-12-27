import { browser } from 'wxt/browser';
import { localizedError } from './i18n';
import type {
  BuiltinSearch, CaptureRequest, CaptureResponse, Mutate,
  ConnectionRequest, ConnectionResult, ExportProfilesRequest, LocalizedError, ModelProfile, PreviewRequest, PreviewResponse, SeekRequest,
  SearchProviderConfig, SearchTestRequest, SearchTestResult, SelectionMessage, SettingsRequest, SettingsResponse,
} from './types';

export function send(request: SettingsRequest): Promise<SettingsResponse>;
export function send(request: PreviewRequest): Promise<PreviewResponse>;
export function send(request: CaptureRequest): Promise<CaptureResponse>;
export function send(request: ExportProfilesRequest): Promise<{ profiles: ModelProfile[]; searchProviders: SearchProviderConfig[] } | LocalizedError>;
export function send(request: ConnectionRequest): Promise<ConnectionResult | LocalizedError>;
export function send(request: SearchTestRequest): Promise<SearchTestResult | LocalizedError>;
export async function send(request: SettingsRequest | PreviewRequest | CaptureRequest | ExportProfilesRequest | ConnectionRequest | SearchTestRequest) {
  try {
    return await browser.runtime.sendMessage(request) ?? localizedError('noResponse');
  } catch {
    return localizedError('connectFailed');
  }
}

export async function seekVideo(request: SeekRequest) {
  return (await browser.runtime.sendMessage(request).catch(() => false)) === true;
}

export function completeOnboarding(mutate: Mutate, search?: BuiltinSearch | SearchProviderConfig) {
  return mutate(search ? { type: 'complete-onboarding', search } : { type: 'complete-onboarding' });
}

export function notifySelection(task: SelectionMessage['task']) {
  return browser.runtime.sendMessage({ type: 'selection-ready', task } satisfies SelectionMessage).catch(() => {});
}

export function connectStream() {
  return browser.runtime.connect({ name: 'llm-stream' });
}
