import { createFileRoute, redirect } from '@tanstack/react-router';

/** The Write Setup page's address before the rename. Kept so bookmarks and old links still land on it. */
export const Route = createFileRoute('/instance/write-endpoint')({
  beforeLoad: () => {
    throw redirect({ to: '/instance/write-setup', replace: true });
  }
});
