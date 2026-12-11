export const PARCEL_WEIGHTS_GRAMS = {
  vinaigre_500: 900,
  vinaigre_vrac_1_5l: 1600,
  vinaigre_vrac_3l: 3650,
  xipister: 950,
  poudre_guindillas: 100,
  noisettes_250g: 300,
  noisettes_500g: 650,
  duo_recharge_1_5l: 2500,
  pack_famille: 4650,
  pack_prestige: 2700,
};

const COLISSIMO_RATES = [950, 1300, 1900, 2100, 2130, 2500, 2990, 3000];

export function colissimoShippingCents(weightGrams) {
  const index = Math.max(0, Math.ceil(weightGrams / 1000) - 1);
  return COLISSIMO_RATES[Math.min(index, COLISSIMO_RATES.length - 1)];
}

export function isMainlandPostalCode(value) {
  return typeof value === 'string' && /^(?:0[1-9]|[1-8][0-9]|9[0-5])\d{3}$/.test(value);
}
