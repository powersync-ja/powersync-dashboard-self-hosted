/**
 * @fileoverview The "Learn more" docs link that ends a setup step on Read Setup and Write Setup
 * @module client-sdk-setup/LearnMoreLink
 */

import { ExternalLink } from 'lucide-react';

interface LearnMoreLinkProps {
  href: string;
}

/** Each step says what to do in a sentence and leaves the explanation to the docs this opens. */
export function LearnMoreLink({ href }: LearnMoreLinkProps) {
  return (
    <a
      className="underline cursor-pointer hover:text-foreground inline-flex items-center gap-1"
      href={href}
      target="_blank"
      rel="noopener noreferrer">
      Learn more <ExternalLink className="size-3.5" />
    </a>
  );
}
