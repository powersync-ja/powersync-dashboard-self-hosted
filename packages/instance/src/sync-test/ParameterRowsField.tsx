import {
  Button,
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  Field,
  FieldDescription,
  FieldSet,
  FieldTitle,
  InfoTooltip,
  Input
} from '@powersync-dashboard/ui';
import { Plus, TriangleAlert, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import type { ConnectionParameterKind, ConnectionParameterKinds } from './connectionParameterKinds';
import { createConnectionParameter, type ConnectionParameter } from './connectionParameters';

/** What each kind of value is typed as, shown where the value goes. */
const KIND_LABELS: Record<ConnectionParameterKind, string> = {
  string: 'Text',
  number: 'Number',
  boolean: 'true or false',
  json: 'JSON'
};

/** What the value input asks for: the key's kind, or anything when the key is untyped. */
const valuePlaceholder = (kind: ConnectionParameterKind | null | undefined) =>
  kind ? KIND_LABELS[kind] : 'Text, number or JSON';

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
  /** The suggested keys this row can take, which no other row has. */
  keys: string[];
  kinds: ConnectionParameterKinds | null;
  /** Shown in place of the list when no suggested key is left to offer, or none matches what's typed. */
  warning: string;
  /** Whether the row was just added, so its key takes focus with the suggestions open. */
  isNew: boolean;
  disabled: boolean;
  onChange: (key: string) => void;
  /** Moves on to the value once a key is picked, or entered when none is highlighted. */
  onDone: () => void;
}

/**
 * A row's key: it lists the keys the Sync Config reads, filtered as you type, and takes any other
 * text as a key of its own, as a Sync Config can read a key it can't name.
 */
function KeyInput({ label, value, keys, kinds, warning, isNew, disabled, onChange, onDone }: KeyInputProps) {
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
      defaultOpen={isNew}
      disabled={disabled}>
      <ComboboxInput
        aria-label={label}
        placeholder="key"
        className="w-44 flex-none"
        autoFocus={isNew}
        disabled={disabled}
        onKeyDown={(event) => {
          // With no key highlighted, Enter moves on to the value instead of submitting the form.
          if (event.key === 'Enter' && !event.currentTarget.getAttribute('aria-activedescendant')) {
            event.preventDefault();
            onDone();
          }
        }}
      />
      {/* Wider than the key, so a warning fits on two lines. */}
      <ComboboxContent className="min-w-64">
        <ComboboxEmpty className="items-start justify-start gap-1.5 px-3 text-left text-xs">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" />
          {warning}
        </ComboboxEmpty>
        <ComboboxList>
          {(key: string) => {
            const kind = kinds?.get(key);
            return (
              <ComboboxItem key={key} value={key}>
                {key}
                {kind && <span className="ml-auto text-xs text-muted-foreground">{KIND_LABELS[kind]}</span>}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/**
 * Optional key and value rows, such as the connection parameters sent on connect, added with the
 * button beside the legend and removed again with their own. Each row's key offers the keys the
 * deployed Sync Config reads, or takes a custom one.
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

  const handleAdd = () => {
    const row = createConnectionParameter('');
    setAddedId(row.id);
    onChange([...rows, row]);
  };
  const handleUpdate = (id: number, change: Partial<ConnectionParameter>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  const handleRemove = (id: number) => onChange(rows.filter((row) => row.id !== id));
  const focusValue = (id: number) => valueInputsRef.current.get(id)?.focus();

  return (
    <FieldSet aria-label={legend} className="gap-3">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <FieldTitle className="gap-1.5">
            {legend}
            <InfoTooltip label={`About ${legend}`} docsUrl={docsUrl}>
              {tooltip}
            </InfoTooltip>
          </FieldTitle>
          <FieldDescription>{description}</FieldDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Add ${itemName}`}
          disabled={disabled}
          onClick={handleAdd}>
          <Plus />
          Add
        </Button>
      </div>
      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* The inputs carry their own labels, so these only head the columns. */}
          <div aria-hidden className="flex gap-2 text-sm font-medium">
            <span className="w-44 flex-none">Key</span>
            <span>Value</span>
          </div>
          {rows.map((row) => {
            // The suggested keys no other row has taken.
            const keys = suggestedKeys.filter((key) => !rows.some((other) => other !== row && other.key === key));
            const otherKeys = suggestedKeys.length > 0 ? 'other ' : '';
            return (
              <Field key={row.id} orientation="horizontal" className="gap-2">
                <KeyInput
                  label={`${itemName} key`}
                  value={row.key}
                  keys={keys}
                  kinds={kinds}
                  warning={
                    keys.length > 0
                      ? `Your ${syncConfig} don't read this key by name.`
                      : `Your ${syncConfig} don't read any ${otherKeys}${itemName.toLowerCase()}s by name.`
                  }
                  isNew={row.id === addedId}
                  disabled={disabled}
                  onChange={(key) => handleUpdate(row.id, { key })}
                  onDone={() => focusValue(row.id)}
                />
                <Input
                  ref={(input) => {
                    if (input) {
                      valueInputsRef.current.set(row.id, input);
                    } else {
                      valueInputsRef.current.delete(row.id);
                    }
                  }}
                  aria-label={row.key.trim() || `${itemName} value`}
                  placeholder={valuePlaceholder(kinds?.get(row.key.trim()))}
                  className="min-w-0 flex-1"
                  value={row.value}
                  onChange={(event) => handleUpdate(row.id, { value: event.target.value })}
                  disabled={disabled}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Remove ${row.key.trim() || itemName.toLowerCase()}`}
                  onClick={() => handleRemove(row.id)}
                  disabled={disabled}>
                  <X />
                </Button>
              </Field>
            );
          })}
        </div>
      )}
    </FieldSet>
  );
}
