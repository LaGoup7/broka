import Stripe from 'stripe';
import { isMainlandPostalCode, normalizeRelayPoint, PARCEL_WEIGHTS_GRAMS, relayShippingCostCents, shippingCents } from '../shipping.js';

// ── Produits individuels + Packs ──
// Les packs sont des sélections pratiques. Prix = somme des produits arrondie. Aucune remise affichée.
const PRODUCTS = {
  // Produits individuels
  vinaigre_500:        { name: 'Vinaigre de cidre BIO BroKa — 500 ml',           description: 'Sagar Ozpina · Artisanal, fermenté lentement · Certifié Agriculture Biologique FR-BIO-10',                           amount:  1700 },
  vinaigre_vrac_1_5l:  { name: 'Vinaigre de cidre BIO BroKa — Vrac 1,5 L',       description: 'Sac push-up refermable · 26 €/L · Non filtré, fermenté lentement · Certifié Agriculture Biologique FR-BIO-10',          amount:  3900 },
  vinaigre_vrac_3l:    { name: 'Vinaigre de cidre BIO BroKa — Vrac 3 L',         description: 'Sac push-up refermable · 23 €/L · Idéal familles et recharge · Certifié Agriculture Biologique FR-BIO-10',               amount:  6900 },
  xipister:             { name: 'Xipister — Sauce plancha 500 ml BroKa',           description: 'Sauce basque artisanale — Vinaigre Sagar Ozpina, huile bio, herbes et piment · Certifié Agriculture Biologique FR-BIO-10', amount:  1900 },
  poudre_guindillas:    { name: 'Poudre de Guindillas BroKa — 40 g',              description: "Piment d'Ibarra · Pays Basque Sud · Fruité et légèrement piquant · Certifié Agriculture Biologique FR-BIO-10",           amount:  1390 },
  noisettes_250g:       { name: 'Noisettes BIO — coques BroKa — 250 g',            description: 'Récoltées à la main dans notre verger basque · Certifiées Agriculture Biologique FR-BIO-10 · Non décortiquées',          amount:   490 },
  noisettes_500g:       { name: 'Noisettes BIO — coques BroKa — 500 g',            description: 'Récoltées à la main dans notre verger basque · Certifiées Agriculture Biologique FR-BIO-10 · Non décortiquées',          amount:   890 },
  // Packs (sélections pratiques — prix = somme des produits arrondie, sans remise)
  duo_recharge_1_5l:    { name: 'Le Quotidien BroKa',                              description: 'Vinaigre de cidre BIO 500 ml + Vinaigre de cidre BIO vrac 1,5 L · Certifiés Agriculture Biologique FR-BIO-10',          amount:  5600 },
  pack_famille:         { name: 'La Réserve BroKa',                                description: 'Vinaigre de cidre BIO 500 ml + Vinaigre de cidre BIO vrac 3 L · Certifiés Agriculture Biologique FR-BIO-10',            amount:  8600 },
  pack_prestige:        { name: 'Le Coffret BroKa',                                description: 'Vinaigre de cidre BIO 500 ml + Xipister 500 ml + Poudre de Guindillas 40 g + Noisettes BIO 500 g · Certifiés FR-BIO-10', amount: 5880 },
};

// ── Règles produits complémentaires ──
const COMPLEMENT_KEYS = ['poudre_guindillas', 'noisettes_250g', 'noisettes_500g'];
const COMPLEMENT_MIN_CENTS = 3900;  // 39 €
const GUINDILLAS_MAX_QTY   = 3;

const PRODUCTION_URL = 'https://ferme-broka.fr';

function checkoutEnvironment() {
  const environment = process.env.VERCEL_ENV;
  const production = environment === 'production' || (!environment && !process.env.BROKA_DEV_URL);
  const key = process.env.STRIPE_SECRET_KEY ?? '';
  const keyMode = production ? /^(?:sk|rk)_live_/ : /^(?:sk|rk)_test_/;
  if (!keyMode.test(key)) throw new Error('Stripe misconfigured for this environment');

  const base = production ? PRODUCTION_URL : new URL(
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.BROKA_DEV_URL,
  ).origin;
  return { key, base };
}

async function verifyCheckout(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const id = req.query?.session_id;
  if (typeof id !== 'string' || !/^cs_(?:test|live)_[A-Za-z0-9]{10,180}$/.test(id)) {
    return res.status(400).json({ error: 'Référence de paiement invalide.' });
  }

  try {
    const { key } = checkoutEnvironment();
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.retrieve(id);
    if (session.status !== 'complete' || session.payment_status !== 'paid' || session.mode !== 'payment') {
      return res.status(200).json({ paid: false });
    }
    return res.status(200).json({
      paid: true,
      reference: session.id.slice(-8).toUpperCase(),
      test: !session.livemode,
    });
  } catch (error) {
    if (error.code === 'resource_missing') return res.status(404).json({ paid: false });
    console.error('Stripe checkout verification failed:', error.code ?? error.name);
    return res.status(503).json({ error: 'Vérification du paiement temporairement indisponible.' });
  }
}

export default async function handler(req, res) {
  const ALLOWED = ['https://ferme-broka.fr', 'https://www.ferme-broka.fr'];
  const origin  = req.headers.origin ?? '';
  if (ALLOWED.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return verifyCheckout(req, res);
  if (req.method !== 'POST') return res.status(405).end();

  const { items, deliveryMethod, relayPoint, homeAddress, email, phone } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Panier vide' });
  }
  if (!['relay', 'home'].includes(deliveryMethod)) {
    return res.status(400).json({ error: 'Mode de livraison manquant' });
  }

  const customerEmail = typeof email === 'string' ? email.trim() : '';
  const customerPhone = typeof phone === 'string' ? phone.trim() : '';
  if (customerEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customerEmail) || !/^\d{9,15}$/.test(customerPhone.replace(/\D/g, ''))) {
    return res.status(400).json({ error: 'Vérifiez votre e-mail et votre numéro de téléphone.' });
  }

  const relay = deliveryMethod === 'relay' ? normalizeRelayPoint(relayPoint) : null;
  if (deliveryMethod === 'relay' && !relay) {
    return res.status(400).json({ error: 'Sélectionnez un point relais dans la liste.' });
  }

  let home = '';
  if (deliveryMethod === 'home') {
    const name = typeof homeAddress?.name === 'string' ? homeAddress.name.trim().slice(0, 100) : '';
    const street = typeof homeAddress?.street === 'string' ? homeAddress.street.trim().slice(0, 150) : '';
    const postal = typeof homeAddress?.postal === 'string' ? homeAddress.postal.trim() : '';
    const city = typeof homeAddress?.city === 'string' ? homeAddress.city.trim().slice(0, 100) : '';
    if (street.length < 3 || city.length < 2 || !isMainlandPostalCode(postal)) {
      return res.status(400).json({ error: 'Vérifiez votre adresse de livraison en France métropolitaine.' });
    }
    home = [name, street, `${postal} ${city}`].filter(Boolean).join(', ');
  }

  const lineItems = [];
  let subtotalCents = 0;
  let weightGrams = 0;

  for (const { key, qty } of items) {
    const p       = PRODUCTS[key];
    const safeQty = Math.round(Number(qty));
    if (!p || !safeQty || safeQty < 1) {
      return res.status(400).json({ error: `Produit inconnu: ${key}` });
    }
    lineItems.push({
      price_data: {
        currency: 'eur',
        product_data: { name: p.name, description: p.description },
        unit_amount: p.amount,
      },
      quantity: safeQty,
    });
    subtotalCents += p.amount * safeQty;
    weightGrams += PARCEL_WEIGHTS_GRAMS[key] * safeQty;
  }

  const oversized = weightGrams > 4000;

  // ── Validation règles produits complémentaires (côté serveur) ──
  // Limite Guindillas : max 3 pots par commande
  const guindillasItem = items.find(({ key }) => key === 'poudre_guindillas');
  if (guindillasItem) {
    const safeGuindillasQty = Math.round(Number(guindillasItem.qty));
    if (safeGuindillasQty > GUINDILLAS_MAX_QTY) {
      return res.status(400).json({ error: 'Maximum 3 pots de Poudre de Guindillas par commande.' });
    }
  }
  // Panier minimum 39 € pour Guindillas et Noisettes
  const hasComplement = items.some(({ key }) => COMPLEMENT_KEYS.includes(key));
  if (hasComplement && subtotalCents < COMPLEMENT_MIN_CENTS) {
    return res.status(400).json({
      error: 'Un achat minimum de 39 € est requis pour les produits complémentaires (Poudre de Guindillas, Noisettes BIO).',
    });
  }

  const shipping = shippingCents(deliveryMethod, subtotalCents, weightGrams);
  const shippingName = relay ? 'Point Relais® / Locker — Mondial Relay' : 'Livraison à domicile — Colissimo';
  const shippingCostEstimate = relay ? relayShippingCostCents(weightGrams) : null;

  try {
    const { key, base } = checkoutEnvironment();
    const stripe = new Stripe(key);
    const sessionParams = {
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      billing_address_collection: 'required',
      invoice_creation: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: shipping, currency: 'eur' },
            display_name: shippingName,
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 3 },
              maximum: { unit: 'business_day', value: 5 },
            },
          },
        },
      ],
      metadata: {
        total_weight_kg:       (weightGrams / 1000).toFixed(2),
        oversized:             oversized ? 'true' : 'false',
        delivery_method:       deliveryMethod,
        relay_point:           relay ? `${relay.name} — ${relay.street}, ${relay.postal} ${relay.city} (n° ${relay.id})` : '',
        relay_point_id:        relay?.id ?? '',
        relay_point_address:   relay ? `${relay.street}, ${relay.postal} ${relay.city}` : '',
        home_address:          home,
        customer_phone:        customerPhone,
        customer_email:        customerEmail,
        shipping_charged_cts:  String(shipping),
        shipping_cost_est_cts: shippingCostEstimate !== null ? String(shippingCostEstimate) : 'n/a',
        margin_shipping_cts:   shippingCostEstimate !== null ? String(shipping - shippingCostEstimate) : 'n/a',
      },
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${base}/`,
      locale: 'fr',
      customer_email: customerEmail,
    };
    const session = await stripe.checkout.sessions.create(sessionParams);
    return res.status(200).json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error('Stripe error:', err.message);
    return res.status(503).json({ error: 'Le paiement est temporairement indisponible. Réessayez.' });
  }
}
