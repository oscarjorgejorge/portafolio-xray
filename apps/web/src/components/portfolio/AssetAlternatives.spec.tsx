import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@/test/test-utils';
import { AssetAlternatives } from './AssetAlternatives';
import type { AlternativeAsset } from '@/types';

function alternative(overrides: Partial<AlternativeAsset>): AlternativeAsset {
  return {
    morningstarId: '0P0001FJJ3',
    name: 'BlackRock Global Funds - Emerging Markets Local Currency Bond Fund A2',
    url: 'https://global.morningstar.com/es/inversiones/fondos/0P0001FJJ3/cotizacion',
    ...overrides,
  } as AlternativeAsset;
}

function renderAlternatives(identifier: string, alternatives: AlternativeAsset[]) {
  return render(
    <AssetAlternatives
      identifier={identifier}
      alternatives={alternatives}
      onSelected={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
}

describe('AssetAlternatives ISIN warnings', () => {
  it('warns that an alternative without ISIN is not checked against the searched ISIN', () => {
    renderAlternatives('LU0278470058', [alternative({ isin: undefined })]);

    expect(
      screen.getByText(/could not check that this ID matches ISIN LU0278470058/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /check on morningstar/i }),
    ).toHaveAttribute('href', expect.stringContaining('0P0001FJJ3'));
  });

  it('warns when the alternative has a different ISIN', () => {
    renderAlternatives('LU0278470058', [
      alternative({ isin: 'LU0359002093' }),
    ]);

    expect(
      screen.getByText(/has ISIN LU0359002093, not the LU0278470058/i),
    ).toBeInTheDocument();
  });

  it('stays quiet when the ISIN matches or the search was by name', () => {
    const { unmount } = renderAlternatives('LU0278470058', [
      alternative({ isin: 'LU0278470058' }),
    ]);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    unmount();

    renderAlternatives('BlackRock emerging local', [
      alternative({ isin: undefined }),
    ]);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});
