import { createFileRoute, redirect } from '@tanstack/react-router';

/** The Read Setup page's address before the rename. Kept so bookmarks and old links still land on it. */
export const Route = createFileRoute('/instance/client-sdk-setup')({
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/instance/read-setup', search, replace: true });
  }
});
