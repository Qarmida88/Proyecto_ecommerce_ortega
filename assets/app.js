(() => {
  'use strict';
  const STORAGE = { cart: 'kimita_cart_v1', orders: 'kimita_orders_v1', stock: 'kimita_stock_v1', help: 'kimita_help_v1' };
  const SHIPPING = { 'Hualpén': 2000, 'Talcahuano': 2500, 'Concepción': 2500, 'San Pedro de la Paz': 3500 };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = value => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

  let products = [];
  let recommendations = null;
  let activeCategory = 'todos';
  let searchTerm = '';
  let currentProductId = null;
  let toastTimer;

  const stockMap = () => read(STORAGE.stock, Object.fromEntries(products.map(p => [p.id, p.stock])));
  const cartMap = () => read(STORAGE.cart, {});
  const getStock = id => Number(stockMap()[id] ?? 0);
  const getProduct = id => products.find(p => p.id === id);
  const showToast = message => {
    const toast = $('#toast'); if (!toast) return;
    toast.textContent = message; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };
  const openModal = id => { const el = document.getElementById(id); if (!el) return; el.hidden = false; document.body.classList.add('modal-open'); const focusable = el.querySelector('button,input,select,textarea'); focusable?.focus(); };
  const closeModal = id => { const el = document.getElementById(id); if (el) el.hidden = true; if (id === 'certificateModal') { $('#certificateViewport')?.classList.remove('is-zoomed'); const zoom = $('#certificateZoom'); if (zoom) { zoom.setAttribute('aria-pressed','false'); zoom.textContent = 'Ampliar imagen'; } } if (!$('.modal-backdrop:not([hidden])')) document.body.classList.remove('modal-open'); };
  const itemCount = () => Object.values(cartMap()).reduce((sum, q) => sum + Number(q), 0);
  const cartSubtotal = () => Object.entries(cartMap()).reduce((sum, [id, qty]) => sum + (getProduct(id)?.price || 0) * qty, 0);
  const shippingCost = () => {
    const mode = $('#deliveryMode')?.value || 'pickup';
    if (mode === 'pickup') return 2000;
    return SHIPPING[$('#commune')?.value] ?? 0;
  };

  function renderCount() { $('#cartCount').textContent = itemCount(); }

  function productCard(p) {
    const stock = getStock(p.id);
    return `<article class="product-card">
      <button class="product-image" type="button" data-product="${p.id}" aria-label="Ver detalles de ${safe(p.name)}">
        <img src="${safe(p.image)}" alt="${safe(p.name)}, amigurumi artesanal" loading="lazy">
        <span class="stock-tag ${stock === 0 ? 'out' : ''}">${stock === 0 ? 'Agotado' : `${stock} disponibles`}</span>
      </button>
      <div class="product-info">
        <span class="product-category">${safe(p.categoryLabel)}</span>
        <a href="#catalogo" class="product-title" data-product="${p.id}">${safe(p.name)}</a>
        <div class="product-meta">${p.sizeCm} cm · ${safe(p.material)}</div>
        <div class="product-bottom"><span class="product-price">${money(p.price)}</span><button class="quick-add" data-add="${p.id}" aria-label="Agregar ${safe(p.name)} al carrito" ${stock === 0 ? 'disabled' : ''}>+</button></div>
      </div>
    </article>`;
  }

  function renderCatalog() {
    const filtered = products.filter(p => {
      const matchesCategory = activeCategory === 'todos' || p.category === activeCategory;
      const haystack = `${p.name} ${p.categoryLabel} ${p.material} ${p.description}`.toLowerCase();
      return matchesCategory && haystack.includes(searchTerm.toLowerCase());
    });
    $('#productGrid').innerHTML = filtered.map(productCard).join('');
    $('#catalogCount').textContent = `${filtered.length} ${filtered.length === 1 ? 'creación' : 'creaciones'}`;
    $('#emptyState').hidden = filtered.length !== 0;
    $('#productGrid').hidden = filtered.length === 0;
  }

  function addToCart(id, qty = 1) {
    const p = getProduct(id); if (!p) return;
    const cart = cartMap(); const next = Number(cart[id] || 0) + Number(qty);
    if (next > getStock(id)) { showToast(`Solo quedan ${getStock(id)} unidades disponibles.`); return; }
    cart[id] = next; write(STORAGE.cart, cart); renderCount(); renderCart(); showToast(`${p.name} se agregó a tu bolsa.`);
  }

  function renderCart() {
    const cart = cartMap();
    const entries = Object.entries(cart).filter(([id, qty]) => getProduct(id) && qty > 0);
    if (!entries.length) {
      $('#cartItems').innerHTML = '<div class="empty-state"><span>♡</span><h3>Tu bolsa está vacía</h3><p>Explora la colección y encuentra tu favorito.</p><a class="button button-outline" href="#catalogo" data-close="cartModal">Explorar catálogo</a></div>';
      $('#cartSummary').innerHTML = '';
      $('#checkoutOpen').disabled = true;
      return;
    }
    $('#checkoutOpen').disabled = false;
    $('#cartItems').innerHTML = entries.map(([id, qty]) => {
      const p = getProduct(id); const stock = getStock(id); const quantity = Math.min(qty, stock);
      return `<div class="cart-row"><img src="${safe(p.image)}" alt="${safe(p.name)}"><div><strong>${safe(p.name)}</strong><small>${money(p.price)} · ${stock} disponibles</small><div class="quantity-controls"><button data-quantity="${id}" data-delta="-1" aria-label="Reducir cantidad de ${safe(p.name)}">−</button><span>${quantity}</span><button data-quantity="${id}" data-delta="1" aria-label="Aumentar cantidad de ${safe(p.name)}" ${quantity >= stock ? 'disabled' : ''}>+</button><button class="remove-item" type="button" data-remove="${id}" aria-label="Eliminar ${safe(p.name)} de la bolsa" title="Eliminar producto"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg></button></div></div><span class="cart-line-total">${money(p.price * quantity)}</span></div>`;
    }).join('');
    $('#cartSummary').innerHTML = `<div class="summary-line"><span>Subtotal</span><strong>${money(cartSubtotal())}</strong></div><div class="summary-line"><span>Entrega</span><span>Se calcula en el siguiente paso</span></div>`;
  }

  function renderCheckoutTotals() {
    const subtotal = cartSubtotal(); const delivery = shippingCost();
    const mode = $('#deliveryMode')?.value || 'pickup';
    const commune = $('#commune')?.value;
    let deliveryLabel = mode === 'pickup' ? 'Punto de entrega · Plaza de Armas de Concepción' : (commune ? `Despacho a ${commune}` : 'Selecciona la comuna');
    $('#checkoutTotals').innerHTML = `<div class="summary-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div class="summary-line"><span>${safe(deliveryLabel)}</span><strong>${mode === 'dispatch' && !commune ? 'Pendiente' : money(delivery)}</strong></div><div class="summary-line total"><span>Total de prueba</span><strong>${money(subtotal + delivery)}</strong></div><p class="small-note">Tarifas de despacho simuladas para la evaluación. Preparación: 5 días.</p>`;
  }

  function updateDeliveryFields() {
    const dispatch = $('#deliveryMode').value === 'dispatch';
    $('#dispatchFields').hidden = !dispatch;
    $('#commune').required = dispatch;
    $('#address').required = dispatch;
    renderCheckoutTotals();
  }

  function createOrder(form) {
    const cart = cartMap();
    const entries = Object.entries(cart).filter(([id, qty]) => qty > 0);
    if (!entries.length) { $('#checkoutFeedback').textContent = 'Tu bolsa está vacía. Agrega un producto antes de continuar.'; return; }
    for (const [id, qty] of entries) {
      if (!getProduct(id) || qty > getStock(id)) { $('#checkoutFeedback').textContent = `La disponibilidad de ${getProduct(id)?.name || 'un producto'} cambió. Ajusta las cantidades e inténtalo nuevamente.`; return; }
    }
    const data = new FormData(form);
    const mode = $('#deliveryMode').value;
    const commune = mode === 'dispatch' ? $('#commune').value : 'Concepción';
    const address = mode === 'dispatch' ? $('#address').value.trim() : 'Plaza de Armas de Concepción';
    if (mode === 'dispatch' && (!commune || !address)) { $('#checkoutFeedback').textContent = 'Selecciona una comuna e ingresa una dirección para el despacho.'; return; }
    const subtotal = cartSubtotal(); const delivery = shippingCost();
    const order = {
      code: `KIM-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${Math.random().toString(36).slice(2,6).toUpperCase()}`,
      createdAt: new Date().toISOString(), customer: { name: String(data.get('customerName')).trim() },
      items: entries.map(([id, qty]) => { const p = getProduct(id); return { id, name: p.name, price: p.price, quantity: qty, image: p.image }; }),
      subtotal, delivery, total: subtotal + delivery, deliveryMode: mode, commune, address,
      preparation: '5 días', deliveryEstimate: mode === 'pickup' ? 'Retiro en Plaza de Armas de Concepción, después de 5 días de preparación; horario a coordinar' : '5 días de preparación + 1 a 2 días hábiles estimados de traslado (simulado)',
      status: 'Pedido de prueba registrado', payment: 'Simulación; sin cobro real'
    };
    const orders = read(STORAGE.orders, []); orders.unshift(order); write(STORAGE.orders, orders);
    const stock = stockMap(); entries.forEach(([id, qty]) => { stock[id] = Math.max(0, Number(stock[id]) - qty); }); write(STORAGE.stock, stock);
    write(STORAGE.cart, {}); renderCount(); renderCart(); renderCatalog();
    closeModal('checkoutModal'); renderConfirmation(order); openModal('confirmationModal');
  }

  function renderConfirmation(order) {
    $('#confirmationBody').innerHTML = `<div class="order-receipt"><p><strong>Número de pedido:</strong> ${safe(order.code)}</p><p><strong>Estado:</strong> ${safe(order.status)}</p>${order.items.map(i => `<p>${safe(i.name)} × ${i.quantity} — ${money(i.price * i.quantity)}</p>`).join('')}<hr><p>Subtotal: <strong>${money(order.subtotal)}</strong></p><p>Entrega: <strong>${money(order.delivery)}</strong></p><p>Total: <strong>${money(order.total)}</strong></p><p>Modalidad: ${order.deliveryMode === 'pickup' ? 'Punto de entrega · Plaza de Armas de Concepción' : `Despacho · ${safe(order.commune)}`}</p><p>Plazo: ${safe(order.deliveryEstimate)}</p></div>`;
  }

  function openProduct(id) {
    const p = getProduct(id); if (!p) return; currentProductId = id;
    const params = new URLSearchParams(location.search);
    const sourceCampaign = params.get('utm_campaign') || params.get('campana');
    if (sourceCampaign && !sessionStorage.getItem(`kimita_campaign_product_${sourceCampaign}_${id}`)) {
      const events = read('kimita_campaign_events_v1', []);
      events.push({ event: 'product_view', campaign: sourceCampaign, productId: id, at: new Date().toISOString() });
      write('kimita_campaign_events_v1', events);
      sessionStorage.setItem(`kimita_campaign_product_${sourceCampaign}_${id}`, '1');
    }
    const stock = getStock(id);
    const certificateBlock = p.id === 'KIM-003' ? `<div class="certificate-inclusion"><img src="images/certificado-adopcion-michi.png" alt="Miniatura del certificado de adopción"><div><strong>Incluye certificado de adopción</strong><span>Un recuerdo especial para acompañar a Michi.</span><button class="text-link" type="button" id="showCertificate">Ver certificado ampliado ↗</button></div></div>` : '';
    $('#productModalBody').innerHTML = `<div class="product-detail"><img src="${safe(p.image)}" alt="${safe(p.name)}"><div><p class="eyebrow">${safe(p.categoryLabel)}</p><h2 id="modalProductName">${safe(p.name)}</h2><p class="detail-price">${money(p.price)}</p><p class="detail-description">${safe(p.description)}</p><ul class="detail-list"><li><strong>Tamaño:</strong> ${p.sizeCm} cm aprox.</li><li><strong>Material:</strong> ${safe(p.material)}</li><li><strong>Disponibilidad:</strong> ${stock > 0 ? `${stock} unidades` : 'Agotado'}</li><li><strong>Preparación:</strong> ${p.prepDays} días</li><li><strong>Personalización:</strong> No disponible</li></ul>${certificateBlock}<button class="button button-primary button-full" id="modalAdd" ${stock <= 0 ? 'disabled' : ''}>Agregar a la bolsa</button><p class="small-note">Las fotografías corresponden a productos de Kimita. El tamaño es aproximado.</p></div></div>`;
    openModal('productModal');
  }

  async function init() {
    try {
      const [productResponse, recommendationResponse] = await Promise.all([fetch('data/products.json'), fetch('data/recommendations.json')]);
      if (!productResponse.ok || !recommendationResponse.ok) throw new Error('No fue posible cargar los datos de la tienda.');
      products = await productResponse.json();
      recommendations = await recommendationResponse.json();
      if (!localStorage.getItem(STORAGE.stock)) write(STORAGE.stock, Object.fromEntries(products.map(p => [p.id, p.stock])));
      renderCatalog(); renderCount(); renderCart();
      const params = new URLSearchParams(location.search);
      const campaignName = params.get('utm_campaign') || params.get('campana');
      if (campaignName && !sessionStorage.getItem(`kimita_campaign_landing_${campaignName}`)) {
        const events = read('kimita_campaign_events_v1', []);
        events.push({ event: 'landing', campaign: campaignName, at: new Date().toISOString() });
        write('kimita_campaign_events_v1', events);
        sessionStorage.setItem(`kimita_campaign_landing_${campaignName}`, '1');
      }
      const linkedProduct = params.get('producto');
      if (params.get('campana') === 'elige') setTimeout(() => document.querySelector('#selector')?.scrollIntoView({behavior:'smooth'}), 250);
      if (linkedProduct && getProduct(linkedProduct)) {
        setTimeout(() => { document.querySelector('#catalogo')?.scrollIntoView({behavior:'smooth'}); openProduct(linkedProduct); }, 250);
      }
    } catch (error) {
      $('#productGrid').innerHTML = `<p role="alert">${safe(error.message)}</p>`;
    }
  }

  // Variante A/B: únicamente cambia el color del CTA principal del hero.
  const abVariant = new URLSearchParams(location.search).get('ab');
  if (abVariant?.toUpperCase() === 'B') document.body.classList.add('ab-b');
  document.body.dataset.ab = abVariant?.toUpperCase() === 'B' ? 'B' : 'A';

  $('#menuToggle').addEventListener('click', () => { const open = $('#mainNav').classList.toggle('open'); $('#menuToggle').setAttribute('aria-expanded', String(open)); });
  $$('#mainNav a').forEach(a => a.addEventListener('click', () => { $('#mainNav').classList.remove('open'); $('#menuToggle').setAttribute('aria-expanded','false'); }));
  $('#searchInput').addEventListener('input', e => { searchTerm = e.target.value.trim(); renderCatalog(); });
  $$('.filter-chip').forEach(btn => btn.addEventListener('click', () => { activeCategory = btn.dataset.category; $$('.filter-chip').forEach(b => { const active = b === btn; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); }); renderCatalog(); }));
  $('#clearFilters').addEventListener('click', () => { searchTerm = ''; activeCategory = 'todos'; $('#searchInput').value = ''; $$('.filter-chip').forEach(b => { const active = b.dataset.category === 'todos'; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); }); renderCatalog(); });
  document.addEventListener('click', e => {
    const product = e.target.closest('[data-product]'); if (product) { e.preventDefault(); openProduct(product.dataset.product); return; }
    const add = e.target.closest('[data-add]'); if (add) { addToCart(add.dataset.add); return; }
    const quantity = e.target.closest('[data-quantity]'); if (quantity) {
      const id = quantity.dataset.quantity; const cart = cartMap(); const next = Number(cart[id] || 0) + Number(quantity.dataset.delta);
      if (next <= 0) delete cart[id]; else if (next <= getStock(id)) cart[id] = next; else { showToast('No puedes superar el stock disponible.'); return; }
      write(STORAGE.cart, cart); renderCount(); renderCart(); return;
    }
    const remove = e.target.closest('[data-remove]'); if (remove) { const cart = cartMap(); delete cart[remove.dataset.remove]; write(STORAGE.cart,cart); renderCount(); renderCart(); showToast('Producto eliminado de la bolsa.'); return; }
    const close = e.target.closest('[data-close]'); if (close) { closeModal(close.dataset.close); return; }
  });
  document.addEventListener('click', e => { if (e.target.classList.contains('modal-backdrop') && !e.target.hidden) closeModal(e.target.id); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal-backdrop:not([hidden])').forEach(el => closeModal(el.id)); });
  $('#cartOpen').addEventListener('click', () => { renderCart(); openModal('cartModal'); });
  $('#checkoutOpen').addEventListener('click', () => {
    if (!itemCount()) return; closeModal('cartModal'); $('#checkoutFeedback').textContent = ''; $('#checkoutForm').reset(); updateDeliveryFields(); renderCheckoutTotals(); openModal('checkoutModal');
  });
  $('#deliveryMode').addEventListener('change', updateDeliveryFields);
  $('#commune').addEventListener('change', renderCheckoutTotals);
  $('#checkoutForm').addEventListener('submit', e => { e.preventDefault(); const form = e.currentTarget; if (!form.reportValidity()) return; if ($('#deliveryMode').value === 'dispatch' && !SHIPPING[$('#commune').value]) { $('#checkoutFeedback').textContent = 'Selecciona una comuna dentro de la cobertura de Kimita.'; return; } createOrder(form); });
  document.addEventListener('click', e => { if (e.target.id === 'modalAdd' && currentProductId) { addToCart(currentProductId); closeModal('productModal'); } });

  // Selector de compra: filtra por categoría y tramo de precio del catálogo real.
  $('#giftFinder').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const category = new FormData(form).get('occasion');
    const budget = $('#finderBudget').value;
    const modelKey = `${category}_${budget}`;
    const modelProfile = recommendations?.finder_profiles?.[modelKey];
    const matches = (modelProfile?.recommended_product_ids || []).map(getProduct).filter(p => {
      if (!p || p.category !== category || getStock(p.id) <= 0 || !Number.isFinite(Number(p.price))) return false;
      if (budget === 'under10000') return Number(p.price) <= 10000;
      if (budget === '10to20') return Number(p.price) >= 10001 && Number(p.price) <= 20000;
      if (budget === 'over20') return Number(p.price) > 20000;
      return true;
    });
    const labels = {personajes:'Personajes', animales:'Animales', mini:'Mini llaveros'};
    const budgetLabels = {under10000:'Hasta $10.000', '10to20':'De $10.001 a $20.000', over20:'Más de $20.000', any:'Sin límite'};
    const target = $('#giftFinderResults');
    if (!modelProfile || !matches.length) {
      target.innerHTML = `<div class="finder-empty"><p>No encontramos productos de <strong>${labels[category]}</strong> dentro del presupuesto seleccionado (${budgetLabels[budget]}). Prueba otro tramo de precio.</p><button type="button" class="button button-outline" id="finderBack">Volver a cambiar mi selección</button></div>`;
      target.scrollIntoView({behavior:'smooth', block:'nearest'});
      return;
    }
    target.innerHTML = `<div class="finder-result-heading"><h4>Opciones para ti</h4><span>${matches.length} ${matches.length === 1 ? 'producto encontrado' : 'productos encontrados'} · ${labels[category]} · ${budgetLabels[budget]}</span></div><p class="finder-model-note">Resultados filtrados por tus respuestas y ordenados con apoyo de los modelos de recomendación del proyecto.</p><div class="finder-product-grid">${matches.map(p => {
      const stock = getStock(p.id);
      return `<article class="finder-product"><img src="${safe(p.image)}" alt="${safe(p.name)}"><div class="finder-product-info"><span>${safe(p.categoryLabel)}</span><h5>${safe(p.name)}</h5><p>${p.sizeCm} cm · ${safe(p.material)}</p><strong>${money(p.price)}</strong><small>${stock > 0 ? `${stock} disponibles · preparación 5 días` : 'Agotado'}</small><button type="button" class="button button-primary" data-finder-add="${p.id}" ${stock <= 0 ? 'disabled' : ''}>Añadir a la bolsa</button></div></article>`;
    }).join('')}</div><button type="button" class="finder-back" id="finderBack">← Volver y cambiar mi selección</button>`;
    target.scrollIntoView({behavior:'smooth', block:'nearest'});
  });

  document.addEventListener('click', e => {
    const finderAdd = e.target.closest('[data-finder-add]');
    if (finderAdd) { addToCart(finderAdd.dataset.finderAdd); return; }
    if (e.target.id === 'finderBack') { $('#giftFinderResults').innerHTML = ''; $('#giftFinder').scrollIntoView({behavior:'smooth', block:'center'}); return; }
    if (e.target.id === 'showCertificate') { openModal('certificateModal'); return; }
    if (e.target.id === 'certificateZoom') {
      const viewport = $('#certificateViewport');
      const zoomed = viewport.classList.toggle('is-zoomed');
      e.target.setAttribute('aria-pressed', String(zoomed));
      e.target.textContent = zoomed ? 'Reducir imagen' : 'Ampliar imagen';
      return;
    }
  });

  $('#lookupOpen').addEventListener('click', () => { $('#lookupForm').reset(); $('#lookupResult').innerHTML = ''; openModal('lookupModal'); });
  $('#lookupOpenFooter').addEventListener('click', () => { $('#lookupForm').reset(); $('#lookupResult').innerHTML = ''; openModal('lookupModal'); });
  $('#lookupForm').addEventListener('submit', e => {
    e.preventDefault(); const code = $('#orderCode').value.trim().toUpperCase(); const order = read(STORAGE.orders, []).find(o => o.code === code);
    if (!order) { $('#lookupResult').innerHTML = '<p class="notice small-note">No encontramos ese pedido en este navegador. Comprueba el número o utiliza el dispositivo donde se registró la compra de prueba.</p>'; return; }
    $('#lookupResult').innerHTML = `<div class="order-receipt"><p><strong>${safe(order.code)}</strong></p><p>${safe(order.status)}</p>${order.items.map(i => `<p>${safe(i.name)} × ${i.quantity}</p>`).join('')}<p>Subtotal: ${money(order.subtotal)}</p><p>Entrega: ${money(order.delivery)}</p><p><strong>Total: ${money(order.total)}</strong></p><p>Modalidad: ${order.deliveryMode === 'pickup' ? 'Punto de entrega · Plaza de Armas de Concepción' : `Despacho a ${safe(order.commune)}`}</p><p>Fecha: ${new Date(order.createdAt).toLocaleString('es-CL')}</p></div>`;
  });
  $('#helpForm').addEventListener('submit', e => { e.preventDefault(); if (!e.currentTarget.reportValidity()) return; const data = new FormData(e.currentTarget); const requests = read(STORAGE.help, []); requests.push({ name: String(data.get('name')).trim(), message: String(data.get('message')).trim(), createdAt: new Date().toISOString(), status: 'Registrada localmente para demostración' }); write(STORAGE.help, requests); $('#helpFeedback').textContent = 'Consulta registrada en este navegador para la demostración. No se envió por WhatsApp ni por correo.'; e.currentTarget.reset(); });

  init();
})();
