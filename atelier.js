(() => {
  if (!window.HTMLDialogElement) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'cuisine';
  dialog.setAttribute('aria-labelledby','cook-title');
  dialog.innerHTML = `<header><span></span><button>Fermer</button></header>
    <progress></progress><article aria-live="polite"><h3 id="cook-title"></h3>
    <div></div><p></p><button class="buy" hidden>Ajouter le vinaigre · 17 €</button></article>
    <footer><button>Retour</button><button>Commencer</button></footer>`;
  document.body.append(dialog);
  const [close,buy,prev,next] = dialog.querySelectorAll('button');
  const get = selector => dialog.querySelector(selector);
  close.onclick = () => dialog.close();
  buy.onclick = () => {
    dialog.close();
    window.addToCart('vinaigre_500',{openDrawer:true});
  };
  document.querySelectorAll('.carnet-recipe').forEach(recipe => {
    const start = document.createElement('button');
    start.className = 'cook-start';
    start.textContent = 'Cuisiner pas à pas';
    recipe.querySelector('.carnet-recipe-columns').before(start);
    const list = document.createElement('div');
    recipe.querySelectorAll('.carnet-ingredients li').forEach(item => {
      const row = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      row.append(check,item.textContent);
      list.append(row);
    });
    const steps = [...recipe.querySelectorAll('.carnet-steps li')];
    let index = 0;
    function render(){
      const last = index === steps.length;
      get('span').textContent = index ? 'Étape '+index+' sur '+steps.length : recipe.querySelector('.carnet-recipe-meta').textContent;
      get('progress').max = steps.length;
      get('progress').value = index;
      get('h3').textContent = recipe.querySelector('.carnet-recipe-title').textContent;
      get('article > div').replaceChildren(...(index ? [] : [list]));
      get('p').textContent = index ? steps[index-1].textContent : '';
      prev.hidden = !index;
      next.textContent = last ? 'Terminer' : index ? 'Étape suivante' : 'Commencer';
      buy.hidden = !last;
      dialog.scrollTop = 0;
    }
    start.onclick = () => {
      prev.onclick = () => { index--; render(); if (!index) next.focus(); };
      next.onclick = () => {
        if (index === steps.length) {
          index = 0;
          list.querySelectorAll('input').forEach(item => item.checked = false);
          dialog.close();
        } else { index++; render(); }
      };
      render();
      dialog.showModal();
    };
  });
})();
