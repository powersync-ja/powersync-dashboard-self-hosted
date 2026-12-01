/**
 * @fileoverview The Write Backend picker on the Write Setup page: four choices, and Supabase's two routes
 * @module write-path/WriteBackendSelector
 */

import {
  Badge,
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

  const handleSupabaseBackendChange = (value: string) => {
    if (isWriteBackend(value)) {
      onWriteBackendChange(value);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* The two parts every backend option sets up, which the numbered steps follow. */}
      <p className="text-sm text-muted-foreground">
        You set up two parts: a write endpoint in your backend that applies mutations to your source database, and a
        mutation uploader in your app that uploads them to it.
      </p>
      <FieldSet className="gap-3">
        <FieldLegend variant="label" className="font-semibold">
          Select Your Backend
        </FieldLegend>
        <div className="flex flex-col gap-3">
          <RadioGroup
            aria-label="Backend"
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
              description="Your source database is Supabase Postgres."
            />
          </RadioGroup>

          {isSupabaseChosen && (
            <div className="flex flex-col gap-2 rounded-md border bg-muted/40 p-3">
              <span className="text-sm font-semibold">Select Your Supabase Option</span>
              <RadioGroup
                aria-label="Supabase Option"
                value={writeBackend ?? ''}
                onValueChange={handleSupabaseBackendChange}
                className="grid gap-3 md:grid-cols-2">
                {SUPABASE_BACKENDS.map((backend) => (
                  <BackendCard key={backend.key} backend={backend} />
                ))}
              </RadioGroup>
            </div>
          )}
        </div>
      </FieldSet>
    </div>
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
      note={backend.note && <FieldDescription>{backend.note}</FieldDescription>}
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
    // Raised like the page's other cards so a choice stands off the background; hover tints only the
    // unchosen ones, so the chosen card keeps its primary tint.
    <FieldLabel
      htmlFor={id}
      className="bg-card shadow-sm transition-colors [&:not(:has([data-state=checked]))]:hover:bg-muted/50">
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
