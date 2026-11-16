import { ReprocessAction } from '@powersync-dashboard/instance';
import { Card, CardContent, CardHeader, CardTitle, PageLayout } from '@powersync-dashboard/ui';
import { SELF_HOSTING_DOCS_URL } from '~/config/docs-links';

/**
 * Maintenance for the instance. Everything else about it is set in the Service's configuration,
 * which the customer owns.
 */
export function SettingsPage() {
  return (
    <PageLayout
      title="Settings"
      description="Maintain your PowerSync Service instance."
      docsUrl={SELF_HOSTING_DOCS_URL}>
      <Card>
        <CardHeader>
          <CardTitle>Maintenance</CardTitle>
        </CardHeader>
        <CardContent>
          <ReprocessAction />
        </CardContent>
      </Card>
    </PageLayout>
  );
}
