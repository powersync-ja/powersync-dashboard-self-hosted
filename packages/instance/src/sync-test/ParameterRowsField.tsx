import {
  Button,
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  Field,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@powersync-dashboard/ui';
import { TriangleAlert, X } from 'lucide-react';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import type { ConnectionParameterKind, ConnectionParameterKinds } from './connectionParameterKinds';
import { createConnectionParameter, type ConnectionParameter } from './connectionParameters';
import { ParameterGroup } from './ParameterGroup';

/** What each kind of value is typed as, shown where the value goes. */
const KIND_LABELS: Record<ConnectionParameterKind, string> = {
  string: 'Text',
  number: 'Number',
  boolean: 'true or false',
  json: 'JSON'
};

/** What a value of each kind must be, for saying that one isn't. Any text is text. */
const KIND_EXPECTATIONS: Record<Exclude<ConnectionParameterKind, 'string'>, string> = {
  number: 'a number',
  boolean: 'true or false',
  json: 'valid JSON'
};

/** What a typed value should have been, or null when it fits its key's kind, is empty, or the key is untyped or text. */
function readKindMismatch(text: string, kind: ConnectionParameterKind | null | undefined): string | null {
  const value = text.trim();
  if (!value || !kind || kind === 'string') {
    return null;
  }
  if (kind === 'number') {
    return Number.isFinite(Number(value)) ? null : KIND_EXPECTATIONS.number;
  }
  if (kind === 'boolean') {
    // A Postgres boolean reaches SQLite as 1 or 0, so those match too.
    return ['true', 'false', '1', '0'].includes(value.toLowerCase()) ? null : KIND_EXPECTATIONS.boolean;
  }
  try {
    JSON.parse(value);
    return null;
  } catch {
    return KIND_EXPECTATIONS.json;
  }
}

interface ParameterRowsFieldProps {
  legend: string;
  /** What the values are, shown under the legend. */
  description: ReactNode;
  /** Where the values come from, shown beside the legend. */
  tooltip: ReactNode;
  /** The docs on these values, linked at the end of the tooltip. */
  docsUrl: string;
  /** What one row is, such as "Connection Parameter", which names the Add button and the row inputs. */
  itemName: string;
  rows: ConnectionParameter[];
  /** Keys the deployed Sync Config reads, offered in each row's key so nobody has to type them. */
  suggestedKeys: string[];
  /** The kind of value each key needs, when the Sync Config compiles. */
  kinds: ConnectionParameterKinds | null;
  disabled: boolean;
  onChange: (rows: ConnectionParameter[]) => void;
}

interface KeyInputProps {
  label: string;
  value: string;
  /** Shown while empty, such as "key". */
  placeholder: string;
  /** The suggested keys this row can take. */
  keys: string[];
  /** What a suggested key needs, shown beside it in the list. */
  describe?: (key: string) => ReactNode;
  /** Shown in place of the list when no suggested key is left to offer, or none matches what's typed. */
  warning: string;
  /** Whether the row was just added, so its key takes focus with the suggestions open. */
  isNew: boolean;
  disabled?: boolean;
  onChange: (key: string) => void;
  /** Moves on to the value once a key is picked, or entered when none is highlighted. */
  onDone: () => void;
}

/**
 * A row's key, or a subscription's stream: it lists the ones the Sync Config reads, filtered as you
 * type, and takes any other text, as a Sync Config can read a key it can't name.
 */
export function KeyInput({
  label,
  value,
  placeholder,
  keys,
  describe,
  warning,
  isNew,
  disabled,
  onChange,
  onDone
}: KeyInputProps) {
  // Read once: the list's default open state can't change after it mounts, and adding a row unmarks the last one.
  const [opensOnMount] = useState(isNew);
  return (
    <Combobox
      items={keys}
      value={null}
      inputValue={value}
      // Only typing changes the key. Closing the list would otherwise clear a key that isn't in it.
      onInputValueChange={(key, { reason }) => {
        if (reason === 'input-change') {
          onChange(key);
        }
      }}
      onValueChange={(key: string | null) => {
        if (key) {
          onChange(key);
          onDone();
        }
      }}
      autoHighlight
      defaultOpen={opensOnMount}
      disabled={disabled}>
      <ComboboxInput
        aria-label={label}
        placeholder={placeholder}
        className="w-44 flex-none"
        autoFocus={opensOnMount}
        disabled={disabled}
        onKeyDown={(event) => {
          // With no key highlighted, Enter moves on to the value instead of submitting the form.
          if (event.key === 'Enter' && !event.currentTarget.getAttribute('aria-activedescendant')) {
            event.preventDefault();
            onDone();
          }
        }}
      />
      {/* As wide as a key and what it needs, on one line, and wider than the key so a warning fits on two. */}
      <ComboboxContent className="w-max max-w-96 min-w-64">
        <ComboboxEmpty className="items-start justify-start gap-1.5 px-3 text-left text-xs">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" />
          {warning}
        </ComboboxEmpty>
        <ComboboxList>
          {(key: string) => (
            <ComboboxItem key={key} value={key}>
              <span className="shrink-0">{key}</span>
              {describe && (
                <span className="ml-auto min-w-0 truncate pl-4 text-xs text-muted-foreground">{describe(key)}</span>
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/**
 * Optional key and value rows, such as the connection parameters sent on connect, added with the
 * button beside the legend and removed again with their own. Each row's key offers the keys the
 * deployed Sync Config reads, searchable however many there are, or takes a custom one. A value shows
 * the kind its key needs, and says so when it doesn't fit. A config can read hundreds of keys and a
 * token can bring as many claims, so typing in one row renders only that row.
 */
export function ParameterRowsField({
  legend,
  description,
  tooltip,
  docsUrl,
  itemName,
  rows,
  suggestedKeys,
  kinds,
  disabled,
  onChange
}: ParameterRowsFieldProps) {
  const syncConfig = syncConfigTerm(useSyncConfigFormat());
  const [addedId, setAddedId] = useState<number | null>(null);
  const valueInputsRef = useRef(new Map<number, HTMLInputElement>());
  // The rows and handler as last rendered, so the row handlers stay the same between renders.
  const latestRef = useRef({ rows, onChange });
  useLayoutEffect(() => {
    latestRef.current = { rows, onChange };
  });

  // The keys each row can take, worked out again only when a key changes, not when a value is typed.
  const keySignature = rows.map((row) => row.key.trim()).join('\n');
  const keysFor = useMemo(() => {
    const usedKeys = new Set(keySignature.split('\n'));
    const byOwnKey = new Map<string, string[]>();
    return (ownKey: string) => {
      let keys = byOwnKey.get(ownKey);
      if (!keys) {
        // The suggested keys no other row has taken.
        keys = suggestedKeys.filter((key) => key === ownKey || !usedKeys.has(key));
        byOwnKey.set(ownKey, keys);
      }
      return keys;
    };
  }, [suggestedKeys, keySignature]);

  const handleAdd = () => {
    const row = createConnectionParameter('');
    setAddedId(row.id);
    onChange([...rows, row]);
  };
  const handleUpdate = useCallback((id: number, change: Partial<ConnectionParameter>) => {
    const latest = latestRef.current;
    latest.onChange(latest.rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }, []);
  const handleRemove = useCallback((id: number) => {
    const latest = latestRef.current;
    latest.onChange(latest.rows.filter((row) => row.id !== id));
  }, []);

  return (
    <ParameterGroup
      legend={legend}
      description={description}
      tooltip={tooltip}
      docsUrl={docsUrl}
      itemName={itemName}
      count={rows.length}
      columns={['Key', 'Value']}
      disabled={disabled}
      onAdd={handleAdd}>
      {rows.map((row) => {
        const keys = keysFor(row.key.trim());
        const otherKeys = suggestedKeys.length > 0 ? 'other ' : '';
        return (
          <ParameterRow
            key={row.id}
            row={row}
            itemName={itemName}
            keys={keys}
            kinds={kinds}
            syncConfig={syncConfig}
            keyWarning={
              keys.length > 0
                ? `Your ${syncConfig} don't read this key by name.`
                : `Your ${syncConfig} don't read any ${otherKeys}${itemName.toLowerCase()}s by name.`
            }
            isNew={row.id === addedId}
            disabled={disabled}
            valueInputsRef={valueInputsRef}
            onUpdate={handleUpdate}
            onRemove={handleRemove}
          />
        );
      })}
    </ParameterGroup>
  );
}

interface ParameterRowProps {
  row: ConnectionParameter;
  itemName: string;
  /** The suggested keys this row can take, which no other row has. */
  keys: string[];
  kinds: ConnectionParameterKinds | null;
  /** "Sync Streams" or "Sync Rules", whichever the instance uses. */
  syncConfig: string;
  /** Shown in the key's list when no suggested key is left, or none matches what's typed. */
  keyWarning: string;
  /** Just added, so its key takes focus with the suggestions open. */
  isNew: boolean;
  disabled: boolean;
  /** Each row's value input, so picking a key can move on to it. */
  valueInputsRef: RefObject<Map<number, HTMLInputElement>>;
  onUpdate: (id: number, change: Partial<ConnectionParameter>) => void;
  onRemove: (id: number) => void;
}

/**
 * One key and value, with the kind its key needs beside the value, and a note when the value doesn't fit it.
 * Memoized, so typing in one of hundreds of rows renders only that row.
 */
const ParameterRow = memo(function ParameterRow({
  row,
  itemName,
  keys,
  kinds,
  syncConfig,
  keyWarning,
  isNew,
  disabled,
  valueInputsRef,
  onUpdate,
  onRemove
}: ParameterRowProps) {
  const kind = kinds?.get(row.key.trim());
  const expected = readKindMismatch(row.value, kind);
  const mismatchId = `parameter-${row.id}-mismatch`;
  const kindId = `parameter-${row.id}-kind`;
  const describedBy = [kind && kindId, expected && mismatchId].filter(Boolean).join(' ');
  return (
    <div className="grid gap-1">
      <Field orientation="horizontal" className="gap-2">
        <KeyInput
          label={`${itemName} key`}
          value={row.key}
          placeholder="key"
          keys={keys}
          describe={(key) => {
            const keyKind = kinds?.get(key);
            return keyKind && KIND_LABELS[keyKind];
          }}
          warning={keyWarning}
          isNew={isNew}
          disabled={disabled}
          onChange={(key) => onUpdate(row.id, { key })}
          onDone={() => valueInputsRef.current.get(row.id)?.focus()}
        />
        {/* The kind stays beside the value once typed, where a placeholder would go. */}
        <InputGroup className="min-w-0 flex-1">
          <InputGroupInput
            ref={(input) => {
              if (input) {
                valueInputsRef.current.set(row.id, input);
              } else {
                valueInputsRef.current.delete(row.id);
              }
            }}
            aria-label={row.key.trim() || `${itemName} value`}
            aria-describedby={describedBy || undefined}
            placeholder={kind ? undefined : 'Text, number or JSON'}
            value={row.value}
            onChange={(event) => onUpdate(row.id, { value: event.target.value })}
            disabled={disabled}
          />
          {kind && (
            <InputGroupAddon align="inline-end">
              <InputGroupText id={kindId} className="text-xs">
                {KIND_LABELS[kind]}
              </InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${row.key.trim() || itemName.toLowerCase()}`}
          onClick={() => onRemove(row.id)}
          disabled={disabled}>
          <X />
        </Button>
      </Field>
      {/* Under the value, past the key's width and the gap after it. */}
      {expected && (
        <p id={mismatchId} className="flex gap-1.5 pl-46 text-xs text-muted-foreground">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" />
          Not {expected}, so your {syncConfig} may not match it.
        </p>
      )}
    </div>
  );
});
