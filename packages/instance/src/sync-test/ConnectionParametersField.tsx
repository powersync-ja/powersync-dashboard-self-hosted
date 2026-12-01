import { InlineCode } from '@powersync-dashboard/ui';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import type { ConnectionParameterKinds } from './connectionParameterKinds';
import type { ConnectionParameter } from './connectionParameters';
import { ParameterRowsField } from './ParameterRowsField';

interface ConnectionParametersFieldProps {
  parameters: ConnectionParameter[];
  /** Keys the deployed Sync Config reads, offered in each row's key so nobody has to type them. */
  suggestedKeys: string[];
  /** The kind of value each key needs, when the Sync Config compiles. */
  parameterKinds: ConnectionParameterKinds | null;
  disabled: boolean;
  onChange: (parameters: ConnectionParameter[]) => void;
}

/**
 * The optional parameters sent on connect. Hidden when the deployed Sync Config reads none and there
 * are none to show, such as ones a user's connection sent.
 */
export function ConnectionParametersField({
  parameters,
  suggestedKeys,
  parameterKinds,
  disabled,
  onChange
}: ConnectionParametersFieldProps) {
  // Sync Rules call these client parameters, and read them another way.
  const format = useSyncConfigFormat();
  const isSyncRules = format === 'sync-rules';
  if (suggestedKeys.length === 0 && parameters.length === 0) {
    return null;
  }

  return (
    <ParameterRowsField
      legend="Connection Parameters"
      description={
        <>
          Values your app passes to <InlineCode>connect()</InlineCode>.
        </>
      }
      tooltip={
        <>
          Your {syncConfigTerm(format)} read these with{' '}
          <InlineCode>{isSyncRules ? 'request.parameters()' : 'connection.parameter()'}</InlineCode>. Each value can be
          text, a number or JSON.
        </>
      }
      docsUrl={
        isSyncRules
          ? 'https://docs.powersync.com/sync/rules/client-parameters'
          : 'https://docs.powersync.com/sync/streams/parameters#connection-parameters'
      }
      itemName="Connection Parameter"
      rows={parameters}
      suggestedKeys={suggestedKeys}
      kinds={parameterKinds}
      disabled={disabled}
      onChange={onChange}
    />
  );
}
