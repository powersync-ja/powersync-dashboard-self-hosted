import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type Monaco, MonacoEditor, type MonacoEditorProps } from '@powersync-dashboard/ui/monaco';
import { useSyncConfigMonaco } from './useSyncConfigMonaco';
import { SYNC_CONFIG_MODEL_PATHS } from './sync-config-model';

export type SyncConfigMonacoEditorProps = Pick<
  MonacoEditorProps,
  'value' | 'editorRef' | 'onFocusChange' | 'readOnly' | 'placeholder' | 'onMount'
> & {
  /** Fires with the editor's content. Never called with undefined. */
  onChange?: (value: string) => void;
};

/** Monaco for sync config YAML, with SQL autocomplete and diagnostics for the selected instance. */
export const SyncConfigMonacoEditor: React.FC<SyncConfigMonacoEditorProps> = ({
  value,
  editorRef,
  onChange,
  onFocusChange,
  ...rest
}) => {
  useSyncConfigMonaco();
  const [isEditorFocused, setIsEditorFocused] = useState(false);
  const monacoRef = useRef<Monaco | null>(null);
  const isProgrammaticUpdateRef = useRef<boolean>(false);

  const handleEditorFocusChange = useCallback(
    (focused: boolean) => {
      setIsEditorFocused(focused);
      onFocusChange?.(focused);
    },
    [onFocusChange]
  );

  /**
   * Sync display content to editor when it changes
   */
  useEffect(() => {
    if (isEditorFocused) {
      // Skip if editor is currently focused (user is actively editing)
      return;
    }
    if (editorRef.current && value != null) {
      const currentValue = editorRef.current.getValue();
      if (currentValue !== value) {
        isProgrammaticUpdateRef.current = true;
        editorRef.current.setValue(value);
      }
    }
  }, [value, isEditorFocused]);

  /**
   * Handle editor content changes (Edit mode only)
   */
  const handleEditorChange = (value: string | undefined) => {
    // Skip if this is a programmatic update
    if (isProgrammaticUpdateRef.current) {
      isProgrammaticUpdateRef.current = false;
      return;
    }
    // An undefined value is a disposed/replaced model, not a user edit — coercing
    // it to '' used to persist an empty draft over real content.
    if (value == null) {
      return;
    }
    onChange?.(value);
  };

  return (
    <MonacoEditor
      {...rest}
      value={value}
      monacoRef={monacoRef}
      editorRef={editorRef}
      language={'yaml'}
      defaultLanguage={'yaml'}
      defaultPath={SYNC_CONFIG_MODEL_PATHS.editor}
      onChange={handleEditorChange}
      onFocusChange={handleEditorFocusChange}
    />
  );
};
