'use strict';

const DATA_URL = '/partituras.json';
const SECCIONES_URL = '/secciones.json';
const COLECCIONES_URL = '/colecciones.json';

const TEMAS = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Caballos', label: 'Caballos' },
  { id: 'Jockeys y personajes', label: 'Jockeys y personajes' },
  { id: 'Studs e instituciones', label: 'Studs e instituciones' },
  { id: 'Carreras y apuestas', label: 'Carreras y apuestas' }
];

const COLECCIONES_FALLBACK = [
  {
    id: 'partituras',
    nombre: 'Partituras',
    estado: 'disponible',
    destacada: true,
    orden: 1,
    imagen: 'imagenes/leguisamo-solo.jpg',
    bajada: 'Tangos, milongas y valses dedicados a caballos, jockeys, studs y carreras.'
  },
  {
    id: 'teatro',
    nombre: 'Teatro',
    estado: 'proximamente',
    orden: 2,
    bajada: 'Obras y sainetes que llevaron el turf a escena.'
  },
  {
    id: 'comics',
    nombre: 'Cómics',
    estado: 'proximamente',
    orden: 3,
    bajada: 'Historietas y viñetas del mundo del hipódromo.'
  }
];

let allItems = [];
let byTitle = new Map();
let seccionesData = null;
let coleccionesData = null;
const state = { tema: 'Todos', audio: false };
const CATALOGO_PAGINA = 24;
const PORTADA_PAGINA = 12;
let catalogoLimite = CATALOGO_PAGINA;
let portadaLimite = PORTADA_PAGINA;

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizarItem(item) {
  const categorias = Array.isArray(item.categorias) ? item.categorias : [];
  const temas = categorias.filter(
    (cat) => cat !== 'Con audio' && cat !== 'Sin clasificar'
  );
  return {
    ...item,
    coleccion: item.coleccion || 'partituras',
    tipo: item.tipo || 'partitura',
    temas
  };
}


function formatTitle(title) {
  return String(title || '').trim();
}

function matchesTema(item, tema) {
  if (tema === 'Todos') return true;
  return Array.isArray(item.temas) && item.temas.includes(tema);
}

function matchesQuery(item, query) {
  const q = normalizeText(query).trim();
  if (!q) return true;
  const haystack = normalizeText(
    (item.titulo || '') + ' ' + (item.autor || '') + ' ' + (item.descripcion || '')
  );
  return haystack.includes(q);
}

function countFor(tema) {
  if (tema === 'Todos') return allItems.length;
  return allItems.filter((item) => matchesTema(item, tema)).length;
}

function countConAudio() {
  return allItems.filter((item) => !!item.audio).length;
}

function buildChips() {
  const chipsBox = document.getElementById('chips');
  if (!chipsBox) return;

  chipsBox.textContent = '';
  for (const tema of TEMAS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.tema = tema.id;

    const label = document.createElement('span');
    label.textContent = tema.label;
    chip.appendChild(label);

    const count = document.createElement('span');
    count.className = 'chip-count';
    count.textContent = String(countFor(tema.id));
    chip.appendChild(count);

    chip.addEventListener('click', () => {
      state.tema = state.tema === tema.id ? 'Todos' : tema.id;
      catalogoLimite = CATALOGO_PAGINA;
      applyFilters();
    });

    chipsBox.appendChild(chip);
  }
}

function buildFacetas() {
  const box = document.getElementById('facetas');
  if (!box) return;

  box.textContent = '';
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip chip-facet';
  chip.dataset.faceta = 'audio';

  const icono = document.createElement('span');
  icono.className = 'chip-icono';
  icono.setAttribute('aria-hidden', 'true');
  icono.textContent = '♪';
  chip.appendChild(icono);

  const label = document.createElement('span');
  label.textContent = 'Con audio';
  chip.appendChild(label);

  const count = document.createElement('span');
  count.className = 'chip-count';
  count.textContent = String(countConAudio());
  chip.appendChild(count);

  chip.addEventListener('click', () => {
    state.audio = !state.audio;
    catalogoLimite = CATALOGO_PAGINA;
    applyFilters();
  });

  box.appendChild(chip);
}

function updateChips() {
  const chipsBox = document.getElementById('chips');
  if (chipsBox) {
    for (const chip of chipsBox.querySelectorAll('.chip')) {
      chip.classList.toggle('active', chip.dataset.tema === state.tema);
    }
  }

  const facetas = document.getElementById('facetas');
  if (facetas) {
    for (const chip of facetas.querySelectorAll('.chip')) {
      const activo = chip.dataset.faceta === 'audio' && state.audio;
      chip.classList.toggle('active', activo);
      chip.setAttribute('aria-pressed', activo ? 'true' : 'false');
    }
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

function renderGrid(items, containerId = 'catalogo-grid') {
  const grid = document.getElementById(containerId);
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
    (item) => matchesTema(item, state.tema) && (!state.audio || !!item.audio)
  );
  const visibles = filtered.slice(0, catalogoLimite);

  updateChips();

  const estado = document.getElementById('estado-filtros');
  const count = document.getElementById('resultado-count');
  const vacio = document.getElementById('sin-resultados');
  const filtersActive = state.tema !== 'Todos' || state.audio;

  if (estado) estado.hidden = !filtersActive;
  if (count) {
    count.textContent = visibles.length + ' de ' + filtered.length + ' partituras';
  }
  if (vacio) vacio.hidden = filtered.length !== 0;

  renderGrid(visibles);
  actualizarCargarMas(filtered.length, visibles.length);
}

function actualizarCargarMas(total, mostrados) {
  const btn = document.getElementById('cargar-mas');
  if (!btn) return;
  if (mostrados < total) {
    btn.hidden = false;
    btn.textContent =
      'Cargar más partituras (' + (total - mostrados) + ' restantes)';
  } else {
    btn.hidden = true;
  }
}

function clearFilters() {
  state.tema = 'Todos';
  state.audio = false;
  catalogoLimite = CATALOGO_PAGINA;
  applyFilters();
}

const limpiarBtn = document.getElementById('limpiar-filtros');
if (limpiarBtn) {
  limpiarBtn.addEventListener('click', clearFilters);
}

const cargarMasBtn = document.getElementById('cargar-mas');
if (cargarMasBtn) {
  cargarMasBtn.addEventListener('click', () => {
    catalogoLimite += CATALOGO_PAGINA;
    applyFilters();
  });
}

/* ---------- Búsqueda global ---------- */

const buscadorGlobal = document.getElementById('buscador-global');
const navSearch = document.getElementById('nav-search');
let searchTimer = null;

function buscar(texto) {
  const q = String(texto || '').trim();
  navegar('#/buscar' + (q ? '?q=' + encodeURIComponent(q) : ''));
}

if (navSearch) {
  const navSearchToggle = document.getElementById('nav-search-toggle');

  const setSearchOpen = (open) => {
    navSearch.classList.toggle('is-open', open);
    if (navSearchToggle) {
      navSearchToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (open && buscadorGlobal) {
      requestAnimationFrame(() => buscadorGlobal.focus());
    }
  };

  if (navSearchToggle) {
    navSearchToggle.addEventListener('click', () => {
      setSearchOpen(!navSearch.classList.contains('is-open'));
    });
  }

  if (buscadorGlobal) {
    buscadorGlobal.addEventListener('focus', () => setSearchOpen(true));
  }

  document.addEventListener('click', (event) => {
    if (!navSearch.classList.contains('is-open')) return;
    if (event.target instanceof Node && navSearch.contains(event.target)) return;
    setSearchOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navSearch.classList.contains('is-open')) {
      setSearchOpen(false);
      if (navSearchToggle) navSearchToggle.focus();
    }
  });

  navSearch.addEventListener('submit', (event) => {
    event.preventDefault();
    buscar(buscadorGlobal.value);
  });
}

if (buscadorGlobal) {
  buscadorGlobal.addEventListener('input', () => {
    if (!routeActual || routeActual.vista !== 'buscar') return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = buscadorGlobal.value.trim();
      const hash = '#/buscar' + (q ? '?q=' + encodeURIComponent(q) : '');
      history.replaceState(null, '', hash);
      aplicarRuta({ scroll: false });
    }, 250);
  });
}

function renderBuscar(query) {
  const resumen = document.getElementById('buscar-resumen');
  const vacio = document.getElementById('buscar-vacio');
  const grid = document.getElementById('buscar-grid');
  const q = String(query || '').trim();

  if (!q) {
    if (resumen) resumen.textContent = 'Escribí un título, autor o palabra de la ficha para buscar en todo el archivo.';
    if (vacio) vacio.hidden = true;
    if (grid) grid.textContent = '';
    return;
  }

  const results = allItems.filter((item) => matchesQuery(item, q));
  if (resumen) {
    resumen.textContent =
      results.length + (results.length === 1 ? ' resultado' : ' resultados') +
      ' para “' + q + '”';
  }
  if (vacio) vacio.hidden = results.length !== 0;
  renderGrid(results, 'buscar-grid');
}

const buscarLimpiar = document.getElementById('buscar-limpiar');
if (buscarLimpiar) {
  buscarLimpiar.addEventListener('click', () => {
    if (buscadorGlobal) buscadorGlobal.value = '';
    navegar('#/buscar');
  });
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

  const rail = document.createElement('div');
  rail.className = 'tema-card-rail';

  const name = document.createElement('h4');
  name.className = 'tema-card-name';
  name.textContent = item.nombre || '';
  rail.appendChild(name);

  if (item.etiqueta) {
    const label = document.createElement('p');
    label.className = 'tema-card-label';
    label.textContent = item.etiqueta;
    rail.appendChild(label);
  }

  if (item.meta) {
    const meta = document.createElement('p');
    meta.className = 'tema-card-meta';
    meta.textContent = item.meta;
    rail.appendChild(meta);
  }

  card.appendChild(rail);

  const body = document.createElement('div');
  body.className = 'tema-card-body';

  const text = document.createElement('p');
  text.className = 'tema-card-text';
  text.textContent = item.texto || '';
  body.appendChild(text);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'tema-card-toggle';
  toggle.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = 'Leer más';
  toggle.addEventListener('click', () => {
    const abierto = card.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    toggle.textContent = abierto ? 'Leer menos' : 'Leer más';
  });
  body.appendChild(toggle);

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

    obras.forEach((work, index) => {
      if (index > 0) {
        const sep = document.createElement('span');
        sep.className = 'tema-obra-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        box.appendChild(sep);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tema-obra';
      btn.textContent = work.titulo + (work.autor ? ' · ' + work.autor : '');
      btn.addEventListener('click', () => openDetail(work));
      box.appendChild(btn);
    });

    body.appendChild(box);
  }

  card.appendChild(body);
  return card;
}

function actualizarTogglesTema() {
  for (const card of document.querySelectorAll('.tema-card')) {
    if (card.classList.contains('is-open')) continue;
    const text = card.querySelector('.tema-card-text');
    const toggle = card.querySelector('.tema-card-toggle');
    if (!text || !toggle) continue;

    if (!text.clientHeight) {
      toggle.hidden = true;
      continue;
    }

    const clampedHeight = text.clientHeight;
    text.style.display = 'block';
    text.style.webkitLineClamp = 'unset';
    const fullHeight = text.scrollHeight;
    text.style.display = '';
    text.style.webkitLineClamp = '';
    toggle.hidden = fullHeight - clampedHeight <= 1;
  }
}

let resizeTemaTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTemaTimer);
  resizeTemaTimer = setTimeout(() => {
    if (routeActual && routeActual.vista === 'temas') actualizarTogglesTema();
  }, 150);
});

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
    anchor.href = '#/tema/' + sec.id;
    anchor.setAttribute('data-route-link', '');
    anchor.textContent = sec.titulo;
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

/* ---------- Router y vistas ---------- */

let routeActual = null;

function headerOffset() {
  const header = document.querySelector('.site-header');
  return header ? header.getBoundingClientRect().height + 10 : 10;
}

function scrollAElemento(el, suave) {
  if (!el) return;
  const top = window.scrollY + el.getBoundingClientRect().top - headerOffset();
  window.scrollTo({ top: Math.max(0, top), behavior: suave ? 'smooth' : 'auto' });
}

function parseRoute() {
  let raw = location.hash.replace(/^#/, '');
  raw = raw.replace(/^\//, '');
  const [pathPart, queryPart] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');
  const first = segments[0] || '';
  const second = segments[1] || '';

  if (!first || first === 'inicio') return { vista: 'inicio', panel: 'inicio' };

  if (first === 'colecciones') return { vista: 'colecciones', panel: 'colecciones' };

  if (first === 'coleccion') {
    const panel = 'coleccion-' + (second || 'partituras');
    const existe = document.querySelector('[data-route-panel="' + panel + '"]');
    return existe
      ? { vista: 'colecciones', panel }
      : { vista: 'colecciones', panel: 'colecciones' };
  }

  if (first === 'temas') return { vista: 'temas', panel: 'temas' };

  if (first === 'tema') {
    return { vista: 'temas', panel: 'temas', tema: second ? 'tema-' + second : null };
  }

  if (first === 'especiales') return { vista: 'especiales', panel: 'especiales' };
  if (first === 'especial') return { vista: 'especiales', panel: 'especiales' };

  if (first === 'buscar') {
    return { vista: 'buscar', panel: 'buscar', query: params.get('q') || '' };
  }

  if (first === 'acerca') return { vista: 'acerca', panel: 'acerca' };

  // Compatibilidad con enlaces antiguos
  if (first === 'catalogo') return { vista: 'colecciones', panel: 'coleccion-partituras' };
  if (first === 'secciones') return { vista: 'temas', panel: 'temas' };
  if (first === 'jockey') return { vista: 'especiales', panel: 'especiales' };
  if (first.startsWith('tema-')) return { vista: 'temas', panel: 'temas', tema: first };

  return { vista: 'inicio', panel: 'inicio' };
}

function panelRuta(route) {
  return document.querySelector('[data-route-panel="' + route.panel + '"]');
}

function actualizarNav(route) {
  const activa = route.vista;
  for (const link of document.querySelectorAll('[data-nav]')) {
    const activo = link.getAttribute('data-nav') === activa;
    link.classList.toggle('is-active', activo);
    if (activo) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function sincronizarBuscador(query) {
  if (!buscadorGlobal) return;
  if (document.activeElement === buscadorGlobal) return;
  buscadorGlobal.value = query || '';
}

function aplicarRuta(opciones = {}) {
  const { scroll = true } = opciones;
  const route = parseRoute();
  routeActual = route;

  for (const panel of document.querySelectorAll('[data-route-panel]')) {
    panel.hidden = panel.getAttribute('data-route-panel') !== route.panel;
  }

  if (route.panel === 'temas' || route.panel === 'especiales') {
    actualizarTogglesTema();
  }

  if (route.vista === 'buscar') {
    renderBuscar(route.query);
    sincronizarBuscador(route.query);
  }

  actualizarNav(route);

  if (!scroll) return;

  if (route.tema) {
    const target = document.getElementById(route.tema);
    if (target) {
      scrollAElemento(target, false);
      return;
    }
  }

  const panel = panelRuta(route);
  if (panel) scrollAElemento(panel, false);
}

function navegar(hash, opciones = {}) {
  const { replace = false, scroll = true } = opciones;
  const destino = hash.charAt(0) === '#' ? hash : '#' + hash;
  if (location.hash !== destino) {
    if (replace) history.replaceState(null, '', destino);
    else history.pushState(null, '', destino);
  }
  aplicarRuta({ scroll });
}

function initHeroSlides() {
  const imgs = Array.from(document.querySelectorAll('.hero-bg-img'));
  if (imgs.length < 2) return;

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce && reduce.matches) return;

  let actual = imgs.findIndex((img) => img.classList.contains('is-active'));
  if (actual < 0) actual = 0;
  let timer = null;

  const avanzar = () => {
    imgs[actual].classList.remove('is-active');
    actual = (actual + 1) % imgs.length;
    imgs[actual].classList.add('is-active');
  };

  const iniciar = () => {
    if (timer) return;
    timer = window.setInterval(avanzar, 6000);
  };

  const detener = () => {
    if (timer) window.clearInterval(timer);
    timer = null;
  };

  iniciar();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) detener();
    else iniciar();
  });
}

function initRouter() {
  const raw = location.hash.replace(/^#/, '').replace(/^\//, '');
  if (!raw) history.replaceState(null, '', '#/inicio');

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-route-link]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    event.preventDefault();
    navegar(href);
  });

  window.addEventListener('popstate', () => aplicarRuta({ scroll: true }));
  window.addEventListener('hashchange', () => aplicarRuta({ scroll: true }));

  renderColecciones();
  aplicarRuta({ scroll: false });
}

/* ---------- Colecciones ---------- */

function getColecciones() {
  if (coleccionesData && coleccionesData.length) return coleccionesData;
  return COLECCIONES_FALLBACK;
}

function renderColeccionCard(col) {
  const disponible = col.estado === 'disponible';
  const destacada = !!col.destacada;
  const el = document.createElement(disponible ? 'a' : 'div');
  el.className =
    'coleccion-card' +
    (destacada ? ' is-destacada' : '') +
    (disponible ? '' : ' is-proximamente');

  if (disponible) {
    el.href = '#/coleccion/' + col.id;
    el.setAttribute('data-route-link', '');
  }

  const media = document.createElement('div');
  media.className = 'coleccion-card-media';

  if (col.imagen) {
    const img = document.createElement('img');
    img.src = col.imagen;
    img.alt = '';
    img.loading = 'lazy';
    media.appendChild(img);
  } else {
    media.classList.add('is-empty');
    const span = document.createElement('span');
    span.textContent = col.nombre || '';
    media.appendChild(span);
  }

  if (!disponible) {
    const badge = document.createElement('span');
    badge.className = 'coleccion-card-badge';
    badge.textContent = 'Próximamente';
    media.appendChild(badge);
  }

  const body = document.createElement('div');
  body.className = 'coleccion-card-body';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'coleccion-card-eyebrow';
  eyebrow.textContent = destacada ? 'Colección principal' : 'Colección';

  const title = document.createElement('h3');
  title.className = 'coleccion-card-title';
  title.textContent = col.nombre || '';

  body.appendChild(eyebrow);
  body.appendChild(title);

  if (col.bajada) {
    const desc = document.createElement('p');
    desc.className = 'coleccion-card-desc';
    desc.textContent = col.bajada;
    body.appendChild(desc);
  }

  const meta = document.createElement('span');
  meta.className = 'coleccion-card-meta';
  if (disponible) {
    const total = col.id === 'partituras' ? allItems.length : 0;
    meta.textContent = total + (total === 1 ? ' obra' : ' obras');
  } else {
    meta.textContent = 'En preparación';
  }
  body.appendChild(meta);

  el.appendChild(media);
  el.appendChild(body);
  return el;
}

function renderColecciones() {
  const cols = getColecciones();
  for (const id of ['portada-colecciones', 'colecciones-grid']) {
    const box = document.getElementById(id);
    if (!box) continue;
    box.textContent = '';
    for (const col of cols) box.appendChild(renderColeccionCard(col));
  }
}

function renderPortadaPartituras() {
  const grid = document.getElementById('portada-partituras-grid');
  if (!grid) return;

  const visibles = allItems.slice(0, portadaLimite);
  renderGrid(visibles, 'portada-partituras-grid');

  const btn = document.getElementById('portada-partituras-mas');
  if (!btn) return;
  if (portadaLimite < allItems.length) {
    btn.hidden = false;
    btn.textContent =
      'Ver más partituras (' + (allItems.length - portadaLimite) + ' restantes)';
  } else {
    btn.hidden = true;
  }
}

const portadaMasBtn = document.getElementById('portada-partituras-mas');
if (portadaMasBtn) {
  portadaMasBtn.addEventListener('click', () => {
    portadaLimite += PORTADA_PAGINA;
    renderPortadaPartituras();
  });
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
    btn.onclick = () => navegar('#/tema/jockeys');
  }
}

async function loadData() {
  const [colResult, dataResult, secResult] = await Promise.allSettled([
    fetch(COLECCIONES_URL).then((res) => (res.ok ? res.json() : null)),
    fetch(DATA_URL).then((res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }),
    fetch(SECCIONES_URL).then((res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
  ]);

  if (colResult.status === 'fulfilled' && colResult.value) {
    coleccionesData = (colResult.value.colecciones || [])
      .slice()
      .sort((a, b) => (a.orden || 0) - (b.orden || 0));
  }

  if (dataResult.status === 'fulfilled') {
    allItems = (dataResult.value || []).map(normalizarItem);

    byTitle = new Map();
    for (const item of allItems) {
      const key = normalizeText(item.titulo);
      if (!byTitle.has(key)) byTitle.set(key, []);
      byTitle.get(key).push(item);
    }

    const aboutCount = document.getElementById('about-count');
    if (aboutCount) aboutCount.textContent = String(allItems.length);

    buildChips();
    buildFacetas();
    applyFilters();
    renderPortadaPartituras();
  } else {
    const grid = document.getElementById('catalogo-grid');
    if (grid) {
      grid.textContent = 'No se pudo cargar el catálogo.';
      grid.classList.add('grid-error');
    }
    console.error('No se pudieron cargar los datos:', dataResult.reason);
  }

  renderColecciones();

  if (secResult.status === 'fulfilled') {
    seccionesData = secResult.value;
    renderSecciones(seccionesData);
    renderJockeyEspecial(seccionesData);

    if (
      routeActual &&
      (routeActual.vista === 'temas' || routeActual.vista === 'especiales')
    ) {
      requestAnimationFrame(actualizarTogglesTema);
      if (routeActual.vista === 'temas' && routeActual.tema) {
        const el = document.getElementById(routeActual.tema);
        if (el) requestAnimationFrame(() => scrollAElemento(el, false));
      }
    }
  } else {
    console.error('No se pudieron cargar las secciones:', secResult.reason);
  }
}

initHeroSlides();
initRouter();
loadData();

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    if (
      routeActual &&
      (routeActual.vista === 'temas' || routeActual.vista === 'especiales')
    ) {
      actualizarTogglesTema();
    }
  });
}
