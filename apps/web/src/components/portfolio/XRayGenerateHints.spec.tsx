import { describe, expect, it } from 'vitest';
import { render, screen } from '@/test/test-utils';
import { XRayGenerateHints } from './XRayGenerateHints';

describe('XRayGenerateHints', () => {
  it('warns that pension/FIL holdings are not recommended', () => {
    render(
      <XRayGenerateHints unsupportedCount={4} holdingsUsingFallback={4} />,
    );

    expect(
      screen.getByText(/not compatible with instant x-ray/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/sent with an alternative identifier/i),
    ).not.toBeInTheDocument();
  });

  it('shows an unmapped hint for remaining 0P fallbacks', () => {
    render(
      <XRayGenerateHints unsupportedCount={0} holdingsUsingFallback={2} />,
    );

    expect(
      screen.getByText(/2 funds were sent with an alternative identifier/i),
    ).toBeInTheDocument();
  });

  it('shows a related share-class hint when a sibling F ID is used', () => {
    render(
      <XRayGenerateHints
        unsupportedCount={0}
        holdingsUsingFallback={0}
        holdingsUsingRelatedShareClass={1}
      />,
    );

    expect(
      screen.getByText(/related class/i),
    ).toBeInTheDocument();
  });

  it('shows both hints when unsupported and unmapped holdings coexist', () => {
    render(
      <XRayGenerateHints unsupportedCount={4} holdingsUsingFallback={5} />,
    );

    expect(
      screen.getByText(/not compatible with instant x-ray/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 fund was sent with an alternative identifier/i),
    ).toBeInTheDocument();
  });

  it('names the unmapped funds when the API lists them', () => {
    render(
      <XRayGenerateHints
        unsupportedCount={0}
        holdingsUsingFallback={1}
        fallbackHoldings={[
          {
            morningstarId: '0P0001FJJ3',
            isin: 'LU0278470058',
            name: 'BGF Emerging Markets Local Currency Bond A2',
          },
        ]}
      />,
    );

    expect(
      screen.getByText(/1 fund was sent with an alternative identifier/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'BGF Emerging Markets Local Currency Bond A2 (LU0278470058)',
      ),
    ).toBeInTheDocument();
  });

  it('counts per holding, leaving pension plans to their own warning', () => {
    render(
      <XRayGenerateHints
        unsupportedCount={2}
        holdingsUsingFallback={2}
        fallbackHoldings={[
          { morningstarId: '0P0000AAAA', isin: null, name: 'Plan de Pensiones X PP' },
          { morningstarId: '0P0001FJJ3', isin: 'LU0278470058', name: null },
        ]}
      />,
    );

    // The old count (2 - 2 = 0) hid the real fund; per holding it shows.
    expect(
      screen.getByText(/1 fund was sent with an alternative identifier/i),
    ).toBeInTheDocument();
    expect(screen.getByText('LU0278470058')).toBeInTheDocument();
    expect(screen.queryByText(/Plan de Pensiones/)).not.toBeInTheDocument();
  });

  it('renders nothing when there is nothing to report', () => {
    const { container } = render(
      <XRayGenerateHints unsupportedCount={0} holdingsUsingFallback={0} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
