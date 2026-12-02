export const GDES_PER_HT_DOLLAR = 5;
export const HT_DOLLARS_PER_USD = 140;
export const GDES_PER_USD = GDES_PER_HT_DOLLAR * HT_DOLLARS_PER_USD; // 700 Gdes = 140 $HT = 1 USD

export const CURRENCY_CONVERSION_NOTE = '1 USD = 140 $HT = 700 Gdes (1 $HT = 5 Gdes)';

export interface MultiCurrencyDisplay {
  gdes: number;
  htgDollars: number;
  usd: number;
  gdesText: string;
  htgDollarText: string;
  usdText: string;
  compactText: string;
  fullText: string;
}

export function gdesToHtgDollars(gdes: number): number {
  return Math.round((gdes / GDES_PER_HT_DOLLAR) * 100) / 100;
}

export function gdesToUsd(gdes: number): number {
  return Math.round((gdes / GDES_PER_USD) * 100) / 100;
}

export function formatMultiCurrency(gdes: number): MultiCurrencyDisplay {
  const safeGdes = Number.isFinite(gdes) ? Math.max(0, gdes) : 0;
  const htgDollars = gdesToHtgDollars(safeGdes);
  const usd = gdesToUsd(safeGdes);

  const gdesText = `${safeGdes.toLocaleString()} Gdes`;
  const htgDollarText = `${htgDollars.toLocaleString()} $HT`;
  const usdText = `$${usd.toFixed(2)} USD`;

  return {
    gdes: safeGdes,
    htgDollars,
    usd,
    gdesText,
    htgDollarText,
    usdText,
    compactText: `${gdesText} · ${usdText}`,
    fullText: `${gdesText} (${htgDollarText} · ${usdText})`,
  };
}
