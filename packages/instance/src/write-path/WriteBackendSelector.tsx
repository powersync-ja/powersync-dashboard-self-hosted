/**
 * @fileoverview The Write Backend picker on the Write API page: four choices, and Supabase's two routes
 * @module write-path/WriteBackendSelector
 */

import {
  Badge,
  cn,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
  RadioGroup,
  RadioGroupItem,
  SupabaseLogo
} from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import { isWriteBackend, WRITE_BACKEND_CONFIGS, type WriteBackend, type WriteBackendConfig } from './write-backends';

export interface WriteBackendSelectorProps {
  writeBackend: WriteBackend | undefined;
  onWriteBackendChange: (writeBackend: WriteBackend) => void;
}

const SUPABASE_CHOICE = 'supabase';

/** Picking Supabase starts on its most common route, so the steps below have something to show. */
const DEFAULT_SUPABASE_BACKEND: WriteBackend = 'supabase-postgrest';

const OWN_BACKENDS = WRITE_BACKEND_CONFIGS.filter((backend) => backend.group === 'own-backend');
const SUPABASE_BACKENDS = WRITE_BACKEND_CONFIGS.filter((backend) => backend.group === 'supabase');

/**
 * Controlled: the page holds the selection, so it can render the steps that follow from it.
 * Supabase is one choice beside the others; its routes open underneath once it is picked.
 */
export function WriteBackendSelector({ writeBackend, onWriteBackendChange }: WriteBackendSelectorProps) {
  const isSupabaseChosen = SUPABASE_BACKENDS.some((backend) => backend.key === writeBackend);
  const choice = isSupabaseChosen ? SUPABASE_CHOICE : (writeBackend ?? '');

  const handleChoiceChange = (value: string) => {
    if (value === SUPABASE_CHOICE) {
      onWriteBackendChange(DEFAULT_SUPABASE_BACKEND);
    } else if (isWriteBackend(value)) {
      onWriteBackendChange(value);
    }
  };

  const handleSupabaseRouteChange = (value: string) => {
    if (isWriteBackend(value)) {
      onWriteBackendChange(value);
    }
  };

  return (
    // gap-3 is the spacing FieldSet gives a direct radio group; the wrapper below hides that group from it.
    <FieldSet className="gap-3">
      <FieldLegend variant="label">Write Backend</FieldLegend>
      <FieldDescription>
        How your backend will accept uploaded changes and apply them to your database.
      </FieldDescription>
      {/*
        One wrapper for the choices and the Supabase routes, so the fieldset always has the same three
        children. FieldDescription pulls itself up only while it is second to last (nth-last-2), and
        a fourth child appearing would drop the description and everything under it.
      */}
      <div className="flex flex-col gap-3">
        <RadioGroup
          aria-label="Write Backend"
          value={choice}
          onValueChange={handleChoiceChange}
          className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {OWN_BACKENDS.map((backend) => (
            <BackendCard key={backend.key} backend={backend} />
          ))}
          <ChoiceCard
            value={SUPABASE_CHOICE}
            icon={<SupabaseLogo />}
            title="Supabase"
            description="Your database is Supabase Postgres. Pick PostgREST or an Edge Function next."
          />
        </RadioGroup>

        {isSupabaseChosen && (
          <div className="flex flex-col gap-2 rounded-md border bg-muted/40 p-3">
            <span className="text-sm font-medium">Supabase Route</span>
            <RadioGroup
              aria-label="Supabase Route"
              value={writeBackend ?? ''}
              onValueChange={handleSupabaseRouteChange}
              className="grid gap-3 md:grid-cols-2">
              {SUPABASE_BACKENDS.map((backend) => (
                <BackendCard key={backend.key} backend={backend} />
              ))}
            </RadioGroup>
          </div>
        )}
      </div>
    </FieldSet>
  );
}

interface BackendCardProps {
  backend: WriteBackendConfig;
}

function BackendCard({ backend }: BackendCardProps) {
  return (
    <ChoiceCard
      value={backend.key}
      title={backend.label}
      badge={backend.badge}
      description={backend.description}
      note={
        backend.note && (
          <FieldDescription className={cn(backend.note.tone === 'success' && 'text-success')}>
            {backend.note.text}
          </FieldDescription>
        )
      }
    />
  );
}

interface ChoiceCardProps {
  value: string;
  /** A brand mark before the title, kept to the one card it identifies */
  icon?: ReactNode;
  title: string;
  description: string;
  badge?: string;
  note?: ReactNode;
}

function ChoiceCard({ value, icon, title, description, badge, note }: ChoiceCardProps) {
  const id = `write-backend-${value}`;
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>
            {icon}
            {title}
            {badge && <Badge variant="secondary">{badge}</Badge>}
          </FieldTitle>
          <FieldDescription>{description}</FieldDescription>
          {note}
        </FieldContent>
        <RadioGroupItem value={value} id={id} />
      </Field>
    </FieldLabel>
  );
}
