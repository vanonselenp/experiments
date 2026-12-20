  const list = document.querySelector('section');
  const filters = document.querySelector('nav');
  const template = document.createElement('template');
  template.innerHTML = `
    <a><img alt="" width="800" style="height:auto">
      <div class="meta"><span></span><span class="category"></span><span class="device"></span></div>
      <h2></h2><p></p>
    </a>`;
  try {
    const response = await fetch('./experiments.json');
    if(!response.ok) throw Error(response.status);
    const items = await response.json();
    list.textContent = items.length ? '' : 'No experiments yet.';
    items.forEach((item,i) => {
      const card = template.content.firstElementChild.cloneNode(true);
      card.href = new URL(`./${item.name}/`, import.meta.url);
      card.querySelector('img').src = card.href+item.preview;
      card.querySelector('span').textContent = String(i+1).padStart(2,'0');
      card.querySelector('.category').textContent = item.category;
      const badge = card.querySelector('.device');
      badge.textContent = item.device;
      badge.classList.toggle('desktop',item.device==='Desktop only');
      card.querySelector('h2').textContent = item.title;
      card.querySelector('p').textContent = item.description;
      list.append(card);
    });
    if(filters) for(const category of new Set(['All',...items.map(item=>item.category)])){
      const button = document.createElement('button');
      button.textContent = category;
      button.setAttribute('aria-pressed',category==='All');
      button.onclick = () => {
        for(const b of filters.children) b.setAttribute('aria-pressed',b===button);
        items.forEach((item,i)=>list.children[i].hidden = category!=='All' && category!==item.category);
      };
      filters.append(button);
    }
  } catch(error) {
    console.error(error);
    list.textContent = 'Could not load the catalogue. Please refresh to retry.';
  }
