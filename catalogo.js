(() => {
  const catalog = window.ARCA_CATALOG || [];
  const WHATSAPP = '5354638470'; // el mismo de encargar.js
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  const precioDe = item => item.price ? `${item.price} USD` : '';
  // Las disponibles ya están hechas: van directas al WhatsApp de Rocío, con su foto
  function whatsappDe(item) {
    const precio = precioDe(item);
    const mensaje = `Hola Arca, me interesa la pieza disponible «${item.name}»${item.ref ? ` (ref. ${item.ref}${precio ? ', ' + precio : ''})` : ''}. ¿Sigue disponible?\nFoto: ${new URL(item.image, location.href).href}`;
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
  }

  // Una tarjeta del catálogo (en Piezas)
  function tarjeta(item, clase = '') {
    const source = item.source === 'studio' ? 'studio' : (item.source === 'original' ? 'original' : 'cutout');
    const disponible = item.category === 'disponible';
    const precio = precioDe(item);
    let enlace;
    if (disponible) {
      enlace = `<a href="${whatsappDe(item)}" target="_blank" rel="noopener">La quiero ↗︎</a>`;
    } else {
      // A la calculadora le llega la pieza exacta: nombre, referencia, tipo y foto
      const href = `encargar.html?pieza=${encodeURIComponent(item.name)}${item.ref ? '&ref=' + encodeURIComponent(item.ref) : ''}&tipo=${encodeURIComponent(item.category)}&foto=${encodeURIComponent(item.image)}#encargo`;
      enlace = `<a href="${href}" data-pieza="${escapeHtml(item.name)}">Encargar algo así ↗︎</a>`;
    }
    const etiqueta = disponible ? `<span class="etiqueta-disponible">Disponible${precio ? ' · ' + precio : ''}</span>` : '';
    const detalle = disponible ? `Lista para llevar${precio ? ' · ' + precio : ''}` : `${escapeHtml(item.categoryLabel)} · Por encargo`;
    return `<article class="reference-card${clase}" data-source="${source}" data-category="${escapeHtml(item.category)}" data-id="${escapeHtml(item.id)}">
        <div class="reference-image">${etiqueta}<img loading="lazy" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)} de cerámica, pieza ${disponible ? 'disponible' : 'de referencia'} de Arca"></div>
        <div class="reference-info"><small>${detalle}${item.ref ? ' · Ref. ' + escapeHtml(item.ref) : ''}</small><h3>${escapeHtml(item.name)}</h3>${enlace}</div>
      </article>`;
  }

  // Portada: las piezas disponibles, grandes y con la foto de fondo bonito, en un carrusel
  const portada = document.getElementById('disponibles-portada');
  if (portada) {
    const tarjetas = catalog.filter(item => item.category === 'disponible').map(item => {
      const foto = item.portada
        ? `<img src="${item.portada}.webp" srcset="${item.portada}-700.webp 700w, ${item.portada}.webp 1100w" sizes="(max-width: 860px) 80vw, 33vw" loading="lazy" decoding="async"`
        : `<img src="${escapeHtml(item.image)}" loading="lazy" decoding="async"`;
      return `<article class="product-card"><a href="${whatsappDe(item)}" target="_blank" rel="noopener" aria-label="Quiero la pieza ${escapeHtml(item.name)}">
          <div class="product-photo">${foto} alt="${escapeHtml(item.name)}, pieza de cerámica de Arca lista para llevar"><span class="product-tag">Disponible${item.price ? ' · ' + item.price + ' USD' : ''}</span></div>
          <div class="product-info"><div><h3>${escapeHtml(item.name)}</h3><p>Lista para llevar${item.ref ? ' · Ref. ' + escapeHtml(item.ref) : ''}</p></div><span>La quiero ↗︎</span></div>
        </a></article>`;
    }).join('');
    // Rueda sin fin: las piezas van tres veces seguidas (copia, original, copia) y siempre
    // se mira la del medio. Al pasarse por un lado, salta sin que se note a la misma
    // posición del bloque de en medio, así que las flechas (y el dedo) avanzan siempre.
    const copia = tarjetas.replace(/<article class="product-card">/g, '<article class="product-card" aria-hidden="true">').replace(/<a href=/g, '<a tabindex="-1" href=');
    portada.innerHTML = copia + tarjetas + copia;
    const total = portada.children.length / 3;
    const paso = () => { const t = portada.querySelector('.product-card'); return t ? t.offsetWidth + parseFloat(getComputedStyle(portada).columnGap || 0) : 0; };
    const ajustar = () => {
      const bloque = paso() * total;
      if (!bloque) return;
      if (portada.scrollLeft < bloque - 2) portada.scrollLeft += bloque;
      else if (portada.scrollLeft >= bloque * 2 - 2) portada.scrollLeft -= bloque;
    };
    let espera;
    portada.addEventListener('scroll', () => { clearTimeout(espera); espera = setTimeout(ajustar, 140); }, { passive: true });
    // Las flechas van a media altura de la foto (que cambia según la pantalla)
    const caja = portada.parentElement;
    const colocar = () => {
      const foto = portada.querySelector('.product-photo');
      if (foto) caja.style.setProperty('--medio', foto.offsetHeight / 2 + 'px');
      const sitio = portada.scrollLeft % (paso() * total || 1);
      portada.scrollLeft = paso() * total + sitio;
    };
    colocar(); addEventListener('resize', colocar);
    // Flechas (solo ordenador): una pieza cada vez, siempre hacia delante (o hacia atrás)
    document.querySelectorAll('[data-carrusel]').forEach(boton => boton.addEventListener('click', () => {
      ajustar();
      portada.scrollBy({ left: Number(boton.dataset.carrusel) * paso(), behavior: 'smooth' });
    }));
  }

  const grid = document.getElementById('reference-grid');
  const countLabel = document.getElementById('reference-count');
  const search = document.getElementById('catalog-search');
  const filters = [...document.querySelectorAll('[data-catalog-filter]')];
  const moreButton = document.getElementById('catalog-more');
  const emptyMessage = document.getElementById('catalog-empty');
  if (!grid || !countLabel) return;

  const batchSize = 24;
  // piezas.html?ver=disponible abre ya filtrado (lo usa la portada)
  const pedida = new URLSearchParams(location.search).get('ver');
  let activeCategory = filters.some(f => f.dataset.catalogFilter === pedida) ? pedida : 'all';
  let query = '';
  let visibleCount = batchSize;
  let anteriores = 0; // tarjetas que ya estaban antes de «Ver más» (esas no se animan otra vez)
  const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');

  function currentItems() {
    const needle = normalize(query.trim());
    return catalog.filter(item => {
      const categoryMatch = activeCategory === 'all' || item.category === activeCategory;
      const textMatch = !needle || normalize(`${item.name} ${item.categoryLabel} ${item.ref || ''}`).includes(needle);
      return categoryMatch && textMatch;
    });
  }

  function updateFilterCounts() {
    const needle = normalize(query.trim());
    const base = catalog.filter(item => !needle || normalize(`${item.name} ${item.categoryLabel}`).includes(needle));
    filters.forEach(button => {
      const key = button.dataset.catalogFilter;
      const amount = key === 'all' ? base.length : base.filter(item => item.category === key).length;
      const label = button.dataset.label;
      button.textContent = `${label} (${amount})`;
      button.setAttribute('aria-pressed', String(key === activeCategory));
    });
  }

  function render() {
    const matches = currentItems();
    const shown = matches.slice(0, visibleCount);
    // Las tarjetas nuevas (al cargar, filtrar o tocar «Ver más») entran en cascada
    const desde = anteriores; anteriores = 0;
    grid.innerHTML = shown.map((item, i) => tarjeta(item, i >= desde ? ` nueva" style="--i:${Math.min(i - desde, 12)}` : '')).join('');
    countLabel.textContent = matches.length ? `Mostrando ${shown.length} de ${matches.length} piezas` : 'No encontramos piezas con esa búsqueda';
    emptyMessage.style.display = matches.length ? 'none' : 'block';
    moreButton.hidden = shown.length >= matches.length;
    moreButton.textContent = `Ver más piezas (${matches.length - shown.length})`;
    updateFilterCounts();
  }

  filters.forEach(button => button.addEventListener('click', () => {
    activeCategory = button.dataset.catalogFilter;
    visibleCount = batchSize;
    render();
  }));
  search.addEventListener('input', () => { query = search.value; visibleCount = batchSize; render(); });
  moreButton.addEventListener('click', () => { anteriores = visibleCount; visibleCount += batchSize; render(); });
  render();
})();
