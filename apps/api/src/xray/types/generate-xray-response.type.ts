import { ApiProperty } from '@nestjs/swagger';

/**
 * A fund/ETF/ETC that still goes to Instant X-Ray with a 0P token
 * (renders as a blank row in the PDF).
 */
export class XRayFallbackHolding {
  @ApiProperty({
    description: 'Morningstar ID the client sent for this holding',
    example: '0P0001FJJ3',
  })
  morningstarId!: string;

  @ApiProperty({
    description: 'ISIN when known',
    example: 'LU0278470058',
    nullable: true,
    type: String,
  })
  isin!: string | null;

  @ApiProperty({
    description: 'Asset name when known',
    example:
      'BlackRock Global Funds - Emerging Markets Local Currency Bond Fund A2',
    nullable: true,
    type: String,
  })
  name!: string | null;
}

/**
 * Response DTO for X-Ray URL generation
 */
export class GenerateXRayResponse {
  @ApiProperty({
    description:
      'Morningstar X-Ray PDF target. Fund-only portfolios use the short GET URL (securityIds / typeids=FO). Portfolios with a stock use SecurityTokenList; the client posts that URL as a form so the query stays under the IIS limit.',
    example:
      'https://lt.morningstar.com/j2uwuwirpv/xraypdf/default.aspx?LanguageId=es-ES&CurrencyId=EUR&securityIds=...',
  })
  morningstarUrl!: string;

  @ApiProperty({
    description: 'Shareable app URL with portfolio encoded in query params',
    example: '/xray?assets=0P0000YXJO:40,F00000THA5:30,0P000168Z7:30',
  })
  shareableUrl!: string;

  @ApiProperty({
    description:
      'Number of fund/ETF/ETC holdings that still use a 0P performance ID because the Instant X-Ray F ID is not in cache yet',
    example: 0,
  })
  holdingsUsingFallback!: number;

  @ApiProperty({
    description:
      'The holdings counted in holdingsUsingFallback, so the client can name them',
    type: [XRayFallbackHolding],
  })
  fallbackHoldings!: XRayFallbackHolding[];

  @ApiProperty({
    description:
      'Number of holdings that use a related Instant X-Ray share-class F ID (sibling currency/class) because this ISIN has no own F ID',
    example: 0,
  })
  holdingsUsingRelatedShareClass!: number;
}
