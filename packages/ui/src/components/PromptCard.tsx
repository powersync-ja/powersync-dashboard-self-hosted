/**
 * @fileoverview A card that lets a person copy a prompt for their coding agent
 * @module components/PromptCard
 */

import { Check, Copy } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { Button } from './shadcn/button';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from './shadcn/card';

export interface PromptCardProps {
  description: ReactNode;
  prompt: string;
  disabled?: boolean;
  /** Called after the prompt is copied, for an app that records it */
  onCopy?: () => void;
}

export function PromptCard({ description, prompt, disabled = false, onCopy }: PromptCardProps) {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    if (disabled) {
      return;
    }

    await copyToClipboard(prompt);
    onCopy?.();
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <Card className="bg-muted/40">
      <CardHeader>
        <CardTitle>Prompt Your Agent</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Button variant="outline" onClick={handleCopy} disabled={disabled}>
            {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {isCopied ? 'Copied' : 'Copy Prompt'}
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
