'use client';

import React, { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { AssetInput } from './AssetInput';
import { AssetRow } from './AssetRow';
import { AllocationModeToggle } from './AllocationModeToggle';
import { ReportCurrencySelect } from './ReportCurrencySelect';
import { PortfolioSummary } from './PortfolioSummary';
import { ShareableUrlSection } from './ShareableUrlSection';
import { XRayIssueHint } from './XRayIssueHint';
import { XRayGenerateHints } from './XRayGenerateHints';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import { Alert } from '@/components/ui/Alert';
import type { PortfolioAsset, AllocationMode } from '@/types';
import { usePortfolioBuilder } from '@/lib/hooks/usePortfolioBuilder';
import { countInstantXrayUnsupportedHoldings } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { useAuthModal } from '@/lib/auth/AuthModalContext';
import { getPendingSavePortfolio, clearPendingSavePortfolio, setPendingSavePortfolio } from '@/components/auth/AuthModal';
import { SavePortfolioModal } from './SavePortfolioModal';
import { Button } from '@/components/ui/Button';
import { SaveChangesModeModal } from './SaveChangesModeModal';
import { updatePortfolio } from '@/lib/api/portfolios';
import {
  openMorningstarReport,
  toReportLanguage,
  type ReportCurrency,
} from '@/lib/morningstar-report';
import { Switch } from '@/components/ui/Switch';

// Lazy load modal components - they are only rendered when needed
const AssetAlternatives = dynamic(
  () => import('./AssetAlternatives').then((mod) => mod.AssetAlternatives),
  { ssr: false }
);

const ManualAssetInput = dynamic(
  () => import('./ManualAssetInput').then((mod) => mod.ManualAssetInput),
  { ssr: false }
);

const ClearAllConfirmation = dynamic(
  () => import('./ClearAllConfirmation').then((mod) => mod.ClearAllConfirmation),
  { ssr: false }
);

interface PortfolioBuilderProps {
  initialAssets?: PortfolioAsset[];
  portfolioId?: string;
  initialName?: string | null;
  initialDescription?: string | null;
  initialIsPublic?: boolean;
  resetBuilder?: boolean;
  initialAllocationMode?: 'percentage' | 'amount';
  initialCurrency?: ReportCurrency;
}

type SaveMode = 'create' | 'editCurrent' | 'createNew';

export const PortfolioBuilder: React.FC<PortfolioBuilderProps> = ({
  initialAssets = [],
  portfolioId,
  initialName,
  initialDescription,
  initialIsPublic = true,
  resetBuilder = false,
  initialAllocationMode,
  initialCurrency,
}) => {
  const t = useTranslations('portfolio');
  const tSave = useTranslations('savePortfolio');
  const locale = useLocale();
  const { isAuthenticated, user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [showSavePortfolioModal, setShowSavePortfolioModal] = useState(false);
  const [showSaveSuccessToast, setShowSaveSuccessToast] = useState(false);
  const [saveMode, setSaveMode] = useState<SaveMode>('create');
  const [hasUserChanges, setHasUserChanges] = useState(false);
  const [isPublic, setIsPublic] = useState(initialIsPublic ?? true);

  const canSavePortfolio = isAuthenticated && user?.emailVerified;

  const openSaveModal = useCallback(
    (mode: SaveMode) => {
      setSaveMode(mode);
      if (canSavePortfolio) {
        setShowSavePortfolioModal(true);
      } else {
        setPendingSavePortfolio();
        openAuthModal({ tab: 'signin' });
      }
    },
    [canSavePortfolio, openAuthModal],
  );

  useEffect(() => {
    if (getPendingSavePortfolio() && canSavePortfolio) {
      clearPendingSavePortfolio();
      setShowSavePortfolioModal(true);
    }
  }, [canSavePortfolio]);

  const {
    assets,
    allocationMode,
    currency,
    selectedAssetForAlternatives,
    selectedAssetForManual,
    showClearAllConfirmation,
    shareableUrl,
    fullShareableUrl,
    morningstarUrl,
    copied,
    copyError,
    showSuccessToast,
    totalWeight,
    isValid,
    isGenerating,
    isDirty,
    generateError,
    holdingsUsingFallback,
    fallbackHoldings,
    holdingsUsingRelatedShareClass,
    setAllocationMode,
    handleCurrencyChange,
    handleAssetResolved,
    handleWeightChange,
    handleRemove,
    handleAssetUpdated,
    handleAlternativeSelected,
    handleManualConfirmed,
    handleGenerate,
    handleCopyUrl,
    handleClearAll,
    handleConfirmClearAll,
    setSelectedAssetForAlternatives,
    setSelectedAssetForManual,
    setShowClearAllConfirmation,
    setShowSuccessToast,
    getAssetById,
  } = usePortfolioBuilder({
    initialAssets,
    reset: resetBuilder,
    initialAllocationMode,
    initialCurrency,
  });

  const handleAllocationModeChange = useCallback(
    (mode: AllocationMode) => {
      if (mode !== allocationMode) {
        setHasUserChanges(true);
      }
      setAllocationMode(mode);
    },
    [allocationMode, setAllocationMode],
  );

  const handleOpenXRayReport = useCallback(async () => {
    if (!morningstarUrl) return;

    if (portfolioId && isAuthenticated && user?.emailVerified) {
      try {
        await updatePortfolio(portfolioId, {
          xrayShareableUrl: shareableUrl ?? null,
          xrayMorningstarUrl: morningstarUrl,
          xrayGeneratedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore persistence errors; still open the report
      }
    }

    openMorningstarReport(morningstarUrl, toReportLanguage(locale));
  }, [morningstarUrl, shareableUrl, portfolioId, isAuthenticated, user?.emailVerified, locale]);

  const [showSaveModeModal, setShowSaveModeModal] = useState(false);

  const hasSavableAssets = assets.some(
    (asset) => asset.status === 'resolved' && asset.asset,
  );

  return (
    <div className="space-y-6">
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              {t('builder')}
            </h3>
            {portfolioId && initialName && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                {t('currentPortfolioLabel')}
                <span className="ml-1 text-slate-900">“{initialName}”</span>
              </span>
            )}
          </div>
          {hasSavableAssets && (
            <div className="flex flex-wrap gap-2 justify-end">
              {portfolioId ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!hasUserChanges}
                  className={`focus:ring-0 focus:ring-offset-0 ${
                    hasUserChanges ? 'animate-pulse' : ''
                  }`}
                  onClick={() => setShowSaveModeModal(true)}
                >
                  {tSave('saveChangesButton')}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openSaveModal('create')}
                >
                  {tSave('button')}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-slate-700">
              {tSave('isPublicLabel')}
            </p>
            <p className="text-xs text-slate-500">
              {tSave('isPublicHint')}
            </p>
          </div>
          <Switch
            checked={isPublic}
            onCheckedChange={(value) => {
              setIsPublic(value);
              setHasUserChanges(true);
            }}
            aria-label={tSave('isPublicLabel')}
          />
        </div>

        <AllocationModeToggle mode={allocationMode} onChange={handleAllocationModeChange} />

        <ReportCurrencySelect currency={currency} onChange={handleCurrencyChange} />

        <div className="mb-6">
          <AssetInput
            onAssetResolved={(asset) => {
              setHasUserChanges(true);
              handleAssetResolved(asset);
            }}
            existingAssets={assets}
          />
        </div>

        {assets.length > 0 && (
          <>
            <div className="space-y-4 mb-4">
              {assets.map((asset) => (
                <AssetRow
                  key={asset.id}
                  asset={asset}
                  allocationMode={allocationMode}
                  totalWeight={totalWeight}
                  onWeightChange={(id, weight) => {
                    setHasUserChanges(true);
                    handleWeightChange(id, weight);
                  }}
                  onRemove={(id) => {
                    setHasUserChanges(true);
                    handleRemove(id);
                  }}
                  onAssetUpdated={handleAssetUpdated}
                  onOpenManualInput={(id) => {
                    const assetToEdit = getAssetById(id);
                    if (assetToEdit) {
                      setSelectedAssetForManual(assetToEdit);
                    }
                  }}
                  error={
                    asset.status === 'error' || asset.status === 'manual_required'
                      ? asset.error
                      : undefined
                  }
                />
              ))}
            </div>

            <PortfolioSummary
              totalWeight={totalWeight}
              allocationMode={allocationMode}
              isValid={isValid}
              isGenerating={isGenerating}
              hasGeneratedXRay={Boolean(shareableUrl || morningstarUrl)}
              isDirty={isDirty}
              onClearAll={handleClearAll}
              onGenerate={handleGenerate}
            />

            {generateError && (
              <Alert variant="error" className="mt-4">
                {generateError.message.toLowerCase().includes('timed out')
                  ? t('generateTimeout')
                  : generateError.message}
              </Alert>
            )}

            {shareableUrl && (
              <XRayGenerateHints
                className="mt-4"
                unsupportedCount={countInstantXrayUnsupportedHoldings(assets)}
                holdingsUsingFallback={holdingsUsingFallback}
                fallbackHoldings={fallbackHoldings}
                holdingsUsingRelatedShareClass={holdingsUsingRelatedShareClass}
              />
            )}

            {/* Shareable URL Section - Show after successful generation */}
            {shareableUrl && fullShareableUrl && (
              <ShareableUrlSection
                fullShareableUrl={
                  portfolioId && typeof window !== 'undefined'
                    ? `${window.location.origin}/${locale}/explore/${portfolioId}`
                    : fullShareableUrl
                }
                morningstarUrl={morningstarUrl}
                isPublic={isPublic}
                copied={copied}
                copyError={copyError}
                onCopyUrl={() => {
                  const urlToCopy =
                    portfolioId && typeof window !== 'undefined'
                      ? `${window.location.origin}/${locale}/explore/${portfolioId}`
                      : fullShareableUrl;
                  handleCopyUrl(urlToCopy);
                }}
                onOpenPDF={handleOpenXRayReport}
              />
            )}
          </>
        )}

        {assets.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p>{t('noAssets')}</p>
            <p className="text-sm mt-2">
              {t('noAssetsHint')}
            </p>
          </div>
        )}

        <XRayIssueHint className="mt-6 pt-4 border-t border-slate-100" />
      </Card>

      {/* Alternatives Modal */}
      {selectedAssetForAlternatives && selectedAssetForAlternatives.alternatives && (
        <AssetAlternatives
          identifier={selectedAssetForAlternatives.identifier}
          alternatives={selectedAssetForAlternatives.alternatives}
          onSelected={(payload) =>
            handleAlternativeSelected(selectedAssetForAlternatives.id, payload)
          }
          onCancel={() => {
            handleRemove(selectedAssetForAlternatives.id);
            setSelectedAssetForAlternatives(null);
          }}
        />
      )}

      {/* Manual Input Modal */}
      {selectedAssetForManual && (
        <ManualAssetInput
          identifier={selectedAssetForManual.identifier}
          onConfirmed={(morningstarId, name, url) =>
            handleManualConfirmed(
              selectedAssetForManual.id,
              morningstarId,
              name,
              url
            )
          }
          onCancel={() => {
            handleRemove(selectedAssetForManual.id);
            setSelectedAssetForManual(null);
          }}
        />
      )}

      {/* Clear All Confirmation Modal */}
      {showClearAllConfirmation && (
        <ClearAllConfirmation
          onConfirm={() => {
            setHasUserChanges(true);
            handleConfirmClearAll();
          }}
          onCancel={() => setShowClearAllConfirmation(false)}
        />
      )}

      {/* Save Changes Mode Modal (only relevant when editing an existing portfolio) */}
      {portfolioId && (
        <SaveChangesModeModal
          isOpen={showSaveModeModal}
          onClose={() => setShowSaveModeModal(false)}
          onSelect={(mode) => {
            setShowSaveModeModal(false);
            openSaveModal(mode);
          }}
        />
      )}

      {/* Success Toast Notification */}
      {showSuccessToast && (
        <Toast
          message={t('successToast')}
          variant="success"
          duration={3000}
          onClose={() => setShowSuccessToast(false)}
        />
      )}

      {/* Save Portfolio Modal */}
      <SavePortfolioModal
        isOpen={showSavePortfolioModal}
        onClose={() => setShowSavePortfolioModal(false)}
        onSuccess={() => {
          setHasUserChanges(false);
          setShowSaveSuccessToast(true);
        }}
        assets={assets}
        allocationMode={allocationMode}
        portfolioId={portfolioId}
        mode={portfolioId ? saveMode : 'create'}
        initialName={initialName ?? undefined}
        initialDescription={initialDescription ?? undefined}
        initialIsPublic={isPublic}
        onIsPublicChange={setIsPublic}
      />

      {showSaveSuccessToast && (
        <Toast
          message={tSave('successToast')}
          variant="success"
          duration={3000}
          onClose={() => setShowSaveSuccessToast(false)}
        />
      )}
    </div>
  );
};
