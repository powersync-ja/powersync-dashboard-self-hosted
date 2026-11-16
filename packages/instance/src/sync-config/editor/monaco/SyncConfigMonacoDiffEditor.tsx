import {
  type IStandaloneDiffEditor,
  type Monaco,
  MonacoDiffEditor,
  type MonacoDiffEditorProps
} from '@powersync-dashboard/ui/monaco';
import { useSyncConfigMonaco } from './useSyncConfigMonaco';
import { SYNC_CONFIG_MODEL_PATHS } from './sync-config-model';
import { useRef } from 'react';

export type SyncConfigMonacoDiffEditorProps = Pick<
  MonacoDiffEditorProps,
  'original' | 'modified' | 'mode' | 'readOnly'
> & {
  /** Fires with the modified pane's content. Never called with undefined. */
  onModifiedChange?: (value: string) => void;
};

/** Compares sync config YAML side by side or inline, with the same autocomplete as the editor. */
export const SyncConfigMonacoDiffEditor: React.FC<SyncConfigMonacoDiffEditorProps> = ({
  onModifiedChange,
  readOnly = false,
  ...props
}) => {
  useSyncConfigMonaco();
  const monacoRef = useRef<Monaco | null>(null);
  const editorRef = useRef<IStandaloneDiffEditor | null>(null);

  // An undefined value is a disposed/replaced model, not a user edit — coercing
  // it to '' used to persist an empty draft over real content.
  const handleModifiedChange = (value: string | undefined) => {
    if (readOnly || value == null) {
      return;
    }
    onModifiedChange?.(value);
  };

  return (
    <MonacoDiffEditor
      {...props}
      readOnly={readOnly}
      onModifiedChange={handleModifiedChange}
      monacoRef={monacoRef}
      editorRef={editorRef}
      language={'yaml'}
      modifiedLanguage={'yaml'}
      originalLanguage={'yaml'}
      originalModelPath={SYNC_CONFIG_MODEL_PATHS.diffOriginal}
      modifiedModelPath={SYNC_CONFIG_MODEL_PATHS.diffModified}
    />
  );
};
