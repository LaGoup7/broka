import { BOTTLE_PAIR_KEYS, DISCOVERY_DUO_KEYS, loadCart, price, quote } from '/catalogue.js';

document.addEventListener('click', event => {
  const link = event.target.closest('a[data-cart-action]');
  if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('broka_product_cart_action', link.dataset.cartAction);
  } catch {
    // Le lien mène toujours à l’offre dans la boutique.
  }
});

const quantityChoice = document.querySelector('.bottle-choice');
const productAction = document.querySelector('.product-add');
const shippingNote = document.querySelector('.product-shipping');
if (quantityChoice && location.hash === '#deux') quantityChoice.querySelector('[value="2"]').checked = true;
const cartLink = document.querySelector('.product-cart');

function syncProductOrder() {
  const cart = loadCart();
  const count = cart.reduce((total, item) => total + item.qty, 0);
  cartLink.textContent = count ? 'Panier (' + count + ')' : 'Panier';
  const pair = quantityChoice?.querySelector(':checked')?.value === '2';
  const keys = !quantityChoice ? DISCOVERY_DUO_KEYS : pair ? BOTTLE_PAIR_KEYS : ['vinaigre_500'];
  if (quantityChoice) {
    productAction.dataset.cartAction = pair ? 'bottle_pair' : 'vinaigre_500';
    productAction.textContent = pair ? 'Ajouter les 2 bouteilles' : 'Ajouter au panier';
    quantityChoice.querySelector('[data-pair-price]').textContent = price(quote([], BOTTLE_PAIR_KEYS).total);
  } else {
    document.querySelector('.product-order strong').textContent = price(quote([], keys).total);
  }
  shippingNote.hidden = !count;
  shippingNote.textContent = count ? 'Panier livré après ajout · ' + price(quote(cart, keys).total) : '';
}
quantityChoice?.addEventListener('change', syncProductOrder);
window.addEventListener('pageshow', syncProductOrder);
window.addEventListener('storage', syncProductOrder);
syncProductOrder();
