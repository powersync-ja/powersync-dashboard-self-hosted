/**
 * @fileoverview Credit card display component for visualizing payment card information
 * @module components/CreditCardDisplay
 */

import type { ReactElement } from 'react';
import CreditCard from 'react-credit-cards';
import { cn } from '@/lib/utils';

/**
 * Card payment configuration interface.
 * Represents the essential information needed to display a credit card.
 */
export interface CardPaymentConfiguration {
  /** Card issuer display name (e.g., 'Visa', 'Mastercard', 'Amex') */
  issuer_display: string;
  /** Last 4 digits of the card number */
  last_4: string;
  /** Card expiration month (1-12) */
  exp_month: number;
  /** Card expiration year (e.g., 2025) */
  exp_year: number;
  /** Cardholder name */
  name?: string;
}

/**
 * Props for the CreditCardDisplay component.
 */
export interface CreditCardDisplayProps {
  /** Card payment configuration to display */
  card: CardPaymentConfiguration;
  /** Whether the card is currently selected */
  selected?: boolean;
  /** Width of the card in pixels @default 290 */
  width?: number;
  /** Additional CSS classes to apply */
  className?: string;
}

/**
 * Credit card display component.
 *
 * Renders a visual representation of a credit card using the react-credit-cards library.
 * Supports selection state with custom styling and responsive scaling.
 *
 * @component
 * @example
 * ```tsx
 * <CreditCardDisplay
 *   card={{
 *     issuer_display: 'Visa',
 *     last_4: '4242',
 *     exp_month: 12,
 *     exp_year: 2025,
 *     name: 'John Doe'
 *   }}
 *   selected={true}
 *   width={320}
 * />
 * ```
 */
export function CreditCardDisplay({
  card,
  selected = false,
  width = 290,
  className
}: CreditCardDisplayProps): ReactElement {
  // Base dimensions from react-credit-cards SCSS
  const CARD_BASE_WIDTH = 290;
  const CARD_BASE_HEIGHT = 182.873;

  // Calculate scale factor and dimensions
  const scale = width / CARD_BASE_WIDTH;
  const height = (width / CARD_BASE_WIDTH) * CARD_BASE_HEIGHT;

  return (
    <div
      className={cn('credit-card-wrapper', { selected }, className)}
      style={{
        transform: `scale(${scale})`,
        width: `${width}px`,
        height: `${height}px`,
        transformOrigin: 'top left'
      }}>
      <CreditCard
        preview={true}
        issuer={card.issuer_display}
        cvc={'***'}
        expiry={`${card.exp_month}/${card.exp_year}`}
        number={`**** **** **** ${card.last_4}`}
        name={card.name!}
      />
    </div>
  );
}
