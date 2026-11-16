import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from './shadcn/button';

type ButtonProps = React.ComponentProps<typeof Button>;

interface LoadingButtonProps extends ButtonProps {
  /** Whether the button is in a loading state */
  loading?: boolean;
  /** Text to display while loading. Falls back to children if not provided. */
  loadingText?: string;
}

function LoadingButton({
  children,
  disabled,
  loading = false,
  loadingText = 'Loading...',
  ...props
}: LoadingButtonProps) {
  return (
    <Button disabled={loading || disabled} aria-busy={loading || undefined} {...props}>
      {loading ? (
        <>
          <Loader2 className="animate-spin" />
          {loadingText ? <span>{loadingText}</span> : children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export { LoadingButton, type LoadingButtonProps };
