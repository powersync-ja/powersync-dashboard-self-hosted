import { SiSupabase } from 'react-icons/si';
import { cn } from '../../lib/utils';

interface SupabaseLogoProps {
  className?: string;
}

/** The Supabase mark in Supabase green (the `supabase` color token), decorative beside a label. */
export const SupabaseLogo = ({ className }: SupabaseLogoProps) => (
  <SiSupabase aria-hidden="true" className={cn('size-4 shrink-0 text-supabase', className)} />
);
