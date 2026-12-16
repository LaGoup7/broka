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
  }
  const offer = quote([], keys);
  const combined = quote(cart, keys);
  if (quantityChoice) {
    const note = document.querySelector('.savings');
    const paired = quote([],BOTTLE_PAIR_KEYS).total;
    const saved = 2*quote([],['vinaigre_500']).total - paired;
    note.textContent = count
      ? 'Coût de cet ajout, port compris · + ' + price(combined.total - quote(cart).total)
      : (pair ? price(paired/2)+' par bouteille livrée. ' : 'Pour deux bouteilles, ') + price(saved)+' de port économisés par rapport à deux commandes séparées.';
  }
  shippingNote.textContent = count
    ? (quantityChoice ? '' : '36 € hors port. ') + 'Après ajout, votre panier atteindra ' + price(combined.total) + ', dont ' + price(combined.shipping) + ' de port.'
    : price(offer.subtotal) + ' + ' + price(offer.shipping) + ' de port, soit ' + price(offer.total) + ' au total.';
}
quantityChoice?.addEventListener('change', syncProductOrder);
window.addEventListener('pageshow', syncProductOrder);
window.addEventListener('storage', syncProductOrder);
syncProductOrder();
