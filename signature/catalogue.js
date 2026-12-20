import { PARCEL_WEIGHTS_GRAMS, colissimoShippingCents } from './shipping.js';

export const CATALOG = {
  // ── Produits individuels ──
  vinaigre_500:         { name: 'Sagar Ozpina · 50 cl',          price: 17 },
  vinaigre_vrac_1_5l:   { name: 'Sagar Ozpina · recharge 1,5 L',      price: 39 },
  vinaigre_vrac_3l:     { name: 'Sagar Ozpina · recharge 3 L',         price: 69 },
  xipister:              { name: 'Xipister — Sauce plancha 500 ml',        price: 19 },
  poudre_guindillas:     { name: 'Poudre de Guindillas 40 g',             price: 13.90 },
  noisettes_250g:        { name: 'Noisettes en coque 250 g',           price: 4.90 },
  noisettes_500g:        { name: 'Noisettes en coque 500 g',           price: 8.90 },
  // ── Packs ── (sélections pratiques, prix = somme des produits arrondie, sans remise affichée)
  duo_recharge_1_5l:     { name: 'Le Quotidien BroKa',                    price: 56 },
  pack_famille:          { name: 'La Réserve BroKa',                      price: 86 },
  pack_prestige:         { name: 'Le Coffret BroKa',                      price: 58.80 },
};
export const DISCOVERY_DUO_KEYS = ['vinaigre_500', 'xipister'];
export const BOTTLE_PAIR_KEYS = ['vinaigre_500', 'vinaigre_500'];

export function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('demo_signature_cart') || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(item => item && Object.hasOwn(CATALOG, item.key)
      && Number.isSafeInteger(Number(item.qty)) && Number(item.qty) > 0).map(({key, qty}) => ({key, qty: Number(qty)}));
  } catch {
    return [];
  }
}


const euro = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR', minimumFractionDigits:0});
const decimals = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'});
export const price = cents => (cents % 100 ? decimals : euro).format(cents / 100);

// Les frais dépendent du poids du colis complet, y compris les ajouts envisagés.
export function quote(items, additions = []) {
  let grams = 0, subtotal = 0;
  for (const {key, qty} of [...items, ...additions.map(key => ({key, qty:1}))]) {
    grams += PARCEL_WEIGHTS_GRAMS[key] * qty;
    subtotal += Math.round(CATALOG[key].price * 100) * qty;
  }
  const shipping = grams ? colissimoShippingCents(grams) : 0;
  return {subtotal, shipping, total: subtotal + shipping};
}
