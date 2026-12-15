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
const defaultNote = shippingNote.textContent;
const defaultAction = productAction.textContent;
const cartLink = document.querySelector('.product-cart');

function syncProductOrder() {
  let count = 0;
  try {
    const saved = JSON.parse(localStorage.getItem('broka_cart') || '[]');
    count = saved.reduce((total, item) => total + Number(item.qty), 0);
  } catch { /* Le panier reste accessible même si le stockage est bloqué. */ }
  cartLink.textContent = count > 0 ? 'Panier (' + count + ')' : 'Panier';
  const pair = quantityChoice?.querySelector(':checked')?.value === '2';
  if (quantityChoice) {
    productAction.dataset.cartAction = pair ? 'bottle_pair' : 'vinaigre_500';
    productAction.textContent = pair ? 'Ajouter les 2 bouteilles' : defaultAction;
  }
  if (!quantityChoice) {
    document.querySelector(".product-order strong").textContent = count > 0 ? "36 €" : "49 €";
    document.querySelector(".product-unit").textContent = count > 0 ? "hors livraison" : "livré";
  }
  shippingNote.textContent = count > 0
    ? 'Le panier calcule la livraison pour toute la commande.'
    : pair ? '47 € livrées par Colissimo en France métropolitaine, dont 13 € de port.' : defaultNote;
}
quantityChoice?.addEventListener('change', syncProductOrder);
window.addEventListener('pageshow', syncProductOrder);
window.addEventListener('storage', syncProductOrder);
syncProductOrder();
