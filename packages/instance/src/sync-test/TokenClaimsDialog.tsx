import {
  CopyButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  InputGroupButton
} from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import type { AuthParameterReads } from './authParameters';
import type { DecodedJwt } from './jwt';
import { TokenClaimsList } from './TokenClaimsList';

interface TokenClaimsDialogProps {
  /** The token's name, such as "Client Token", which names the dialog. */
  label: string;
  token: DecodedJwt;
  /** The claims the deployed Sync Config reads, marked in the list and named when the token lacks them. */
  reads?: AuthParameterReads | null;
  /** Something to do with these claims, beside Copy Claims. */
  action?: ReactNode;
}

/**
 * A Claims button for the end of a token's input, opening the token's decoded claims in a dialog, so the
 * form stays short and the claims get the room a long list needs.
 */
export function TokenClaimsDialog({ label, token, reads, action }: TokenClaimsDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <InputGroupButton>Claims</InputGroupButton>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{label} Claims</DialogTitle>
          <DialogDescription>
            Decoded in your browser, without checking the signature. PowerSync checks it on connect.
          </DialogDescription>
        </DialogHeader>
        <TokenClaimsList token={token} reads={reads} />
        <DialogFooter className="items-center">
          <CopyButton text={JSON.stringify(token.claims, null, 2)} label="Copy Claims" />
          {action}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
