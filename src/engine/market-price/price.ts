import { positive, type Decimal, type Numeric } from '../decimal';

export interface MarketQuote {
  counter: string;
  price: Numeric;
  /** When the price was struck, ISO 8601 with offset. */
  asOf: string;
  type: 'real-time' | 'delayed' | 'end-of-day' | 'manual';
  source: string;
}

export interface MarketPriceProvider {
  readonly name: string;
  /** Returns null when no price is available. Must never invent or estimate one. */
  getQuote(counter: string): Promise<MarketQuote | null>;
}

export interface PriceInUse {
  price: Decimal;
  overridden: boolean;
  /** The market quote, kept so that both prices can be shown. */
  original: MarketQuote | null;
}

/** Returns null when there is neither a quote nor an override. */
export function resolvePrice(
  original: MarketQuote | null,
  override: Numeric | null,
): PriceInUse | null {
  if (override !== null) {
    return { price: positive(override, 'priceOverride'), overridden: true, original };
  }
  if (!original) return null;
  return { price: positive(original.price, 'price'), overridden: false, original };
}
