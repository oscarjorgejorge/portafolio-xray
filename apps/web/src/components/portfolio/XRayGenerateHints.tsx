'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import type { XRayFallbackHolding } from '@/lib/api/schemas';
import {
  isInstantXrayUnsupportedProduct,
  unmappedInstantXrayFallbackCount,
} from '@/lib/utils';

interface XRayGenerateHintsProps {
  unsupportedCount: number;
  holdingsUsingFallback: number;
  /** Which holdings use a 0P token; when present, the hint names them. */
  fallbackHoldings?: XRayFallbackHolding[];
  holdingsUsingRelatedShareClass?: number;
  namespace?: 'portfolio' | 'xray';
  className?: string;
}

function holdingLabel(holding: XRayFallbackHolding): string {
  const name = holding.name?.trim();
  const isin = holding.isin?.trim();
  if (name && isin) {
    return `${name} (${isin})`;
  }
  return name || isin || holding.morningstarId;
}

export function XRayGenerateHints({
  unsupportedCount,
  holdingsUsingFallback,
  fallbackHoldings,
  holdingsUsingRelatedShareClass = 0,
  namespace = 'portfolio',
  className,
}: XRayGenerateHintsProps) {
  const t = useTranslations(namespace);
  // Pension plans / EPSV / FIL already have their own warning; leave them out.
  const unmappedHoldings = (fallbackHoldings ?? []).filter(
    (holding) =>
      !isInstantXrayUnsupportedProduct(holding.name ?? holding.morningstarId),
  );
  const unmappedCount =
    fallbackHoldings && fallbackHoldings.length > 0
      ? unmappedHoldings.length
      : unmappedInstantXrayFallbackCount(
          holdingsUsingFallback,
          unsupportedCount,
        );

  if (
    unsupportedCount <= 0 &&
    unmappedCount <= 0 &&
    holdingsUsingRelatedShareClass <= 0
  ) {
    return null;
  }

  return (
    <div className={className}>
      {unsupportedCount > 0 && (
        <Alert variant="warning">
          {t('unsupportedHint', { count: unsupportedCount })}
        </Alert>
      )}
      {unmappedCount > 0 && (
        <Alert
          variant="info"
          className={unsupportedCount > 0 ? 'mt-3' : undefined}
        >
          {t('unmappedHint', { count: unmappedCount })}
          {unmappedHoldings.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {unmappedHoldings.map((holding) => (
                <li key={holding.morningstarId}>{holdingLabel(holding)}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}
      {holdingsUsingRelatedShareClass > 0 && (
        <Alert
          variant="info"
          className={
            unsupportedCount > 0 || unmappedCount > 0 ? 'mt-3' : undefined
          }
        >
          {t('relatedShareClassHint', {
            count: holdingsUsingRelatedShareClass,
          })}
        </Alert>
      )}
    </div>
  );
}
