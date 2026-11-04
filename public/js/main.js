'use strict';

const DATA_URL = '/partituras.json';
const SECCIONES_URL = '/secciones.json';

const ESPECIAL_JOCKEY = {
  activo: true,
  fecha: '15 de diciembre'
};

const CATEGORIAS = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Caballos', label: 'Caballos' },
  { id: 'Jockeys y personajes', label: 'Jockeys y personajes' },
  { id: 'Studs e instituciones', label: 'Studs e instituciones' },
  { id: 'Carreras y apuestas', label: 'Carreras y apuestas' },
  { id: 'Sin clasificar', label: 'Sin clasificar' },
  { id: 'Con audio', label: '♪ Con audio' }
];

let allItems = [];
let byTitle = new Map();
let seccionesData = null;
const state = { query: '', categoria: 'Todos' };

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function formatTitle(title) {
  return String(title || '').trim();
}

function matchesCategoria(item, categoria) {
  if (categoria === 'Todos') return true;
  if (categoria === 'Con audio') return !!item.audio;
  return Array.isArray(item.categorias) && item.categorias.includes(categoria);
}

function matchesQuery(item, query) {
  const q = normalizeText(query).trim();
  if (!q) return true;
  const haystack = normalizeText(
    (item.titulo || '') + ' ' + (item.autor || '') + ' ' + (item.descripcion || '')
  );
  return haystack.includes(q);
}

function countFor(categoria) {
  if (categoria === 'Todos') return allItems.length;
  return allItems.filter((item) => matchesCategoria(item, categoria)).length;
}

function buildChips() {
  const chipsBox = document.getElementById('chips');
  if (!chipsBox) return;

  chipsBox.textContent = '';
  for (const cat of CATEGORIAS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.cat = cat.id;

    const label = document.createElement('span');
    label.textContent = cat.label;
    chip.appendChild(label);

    const count = document.createElement('span');
    count.className = 'chip-count';
    count.textContent = String(countFor(cat.id));
    chip.appendChild(count);

    chip.addEventListener('click', () => {
      state.categoria = state.categoria === cat.id ? 'Todos' : cat.id;
      applyFilters();
    });

    chipsBox.appendChild(chip);
  }
}

function updateChips() {
  const chipsBox = document.getElementById('chips');
  if (!chipsBox) return;
  for (const chip of chipsBox.querySelectorAll('.chip')) {
    chip.classList.toggle('active', chip.dataset.cat === state.categoria);
  }
}

function thumbSrc(item) {
  return item.imagen ? item.imagen.replace('imagenes/', 'imagenes/thumbs/') : item.imagen;
}

function makeImg(src, alt) {
  const img = document.createElement('img');
  img.loading = 'lazy';
  img.alt = alt;
  img.src = src;

  // Si la miniatura no existe (p. ej. una imagen recién subida sin thumb),
  // se recurre una sola vez al original.
  if (src && src.indexOf('imagenes/thumbs/') === 0) {
    img.addEventListener('error', () => {
      if (img.dataset.fallback) return;
      img.dataset.fallback = '1';
      img.src = src.replace('imagenes/thumbs/', 'imagenes/');
    });
  }

  return img;
}

function renderGrid(items) {
  const grid = document.getElementById('catalogo-grid');
  if (!grid) return;

  grid.textContent = '';
  const cards = items.map((item, index) => renderCard(item, index));
  grid.append(...cards);
}

function renderCard(item, index) {
  const title = formatTitle(item.titulo);
  const author = item.autor || '';
  const hasAudio = !!item.audio;

  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'grid-card';
  card.dataset.index = String(index);

  const thumb = document.createElement('div');
  thumb.className = 'grid-card-thumb';
  thumb.appendChild(makeImg(thumbSrc(item), title));

  if (hasAudio) {
    const badge = document.createElement('span');
    badge.className = 'grid-card-play';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = '▶';
    thumb.appendChild(badge);
  }

  const meta = document.createElement('div');
  meta.className = 'grid-card-meta';

  const titleEl = document.createElement('div');
  titleEl.className = 'grid-card-title';
  titleEl.textContent = title;

  meta.appendChild(titleEl);

  if (author) {
    const authorEl = document.createElement('div');
    authorEl.className = 'grid-card-author';
    authorEl.textContent = author;
    meta.appendChild(authorEl);
  }

  card.appendChild(thumb);
  card.appendChild(meta);

  const open = () => openDetail(item);
  card.addEventListener('click', open);
  return card;
}

function applyFilters() {
  const filtered = allItems.filter(
    (item) => matchesCategoria(item, state.categoria) && matchesQuery(item, state.query)
  );

  updateChips();

  const estado = document.getElementById('estado-filtros');
  const count = document.getElementById('resultado-count');
  const vacio = document.getElementById('sin-resultados');
  const filtersActive = state.query.trim() !== '' || state.categoria !== 'Todos';

  if (estado) estado.hidden = !filtersActive;
  if (count) {
    count.textContent = filtered.length + ' de ' + allItems.length + ' obras';
  }
  if (vacio) vacio.hidden = filtered.length !== 0;

  renderGrid(filtered);
}

function clearFilters() {
  state.query = '';
  state.categoria = 'Todos';
  const buscador = document.getElementById('buscador');
  if (buscador) buscador.value = '';
  applyFilters();
}

const buscador = document.getElementById('buscador');
if (buscador) {
  buscador.addEventListener('input', () => {
    state.query = buscador.value;
    applyFilters();
  });
}

const limpiarBtn = document.getElementById('limpiar-filtros');
if (limpiarBtn) {
  limpiarBtn.addEventListener('click', clearFilters);
}

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxAuthor = document.getElementById('lightbox-author');
const lightboxDesc = document.getElementById('lightbox-desc');
const lightboxAudio = document.getElementById('lightbox-audio');

/* ---------- Reproductor de audio ---------- */

const playerState = { audio: null, els: null };

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '—:—';
  sec = Math.floor(sec);
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return m + ':' + s;
}

function teardownPlayer() {
  if (playerState.audio) {
    playerState.audio.pause();
    playerState.audio.removeAttribute('src');
    playerState.audio.load();
    playerState.audio = null;
  }
  playerState.els = null;
}

function buildPlayer(src) {
  const box = document.createElement('div');
  box.className = 'detail-player';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'player-play';
  playBtn.setAttribute('aria-label', 'Reproducir');
  playBtn.textContent = '▶';

  const body = document.createElement('div');
  body.className = 'player-body';

  const bar = document.createElement('div');
  bar.className = 'player-bar';
  bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', 'Progreso de la obra');

  const fill = document.createElement('div');
  fill.className = 'player-bar-fill';
  bar.appendChild(fill);

  const times = document.createElement('div');
  times.className = 'player-times';

  const cur = document.createElement('span');
  cur.className = 'player-time-current';
  cur.textContent = '0:00';

  const dur = document.createElement('span');
  dur.className = 'player-time-total';
  dur.textContent = '—:—';

  times.appendChild(cur);
  times.appendChild(dur);

  body.appendChild(bar);
  body.appendChild(times);

  const volBtn = document.createElement('button');
  volBtn.type = 'button';
  volBtn.className = 'player-vol';
  volBtn.setAttribute('aria-label', 'Silenciar');
  volBtn.setAttribute('aria-hidden', 'false');
  volBtn.textContent = '♪';

  box.appendChild(playBtn);
  box.appendChild(body);
  box.appendChild(volBtn);

  const audio = document.createElement('audio');
  audio.preload = 'none';
  audio.src = src;

  playerState.audio = audio;
  playerState.els = { box, playBtn, bar, fill, cur, dur, volBtn };

  const setPlaying = () => {
    playBtn.textContent = '❚❚';
    playBtn.setAttribute('aria-label', 'Pausar');
  };
  const setPaused = () => {
    playBtn.textContent = '▶';
    playBtn.setAttribute('aria-label', 'Reproducir');
  };

  audio.addEventListener('loadedmetadata', () => {
    dur.textContent = fmtTime(audio.duration);
  });
  audio.addEventListener('timeupdate', () => {
    cur.textContent = fmtTime(audio.currentTime);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      fill.style.width = (audio.currentTime / audio.duration) * 100 + '%';
    }
  });
  audio.addEventListener('playing', () => {
    box.classList.remove('is-loading');
    setPlaying();
  });
  audio.addEventListener('pause', setPaused);
  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    fill.style.width = '0%';
    cur.textContent = '0:00';
    setPaused();
  });
  audio.addEventListener('waiting', () => box.classList.add('is-loading'));
  audio.addEventListener('error', () => box.classList.remove('is-loading'));

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      box.classList.add('is-loading');
      audio.play().catch(() => box.classList.remove('is-loading'));
    } else {
      audio.pause();
      setPaused();
    }
  });

  const seek = (clientX) => {
    const rect = bar.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (Number.isFinite(audio.duration)) {
      audio.currentTime = ratio * audio.duration;
      fill.style.width = ratio * 100 + '%';
      cur.textContent = fmtTime(audio.currentTime);
    }
  };

  let dragging = false;
  bar.addEventListener('pointerdown', (e) => {
    dragging = true;
    bar.setPointerCapture(e.pointerId);
    seek(e.clientX);
  });
  bar.addEventListener('pointermove', (e) => {
    if (dragging) seek(e.clientX);
  });
  bar.addEventListener('pointerup', () => {
    dragging = false;
  });
  bar.addEventListener('pointercancel', () => {
    dragging = false;
  });

  volBtn.addEventListener('click', () => {
    audio.muted = !audio.muted;
    volBtn.classList.toggle('is-muted', audio.muted);
    volBtn.setAttribute('aria-label', audio.muted ? 'Activar sonido' : 'Silenciar');
  });

  return box;
}

function openDetail(item) {
  const title = formatTitle(item.titulo);

  lightboxImg.src = item.imagen;
  lightboxImg.alt = title;
  lightboxTitle.textContent = title;

  const author = (item.autor || '').trim();
  lightboxAuthor.textContent = author;
  lightboxAuthor.hidden = !author;

  lightboxDesc.textContent = item.descripcion || '';

  teardownPlayer();
  lightboxAudio.textContent = '';
  if (item.audio) {
    lightboxAudio.appendChild(buildPlayer(item.audio));
    lightboxAudio.hidden = false;
  } else {
    lightboxAudio.hidden = true;
  }

  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  teardownPlayer();
  lightbox.hidden = true;
  lightboxImg.src = '';
  lightboxAudio.textContent = '';
  document.body.style.overflow = '';
}

document.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});

/* ---------- Secciones temáticas ---------- */

function worksForTitle(title) {
  return byTitle.get(normalizeText(title)) || [];
}

function renderTemaCard(item) {
  const card = document.createElement('article');
  card.className = 'tema-card';

  const name = document.createElement('h4');
  name.className = 'tema-card-name';
  name.textContent = item.nombre || '';
  card.appendChild(name);

  if (item.etiqueta) {
    const label = document.createElement('p');
    label.className = 'tema-card-label';
    label.textContent = item.etiqueta;
    card.appendChild(label);
  }

  if (item.meta) {
    const meta = document.createElement('p');
    meta.className = 'tema-card-meta';
    meta.textContent = item.meta;
    card.appendChild(meta);
  }

  const text = document.createElement('p');
  text.className = 'tema-card-text';
  text.textContent = item.texto || '';
  card.appendChild(text);

  const obras = [];
  for (const title of item.obras || []) {
    for (const work of worksForTitle(title)) obras.push(work);
  }

  if (obras.length) {
    const box = document.createElement('div');
    box.className = 'tema-obras';

    const label = document.createElement('span');
    label.className = 'tema-obras-label';
    label.textContent = 'Obras del archivo';
    box.appendChild(label);

    for (const work of obras) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tema-obra';
      btn.textContent = work.titulo + (work.autor ? ' · ' + work.autor : '');
      btn.addEventListener('click', () => openDetail(work));
      box.appendChild(btn);
    }

    card.appendChild(box);
  }

  return card;
}

function renderSecciones(data) {
  const intro = document.getElementById('secciones-intro');
  if (intro) intro.textContent = data.intro || '';

  const nav = document.getElementById('secciones-nav');
  const app = document.getElementById('secciones-app');
  if (!nav || !app) return;

  nav.textContent = '';
  app.textContent = '';

  for (const sec of data.secciones || []) {
    const anchor = document.createElement('a');
    anchor.className = 'secciones-pill';
    anchor.href = '#tema-' + sec.id;
    anchor.textContent = sec.titulo;
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById('tema-' + sec.id);
      if (target) {
        history.replaceState(null, '', '#tema-' + sec.id);
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    nav.appendChild(anchor);

    const article = document.createElement('section');
    article.className = 'tema';
    article.id = 'tema-' + sec.id;

    const head = document.createElement('div');
    head.className = 'tema-head';

    const title = document.createElement('h3');
    title.className = 'tema-title';
    title.textContent = sec.titulo;
    head.appendChild(title);

    if (sec.subtitulo) {
      const sub = document.createElement('p');
      sub.className = 'tema-subtitle';
      sub.textContent = sec.subtitulo;
      head.appendChild(sub);
    }

    if (sec.intro) {
      const p = document.createElement('p');
      p.className = 'tema-intro';
      p.textContent = sec.intro;
      head.appendChild(p);
    }

    article.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'tema-grid';
    for (const item of sec.items || []) grid.appendChild(renderTemaCard(item));
    article.appendChild(grid);

    app.appendChild(article);
  }
}

/* ---------- Cambio de vista ---------- */

const VISTAS = ['catalogo', 'secciones', 'jockey'];
const vistaState = { actual: null, pendienteTema: null };

function setTexto(id, valor) {
  const el = document.getElementById(id);
  if (el) el.textContent = String(valor);
}

function vistaValida(vista) {
  if (!VISTAS.includes(vista)) return 'secciones';
  if (vista === 'jockey' && !ESPECIAL_JOCKEY.activo) return 'secciones';
  return vista;
}

function panelVista(vista) {
  return document.querySelector('[data-vista-panel="' + vista + '"]');
}

function headerOffset() {
  const header = document.querySelector('.site-header');
  return header ? header.getBoundingClientRect().height + 10 : 10;
}

function scrollAElemento(el, suave) {
  if (!el) return;
  const top = window.scrollY + el.getBoundingClientRect().top - headerOffset();
  window.scrollTo({ top: Math.max(0, top), behavior: suave ? 'smooth' : 'auto' });
}

function actualizarControles(vista) {
  for (const panel of document.querySelectorAll('[data-vista-panel]')) {
    panel.hidden = panel.getAttribute('data-vista-panel') !== vista;
  }

  for (const tab of document.querySelectorAll('.vista-tab')) {
    const activo = tab.getAttribute('data-vista') === vista;
    tab.classList.toggle('is-active', activo);
    tab.setAttribute('aria-selected', activo ? 'true' : 'false');
    tab.tabIndex = activo ? 0 : -1;
  }

  for (const link of document.querySelectorAll('[data-vista-link]')) {
    const activo = link.getAttribute('data-vista-link') === vista;
    link.classList.toggle('is-active', activo);
    if (activo) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function activarVista(vista, opciones = {}) {
  vista = vistaValida(vista);
  const { scroll = true, hash = true, target = null, suave = false } = opciones;

  actualizarControles(vista);
  vistaState.actual = vista;

  if (hash) {
    const nuevo = target ? '#' + target : '#' + vista;
    if (location.hash !== nuevo) history.replaceState(null, '', nuevo);
  }

  if (!scroll) return;

  if (target) {
    const el = document.getElementById(target);
    if (el) {
      scrollAElemento(el, suave);
      return;
    }
  }

  const barra = document.querySelector('.vista-switch');
  if (barra) scrollAElemento(barra, suave);
  else scrollAElemento(panelVista(vista), suave);
}

function aplicarHash(desdeCarga) {
  const raw = location.hash.replace('#', '');

  if (!raw) {
    activarVista('secciones', { scroll: !desdeCarga, hash: false });
    return;
  }

  if (raw === 'jockey' || raw === 'secciones' || raw === 'catalogo') {
    activarVista(raw, { scroll: !desdeCarga, hash: false });
    return;
  }

  if (raw.startsWith('tema-')) {
    activarVista('secciones', { scroll: false, hash: false });
    const el = document.getElementById(raw);
    if (el) scrollAElemento(el, false);
    else vistaState.pendienteTema = raw;
    return;
  }

  if (raw === 'acerca' || raw === 'inicio') return;
}

function initVistas() {
  if (!ESPECIAL_JOCKEY.activo) {
    document.querySelectorAll('[data-especial-jockey]').forEach((el) => {
      el.hidden = true;
    });
  }

  const raw = location.hash.replace('#', '');
  let vista = 'secciones';
  if (raw === 'jockey') vista = 'jockey';
  else if (raw === 'catalogo') vista = 'catalogo';
  else if (raw.startsWith('tema-')) vista = 'secciones';

  activarVista(vista, { scroll: false, hash: false });

  if (raw.startsWith('tema-')) vistaState.pendienteTema = raw;

  if (raw === 'secciones' || raw === 'jockey') {
    requestAnimationFrame(() => {
      const barra = document.querySelector('.vista-switch');
      if (barra) scrollAElemento(barra, false);
    });
  }

  for (const tab of document.querySelectorAll('.vista-tab')) {
    tab.addEventListener('click', () => {
      if (tab.hasAttribute('data-especial-jockey') && !ESPECIAL_JOCKEY.activo) return;
      activarVista(tab.getAttribute('data-vista'), { scroll: true, hash: true });
    });
  }

  for (const link of document.querySelectorAll('[data-vista-link]')) {
    link.addEventListener('click', (event) => {
      if (link.hasAttribute('data-especial-jockey') && !ESPECIAL_JOCKEY.activo) return;
      event.preventDefault();
      activarVista(link.getAttribute('data-vista-link'), { scroll: true, hash: true });
    });
  }

  const tablist = document.querySelector('.vista-switch');
  if (tablist) {
    tablist.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const tabs = Array.from(tablist.querySelectorAll('.vista-tab:not([hidden])'));
      const actual = tabs.indexOf(document.activeElement);
      if (actual < 0) return;
      event.preventDefault();
      const paso = event.key === 'ArrowRight' ? 1 : -1;
      const siguiente = tabs[(actual + paso + tabs.length) % tabs.length];
      siguiente.focus();
      siguiente.click();
    });
  }

  window.addEventListener('hashchange', () => aplicarHash(false));
}

/* ---------- Especial Día del Jockey ---------- */

const JOCKEY_AUDIOS = [
  'Leguisamo Solo!',
  'Mereces un Monumento',
  'Salvame, Legui',
  'Gran Muñeca',
  'Viejo Pillo',
  'Acosta en Punta'
];

function renderCountdown() {
  const el = document.getElementById('jockey-countdown');
  if (!el) return;

  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  let objetivo = new Date(ahora.getFullYear(), 11, 15);
  if (hoy > objetivo) objetivo = new Date(ahora.getFullYear() + 1, 11, 15);

  const dias = Math.round((objetivo - hoy) / 86400000);
  if (dias === 0) el.textContent = 'Hoy';
  else if (dias === 1) el.textContent = 'Falta 1 día';
  else el.textContent = 'Faltan ' + dias + ' días';
}

function renderJockeyDestacada() {
  const box = document.getElementById('jockey-destacada');
  if (!box) return;
  box.textContent = '';

  const works = byTitle.get(normalizeText('Leguisamo Solo!')) || [];
  const work = works.find((item) => item.audio) || works[0];
  if (!work) return;

  const img = document.createElement('img');
  img.src = work.imagen;
  img.alt = 'Portada de ' + work.titulo;
  img.loading = 'lazy';

  const body = document.createElement('div');

  const eyebrow = document.createElement('p');
  eyebrow.className = 'jockey-destacada-eyebrow';
  eyebrow.textContent = 'Obra destacada';

  const title = document.createElement('h3');
  title.textContent = work.titulo;

  const autor = document.createElement('p');
  autor.className = 'jockey-destacada-autor';
  autor.textContent = work.autor || '';

  const texto = document.createElement('p');
  texto.textContent =
    '"Leguisamo Solo!" (1925), de Modesto Papavero, es uno de los tangos más famosos dedicados a un jockey. Carlos Gardel lo popularizó y lo convirtió en el retrato sonoro de Irineo Leguisamo, el Pulpo, el jockey más importante del Río de la Plata.';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'jockey-destacada-btn';
  btn.textContent = 'Escuchar y ver ficha';
  btn.addEventListener('click', () => openDetail(work));

  body.append(eyebrow, title);
  if (work.autor) body.appendChild(autor);
  body.append(texto, btn);
  box.append(img, body);
}

function renderJockeyAudios() {
  const box = document.getElementById('jockey-audios');
  if (!box) return;
  box.textContent = '';

  const vistos = new Set();
  for (const titulo of JOCKEY_AUDIOS) {
    const works = byTitle.get(normalizeText(titulo)) || [];
    const work = works.find((item) => item.audio);
    if (!work || vistos.has(work.titulo)) continue;
    vistos.add(work.titulo);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'jockey-audio-card';
    card.setAttribute('aria-label', 'Escuchar ' + work.titulo);

    const thumb = document.createElement('img');
    thumb.className = 'jockey-audio-thumb';
    thumb.src = thumbSrc(work);
    thumb.alt = '';
    thumb.loading = 'lazy';

    const meta = document.createElement('span');
    meta.className = 'jockey-audio-meta';

    const title = document.createElement('span');
    title.className = 'jockey-audio-title';
    title.textContent = work.titulo;

    const author = document.createElement('span');
    author.className = 'jockey-audio-author';
    author.textContent = work.autor || '';

    meta.append(title, author);

    const play = document.createElement('span');
    play.className = 'jockey-audio-play';
    play.setAttribute('aria-hidden', 'true');
    play.textContent = '▶';

    card.append(thumb, meta, play);
    card.addEventListener('click', () => openDetail(work));
    box.appendChild(card);
  }

  if (!box.children.length) {
    const vacio = document.createElement('p');
    vacio.textContent = 'No hay grabaciones disponibles.';
    box.appendChild(vacio);
  }
}

function renderJockeyGrid(data) {
  const grid = document.getElementById('jockey-jockeys-grid');
  if (!grid) return;
  grid.textContent = '';

  const seccion = (data.secciones || []).find((sec) => sec.id === 'jockeys');
  if (!seccion) return;

  for (const item of seccion.items || []) {
    const card = renderTemaCard(item);
    card.classList.add('jockey-card');
    grid.appendChild(card);
  }
}

function renderJockeyEspecial(data) {
  renderCountdown();
  renderJockeyDestacada();
  renderJockeyAudios();
  renderJockeyGrid(data);

  const btn = document.getElementById('jockey-ver-seccion');
  if (btn) {
    btn.onclick = () => {
      activarVista('secciones', { scroll: false, hash: false });
      history.replaceState(null, '', '#tema-jockeys');
      const target = document.getElementById('tema-jockeys');
      if (target) scrollAElemento(target, true);
    };
  }
}

async function loadData() {
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    allItems = await res.json();

    byTitle = new Map();
    for (const item of allItems) {
      const key = normalizeText(item.titulo);
      if (!byTitle.has(key)) byTitle.set(key, []);
      byTitle.get(key).push(item);
    }

    const aboutCount = document.getElementById('about-count');
    if (aboutCount) aboutCount.textContent = String(allItems.length);
    setTexto('vista-count-catalogo', allItems.length);

    buildChips();
    applyFilters();
  } catch (err) {
    const grid = document.getElementById('catalogo-grid');
    if (grid) {
      grid.textContent = 'No se pudo cargar el catálogo.';
      grid.classList.add('grid-error');
    }
    console.error('No se pudieron cargar los datos:', err);
  }

  try {
    const res = await fetch(SECCIONES_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    seccionesData = await res.json();

    renderSecciones(seccionesData);

    const totalSecciones = (seccionesData.secciones || []).reduce(
      (total, sec) => total + (sec.items || []).length,
      0
    );
    setTexto('vista-count-secciones', totalSecciones);

    renderJockeyEspecial(seccionesData);

    if (vistaState.pendienteTema) {
      const objetivo = vistaState.pendienteTema;
      vistaState.pendienteTema = null;
      const el = document.getElementById(objetivo);
      if (el) {
        activarVista('secciones', { scroll: false, hash: false });
        requestAnimationFrame(() => scrollAElemento(el, false));
      }
    }
  } catch (err) {
    console.error('No se pudieron cargar las secciones:', err);
  }
}

initVistas();
loadData();
