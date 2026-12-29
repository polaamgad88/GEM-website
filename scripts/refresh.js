(() => {
  const C = GemCatalog;
  const logos = {Ardell:'ARDELL.webp',Andrea:'Andera.webp','Banana Boat':'BANANA BOAT.webp',bobini:'Bobini.webp',Calypso:'Calypso-01.webp',Carroten:'Carroten.webp',Cliven:'Cliven Italy-01.webp','Colour Me':'COLOUR ME  logo.webp','Creme Of Nature':'Creme of nature-01.webp','Cristal Ravita':'Ravita logo-01 (2).webp',Dax:'daX-01.webp',Deomania:'Deomania.webp',Disaar:'Disaar ..webp',Duo:'Duo-01.webp',Ecotools:'Eco Tools-01.webp',Enercos:'Enercos.webp',Fashkool:'FashKool New-01.webp',Galeria:'Galeria Professional-02.webp','Hair Burst':'Hair Burst-01.webp',Karseell:'Karseell.webp',Kashmir:'Kashmir-01.webp',Kativa:'kativa.webp',Kiss:'kiss-01.webp',Kodomo:'kodomo-01.webp',Lilien:'LILEN new.webp',Modish:'Modish-01.webp',Momento:'Cristal Momento-01.webp',Morfose:'Morfose-02.webp',Moroccanoil:'Moroccanoil.webp',Naturalis:'NATURALIS new.webp',Olaplex:'Olaplex (2).webp',ORS:'ORS(3)-01 (2).webp','Play Girl':'Play Girl-01.webp','REVOX JUST':'Revox-01 (2).webp','Revox Plex':'Revox Plex-01.webp',Schick:'Schick New-01.webp',Selsium:'Selsium-01 (1).webp','Smart Collection':'Smart Collection.webp','Thicker Fuller Hair':'Thichker fuller Hair-01 (2).webp',Wetbrush:'wetbrush new 2025-01.webp',XL:'XL-01.webp',Yara:'yara-01.webp',Youthair:'youthhair-01.webp','Zero Frizz':'zero frizz new-01.webp',ibd:'ibd-01.webp'};
  const brands = C.options(inventory.brands);
  const lookup = new Map(Object.entries(logos).map(([name,file]) => [C.key(name),file]));
  const strip = document.createElement('div'); strip.className='brand-ribbon'; strip.setAttribute('aria-label','Browse our brands');
  const track = document.createElement('div'); track.className='brand-ribbon-track';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const group=document.createElement('div');group.className='brand-ribbon-group';
  brands.forEach(name => {
    const file=lookup.get(C.key(name));if(!file)return;
    const a=document.createElement('a');a.href=C.shopLink('brand',name);
    const img=document.createElement('img');img.src='assets/'+encodeURIComponent(file);img.alt=name;img.width=100;img.height=48;img.decoding='async';
    img.onerror=()=>{track.querySelectorAll('a').forEach(link=>{if(link.getAttribute('href')===a.getAttribute('href'))link.remove();});};
    a.append(img);group.append(a);
  });
  track.append(group);
  const duplicate=group.cloneNode(true);duplicate.setAttribute('aria-hidden','true');
  duplicate.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
  duplicate.querySelectorAll('img').forEach(img=>img.onerror=()=>img.parentElement.remove());
  track.append(duplicate);strip.append(track);document.querySelector('header').after(strip);
  const panel=document.querySelector('#mega');
  if(panel){panel.replaceChildren(); const label=document.createElement('label');label.htmlFor='categorySearch';label.textContent='Find a category or product type'; const search=document.createElement('input');search.id='categorySearch';search.type='search';search.placeholder='Search categories'; const grid=document.createElement('div');grid.className='category-grid';panel.append(label,search,grid);
    function render(){grid.replaceChildren();const term=C.key(search.value);for(const [name,types] of Object.entries(inventory.groups)){const matches=types.filter(t=>C.key(name).includes(term)||C.key(t).includes(term));if(!matches.length)continue;const group=document.createElement('section');const title=document.createElement('a');title.className='category-title';title.href=C.groupLink(name);title.textContent=name;group.append(title);matches.forEach(type=>{const a=document.createElement('a');a.textContent=C.label(type);a.href=C.shopLink('type',type);group.append(a);});grid.append(group);}if(!grid.children.length)grid.textContent='No categories found.';}search.oninput=render;render();
  }
  if(document.body.dataset.page!=='index')return;
  const story=document.querySelector('.tiles.duo');
  if(story){story.className='gem-story';story.innerHTML='<div class="story-intro"><p class="eyebrow">DISCOVER GEM</p><h2>Our Journey,<br>Our Impact</h2><p>Discover the people, partnerships and moments behind GEM Egypt.</p><a class="button outline" href="about.html">Explore GEM →</a></div><a class="story-card" href="about.html"><img src="assets/gemHistory.webp" loading="lazy" alt="GEM Egypt"><div><h3>Our Story</h3><p>Get to know the company behind your favourite brands.</p><span>Learn more →</span></div></a><a class="story-card" href="events.html"><img src="assets/events1.webp" loading="lazy" alt="GEM events"><div><h3>GEM Events</h3><p>Explore our exhibitions, events and achievements.</p><span>Learn more →</span></div></a>';}
})();
