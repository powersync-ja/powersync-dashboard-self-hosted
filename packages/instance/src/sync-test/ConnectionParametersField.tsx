import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Input
} from '@powersync-dashboard/ui';
import { ChevronDown, Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';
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

interface ConnectionParametersFieldProps {
  parameters: ConnectionParameter[];
  /** Keys the deployed Sync Config reads, offered in the Add Parameter menu so nobody has to type them. */
  suggestedKeys: string[];
  /** The kind of value each key needs, when the Sync Config compiles. */
  parameterKinds: ConnectionParameterKinds | null;
  /** "Sync Streams" or "Sync Rules", whichever the instance uses. */
  syncStreamsOrRules: string;
  disabled: boolean;
  onChange: (parameters: ConnectionParameter[]) => void;
}

interface AddParameterButtonProps {
  /** Suggested keys not yet added. None turns the menu into a plain button that adds a custom row. */
  keys: string[];
  kinds: ConnectionParameterKinds | null;
  disabled: boolean;
  onAdd: (key: string) => void;
}

function AddParameterButton({ keys, kinds, disabled, onAdd }: AddParameterButtonProps) {
  // A row added from the menu takes focus; a menu closed without adding hands it back to the button.
  const hasAddedRef = useRef(false);
  const handleSelect = (key: string) => {
    hasAddedRef.current = true;
    onAdd(key);
  };

  if (keys.length === 0) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={disabled}
        onClick={() => onAdd('')}>
        <Plus />
        Add Parameter
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="self-start" disabled={disabled}>
          <Plus />
          Add Parameter
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onCloseAutoFocus={(event) => {
          if (hasAddedRef.current) {
            event.preventDefault();
          }
          hasAddedRef.current = false;
        }}>
        {keys.map((key) => {
          const kind = kinds?.get(key);
          return (
            <DropdownMenuItem key={key} onSelect={() => handleSelect(key)}>
              {key}
              {kind && <span className="ml-auto pl-4 text-xs text-muted-foreground">{KIND_LABELS[kind]}</span>}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => handleSelect('')}>Custom Key</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The optional parameters sent on connect, one row per key, added from a menu of the keys the
 * deployed Sync Config reads or as a custom key, and removed again with their button.
 */
export function ConnectionParametersField({
  parameters,
  suggestedKeys,
  parameterKinds,
  syncStreamsOrRules,
  disabled,
  onChange
}: ConnectionParametersFieldProps) {
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const unusedKeys = suggestedKeys.filter((key) => !parameters.some((parameter) => parameter.key === key));

  const handleAdd = (key: string) => {
    const parameter = createConnectionParameter(key);
    setFocusedId(parameter.id);
    onChange([...parameters, parameter]);
  };
  const handleUpdate = (id: number, change: Partial<ConnectionParameter>) =>
    onChange(parameters.map((parameter) => (parameter.id === id ? { ...parameter, ...change } : parameter)));
  const handleRemove = (id: number) => onChange(parameters.filter((parameter) => parameter.id !== id));

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">Connection Parameters</FieldLegend>
      <FieldDescription>Optional. Sent on connect for your {syncStreamsOrRules} to read.</FieldDescription>
      <AddParameterButton keys={unusedKeys} kinds={parameterKinds} disabled={disabled} onAdd={handleAdd} />
      {parameters.map((parameter) => (
        <Field key={parameter.id} orientation="horizontal" className="gap-2">
          <FieldLabel htmlFor={`parameter-${parameter.id}-key`} className="sr-only">
            Parameter Key
          </FieldLabel>
          <Input
            id={`parameter-${parameter.id}-key`}
            placeholder="key"
            className="w-44"
            value={parameter.key}
            onChange={(event) => handleUpdate(parameter.id, { key: event.target.value })}
            disabled={disabled}
            // A custom row starts at its empty key; a suggested key goes straight to its value.
            autoFocus={parameter.id === focusedId && !parameter.key}
          />
          <FieldLabel htmlFor={`parameter-${parameter.id}-value`} className="sr-only">
            {parameter.key ? `${parameter.key} value` : 'Parameter Value'}
          </FieldLabel>
          <Input
            id={`parameter-${parameter.id}-value`}
            placeholder={valuePlaceholder(parameterKinds?.get(parameter.key.trim()))}
            className="flex-1"
            value={parameter.value}
            onChange={(event) => handleUpdate(parameter.id, { value: event.target.value })}
            disabled={disabled}
            autoFocus={parameter.id === focusedId && Boolean(parameter.key)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${parameter.key || 'parameter'}`}
            onClick={() => handleRemove(parameter.id)}
            disabled={disabled}>
            <X />
          </Button>
        </Field>
      ))}
    </FieldSet>
  );
}
