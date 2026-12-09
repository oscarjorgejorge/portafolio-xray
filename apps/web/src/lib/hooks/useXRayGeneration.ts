'use client';

import { useCallback, useRef } from 'react';
import { useLocale } from 'next-intl';
import { useMutation } from '@tanstack/react-query';
import type { PortfolioAsset, AllocationMode } from '@/types';
import { generateXRay, toXRayTokenId, type XRayAsset } from '@/lib/api/xray';
import {
  DEFAULT_REPORT_CURRENCY,
  toReportLanguage,
  type ReportCurrency,
} from '@/lib/morningstar-report';
import { useShareableUrl } from './useShareableUrl';
import { VALIDATION } from '@/lib/constants';
import { captureException } from '@/lib/services/errorReporting';
import type { XRayFallbackHolding } from '@/lib/api/schemas';

const NO_FALLBACK_HOLDINGS: XRayFallbackHolding[] = [];

interface UseXRayGenerationOptions {
  assets: PortfolioAsset[];
  allocationMode: AllocationMode;
  isValid: boolean;
  /** Base currency the Morningstar report is calculated in */
  currency?: ReportCurrency;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

interface UseXRayGenerationReturn {
  /** Shareable URL path (without origin) */
  shareableUrl: string | null;
  /** Full shareable URL (with origin) */
  fullShareableUrl: string;
  /** Morningstar X-Ray URL */
  morningstarUrl: string | null;
  /** Holdings that still used a 0P token because the F ID is not cached yet */
  holdingsUsingFallback: number;
  /** The holdings counted in holdingsUsingFallback (name / ISIN) */
  fallbackHoldings: XRayFallbackHolding[];
  /** Holdings that use a sibling Instant X-Ray F ID (related share class) */
  holdingsUsingRelatedShareClass: number;
  /** Whether the URL was recently copied */
  copied: boolean;
  /** Whether a copy error occurred */
  copyError: boolean;
  /** Whether generation is in progress */
  isGenerating: boolean;
  /** Error from generation, if any */
  generateError: Error | null;
  /** Generate X-Ray report */
  generate: () => void;
  /** Copy shareable URL to clipboard - returns true if successful */
  copyUrl: (urlOverride?: string) => Promise<boolean>;
  /** Open Morningstar PDF in new tab */
  openPdf: () => void;
  /** Clear all URLs */
  clearUrls: () => void;
}

/**
 * Hook for generating X-Ray reports and managing shareable URLs.
 */
export function useXRayGeneration({
  assets,
  allocationMode,
  isValid,
  currency = DEFAULT_REPORT_CURRENCY,
  onSuccess,
  onError,
}: UseXRayGenerationOptions): UseXRayGenerationReturn {
  const locale = useLocale();
  const language = toReportLanguage(locale);
  const generatingRef = useRef(false);
  const {
    shareableUrl,
    morningstarUrl,
    fullShareableUrl,
    copied,
    copyError,
    setUrls,
    copyToClipboard,
    openMorningstarPdf,
    clearUrls,
  } = useShareableUrl({ language });

  const generateMutation = useMutation({
    mutationFn: (assets: XRayAsset[]) =>
      generateXRay(assets, language, currency),
    onSuccess: (data) => {
      setUrls(data.shareableUrl, data.morningstarUrl);
      onSuccess?.();
    },
    onError: (error: Error) => {
      captureException(error, { tags: { action: 'xray-generation' } });
      clearUrls();
      onError?.(error);
    },
    onSettled: () => {
      generatingRef.current = false;
    },
  });

  const generate = useCallback(() => {
    if (!isValid || generatingRef.current || generateMutation.isPending) {
      return;
    }

    let xrayAssets;
    if (allocationMode === 'amount') {
      const totalAmount = assets.reduce(
        (sum, asset) => sum + (asset.weight || 0),
        0
      );
      xrayAssets = assets
        .filter((asset) => asset.asset)
        .map((asset) => ({
          morningstarId: toXRayTokenId(asset.asset!),
          weight:
            totalAmount > 0
              ? (asset.weight / totalAmount) * VALIDATION.PERCENTAGE_TOTAL
              : 0,
        }));
    } else {
      xrayAssets = assets
        .filter((asset) => asset.asset)
        .map((asset) => ({
          morningstarId: toXRayTokenId(asset.asset!),
          weight: asset.weight,
        }));
    }

    generatingRef.current = true;
    generateMutation.mutate(xrayAssets);
  }, [isValid, allocationMode, assets, generateMutation]);

  const copyUrl = useCallback(
    (urlOverride?: string) => copyToClipboard(urlOverride),
    [copyToClipboard],
  );

  const openPdf = useCallback(() => {
    openMorningstarPdf();
  }, [openMorningstarPdf]);

  return {
    shareableUrl,
    fullShareableUrl,
    morningstarUrl,
    holdingsUsingFallback: generateMutation.data?.holdingsUsingFallback ?? 0,
    fallbackHoldings:
      generateMutation.data?.fallbackHoldings ?? NO_FALLBACK_HOLDINGS,
    holdingsUsingRelatedShareClass:
      generateMutation.data?.holdingsUsingRelatedShareClass ?? 0,
    copied,
    copyError,
    isGenerating: generateMutation.isPending,
    generateError: generateMutation.error,
    generate,
    copyUrl,
    openPdf,
    clearUrls,
  };
}
