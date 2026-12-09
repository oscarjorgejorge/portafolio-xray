import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AssetType } from '@prisma/client';
import { ShareClassLookupService } from './share-class-lookup.service';
import { InstantXrayScreenerStrategy } from './resolver/strategies/instant-xray-screener.strategy';
import { HttpClientService } from '../common/http';
import { MS_ASSET_TYPES } from './resolver/utils/constants';

describe('ShareClassLookupService', () => {
  let service: ShareClassLookupService;
  let screener: { search: jest.Mock };
  let httpClient: { get: jest.Mock };

  beforeEach(async () => {
    screener = { search: jest.fn() };
    httpClient = { get: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShareClassLookupService,
        { provide: InstantXrayScreenerStrategy, useValue: screener },
        { provide: HttpClientService, useValue: httpClient },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue({
              shareClassEnrichmentTimeoutMs: 15000,
            }),
          },
        },
      ],
    }).compile();

    service = module.get(ShareClassLookupService);
  });

  it('should take the F ID from the Instant X-Ray screener by ISIN', async () => {
    screener.search.mockResolvedValue([
      {
        morningstarId: '0P0001CLDI',
        shareClassId: 'F00001019C',
        isin: 'IE00BYX5N771',
        title: 'Fidelity MSCI Japan Index EUR P Acc',
        url: 'https://global.morningstar.com/en-eu/investments/funds/0P0001CLDI/quote',
        domain: 'lt.morningstar.com',
        assetType: MS_ASSET_TYPES.FUND,
      },
    ]);

    const shareClassId = await service.lookupForAsset({
      morningstarId: '0P0001CLDI',
      isin: 'IE00BYX5N771',
      type: AssetType.FUND,
      url: 'https://global.morningstar.com/es/inversiones/fondos/0P0001CLDI/cotizacion',
    });

    expect(shareClassId).toBe('F00001019C');
    expect(screener.search).toHaveBeenCalledWith('IE00BYX5N771');
    expect(httpClient.get).not.toHaveBeenCalled();
  });

  it('should return F ID and ISIN from the screener without scraping quote pages', async () => {
    screener.search.mockResolvedValue([
      {
        morningstarId: '0P00000F24',
        shareClassId: 'F0GBR04EZP',
        isin: 'FR0000447823',
        title: 'AXA Tresor',
        url: 'https://global.morningstar.com/en-eu/investments/funds/0P00000F24/quote',
        domain: 'lt.morningstar.com',
        assetType: MS_ASSET_TYPES.FUND,
      },
    ]);

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P00000F24',
    });

    expect(identity).toEqual({
      shareClassId: 'F0GBR04EZP',
      proxyShareClassId: null,
      isin: 'FR0000447823',
    });
    expect(screener.search).toHaveBeenCalledWith('0P00000F24');
    expect(httpClient.get).not.toHaveBeenCalled();
  });

  it('should accept a UK-style FOGBR SecId from the Instant X-Ray screener', async () => {
    screener.search.mockResolvedValue([
      {
        morningstarId: '0P00006DAB',
        shareClassId: 'FOGBR05KLX',
        isin: 'LU0261948904',
        title: 'Fidelity Iberia A-Acc-EUR',
        url: 'https://global.morningstar.com/en-eu/investments/funds/0P00006DAB/quote',
        domain: 'lt.morningstar.com',
        assetType: MS_ASSET_TYPES.FUND,
      },
    ]);

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P00006DAB',
      isin: 'LU0261948904',
      name: 'Fidelity Iberia A-Acc-EUR',
    });

    expect(identity).toEqual({
      shareClassId: 'FOGBR05KLX',
      proxyShareClassId: null,
      isin: 'LU0261948904',
    });
    expect(screener.search).toHaveBeenCalledWith('LU0261948904');
    expect(httpClient.get).not.toHaveBeenCalled();
  });

  it('should ignore a screener F ID that belongs to a different ISIN', async () => {
    screener.search.mockResolvedValue([
      {
        morningstarId: '0P0001AAAA',
        shareClassId: 'F00000ZQ6Y',
        isin: 'LU1675172180',
        title: 'Robeco QI Chinese A-share Active Equities Z €',
        url: 'https://global.morningstar.com/en-eu/investments/funds/0P0001AAAA/quote',
        domain: 'lt.morningstar.com',
        assetType: MS_ASSET_TYPES.FUND,
      },
    ]);

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P0000A9K5',
      isin: 'LU0329355670',
      name: 'Robeco QI Emerging Markets Active Equities D €',
    });

    expect(identity.shareClassId).toBeNull();
    expect(identity.proxyShareClassId).toBeNull();
    expect(httpClient.get).not.toHaveBeenCalled();
  });

  it('should expose a related-class F ID without treating it as verified own ID', async () => {
    screener.search.mockResolvedValue([
      {
        morningstarId: '0P0001JDIC',
        proxyShareClassId: 'F000014W7F',
        isin: 'IE00BKSBDB61',
        title: 'Polar Capital Healthcare Opps R Acc EUR',
        url: 'https://global.morningstar.com/en-eu/investments/funds/0P0001JDIC/quote',
        domain: 'lt.morningstar.com',
        assetType: MS_ASSET_TYPES.FUND,
      },
    ]);

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P0001JDIC',
      isin: 'IE00BKSBDB61',
      name: 'Polar Capital Healthcare Opps R Acc EUR',
    });

    expect(identity).toEqual({
      shareClassId: null,
      proxyShareClassId: 'F000014W7F',
      isin: 'IE00BKSBDB61',
    });
    expect(
      await service.lookupShareClassIdFromScreener({
        morningstarId: '0P0001JDIC',
        isin: 'IE00BKSBDB61',
      }),
    ).toBe('F000014W7F');
  });

  it('should retry with the 0P ID when the ISIN search has no F ID', async () => {
    screener.search.mockImplementation(async (term: string) =>
      term === '0P0001FJJ3'
        ? [
            {
              morningstarId: '0P0001FJJ3',
              shareClassId: 'F00000ZZZ1',
              isin: 'LU0278470058',
              title: 'BGF Emerging Markets Local Currency Bond A2',
              url: 'https://global.morningstar.com/en-eu/investments/funds/0P0001FJJ3/quote',
              domain: 'lt.morningstar.com',
              assetType: MS_ASSET_TYPES.FUND,
            },
          ]
        : [],
    );

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P0001FJJ3',
      isin: 'LU0278470058',
      name: 'BGF Emerging Markets Local Currency Bond A2',
    });

    expect(screener.search).toHaveBeenNthCalledWith(1, 'LU0278470058');
    expect(screener.search).toHaveBeenNthCalledWith(2, '0P0001FJJ3');
    expect(identity.shareClassId).toBe('F00000ZZZ1');
  });

  it('should keep the ISIN when no screener term yields an F ID', async () => {
    screener.search.mockResolvedValue([]);

    const identity = await service.lookupIdentityFromScreener({
      morningstarId: '0P0001FJJ3',
      isin: 'LU0278470058',
    });

    expect(screener.search).toHaveBeenCalledTimes(2);
    expect(identity).toEqual({
      shareClassId: null,
      proxyShareClassId: null,
      isin: 'LU0278470058',
    });
  });

  it('should fall back to quote pages when the screener has no F ID', async () => {
    screener.search.mockResolvedValue([]);
    httpClient.get.mockResolvedValue({
      ok: true,
      status: 200,
      data: '<div security-id="F00000VYOL"></div>',
    });

    const shareClassId = await service.lookupForAsset({
      morningstarId: '0P000168OI',
      type: AssetType.FUND,
      url: 'https://global.morningstar.com/es/inversiones/fondos/0P000168OI/cotizacion',
    });

    expect(shareClassId).toBe('F00000VYOL');
    expect(httpClient.get).toHaveBeenCalled();
  });
});
