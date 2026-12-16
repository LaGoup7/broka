import { isMainlandPostalCode } from '/shipping.js';
import { CATALOG, BOTTLE_PAIR_KEYS, DISCOVERY_DUO_KEYS, quote, price, loadCart } from '/catalogue.js';

const formatPrice = cents => (cents / 100).toFixed(2).replace('.', ',') + ' €';

const cartPhotos = {
  vinaigre_500: 'sagar-ozpina-studio-440.webp',
  vinaigre_vrac_1_5l: 'vinaigre_refill_3L_seul.jpg',
  vinaigre_vrac_3l: 'recharge-3l-studio.webp',
  xipister: 'broka_bouteille_verger.webp',
  poudre_guindillas: 'poudre_de_guindillas.webp',
  noisettes_250g: 'noisettes.webp', noisettes_500g: 'noisettes.webp',
  duo_recharge_1_5l: 'quotidien-studio.webp',
  pack_famille: 'reserve-studio.webp', pack_prestige: 'coffret-studio.webp'
};
// ── Règles produits complémentaires ──
// Guindillas et Noisettes : panier minimum 39 € (total panier produits hors port)
const COMPLEMENT_KEYS   = ['poudre_guindillas', 'noisettes_250g', 'noisettes_500g'];
const COMPLEMENT_MIN    = 39;   // panier minimum pour accéder aux produits complémentaires
const GUINDILLAS_MAX    = 3;    // maximum 3 pots de Guindillas par commande

let cart = loadCart();
let toastTimer;
let reviewOpener;
let cartOpener = null;
let checkoutPending = false;
const checkoutStep = document.getElementById('checkout-step');
const cartDrawer = document.getElementById('cart-drawer');
const cartCloseButton = cartDrawer.querySelector('.cart-close');
const cartBackground = document.querySelectorAll('.skip-link, #site-header, #contenu, footer, .wa-fab');
const cartBody = document.getElementById('cart-body');
const bottlePairOffer = document.getElementById('cart-bottle-offer');
const checkoutError = document.getElementById('checkout-error');
const payButton = document.getElementById('dlv-confirm-btn');

function addToCart(key, { openDrawer = false } = {}) {
  const prod = CATALOG[key];

  // ── Règle : panier minimum 39 € pour les produits complémentaires ──
  if (COMPLEMENT_KEYS.includes(key)) {
    const subtotalApresAjout = quote(cart, [key]).subtotal / 100;
    if (subtotalApresAjout < COMPLEMENT_MIN) {
      showToast(
        'Ajoutez encore ' + price(3900 - Math.round(subtotalApresAjout * 100)) + ' de produits pour pouvoir inclure ce complément.',
        5500
      );
      return;
    }
  }

  // ── Règle : maximum 3 pots de Poudre de Guindillas par commande ──
  if (key === 'poudre_guindillas') {
    const existing = cart.find(i => i.key === 'poudre_guindillas');
    if (existing && existing.qty >= GUINDILLAS_MAX) {
      showToast('⚠️ Maximum ' + GUINDILLAS_MAX + ' pots de Poudre de Guindillas par commande.', 5500);
      return;
    }
  }

  incrementCartItem(key);
  refreshCartAfterAdd('✓ ' + prod.name + ' ajouté', openDrawer);
}

function incrementCartItem(key) {
  const item = cart.find(i => i.key === key);
  if (item) item.qty = Number(item.qty) + 1;
  else cart.push({ key, qty: 1 });
}

function refreshCartAfterAdd(message, openDrawer) {
  saveCart();
  renderCart();
  updateCartBtn();
  if (openDrawer) openCart();
  else showToast(message);
}

function addDiscoveryDuo() {
  DISCOVERY_DUO_KEYS.forEach(incrementCartItem);
  refreshCartAfterAdd('✓ Duo Sagar Ozpina + Xipister ajouté', true);
}

function canAddSecondBottle() {
  return cart.length === 1 && cart[0].key === 'vinaigre_500' && Number(cart[0].qty) === 1;
}

document.getElementById('cart-bottle-offer-button').addEventListener('click', () => {
  if (!canAddSecondBottle()) return;
  changeQty('vinaigre_500', 1);
  document.getElementById('cart-checkout-btn').focus();
});

// (fonctions slider noisettes supprimées — remplacées par sélecteur 250 g / 500 g)

// ── Sélecteur Vinaigre Vrac ──
const VRAC_DESC = {
  vinaigre_vrac_1_5l: 'Une poche pour remplir trois fois votre bouteille de 50 cl, à 13 € par remplissage hors port.',
  vinaigre_vrac_3l:   'Un cubi pour remplir six fois votre bouteille de 50 cl, à 11,50 € par remplissage hors port.',
};
let vracKey = 'vinaigre_vrac_3l';
function selectVrac(btn, key, price, vol, unit, img) {
  btn.closest('.vrac-sizes').querySelectorAll('.vrac-btn').forEach(b => {
    b.classList.toggle('active', b === btn);
    b.setAttribute('aria-pressed', String(b === btn));
  });
  vracKey = key;
  document.querySelector('#recharges [data-quote]').dataset.quote = key;
  syncOffers();
  document.getElementById('vrac-price').innerHTML = `${price} €<small>${vol.replace('L',' L')} · ${unit.replace('€',' €')}</small>`;
  if (img) {
    const photo = document.getElementById('vrac-img');
    photo.src = img;
    photo.alt = `Recharge de vinaigre de cidre bio Sagar Ozpina, ${vol.replace('L', ' L')}`;
    photo.classList.toggle('pack-photo-source', key === 'vinaigre_vrac_1_5l');
  }
  if (VRAC_DESC[key]) document.getElementById('vrac-desc').textContent = VRAC_DESC[key];
}
function addVrac() {
  addToCart(vracKey, {openDrawer:true});
}

// ── Sélecteur Noisettes (250 g ou 500 g) ──
let noisettesKey = 'noisettes_250g';
function selectNoisettes(btn, key, price, label) {
  btn.closest('.vrac-sizes').querySelectorAll('.vrac-btn').forEach(b => {
    b.classList.toggle('active', b === btn);
    b.setAttribute('aria-pressed', String(b === btn));
  });
  noisettesKey = key;
  document.querySelector('[data-complement^=noisettes]').dataset.complement = key;
  syncOffers();
  const priceStr = price.toFixed(2).replace('.', ',');
  document.getElementById('noisettes-price').innerHTML = `${priceStr} €<small>/ ${label}</small>`;
}
function addNoisettes() {
  addToCart(noisettesKey, {openDrawer:true});
}

function removeFromCart(key) {
  cart = cart.filter(i => i.key !== key);
  saveCart(); renderCart(); updateCartBtn();
}

function changeQty(key, delta) {
  const item = cart.find(i => i.key === key);
  if (!item) return;

  // ── Règle : maximum 3 pots de Poudre de Guindillas ──
  if (key === 'poudre_guindillas' && delta > 0 && item.qty >= GUINDILLAS_MAX) {
    showToast('⚠️ Maximum ' + GUINDILLAS_MAX + ' pots de Poudre de Guindillas par commande.', 5500);
    return;
  }

  item.qty = Number(item.qty) + delta;
  if (item.qty <= 0) cart = cart.filter(i => i.key !== key);
  saveCart();
  renderCart();
  updateCartBtn();
}

function saveCart() {
  try {
    localStorage.setItem('broka_cart', JSON.stringify(cart));
  } catch {
    // Le panier reste utilisable pendant la visite si le stockage est indisponible.
  }
}

function updateCartBtn() {
  const cta = document.getElementById('cart-cta');
  if (cta) cta.style.display = cart.length > 0 ? 'block' : 'none';
}

function renderCart() {
  const totalQty = cart.reduce((sum, item) => sum + Number(item.qty), 0);
  const { subtotal: subtotalCents, shipping } = quote(cart);
  syncOffers();
  document.querySelector('.hd-cart').setAttribute('aria-label', 'Ouvrir le panier, ' + totalQty + (totalQty > 1 ? ' articles' : ' article'));
  const badgeHd = document.getElementById('cart-badge-hd');
  if (badgeHd) { badgeHd.textContent = totalQty; badgeHd.classList.toggle('visible', totalQty > 0); }

  const empty = document.getElementById('cart-empty');
  const items = document.getElementById('cart-items');
  const foot  = document.getElementById('cart-foot');
  const activeControl = items.contains(document.activeElement) ? document.activeElement : null;
  empty.style.display = cart.length === 0 ? 'block' : 'none';
  foot.style.display  = cart.length > 0   ? 'block' : 'none';
  bottlePairOffer.hidden = !canAddSecondBottle();
  cartDrawer.classList.toggle('has-items', cart.length > 0);
  if (!bottlePairOffer.hidden) {
    for (const [prefix, key] of [['pair','vinaigre_500'],['duo','xipister']]) {
      const after = quote(cart,[key]).total;
      document.getElementById(prefix+'-delta').textContent = '+ ' + price(after - subtotalCents - shipping);
      document.getElementById(prefix+'-total').textContent = 'Total livré ' + price(after);
    }
  }

  items.innerHTML = cart.map(item => {
    const p         = CATALOG[item.key];
    const unitPrice = (p.price % 1 === 0)
      ? p.price + ',00 €'
      : p.price.toFixed(2).replace('.', ',') + ' €';
    const total = (p.price * item.qty).toFixed(2).replace('.', ',') + ' €';
    return `<div class="cart-item" data-cart-key="${item.key}">
      <img class="cart-photo" alt="" width="58" height="76" src="/images/${item.key === 'vinaigre_500' && Number(item.qty) === 2 ? 'sagar-paire-440.webp' : cartPhotos[item.key]}">
      <div class="cart-item-info">
        <span class="cart-item-name">${item.key === 'vinaigre_500' ? 'Sagar Ozpina · 50 cl' : p.name}</span>
        <span class="cart-item-unit">${unitPrice} / unité</span>
      </div>
      <div class="qty-ctrl">
        <button type="button" class="qty-btn" data-cart-action="decrease" onclick="changeQty('${item.key}',-1)" aria-label="Diminuer la quantité de ${p.name}">−</button>
        <span class="qty-val">${item.qty}</span>
        <button type="button" class="qty-btn" data-cart-action="increase" onclick="changeQty('${item.key}',1)" aria-label="Augmenter la quantité de ${p.name}">+</button>
      </div>
      <span class="cart-item-price">${total}</span>
      <button type="button" class="cart-item-del" data-cart-action="remove" onclick="removeFromCart('${item.key}')" aria-label="Retirer ${p.name} du panier" title="Supprimer">✕</button>
    </div>`;
  }).join('');

  if (activeControl) {
    const key = activeControl.closest('[data-cart-key]').dataset.cartKey;
    const action = `[data-cart-action="${activeControl.dataset.cartAction}"]`;
    const replacement = items.querySelector(`[data-cart-key="${key}"] ${action}`) ?? items.querySelector(action) ?? cartCloseButton;
    replacement.focus({ preventScroll: true });
  }

  document.getElementById('cart-subtotal').textContent = formatPrice(subtotalCents);
  document.getElementById('cart-total').textContent = formatPrice(subtotalCents + shipping);
  document.getElementById('cart-shipping').textContent = formatPrice(shipping);
  document.getElementById('checkout-shipping').textContent = formatPrice(shipping);
  document.getElementById('checkout-total').textContent = formatPrice(subtotalCents + shipping);

  const blocked = cart.some(item => COMPLEMENT_KEYS.includes(item.key)) && subtotalCents < COMPLEMENT_MIN * 100;
  const warning = document.getElementById('cart-minimum');
  warning.hidden = !blocked;
  document.getElementById('cart-checkout-btn').disabled = blocked;
}

function openCart() {
  if (!cartDrawer.inert) return;
  cartOpener = document.activeElement === document.body ? document.querySelector('.hd-cart') : document.activeElement;
  document.getElementById('toast').classList.remove('show');
  cartDrawer.inert = false;
  cartBackground.forEach(element => { element.inert = true; });
  cartDrawer.classList.add('open');
  document.getElementById('cart-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  cartCloseButton.focus();
}

function closeCart() {
  if (checkoutPending || cartDrawer.inert) return;
  closeDeliveryStep(false);
  cartDrawer.inert = true;
  cartBackground.forEach(element => { element.inert = false; });
  cartDrawer.classList.remove('open');
  document.getElementById('cart-overlay').classList.remove('open');
  document.body.style.overflow = '';
  const restoreTarget = cartOpener?.getClientRects().length ? cartOpener : document.querySelector('.hd-cart');
  restoreTarget.focus({ preventScroll: true });
  cartOpener = null;
}

cartDrawer.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = Array.from(cartDrawer.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href]'))
    .filter(control => control.getClientRects().length);
  const first = controls[0];
  const last = controls.at(-1);
  if ((!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

function checkoutCart() {
  if (cart.length === 0 || document.getElementById('cart-checkout-btn').disabled) return;

  openCart();
  cartBody.hidden = true;
  checkoutStep.hidden = false;
  cartDrawer.classList.add('delivery-open');
  checkoutError.hidden = true;
  updateDeliveryConfirmBtn();
  document.getElementById('checkout-title').focus();
}

function closeDeliveryStep(focus = true) {
  if (checkoutStep.hidden || checkoutPending) return;
  checkoutError.hidden = true;
  checkoutStep.hidden = true;
  cartBody.hidden = false;
  cartDrawer.classList.remove('delivery-open');
  if (focus) document.getElementById('cart-checkout-btn').focus();
}

const validators = {
  'home-name': [v => v.length >= 2, 'Indiquez le nom du destinataire.'],
  'home-street': [v => v.length >= 3, 'Précisez le numéro et la rue.'],
  'home-postal': [isMainlandPostalCode, 'Code postal à 5 chiffres en France métropolitaine.'],
  'home-city': [v => v.length >= 2, 'Indiquez la commune.'],
  'dlv-email': [v => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@]{2,}$/.test(v), 'Vérifiez votre adresse e-mail.'],
  'dlv-phone': [v => /^\+?[\d ()\-.]+$/.test(v) && /^\d{9,15}$/.test(v.replace(/\D/g,'')), 'Indiquez un téléphone de 9 à 15 chiffres.'],
};
const fields = Object.keys(validators).map(id => document.getElementById(id));
for (const field of fields) {
  const hint = document.createElement('small');
  hint.id = field.id + '-error';
  hint.className = 'field-error';
  hint.setAttribute('aria-live','polite');
  field.setAttribute('aria-describedby',hint.id);
  field.after(hint);
  field.addEventListener('blur', () => {
    field.dataset.checked = 'true';
    updateDeliveryConfirmBtn();
  });
  field.addEventListener('input', updateDeliveryConfirmBtn);
  field.addEventListener('change', updateDeliveryConfirmBtn);
}
function updateDeliveryConfirmBtn() {
  let valid = true;
  for (const field of fields) {
    const [test, message] = validators[field.id];
    const ok = test(field.value.trim()) && field.validity.valid;
    const show = !ok && !!field.dataset.checked;
    field.setAttribute('aria-invalid', String(show));
    document.getElementById(field.id + '-error').textContent = show ? message : '';
    valid = valid && ok;
  }
  payButton.disabled = checkoutPending || !valid;
}


async function confirmDelivery() {
  if (payButton.disabled) return;
  checkoutPending = true;
  updateDeliveryConfirmBtn();
  payButton.textContent = 'Redirection…';
  checkoutError.hidden = true;
  const value = id => document.getElementById(id).value.trim();
  const homeAddress = {
    name: value('home-name'), street: value('home-street'), postal: value('home-postal'), city: value('home-city'),
  };
  try {
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart, deliveryMethod: 'home',
        homeAddress, email: value('dlv-email'), phone: value('dlv-phone'),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url) throw new Error(data.error || 'Le paiement est temporairement indisponible.');
    if (data.sessionId) {
      try {
        sessionStorage.setItem('broka_payment_cart', JSON.stringify({ id: data.sessionId, items: cart }));
      } catch { /* Le paiement reste possible si le stockage local est bloqué. */ }
    }
    window.location.assign(data.url);
  } catch (error) {
    checkoutError.textContent = error instanceof TypeError
      ? 'Connexion interrompue. Réessayez.' : error.message;
    checkoutError.hidden = false;
    checkoutPending = false;
    payButton.textContent = 'Payer';
    updateDeliveryConfirmBtn();
  }
}

window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  checkoutPending = false;
  restoreCart();
  payButton.textContent = 'Payer';
  updateDeliveryConfirmBtn();
});

// ── Toast ──
function showToast(msg, ms) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3500);
}

async function confirmReturnedPayment() {
  const url = new URL(location.href);
  const id = url.searchParams.get('session_id');
  if (!id) {
    if (url.searchParams.get('paiement') === 'ok') {
      showToast('Pour vérifier cette commande, consultez votre reçu Stripe ou contactez la ferme.', 9000);
    }
    return;
  }
  try {
    const response = await fetch('/api/checkout?session_id=' + encodeURIComponent(id));
    const result = await response.json();
    if (!response.ok || result.paid !== true) throw new Error();
    try {
      const pending = JSON.parse(sessionStorage.getItem('broka_payment_cart') || 'null');
      if (pending?.id === id) {
        if (JSON.stringify(pending.items) === JSON.stringify(cart)) {
          cart = [];
          saveCart();
          renderCart();
          updateCartBtn();
        }
        sessionStorage.removeItem('broka_payment_cart');
      }
    } catch { /* La confirmation reste visible si le stockage local est indisponible. */ }
    url.searchParams.delete('session_id');
    history.replaceState({}, '', url.pathname + url.search + url.hash);
    document.getElementById('confirm-reference').textContent = 'Paiement reçu · Référence #' + result.reference;
    document.getElementById('confirm-note').textContent = result.test
      ? 'Paiement Stripe en mode test. Aucun colis ne sera expédié.'
      : 'Conservez cette référence pour le suivi. L’expédition est prévue sous 1 à 2 jours ouvrés.';
    document.getElementById('confirm-overlay').classList.add('open');
    document.getElementById('confirm-title').focus();
    window.scrollTo({ top: 0 });
  } catch {
    showToast('Vérification indisponible. Consultez votre reçu Stripe avant de régler de nouveau.', 9000);
  }
}

// ── Marchés ──
// Alternance hebdomadaire stable basée sur un samedi de référence connu.
// REF_SAT_INDEX = index de MARCHES pour ce samedi-là.
// ⚠️ Si le calendrier change, mettre à jour REF_SAT_MS et REF_SAT_INDEX.
const MARCHES = [
  { nom: 'Marché Bio de Billère', city: 'Billère', addr: '31 route de Bayonne', hours: '7 h 30 – 13 h 30' },
  { nom: 'Marché des Halles',     city: 'Biarritz',        addr: 'Place Sobradiel · 3–11 rue des Halles', hours: 'le matin' },
];
const REF_SAT_MS    = Date.UTC(2026, 4, 30); // Samedi 30 mai 2026
const REF_SAT_INDEX = 0;                      // → Billère ce jour-là

function saturdayIndexFor(satMs) {
  const weeksElapsed = Math.round((satMs - REF_SAT_MS) / (7 * 24 * 60 * 60 * 1000));
  return ((weeksElapsed % 2) + 2) % 2 === REF_SAT_INDEX % 2
    ? REF_SAT_INDEX
    : 1 - REF_SAT_INDEX;
}

function thisSaturdayUTC() {
  const paris = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric'
  }).formatToParts(new Date());
  const {year, month, day} = Object.fromEntries(paris.map(part => [part.type, Number(part.value)]));
  const today = Date.UTC(year, month - 1, day);
  return today + (6 - new Date(today).getUTCDay()) * 86400000;
}

(function() {
  const thisSat = thisSaturdayUTC();
  const nextSat = thisSat + 7 * 24 * 60 * 60 * 1000;
  const format = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'
  });
  for (const [slot, saturday] of [['now', thisSat], ['next', nextSat]]) {
    const market = MARCHES[saturdayIndexFor(saturday)];
    const field = name => document.getElementById('marche-' + slot + '-' + name);
    field('date').dateTime = new Date(saturday).toISOString().slice(0, 10);
    field('date').textContent = format.format(saturday);
    for (const name of ['nom', 'city', 'addr', 'hours']) field(name).textContent = market[name];
  }
})();

// Un lien direct vers une recette ouvre sa fiche, même si elle avait été refermée.
function openLinkedRecipe(hash) {
  if (!hash.startsWith('#recette-')) return;
  const recipe = document.getElementById(hash.slice(1));
  if (recipe instanceof HTMLDetailsElement) recipe.open = true;
}
openLinkedRecipe(location.hash);
window.addEventListener('hashchange', () => openLinkedRecipe(location.hash));
document.querySelectorAll('a[href^="#recette-"]').forEach(link => {
  link.addEventListener('click', () => openLinkedRecipe(link.hash));
});

// ── Lead form ──
document.getElementById('lead-form').addEventListener('submit', async function(e) {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const button = document.getElementById('submit-btn');
  const error = document.getElementById('guide-error');
  error.hidden = true;
  document.getElementById('form-success').style.display = 'none';
  button.disabled = true;
  button.textContent = 'Envoi…';
  try {
    const response = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error(result.error);
    document.getElementById('form-success').style.display = 'block';
  } catch (failure) {
    error.textContent = failure.message && failure.name === 'Error'
      ? failure.message : 'L’e-mail n’a pas pu être envoyé. Le téléchargement direct reste disponible.';
    error.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = 'Envoyer le guide';
  }
});

// ── Avis dynamiques ──────────────────────────────────────────────────────────

let _avisRating = 0;

function updateStarDisplay(upTo = _avisRating) {
  document.querySelectorAll('#stars-selector button').forEach((l, i) => {
    l.classList.toggle('active', i < upTo);
    l.setAttribute('aria-pressed',String(i+1 === _avisRating));
  });
}

function selectStar(val) {
  _avisRating = val;
  updateStarDisplay(val);
  const errEl = document.getElementById('avis-err-rating');
  if (errEl) errEl.textContent = '';
}

function openAvisModal() {
  _avisRating = 0;
  document.getElementById('avis-form-wrap').style.display = 'block';
  document.getElementById('avis-success').style.display = 'none';
  document.getElementById('avis-name').value    = '';
  document.getElementById('avis-text').value    = '';
  document.getElementById('avis-product').value = '';
  document.getElementById('avis-honeypot').value = '';
  ['avis-err-rating','avis-err-name','avis-err-text'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  updateStarDisplay(0);
  const btn = document.getElementById('avis-submit-btn');
  btn.disabled = false;
  btn.textContent = 'Envoyer mon avis';
  reviewOpener = document.activeElement;
  cartBackground.forEach(el => {el.inert = true;});
  document.getElementById('avis-modal-overlay').classList.add('open');
  document.querySelector('#stars-selector button').focus();
  document.body.style.overflow = 'hidden';
}

function closeAvisModal() {
  document.getElementById('avis-modal-overlay').classList.remove('open');
  cartBackground.forEach(el => {el.inert = false;});
  reviewOpener?.focus({preventScroll:true});
  document.body.style.overflow = '';
}

async function submitAvis() {
  const name     = document.getElementById('avis-name').value.trim();
  const text     = document.getElementById('avis-text').value.trim();
  const product  = document.getElementById('avis-product').value || null;
  const honeypot = document.getElementById('avis-honeypot').value;

  // Clear errors
  ['avis-err-rating','avis-err-name','avis-err-text'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });

  let ok = true;
  if (!_avisRating)   { document.getElementById('avis-err-rating').textContent = 'Veuillez choisir une note.'; ok = false; }
  if (!name)          { document.getElementById('avis-err-name').textContent   = 'Prénom requis.'; ok = false; }
  if (text.length < 20) { document.getElementById('avis-err-text').textContent = 'Avis trop court (20 caractères minimum).'; ok = false; }
  if (!ok) return;

  const btn = document.getElementById('avis-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Envoi…';

  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, rating: _avisRating, text, product, honeypot }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      document.getElementById('avis-form-wrap').style.display = 'none';
      document.getElementById('avis-success').style.display  = 'block';
      document.querySelector('#avis-success button').focus();
    } else {
      throw new Error(data.error || 'Erreur inconnue');
    }
  } catch (err) {
    document.getElementById('avis-err-text').textContent = err.message || 'Une erreur s\'est produite. Réessayez.';
    btn.disabled = false;
    btn.textContent = 'Envoyer mon avis';
  }
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

async function loadApprovedReviews() {
  const grid = document.getElementById('avis-track');
  if (!grid) return;
  const heading = document.getElementById('titre-avis');
  function inviteReview() {
    grid.replaceChildren();
    heading.textContent = 'Vous avez goûté nos produits ?';
  }
  grid.innerHTML = '<div class="avis-loading">Chargement des avis…</div>';
  try {
    const res = await fetch('/api/reviews');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const { reviews } = await res.json();
    if (!reviews || reviews.length === 0) return inviteReview();
    grid.innerHTML = reviews.map(r => {
      const stars    = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
      const initials = r.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
      const prodLine = r.product
        ? `<div class="avis-source">${escHtml(r.product)}</div>` : '';
      return `<div class="avis-card">
        <div class="avis-quote">&ldquo;</div>
        <div class="stars">${stars}</div>
        <p class="avis-txt">${escHtml(r.text)}</p>
        <div class="avis-footer">
          <div class="avis-avatar">${escHtml(initials)}</div>
          <div>
            <div class="avis-author">${escHtml(r.name)}</div>
            ${prodLine}
            <div class="avis-source" style="color:var(--txt-lt);font-size:.72rem">${escHtml(r.date)}</div>
          </div>
        </div>
      </div>`;
    }).join('');
    // Les cartes sont gérées par le carousel (pas d'animation fi)
  } catch (_) {
    inviteReview();
  }
}

// ── Carousel avis ──
function initAvisCarousel() {
  const track   = document.getElementById('avis-track');
  const prevBtn = document.getElementById('avis-prev');
  const nextBtn = document.getElementById('avis-next');
  const dotsEl  = document.getElementById('avis-dots');
  if (!track || !prevBtn) return;

  let idx = 0;

  function perView() {
    return window.innerWidth < 640 ? 1 : window.innerWidth < 960 ? 2 : 3;
  }

  function allCards() {
    return Array.from(track.querySelectorAll('.avis-card'));
  }

  function render() {
    const cards = allCards();
    const pv    = perView();
    const max   = Math.max(0, cards.length - pv);
    if (idx > max) idx = max;

    if (cards.length > 0) {
      const w = cards[0].offsetWidth + 20;
      track.style.transform = `translateX(-${idx * w}px)`;
    }

    const pages = Math.ceil(cards.length / pv);
    prevBtn.closest('.avis-controls').hidden = pages <= 1;
    const curPg = idx === max ? pages - 1 : Math.floor(idx / pv);
    dotsEl.innerHTML = '';
    for (let i = 0; i < pages; i++) {
      const d = document.createElement('button');
      d.className = 'avis-dot' + (i === curPg ? ' active' : '');
      d.setAttribute('aria-label', 'Page ' + (i + 1));
      const pi = i;
      d.onclick = () => { idx = pi * pv; render(); };
      dotsEl.appendChild(d);
    }

    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= max;
  }

  prevBtn.onclick = () => { idx = Math.max(0, (Math.ceil(idx / perView()) - 1) * perView()); render(); };
  nextBtn.onclick = () => {
    const max = Math.max(0, allCards().length - perView());
    idx = Math.min(max, idx + perView());
    render();
  };

  // Swipe tactile
  let tx = 0;
  track.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend',   e => {
    const dx = tx - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 48) { dx > 0 ? nextBtn.click() : prevBtn.click(); }
  }, { passive: true });

  // Resize
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });

  // Avis dynamiques : re-render quand le contenu change
  new MutationObserver(() => requestAnimationFrame(render))
    .observe(track, { childList: true, subtree: true });

  render();
}

Object.assign(window, {
  addDiscoveryDuo, addNoisettes, addToCart, addVrac, changeQty, checkoutCart,
  closeAvisModal, closeCart, closeDeliveryStep, confirmDelivery,
  openAvisModal, openCart, removeFromCart, selectNoisettes,
  selectStar, selectVrac, submitAvis, updateDeliveryConfirmBtn, updateStarDisplay,
});

// Init
// Les offres de la boutique partagent les mêmes articles que le panier et l’accueil.
const bottleOffers = {
  single: ['vinaigre_500'],
  pair: BOTTLE_PAIR_KEYS,
  duo: DISCOVERY_DUO_KEYS
};
const deliveryLabels = {single:'livrée', pair:'livrées', duo:'livré'};
const shelfItems = document.querySelectorAll('[data-bottles]');
for (const item of shelfItems) {
  const keys = bottleOffers[item.dataset.bottles];
  item.querySelector('button').addEventListener('click', () => {
    keys.forEach(incrementCartItem);
    refreshCartAfterAdd('Ajouté au panier', true);
  });
}

function updateShelf() {
  const currentShipping = quote(cart).shipping;
  for (const item of shelfItems) {
    const keys = bottleOffers[item.dataset.bottles];
    const offer = quote([], keys);
    const next = quote(cart, keys);
    item.querySelector('strong').textContent = price(offer.subtotal);
    const extraShipping = next.shipping - currentShipping;
    item.querySelector('.shelf-price span').textContent = extraShipping
      ? '+ ' + price(extraShipping) + (cart.length ? ' de port en plus' : ' de port')
      : 'Port inchangé';
    item.querySelector('.shelf-total').textContent = cart.length
      ? 'Panier livré après ajout · ' + price(next.total)
      : price(offer.total) + ' ' + deliveryLabels[item.dataset.bottles];
  }
}

const comparison = document.querySelector('.comparison tbody');
for (const [label, keys, units] of [
  ['Bouteille · 50 cl', bottleOffers.single, 1],
  ['Bouteilles · 2 × 50 cl', BOTTLE_PAIR_KEYS, 2],
  ['Poche · 1,5 L', ['vinaigre_vrac_1_5l'], 3],
  ['Cubi · 3 L', ['vinaigre_vrac_3l'], 6],
  ['Le Quotidien · 2 L', ['duo_recharge_1_5l'], 4],
  ['La Réserve · 3,5 L', ['pack_famille'], 7]
]) {
  const {subtotal, total} = quote([], keys);
  const row = comparison.insertRow();
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  for (const cents of [subtotal, Math.round(subtotal / units), total]) {
    row.insertCell().textContent = price(cents);
  }
}

document.querySelector('.shop-compare').hidden = false;

// Conserver les liens directs vers les rayons, même sans JavaScript.
const shopNav = document.querySelector('.format-nav');
const shelves = Array.from(shopNav.querySelectorAll('a'), link => ({
  link, target: document.getElementById(link.hash.slice(1))
}));
let currentShelf;
function markShelf() {
  const edge = shopNav.getBoundingClientRect().bottom + 38;
  let active = shelves[0];
  for (const shelf of shelves) {
    if (shelf.target.getBoundingClientRect().top > edge) break;
    active = shelf;
  }
  if (active === currentShelf) return;
  currentShelf?.link.removeAttribute('aria-current');
  active.link.setAttribute('aria-current', 'location');
  currentShelf = active;
}
window.addEventListener('scroll', markShelf, {passive:true});
window.addEventListener('resize', markShelf);
markShelf();

const units = document.querySelector('.bottle-select');
const heroPhoto = document.querySelector('.hero-photo img');
function pairChosen() {
  return units.querySelector(':checked')?.value === '2';
}
function syncOffers() {
  const pair = pairChosen();
  const keys = pair ? BOTTLE_PAIR_KEYS : ['vinaigre_500'];
  const productUrl = '/vinaigre-de-cidre-bio-50-cl' + (pair ? '#deux' : '');
  document.querySelector('.bottle-info a').href = productUrl;
  document.querySelector('.hero-photo').href = productUrl;
  document.querySelector('.bottle-info a').textContent = pair ? 'Sagar Ozpina · 2 × 50 cl' : 'Sagar Ozpina · 50 cl';
  const quoteSagar = quote(cart, keys);
  const current = quote(cart).total;
  const pairNote = document.getElementById('pair-note');
  const pairPrice = quote([],BOTTLE_PAIR_KEYS).total;
  const saving = quote([],['vinaigre_500']).total * 2 - pairPrice;
  pairNote.textContent = cart.length
    ? 'Ajout au panier, port compris · + ' + price(quoteSagar.total-current)
    : (pair ? price(pairPrice / 2) + ' par bouteille livrée' : 'Deux bouteilles à ' + price(pairPrice) + ' livrées')
      + ' · ' + price(saving) + ' de port économisés par rapport à deux commandes séparées.';
  const duo = quote(cart, DISCOVERY_DUO_KEYS);
  const image = pair ? 'verger-paire' : 'verger-flacon';
  if (!heroPhoto.src.endsWith(image+'.webp')) {
    const small = image + '-420';
    heroPhoto.srcset = '/images/'+small+'.webp 420w, /images/'+image+'.webp 768w';
    heroPhoto.src = '/images/'+image+'.webp';
  }
  heroPhoto.alt = pair ? 'Deux bouteilles de Sagar Ozpina de 50 cl' : 'Sagar Ozpina en bouteille de 50 cl';
  document.querySelector('.hero-photo').classList.toggle('is-pair', pair);
  document.getElementById('bottle-price').textContent = price(quote([],keys).subtotal);
  document.getElementById('add-sagar').textContent = pair ? 'Ajouter les deux' : 'Ajouter au panier';
  document.getElementById('bottle-quote').textContent = cart.length
    ? 'Panier après ajout · ' + price(quoteSagar.total) + ' dont ' + price(quoteSagar.shipping) + ' de port'
    : 'Port ' + price(quoteSagar.shipping) + ' · Total ' + price(quoteSagar.total);
  document.querySelector('[data-duo-price]').textContent = price(quote([],DISCOVERY_DUO_KEYS).total);
  document.getElementById('duo-basis').textContent = cart.length ? 'livré seul' : 'livré';
  document.querySelector('.hero-shipping').textContent = cart.length
    ? 'Avec le duo, votre panier atteindra ' + price(duo.total) + ', Colissimo inclus en France métropolitaine.'
    : 'Colissimo en France métropolitaine, pour chaque offre seule.';
  updateShelf();
  for (const el of document.querySelectorAll('[data-complement]')) {
    const key = el.dataset.complement;
    const offer = quote(cart, [key]);
    const missing = COMPLEMENT_MIN*100 - offer.subtotal;
    const limit = key === 'poudre_guindillas' && cart.some(i => i.key===key && i.qty>=GUINDILLAS_MAX);
    const button = el.parentElement.querySelector('.btn-add');
    button.hidden = missing > 0 && !limit;
    el.parentElement.querySelector('.shop-more').hidden = !button.hidden;
    button.disabled = limit;
    button.textContent = limit ? 'Maximum atteint' : 'Ajouter au panier';
    el.hidden = false;
    el.textContent = limit ? 'Déjà ' + GUINDILLAS_MAX + ' pots au panier.'
      : missing > 0 ? 'Il manque ' + price(missing) + ' hors port pour ajouter cet article.'
      : 'Panier livré après ajout · ' + price(offer.total);
  }
  for (const el of document.querySelectorAll('[data-quote]')) {
    const total = quote(cart,[el.dataset.quote]).total;
    el.textContent = (cart.length ? 'Panier livré après ajout · ' : 'Avec Colissimo · ') + price(total);
  }
}
units.addEventListener('change',syncOffers);
document.getElementById('add-sagar').addEventListener('click', () => {
  if (!pairChosen()) return addToCart('vinaigre_500',{openDrawer:true});
  BOTTLE_PAIR_KEYS.forEach(incrementCartItem);
  refreshCartAfterAdd('Deux bouteilles ajoutées',true);
});
document.getElementById('cart-xipister').addEventListener('click', () => {
  if (!canAddSecondBottle()) return;
  addToCart('xipister', {openDrawer:true});
  document.getElementById('cart-checkout-btn').focus();
});
function restoreCart() {
  if (checkoutPending) return;
  const saved = loadCart();
  if (JSON.stringify(saved) !== JSON.stringify(cart)) {
    closeDeliveryStep(false);
    cart = saved;
    renderCart();
    updateCartBtn();
  } else syncOffers();
}
window.addEventListener('storage', e => {
  if (!e.key || e.key === 'broka_cart') restoreCart();
});
renderCart();
updateCartBtn();


// La fiche produit transmet une action unique au panier de la boutique.
let requestedCartAction;
try {
  requestedCartAction = sessionStorage.getItem('broka_product_cart_action');
  sessionStorage.removeItem('broka_product_cart_action');
} catch {
  // La boutique reste accessible si le navigateur bloque le stockage de session.
}
if (requestedCartAction === 'vinaigre_500') addToCart('vinaigre_500', { openDrawer: true });
if (requestedCartAction === 'bottle_pair') {
  BOTTLE_PAIR_KEYS.forEach(incrementCartItem);
  refreshCartAfterAdd('Deux bouteilles ajoutées', true);
}
if (requestedCartAction === 'discovery_duo') addDiscoveryDuo();
if (requestedCartAction === 'open') openCart();
confirmReturnedPayment();
loadApprovedReviews();
initAvisCarousel();
if (location.hash === '#donner-avis') openAvisModal();

/* ══════════════════════════════════════════════════════════════════
   REFONTE UI — Interactions (header, menu mobile, scrollspy, reveal)
   ══════════════════════════════════════════════════════════════════ */
(function () {

  const header = document.getElementById('site-header');

  // Le lien direct vers le film reste disponible sans prise en charge de dialog.
  const trailer = document.querySelector('.chemin .film-verger');
  const film = document.getElementById('film-bouteille');
  if (trailer && film?.showModal) {
    const video = film.querySelector('video');
    trailer.setAttribute('aria-haspopup', 'dialog');
    trailer.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      film.showModal();
      video.play().catch(() => { /* Les commandes natives restent disponibles. */ });
    });
    film.addEventListener('click', event => {
      if (event.target === film) film.close();
    });
    film.addEventListener('close', () => {
      video.pause();
      video.currentTime = 0;
    });
  }

  // ── Header : état « scrolled » (transparent → solide) ──
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      if (header) header.classList.toggle('scrolled', window.scrollY > 40);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── Menu mobile ──
  const burger = document.getElementById('hd-burger');
  const mobileNav = document.getElementById('mobile-nav');
  window.closeNav = function () {
    if (!document.body.classList.contains('nav-open')) return;
    document.body.classList.remove('nav-open');
    mobileNav.inert = true;
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Ouvrir le menu');
    if (mobileNav.contains(document.activeElement)) burger.focus();
  };
  window.toggleNav = function () {
    if (document.body.classList.contains('nav-open')) return window.closeNav();
    document.body.classList.add('nav-open');
    mobileNav.inert = false;
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Fermer le menu');
    mobileNav.querySelector('a').focus();
  };
  window.matchMedia('(min-width: 900px)').addEventListener('change', window.closeNav);
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' && !mobileNav.inert) {
      const links = mobileNav.querySelectorAll('button, a[href]');
      const first = links[0], last = links[links.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key !== 'Escape') return;
    if (document.querySelector('#avis-modal-overlay.open')) return closeAvisModal();
    if (!checkoutStep.hidden) closeDeliveryStep();
    else if (cartDrawer.classList.contains('open')) closeCart();
    else window.closeNav();
  });

  // ── Scrollspy : indicateur de section active dans la nav desktop ──
  const navLinks = Array.from(document.querySelectorAll('.hd-link'));
  const spyMap = new Map();
  navLinks.forEach(l => {
    const id = l.getAttribute('href').slice(1);
    const sec = document.getElementById(id);
    if (sec) spyMap.set(sec, l);
  });
  if (spyMap.size) {
    const headerBar = document.querySelector('.site-header');
    let currentLink = null;
    function syncNav() {
      const marker = (headerBar?.getBoundingClientRect().bottom || 0) + 32;
      let active = null;
      for (const [section, link] of spyMap) {
        if (section.getBoundingClientRect().top <= marker) active = link;
      }
      if (active === currentLink) return;
      currentLink?.classList.remove('active');
      currentLink?.removeAttribute('aria-current');
      active?.classList.add('active');
      active?.setAttribute('aria-current', 'location');
      currentLink = active;
    }
    window.addEventListener('scroll', syncNav, {passive:true});
    window.addEventListener('resize', syncNav);
    syncNav();
  }

  })();
