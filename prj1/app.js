
const $ = (id) => document.getElementById(id);
const globe = $('globe');
const leaders = $('leaders');
const rad = Math.PI / 180;
const editionSelect = $('edition');
const languageSelect = $('language');
const originalDate = '2026-12-06';
const regionIds = ['na','eu','as','sa','af','me','oc'];
const statuses = ['Reported','Follow-up','Partial results','Lead','Scheduled','Forecast'];
let languages;
let lang = 'en';
const ui = (index) => languages[lang].ui[index];
const png = (date) => 'editions/' + date + (lang === 'en' || date !== originalDate ? '' : '-' + lang) + '.png';
let world;
let editions;
let edition;
let longitude = 6;
let active;
let globeDrag;
let frame;
let pins = [];
const pages = new Map();
const cards = new Map();

function setSize(canvas) {
  const {width, height} = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(width * dpr), h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const context = canvas.getContext('2d');
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  return {context, width, height};
}

function project([lon, lat]) {
  const l = (lon - longitude) * rad, p = lat * rad, tilt = 15 * rad;
  return [
    Math.cos(p) * Math.sin(l),
    Math.sin(p) * Math.cos(tilt) - Math.cos(p) * Math.cos(l) * Math.sin(tilt),
    Math.sin(p) * Math.sin(tilt) + Math.cos(p) * Math.cos(l) * Math.cos(tilt)
  ];
}

function heatColor(region) {
  if (!region) return '#cbd4cc';
  const color = region.color.slice(1).match(/../g).map((hex) => parseInt(hex, 16));
  return 'rgb(' + color.map((c) => Math.round(225 + (c - 225) * region.heat / 100)).join(',') + ')';
}

function draw() {
  frame = null;
  if ($('briefing').hidden) return;
  const {context: ctx, width, height} = setSize(globe);
  const cx = width / 2, cy = height / 2, r = width * .455;
  const point = ([x,y]) => [cx + x * r, cy - y * r];
  const ocean = ctx.createRadialGradient(cx - r*.33, cy-r*.5, r*.02, cx, cy, r);
  ocean.addColorStop(0, '#f4f8f3');
  ocean.addColorStop(1, '#bccec4');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2*Math.PI);
  ctx.fillStyle = ocean;
  ctx.fill();
  ctx.strokeStyle = '#9bb2a8';
  ctx.stroke();

  function trace(coords, outline = false) {
    let visibleBefore = false;
    let visibleCount = 0;
    for (const coord of coords) {
      const [x, y, z] = project(coord);
      const visible = z >= 0;
      if (visible) visibleCount++;
      if (outline) {
        if (visible) ctx[visibleBefore ? 'lineTo' : 'moveTo'](...point([x,y]));
        visibleBefore = visible;
        continue;
      }
      const scale = visible ? 1 : 1 / Math.max(Math.hypot(x,y), .001);
      ctx.lineTo(...point([x*scale,y*scale]));
    }
    return visibleCount;
  }

  ctx.save();
  ctx.clip();
  const steps = (min,max,step) => Array.from({length:(max-min)/step+1},(_,i)=>min+i*step);
  ctx.strokeStyle = '#9fb8ad';
  ctx.lineWidth = .55;
  for (const lat of steps(-60,60,30)) {
    ctx.beginPath();
    trace(steps(-180,180,3).map((lon) => [lon,lat]), true);
    ctx.stroke();
  }
  for (const lon of steps(-180,150,30)) {
    ctx.beginPath();
    trace(steps(-90,90,3).map((lat) => [lon,lat]), true);
    ctx.stroke();
  }

  const byId = new Map(edition.regions.map((region) => [region.id,region]));
  for (const [id, kind, coordinates] of world) {
    ctx.fillStyle = heatColor(byId.get(id));
    ctx.strokeStyle = '#eef2e6';
    ctx.lineWidth = .48;
    for (const polygon of kind === 'Polygon' ? [coordinates] : coordinates) {
      const outer = polygon[0];
      if (!outer.some((coord) => project(coord)[2] >= 0)) continue;
      ctx.beginPath();
      for (const ring of polygon) {
        const [x,y,z] = project(ring[0]);
        const scale = z >= 0 ? 1 : 1 / Math.max(Math.hypot(x,y), .001);
        ctx.moveTo(...point([x*scale,y*scale]));
        trace(ring);
        ctx.closePath();
      }
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }
  ctx.restore();

  pins = [];
  for (const region of edition.regions) {
    const story = region.stories[pages.get(region.id) || 0];
    const projected = project(story.position || region.position);
    if (projected[2] < 0) continue;
    const [x,y] = point(projected);
    pins.push({x,y,region});
    ctx.beginPath();
    ctx.arc(x,y,active === region.id ? 7 : 5,0,2*Math.PI);
    ctx.fillStyle = region.color;
    ctx.strokeStyle = '#fffdf7';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  }
  drawLeaders();
}

function drawLeaders() {
  if (!leaders.getClientRects().length) return;
  const {context: ctx} = setSize(leaders);
  const box = leaders.getBoundingClientRect();
  const gl = globe.getBoundingClientRect();
  for (const {x,y,region} of pins) {
    const card = cards.get(region.id).getBoundingClientRect();
    const edge = card.left < gl.left ? card.right : card.left;
    const from = [gl.left + x - box.left, gl.top + y - box.top];
    const end = [edge - box.left, card.top + 23 - box.top];
    const elbow = (end[0] + from[0]) / 2;
    ctx.strokeStyle = region.color;
    ctx.globalAlpha = active === region.id ? .95 : .54;
    ctx.lineWidth = active === region.id ? 1.6 : 1;
    ctx.setLineDash([4,5]);
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(elbow,end[1]);
    ctx.lineTo(...end);
    ctx.stroke();
  }
}

function repaint() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function focus(region) {
  active = region.id;
  const story = region.stories[pages.get(region.id) || 0];
  longitude = (story.position || region.position)[0];
  for (const [id,card] of cards) card.classList.toggle('active', id === active);
  for (const button of $('regions').children) button.setAttribute('aria-pressed', String(button.dataset.region === active));
  repaint();
}

function el(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function button(className, label, text, click) {
  const node = el('button', className, text);
  node.type = 'button';
  node.setAttribute('aria-label',label);
  node.addEventListener('click',click);
  return node;
}

function cardFor(region) {
  const card = el('article','story');
  card.style.setProperty('--region',region.color);
  const heading = el('div','story-header');
  heading.append(button('focus-region',ui(14) + ' ' + region.name,region.name,()=>focus(region)),el('span','heat',ui(9) + ' ' + region.heat));
  const title = el('h2','');
  title.setAttribute('aria-live','polite');
  const summary = el('p','');
  const metadata = el('span','');
  const footer = el('div','story-footer');
  const source = el('a','source');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const pager = el('div','pager');
  const count = el('span','');
  function update(delta = 0) {
    const size = region.stories.length;
    const index = ((pages.get(region.id) || 0) + delta + size) % size;
    pages.set(region.id,index);
    const story = region.stories[index];
    title.textContent = story.title;
    summary.textContent = story.summary;
    source.textContent = story.source + ' ↗';
    source.href = story.url;
    metadata.textContent = story.status + ' · ' + edition.date;
    count.textContent = size > 1 ? (index+1) + '/' + size : '';
    if (delta) focus(region);
  }
  if (region.stories.length > 1) {
    pager.append(button('',ui(15) + ' · ' + region.name,'‹',()=>update(-1)),count,button('',ui(16) + ' · ' + region.name,'›',()=>update(1)));
    let start;
    card.addEventListener('pointerdown',(e)=>{if (!e.target.closest('button,a')) start = [e.clientX,e.clientY];});
    card.addEventListener('pointerup',(e)=>{
      if (!start) return;
      const dx = e.clientX-start[0], dy = e.clientY-start[1];
      start = null;
      if (Math.abs(dx) > 37 && Math.abs(dx) > Math.abs(dy)) update(dx < 0 ? 1 : -1);
    });
    card.addEventListener('pointercancel',()=>{start=null;});
  } else pager.append(count);
  const attribution = el('div','');
  attribution.append(source,el('br',''),metadata);
  footer.append(attribution,pager);
  card.append(heading,title,summary,footer);
  update();
  return card;
}

function rotate(delta) {
  longitude = ((longitude + delta + 540) % 360) - 180;
  repaint();
}
globe.addEventListener('pointerdown',(e)=>{
  if (e.button !== 0 || !e.isPrimary) return;
  globeDrag = {id:e.pointerId,start:e.clientX,last:e.clientX,dragged:false};
  globe.setPointerCapture(e.pointerId);
});
globe.addEventListener('pointermove',(e)=>{
  if (globeDrag?.id !== e.pointerId) return;
  if (!globeDrag.dragged && Math.abs(e.clientX-globeDrag.start) < 4) return;
  globeDrag.dragged = true;
  rotate((globeDrag.last-e.clientX)*.45);
  globeDrag.last = e.clientX;
});
globe.addEventListener('pointerup',(e)=>{
  if (globeDrag?.id !== e.pointerId) return;
  if (!globeDrag.dragged) {
    const box = globe.getBoundingClientRect();
    const hit = pins.find(({x,y})=>Math.hypot(e.clientX-box.left-x,e.clientY-box.top-y)<11);
    if (hit) focus(hit.region);
  }
  globeDrag = null;
});
globe.addEventListener('lostpointercapture',()=>{globeDrag=null;});
globe.addEventListener('keydown',(e)=>{
  if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  rotate(e.key === 'ArrowLeft' ? -25 : 25);
});
$('spin-left').onclick = ()=>rotate(-35);
$('spin-right').onclick = ()=>rotate(35);
new ResizeObserver(repaint).observe($('briefing'));

function loadEdition(date) {
  try {
    const next = editions[date];
    let offset = 0;
    const sameDate = edition?.date === date;
    edition = {...next, regions: next.regions.map((region) => ({
      ...region,
      name: languages[lang].regions[regionIds.indexOf(region.id)] || region.name,
      stories: region.stories.map((story) => {
        const translation = date === originalDate ? languages[lang].stories?.[offset] : null;
        const statusIndex = statuses.indexOf(story.status);
        offset++;
        return {
          ...story,
          title: translation?.[0] || story.title,
          summary: translation?.[1] || story.summary,
          status: statusIndex < 0 ? story.status : ui(20 + statusIndex)
        };
      })
    }))};
    $('download').href = png(date);
    const dt = new Date(date+'T12:00:00Z');
    const day = new Intl.DateTimeFormat(lang,{timeZone:'UTC',weekday:'long'}).format(dt);
    const label = new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'2-digit',month:'long',year:'numeric'}).format(dt);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    document.title = 'Day News | ' + ui(2);
    document.querySelector('.intro .eyebrow').replaceChildren(day+' ',el('span',''),' '+label);
    document.querySelector('h1').replaceChildren(ui(0),el('span','',lang === 'zh' ? '。' : '.'));
    $('download').querySelector('span').textContent = ui(4);
    for (const [id,index] of Object.entries({'intro-copy':1,'globe-label':2,'spin-label':3,'heat-label':5,'heat-low':6,'heat-high':7,'date-note':8,'language-label':13})) $(id).textContent = ui(index);
    editionSelect.setAttribute('aria-label',ui(12));
    $('counter').textContent = edition.regions.reduce((sum,r)=>sum+r.stories.length,0) + ' ' + ui(10) + ' · ' + edition.regions.length + ' ' + ui(11);
    for (const id of ['cards-left','cards-right','regions']) $(id).replaceChildren();
    cards.clear();
    if (!sameDate) {
      pages.clear();
      active = null;
      longitude = 6;
    }
    for (const [index,region] of edition.regions.entries()) {
      const card = cardFor(region);
      cards.set(region.id,card);
      $(index < Math.floor(edition.regions.length/2) ? 'cards-left' : 'cards-right').append(card);
      card.classList.toggle('active',region.id === active);
      const chip = button('', ui(14) + ' ' + region.name,region.name,()=>focus(region));
      chip.dataset.region = region.id;
      chip.setAttribute('aria-pressed',String(region.id === active));
      $('regions').append(chip);
    }
    $('briefing').hidden = false;
    $('edition-preview').hidden = true;
    $('status').textContent = '';
    repaint();
  } catch {
    $('briefing').hidden = true;
    $('edition-preview').hidden = false;
    $('status').textContent = ui(19);
  }
}
try {
  const {world: map, dates, languages: translations, editions: archive} = window.DAY_NEWS_DATA;
  world = map;
  languages = translations;
  editions = archive;
  editionSelect.replaceChildren(...dates.map((date)=>new Option(date,date)));
  languageSelect.replaceChildren(...Object.entries(languages).map(([code,value])=>new Option(value.name,code)));
  const saved = new URLSearchParams(location.search).get('lang');
  if (saved && Object.hasOwn(languages,saved)) lang = saved;
  languageSelect.value = lang;
  editionSelect.addEventListener('change',()=>loadEdition(editionSelect.value));
  languageSelect.addEventListener('change',()=>{
    lang = languageSelect.value;
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      const url = new URL(location.href);
      url.searchParams.set('lang',lang);
      history.replaceState(null,'',url);
    }
    loadEdition(editionSelect.value);
  });
  loadEdition(editionSelect.value);
} catch {
  $('status').textContent = 'The interactive globe could not load. Use Download PNG to open the illustrated briefing.';
}
