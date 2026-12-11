export const RELAY_FREE_FROM_CENTS = 17000;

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

const RELAY_RATES = [450, 830, 1050, 1170, 1850];
const HOME_RATES = [950, 1300, 1900, 2100, 2130, 2500, 2990, 3000];

function weightRate(rates, weightGrams) {
  const index = Math.max(0, Math.ceil(weightGrams / 1000) - 1);
  return rates[Math.min(index, rates.length - 1)];
}

export function relayShippingCostCents(weightGrams) {
  return weightRate(RELAY_RATES, weightGrams);
}

export function shippingCents(method, subtotalCents, weightGrams) {
  if (method === 'home') return weightRate(HOME_RATES, weightGrams);
  if (subtotalCents >= RELAY_FREE_FROM_CENTS) return 0;
  return relayShippingCostCents(weightGrams);
}

export function isMainlandPostalCode(value) {
  return typeof value === 'string' && /^(?:0[1-9]|[1-8][0-9]|9[0-5])\d{3}$/.test(value);
}

export function normalizeRelayPoint(value) {
  if (!value || value.country !== 'FR' || typeof value.id !== 'string' ||
      !/^\d{6}$/.test(value.id) || !isMainlandPostalCode(value.postal)) return null;

  const clean = input => typeof input === 'string' ? input.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const name = clean(value.name);
  const street = clean(value.street);
  const city = clean(value.city);
  if (!name || !street || !city) return null;

  return { id: value.id, name, street, city, postal: value.postal, country: 'FR' };
}
