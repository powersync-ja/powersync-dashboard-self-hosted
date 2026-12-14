import type { ReactNode } from 'react';
import type { ClientSdkLanguage } from '../client-sdk-setup/client-sdk-languages';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { useWritePathSelection } from './useWritePathSelection';
import type { WriteBackend } from './write-backends';
import { WriteBackendSelector } from './WriteBackendSelector';
import { type WritePathPrompt, WritePathSteps } from './WritePathSteps';

export interface WriteSetupProps {
  renderPrompt: (prompt: WritePathPrompt) => ReactNode;
  /** Reports an explicit change from the picker or the fallback button. */
  onWriteBackendChange?: (backend: WriteBackend, source: 'radio' | 'button') => void;
  /** Reports an explicit SDK change. Defaults and restored choices are silent. */
  onLanguageChange?: (language: ClientSdkLanguage) => void;
}

/** Guides the developer through setting up their chosen Write Backend and client uploader. */
export function WriteSetup({ renderPrompt, onWriteBackendChange, onLanguageChange }: WriteSetupProps) {
  const { connectionUrls } = useInstanceData();
  const { writeBackend, language, selectWriteBackend, selectLanguage } = useWritePathSelection();

  const handleWriteBackendChange = (next: WriteBackend, source: 'radio' | 'button') => {
    selectWriteBackend(next);
    onWriteBackendChange?.(next, source);
  };

  const handleLanguageChange = (next: ClientSdkLanguage) => {
    selectLanguage(next);
    onLanguageChange?.(next);
  };

  return (
    <>
      <WriteBackendSelector
        writeBackend={writeBackend}
        onWriteBackendChange={(next) => handleWriteBackendChange(next, 'radio')}
      />
      <WritePathSteps
        writeBackend={writeBackend}
        onWriteBackendChange={(next) => handleWriteBackendChange(next, 'button')}
        language={language}
        onLanguageChange={handleLanguageChange}
        clientUrl={connectionUrls.client}
        renderPrompt={renderPrompt}
      />
    </>
  );
}
