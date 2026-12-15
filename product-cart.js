document.addEventListener('click', event => {
  const link = event.target.closest('a[data-cart-action]');
  if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem('broka_product_cart_action', link.dataset.cartAction);
  } catch {
    // Le lien mène toujours à l’offre dans la boutique.
  }
});
