(() => {
  'use strict';
  const panel = document.getElementById('assetLibrary');
  if (!panel) return;
  const ui = {
    en:{title:'3D assets',category:'Category',web:'Interactive websites',interior:'Interior design',objects:'Others',game:'3D assets',loading:'Loading…',retry:'Retry',unavailable:'Unable to load models.',recent:'Recent',artworks:'Artworks'},
    fr:{title:'Assets 3D',category:'Catégorie',web:'Sites interactifs',interior:'Design d’intérieur',objects:'Autres',game:'Assets 3D',loading:'Chargement…',retry:'Réessayer',unavailable:'Impossible de charger les modèles.',recent:'Créations',artworks:'récentes'},
    ar:{title:'عناصر ثلاثية الأبعاد',category:'الفئة',web:'مواقع تفاعلية',interior:'تصميم داخلي',objects:'أخرى',game:'عناصر ثلاثية الأبعاد',loading:'جارٍ التحميل…',retry:'إعادة المحاولة',unavailable:'تعذر تحميل النماذج.',recent:'أحدث',artworks:'الأعمال'}
  };
  const definitions = [
    {id:'interactive-website',key:'web',route:'#/interactive/websites'},
    {id:'game-assets',key:'game',route:'#/3d/assets'},
    {id:'interior-design',key:'interior',route:'#/interior/design'},
    {id:'others',key:'objects',route:'#/others'}
  ];
  const aliases = {'game-assets':'game-assets','interactive-websites':'interactive-website','design-objects':'others','3d-assets':'game-assets','assets':'game-assets','event-plv-design':'interior-design','events-plv-design':'interior-design','plv':'interior-design','websites':'interactive-website','games-apps':'games-apps'};
  
  const list = panel.querySelector('[data-asset-list]');
  const title = panel.querySelector('[data-asset-title]');
  const description = panel.querySelector('[data-asset-description]');
  const stage = panel.querySelector('[data-asset-stage]');
  const status = panel.querySelector('.asset-library__status');
  const filterWrap = document.querySelector('.artworks-filter-wrap');
  const filterButton = document.getElementById('artworksFilterButton');
  const lang = () => Object.hasOwn(ui,document.documentElement.lang) ? document.documentElement.lang : 'en';
  const words = () => ui[lang()];
  const label = id => words()[definitions.find(d=>d.id===id)?.key] || 'Games / Apps';
  const modelTitle = m => m.translations?.[lang()] || m.title;
  function linkedCategory() {
    const slug = location.hash.replace(/^#\/?/,'').replaceAll('/','-').toLowerCase();
    return definitions.some(d=>d.id===slug) ? slug : aliases[slug] || null;
  }
  let current = linkedCategory() || 'interactive-website';
  let stopped = !!linkedCategory() || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let catalog, request, frame, selected;
  const selections = new Map();
  const stop = () => {stopped = true;};
  function removeFrame(){if(frame){frame.remove();frame=null;}}
  function showModel(model) {
    selected = model; selections.set(current, model.id);
    title.textContent = modelTitle(model);
    const descriptions={
      en:{'game-assets':'3D model for games.','interior-design':'Interior and exhibition design.','others':'Objects and visual design.'},
      fr:{'game-assets':'Modèle 3D pour le jeu.','interior-design':'Design d’intérieur et d’exposition.','others':'Objets et création visuelle.'},
      ar:{'game-assets':'نموذج ثلاثي الأبعاد للألعاب.','interior-design':'تصميم داخلي وتصميم معارض.','others':'تصميم الأشياء والأعمال البصرية.'}
    };
    description.textContent = model.shortDescription?.[lang()] || descriptions[lang()][current] || '';
    list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===model.id)));
    if (frame?.dataset.id === model.id) {frame.title=modelTitle(model)+' — Sketchfab';return;}
    removeFrame(); status.hidden = false; status.textContent=words().loading;
    frame=document.createElement('iframe');frame.dataset.id=model.id;
    frame.title=modelTitle(model)+' — Sketchfab';frame.loading='lazy';
    frame.allow='autoplay; fullscreen; xr-spatial-tracking';frame.allowFullscreen=true;
    frame.src=`https://sketchfab.com/models/${model.id}/embed?autostart=1`;
    frame.addEventListener('load',()=>{status.hidden=true;},{once:true});stage.append(frame);
  }
  function renderModels() {
    if (!catalog || panel.hidden) return;
    const models=catalog.assets.filter(m=>m.enabled&&m.category===current)
      .sort((a,b)=>(b.performance?.score||0)-(a.performance?.score||0) || (b.performance?.likesPerDay||0)-(a.performance?.likesPerDay||0) || (b.performance?.viewsPerDay||0)-(a.performance?.viewsPerDay||0) || a.id.localeCompare(b.id));
    list.replaceChildren();const fragment=document.createDocumentFragment();
    models.forEach(m=>{
      const b=document.createElement('button');b.type='button';b.className='asset-library__item';b.dataset.id=m.id;b.title=m.title;
      const img=document.createElement('img');img.src=m.thumbnail;img.alt='';img.loading='lazy';img.decoding='async';img.width=85;img.height=58;
      const caption=document.createElement('div');caption.className='asset-library__caption';
      const name=document.createElement('span');name.textContent=modelTitle(m);caption.append(name);
      if(m.performance){
        const stats=document.createElement('small');stats.className='asset-library__stats';stats.dir='ltr';
        const number=new Intl.NumberFormat(lang(),{notation:'compact',maximumFractionDigits:1});
        stats.textContent=`◉ ${number.format(m.performance.views)} · ♥ ${number.format(m.performance.likes)}`;
        stats.title=lang()==='fr'?`${m.performance.views} vues · ${m.performance.likes} likes`:lang()==='ar'?`${m.performance.views} مشاهدة · ${m.performance.likes} إعجاب`:`${m.performance.views} views · ${m.performance.likes} likes`;
        caption.append(stats);
      }
      b.append(img,caption);
      b.addEventListener('click',()=>{stop();showModel(m);});fragment.append(b);
    });list.append(fragment);
    const chosen=models.find(m=>m.id===selections.get(current)) || models[0];
    if(chosen)showModel(chosen);else{removeFrame();title.textContent='';status.hidden=true;}
  }
  async function loadCatalog() {
    if(catalog){renderModels();return;}
    if(request)return request;
    status.hidden=false;status.textContent=words().loading;
    request=fetch('./assets/sketchfab/catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{
      if(!data.assets?.length||data.assets.some(m=>!/^[a-f0-9]{32}$/.test(m.id)))throw Error('invalid catalog');
      catalog=data;renderModels();
    }).catch(()=>{
      status.textContent=words().unavailable;list.replaceChildren();
      const retry=document.createElement('button');retry.type='button';retry.className='asset-library__retry';retry.textContent=words().retry;
      retry.addEventListener('click',loadCatalog);list.append(retry);
    }).finally(()=>{request=null;});return request;
  }
  function translate() {
    const t=words();panel.dir='ltr';
    panel.querySelectorAll('.asset-library__sidebar,.asset-library__main').forEach(e=>e.dir=lang()==='ar'?'rtl':'ltr');
    panel.querySelector('h3').textContent=label(current);panel.setAttribute('aria-label',label(current));
    list.setAttribute('aria-label',label(current));
    document.querySelectorAll('[data-artwork-filter]').forEach(b=>{b.querySelector('span:last-child').textContent=label(b.dataset.artworkFilter);});
    filterButton.querySelector('span').textContent=label(current);
    document.querySelector('.artworks-filter-label').textContent=t.category;
    document.querySelector('.artworks-title .s2-white').textContent=t.recent;
    document.querySelector('.artworks-title .s2-blue').textContent=t.artworks;
    if(!panel.hidden)renderModels();
  }
  function selectCategory(id,{share=false,scroll=false}={}) {
    current=id;
    const isLibrary=definitions.some(d=>d.id===id)&&id!=='interactive-website';
    document.querySelectorAll('#artworks [data-artwork-category]').forEach(card=>{card.hidden=card.dataset.artworkCategory!==id;});
    panel.hidden=!isLibrary;filterWrap.hidden=false;
    document.querySelector('#artworks .artworks-grid').setAttribute('aria-label',label(id));
    document.querySelectorAll('[data-artwork-filter]').forEach(b=>{
      const active=b.dataset.artworkFilter===id;b.classList.toggle('is-active',active);b.setAttribute('aria-checked',String(active));b.querySelector('.check').textContent=active?'✓':'';
    });
    translate();
    if(isLibrary)loadCatalog();else removeFrame();
    if(share){const route=definitions.find(d=>d.id===id)?.route;if(route)history.pushState({artworkCategory:id},'',location.pathname+location.search+route);}
    if(scroll)document.getElementById('artworks').scrollIntoView({behavior:'auto',block:'start'});
  }
  
  document.querySelectorAll('[data-artwork-filter]').forEach(b=>b.addEventListener('click',()=>{
    stop();selectCategory(b.dataset.artworkFilter,{share:true});filterWrap.classList.remove('is-open');filterButton.setAttribute('aria-expanded','false');
  }));
  filterButton.addEventListener('click',stop);
  const artworks=document.getElementById('artworks');
  ['pointerdown','keydown','focusin'].forEach(event=>artworks.addEventListener(event,stop,{capture:true,passive:true}));
  panel.addEventListener('wheel',stop,{passive:true});
  // Cross-origin viewers consume their own pointer events. Focus identifies an iframe interaction.
  window.addEventListener('blur',()=>window.setTimeout(()=>{
    if(artworks.contains(document.activeElement))stop();
  },0));
  const restore=()=>{const id=linkedCategory();if(id){stop();selectCategory(id,{scroll:true});}};
  window.addEventListener('popstate',restore);window.addEventListener('hashchange',restore);
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  // Keep the existing standalone game/app project links working on their legacy route.
  document.querySelectorAll('.artwork-card--game[data-primary-link]').forEach(card=>{
    const open=()=>window.open(card.dataset.primaryLink,'_blank','noopener,noreferrer');
    card.addEventListener('click',e=>{if(!e.target.closest('a'))open();});
    card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
  });
  const menu=document.getElementById('artworksFilterMenu');
  definitions.forEach(d=>{const item=menu.querySelector('[data-artwork-filter="'+d.id+'"]');if(item)menu.append(item);});
  selectCategory(current);
  if(linkedCategory())window.addEventListener('load',()=>{document.getElementById('artworks').scrollIntoView({behavior:'auto',block:'start'});},{once:true});
  let visibleSince=null;
  window.setInterval(()=>{
    if(stopped||document.hidden)return;
    if(stage.contains(document.activeElement)){stop();return;}
    const rect=document.getElementById('artworks').getBoundingClientRect();
    if(document.body.classList.contains('site-is-loading')||rect.top>innerHeight*.8||rect.bottom<100){visibleSince=null;return;}
    const now=performance.now();
    if(visibleSince===null){visibleSince=now;return;}
    if(now-visibleSince<5000)return;
    const rotation=['interactive-website','game-assets','interior-design'];
    selectCategory(rotation[(rotation.indexOf(current)+1)%rotation.length]);
    visibleSince=now;
  },250);
})();
