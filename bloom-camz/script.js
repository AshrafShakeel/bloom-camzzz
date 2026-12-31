// ============================================
// Bloom Camz — interactions + data-driven store
// ============================================

const DATA = window.BLOOM_DATA || { settings: {}, promise: {}, messages: {}, products: [] };
const SETTINGS = DATA.settings || {};
const MESSAGES = DATA.messages || {};
const PRODUCTS = Array.isArray(DATA.products) ? DATA.products : [];

const WHATSAPP_NUMBER = SETTINGS.whatsappNumber || '923094440016';
const INSTAGRAM_URL = SETTINGS.instagramUrl || 'https://www.instagram.com/bloomcamzzz/';
const IS_WINTER = SETTINGS.season === 'winter';
if (!IS_WINTER) document.documentElement.removeAttribute('data-season');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================
   Global dialog scroll lock
   - Freezes the page behind any open dialog
   - Keeps the user's exact scroll position
   - Allows the dialog itself to scroll
============================================ */
let pageScrollLockY = 0;
let pageScrollLocked = false;
let pageScrollPaddingRight = '';

function isAnyDialogOpen() {
  return Boolean(document.querySelector(
    '.detail-modal.is-open, .buy-modal.is-open, .request-modal.is-open, .feedback-lightbox.is-open, .drop-modal.is-open'
  ));
}

function lockPageScroll() {
  if (pageScrollLocked) return;

  pageScrollLockY = window.scrollY || document.documentElement.scrollTop || 0;
  pageScrollPaddingRight = document.body.style.paddingRight;

  const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }

  document.body.style.top = `-${pageScrollLockY}px`;
  document.body.classList.add('modal-open');
  pageScrollLocked = true;
}

function unlockPageScroll() {
  requestAnimationFrame(() => {
    if (!pageScrollLocked || isAnyDialogOpen()) return;

    const restoreY = pageScrollLockY;
    const html = document.documentElement;

    // Temporarily disable smooth scrolling
    const oldScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    document.body.style.paddingRight = pageScrollPaddingRight;

    pageScrollLocked = false;

    // Instantly restore exact previous position
    window.scrollTo(0, restoreY);

    // Enable normal smooth scrolling again
    requestAnimationFrame(() => {
      html.style.scrollBehavior = oldScrollBehavior;
    });
  });
}

function safeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// A camera needs a name and a photo before it can be sold. Unfinished slots
// can still count down in Coming Soon, but never show up as blank cards.
function isProductReady(product) {
  return Boolean(product.name && (product.cardImage || product.images?.length));
}

function isProductLive(product, now = new Date()) {
  if (!product || product.isActive === false || !isProductReady(product)) return false;
  const launch = safeDate(product.launchAt);
  return !launch || launch <= now;
}

function isProductUpcoming(product, now = new Date()) {
  if (!product || product.isActive === false) return false;
  const launch = safeDate(product.launchAt);
  return !!launch && launch > now;
}

function getLiveProducts(now = new Date()) {
  return PRODUCTS
    .filter((product) => isProductLive(product, now))
    .sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
}

function getUpcomingProducts(now = new Date()) {
  return PRODUCTS
    .filter((product) => isProductUpcoming(product, now))
    .sort((a, b) => {
      const dateDiff = safeDate(a.launchAt) - safeDate(b.launchAt);
      return dateDiff || ((a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
    });
}

function getProductById(id) {
  return PRODUCTS.find((product) => product.id === id) || null;
}

function formatMessage(template, replacements = {}) {
  let text = template || '';
  Object.entries(replacements).forEach(([key, value]) => {
    text = text.replaceAll(`{${key}}`, value ?? '');
  });
  return text;
}

function openWhatsApp(message) {
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener');
}

/* ---- Site-config items from data.js ---- */
const heroImg = document.getElementById('heroImg');
if (heroImg && SETTINGS.heroImage) heroImg.src = SETTINGS.heroImage;

document.querySelectorAll('.brand__mark').forEach((img) => {
  if (SETTINGS.logoImage) img.src = SETTINGS.logoImage;
});

const promiseTitle = document.getElementById('promiseTitle');
const promiseBody = document.getElementById('promiseBody');
const promiseWhatsappText = document.getElementById('promiseWhatsappText');

if (promiseTitle && DATA.promise?.title) promiseTitle.textContent = DATA.promise.title;
if (promiseBody) {
  promiseBody.innerHTML = '';
  (DATA.promise?.paragraphs || []).forEach((text) => {
    const p = document.createElement('p');
    if (/^Heads up:/i.test(text)) {
      const strong = document.createElement('strong');
      strong.textContent = 'Heads up:';
      p.appendChild(strong);
      p.appendChild(document.createTextNode(text.replace(/^Heads up:\s*/i, ' ')));
    } else {
      p.textContent = text;
    }
    promiseBody.appendChild(p);
  });
}
if (promiseWhatsappText && DATA.promise?.whatsappButtonText) {
  promiseWhatsappText.textContent = DATA.promise.whatsappButtonText;
}

/* ---- Loader: camera-shutter reveal on first paint ---- */
const loader = document.getElementById('loader');

if (loader) {
  if (prefersReducedMotion) {
    loader.classList.add('is-done');
  } else {
    window.addEventListener('load', () => {
      setTimeout(() => {
        loader.classList.add('is-closing');
        loader.addEventListener('transitionend', () => loader.classList.add('is-done'), { once: true });
      }, 500);
    });
    setTimeout(() => loader.classList.add('is-closing'), 3000);
    setTimeout(() => loader.classList.add('is-done'), 4000);
  }
}

/* ---- Scroll progress bar ---- */
const progressBar = document.getElementById('progressBar');
if (progressBar) {
  const updateProgress = () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    progressBar.style.width = `${pct}%`;
  };
  updateProgress();
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
}

/* ---- Cursor sparkle trail (desktop only) ---- */
if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
  const sparkleChars = IS_WINTER ? ['❄', '·', '❅', '✧'] : ['✨', '·', '✦', '✧'];
  let lastSparkle = 0;

  document.addEventListener('mousemove', (e) => {
    const now = Date.now();
    if (now - lastSparkle < 80) return;
    lastSparkle = now;

    const sparkle = document.createElement('span');
    sparkle.className = 'cursor-sparkle';
    sparkle.textContent = sparkleChars[Math.floor(Math.random() * sparkleChars.length)];
    sparkle.style.left = `${e.clientX}px`;
    sparkle.style.top = `${e.clientY}px`;
    sparkle.style.setProperty('--dx', `${(Math.random() - 0.5) * 30}px`);
    document.body.appendChild(sparkle);

    sparkle.addEventListener('animationend', () => sparkle.remove());
    setTimeout(() => sparkle.remove(), 1000);
  });
}

/* ---- Reusable camera-flash click effect ---- */
function triggerFlash() {
  if (prefersReducedMotion) return;
  const flash = document.createElement('div');
  flash.className = 'flash-overlay';
  document.body.appendChild(flash);
  flash.addEventListener('animationend', () => flash.remove());
  setTimeout(() => flash.remove(), 700);
}

/* ============================================
   Dynamic product collection
============================================ */
const productCards = document.getElementById('productCards');
const polaroidGallery = document.getElementById('polaroidGallery');
const polaroidGalleryRow = document.getElementById('polaroidGalleryRow');

function getRecentLaunch(product, now = new Date()) {
  if (!product.announceOnLaunch) return false;
  const launch = safeDate(product.launchAt);
  if (!launch || launch > now) return false;
  const hours = Number(SETTINGS.newDropAlertHours ?? 168);
  return now - launch <= hours * 60 * 60 * 1000;
}

function createProductCard(product) {
  const article = document.createElement('article');
  const isSold = (product.status || '').toLowerCase() === 'sold';
  article.className = `card reveal${isSold ? ' card--sold' : ''}`;
  article.dataset.tilt = '';
  article.dataset.productId = product.id;

  const frame = document.createElement('div');
  frame.className = 'card__frame';

  const image = document.createElement('img');
  image.src = product.cardImage || product.images?.[0] || '';
  image.alt = `${product.name} digital camera`;
  image.loading = 'lazy';
  frame.appendChild(image);

  let badgeText = product.badge || '';
  let badgeClass = '';
  if (isSold) {
    badgeText = 'Sold';
    badgeClass = ' card__tag--sold';
  } else if (!badgeText && getRecentLaunch(product)) {
    badgeText = 'New Drop';
    badgeClass = ' card__tag--new';
  }

  if (badgeText) {
    const tag = document.createElement('span');
    tag.className = `card__tag${badgeClass}`;
    tag.textContent = badgeText;
    frame.appendChild(tag);
  }

  const body = document.createElement('div');
  body.className = 'card__body';

  const name = document.createElement('h3');
  name.className = 'card__name';
  name.textContent = product.name;

  const meta = document.createElement('p');
  meta.className = 'card__meta';
  meta.textContent = product.meta || '';

  const desc = document.createElement('p');
  desc.className = 'card__desc';
  desc.textContent = product.shortDescription || product.description || '';

  const actions = document.createElement('div');
  actions.className = 'card__row card__row--buy card__actions';

  const details = document.createElement('button');
  details.type = 'button';
  details.className = 'btn btn--details';
  details.dataset.details = product.id;
  details.textContent = 'Details';

  const buy = document.createElement('button');
  buy.type = 'button';
  buy.className = 'btn btn--buy';
  buy.dataset.buy = '';
  buy.dataset.productId = product.id;

  if (isSold) {
    buy.textContent = 'Sold Out';
    buy.disabled = true;
    buy.classList.add('is-disabled');
  } else {
    buy.textContent = 'Buy it';
  }

  actions.append(details, buy);
  body.append(name, meta, desc, actions);
  article.append(frame, body);
  return article;
}

function renderProducts() {
  if (!productCards) return;
  // Cameras you can still buy come first; sortOrder decides the rest.
  const soldRank = (product) => ((product.status || '').toLowerCase() === 'sold' ? 1 : 0);
  const liveProducts = getLiveProducts().sort((a, b) => soldRank(a) - soldRank(b));
  productCards.innerHTML = '';

  if (!liveProducts.length) {
    const empty = document.createElement('div');
    empty.className = 'collection-empty';
    empty.innerHTML = '<span>📷</span><h3>Fresh stock is on the way</h3><p>Check back soon for the next little Bloom Camz drop.</p>';
    productCards.appendChild(empty);
    return;
  }

  liveProducts.forEach((product) => productCards.appendChild(createProductCard(product)));
  initTiltCards(productCards);
  observeRevealElements(productCards);
}

function renderPolaroids() {
  if (!polaroidGalleryRow || !polaroidGallery) return;
  const liveProducts = getLiveProducts();
  const images = [];

  liveProducts.forEach((product) => {
    (product.images || []).slice(1).forEach((src) => {
      images.push({ src, name: product.name });
    });
  });

  const maxImages = Number(SETTINGS.polaroidMaxImages ?? 8);
  const selected = images.slice(0, maxImages);
  const rotations = [
    { rot: -6, ty: 10 }, { rot: 4, ty: -16 }, { rot: -3, ty: 6 }, { rot: 7, ty: -8 },
    { rot: -8, ty: 12 }, { rot: 3, ty: -10 }, { rot: 5, ty: 4 }, { rot: -4, ty: -6 }
  ];

  polaroidGalleryRow.innerHTML = '';
  polaroidGallery.hidden = !selected.length;

  selected.forEach((item, index) => {
    const style = rotations[index % rotations.length];
    const wrap = document.createElement('div');
    wrap.className = 'polaroid-wrap reveal';

    const figure = document.createElement('figure');
    figure.className = 'polaroid';
    figure.style.setProperty('--rot', `${style.rot}deg`);
    figure.style.setProperty('--ty', `${style.ty}px`);

    const img = document.createElement('img');
    img.src = item.src;
    img.alt = `${item.name} detail`;
    img.loading = 'lazy';

    figure.appendChild(img);
    wrap.appendChild(figure);
    polaroidGalleryRow.appendChild(wrap);
  });

  observeRevealElements(polaroidGalleryRow);
}

/* ============================================
   Camera comparison — dynamic + data-driven
============================================ */
const compareSection = document.getElementById('compare');
const compareShell = document.getElementById('compareShell');
const compareToggle = document.getElementById('compareToggle');
const compareToggleText = document.getElementById('compareToggleText');
const compareResults = document.getElementById('compareResults');
const compareLeftSelect = document.getElementById('compareLeftSelect');
const compareRightSelect = document.getElementById('compareRightSelect');
const compareLeftImg = document.getElementById('compareLeftImg');
const compareRightImg = document.getElementById('compareRightImg');
const compareLeftName = document.getElementById('compareLeftName');
const compareRightName = document.getElementById('compareRightName');
const compareLeftMeta = document.getElementById('compareLeftMeta');
const compareRightMeta = document.getElementById('compareRightMeta');
const compareLeftStatus = document.getElementById('compareLeftStatus');
const compareRightStatus = document.getElementById('compareRightStatus');
const compareSwap = document.getElementById('compareSwap');
const compareCfg = SETTINGS.comparison || {};

const compareMetrics = [
  { key: 'megapixels', label: 'Resolution', icon: 'bi-grid-3x3-gap', format: (v) => `${v} MP`, score: (v) => numberOrNull(v) },
  { key: 'opticalZoom', label: 'Optical Zoom', icon: 'bi-search', format: (v) => `${v}×`, score: (v) => numberOrNull(v) },
  { key: 'screenSize', label: 'LCD Screen', icon: 'bi-display', format: (v) => `${v}″`, score: (v) => numberOrNull(v) },
  { key: 'stabilization', label: 'Stabilization', icon: 'bi-hand-index-thumb', format: (v) => objectValue(v), score: (v) => objectScore(v) },
  { key: 'video', label: 'Video', icon: 'bi-camera-video', format: (v) => objectValue(v), score: (v) => objectScore(v) },
  { key: 'condition', label: 'Condition', icon: 'bi-stars', format: (v) => v == null ? 'Not listed' : `${v}/10`, score: (v) => numberOrNull(v) },
  { key: 'boxIncluded', label: 'Original Box', icon: 'bi-box-seam', format: (v) => v === true ? 'Included' : v === false ? 'Not included' : 'Not listed', score: (v) => v === true ? 1 : v === false ? 0 : null },
  { key: 'accessories', label: 'Accessories', icon: 'bi-bag-check', format: (v) => Array.isArray(v) && v.length ? v.join(' · ') : 'Not listed', score: (v) => Array.isArray(v) && v.length ? v.length : null },
  { key: 'storage', label: 'Storage', icon: 'bi-sd-card', format: (v) => v || 'Not listed', score: () => null },
  { key: 'battery', label: 'Battery', icon: 'bi-battery-charging', format: (v) => v || 'Not listed', score: () => null }
];

function numberOrNull(value) {
  const num = Number(value);
  return value == null || value === '' || Number.isNaN(num) ? null : num;
}

function objectValue(value) {
  if (value && typeof value === 'object') return value.value || 'Not listed';
  return value || 'Not listed';
}

function objectScore(value) {
  if (!value || typeof value !== 'object') return null;
  return numberOrNull(value.score);
}

function getComparableProducts() {
  const includeSold = compareCfg.includeSold !== false;
  return getLiveProducts().filter((product) => includeSold || (product.status || '').toLowerCase() !== 'sold');
}

function setComparePicker(side, product) {
  const isLeft = side === 'left';
  const img = isLeft ? compareLeftImg : compareRightImg;
  const name = isLeft ? compareLeftName : compareRightName;
  const meta = isLeft ? compareLeftMeta : compareRightMeta;
  const status = isLeft ? compareLeftStatus : compareRightStatus;

  if (!product) {
    img.removeAttribute('src');
    img.alt = '';
    name.textContent = 'Choose a camera';
    meta.textContent = '';
    status.textContent = '';
    status.className = 'compare-picker__status';
    return;
  }

  img.src = product.cardImage || product.images?.[0] || '';
  img.alt = product.name;
  name.textContent = product.name;
  meta.textContent = product.meta || '';

  const sold = (product.status || '').toLowerCase() === 'sold';
  status.textContent = sold ? 'Sold' : 'Available';
  status.className = `compare-picker__status ${sold ? 'is-sold' : 'is-available'}`;
}

function buildCompareOptions(select, products, selectedId, otherId) {
  if (!select) return;
  select.innerHTML = '';

  products.forEach((product) => {
    const option = document.createElement('option');
    option.value = product.id;
    const sold = (product.status || '').toLowerCase() === 'sold';
    option.textContent = `${product.name}${sold ? ' — Sold' : ''}`;
    option.disabled = product.id === otherId;
    select.appendChild(option);
  });

  if (products.some((p) => p.id === selectedId)) select.value = selectedId;
}

function metricWinner(metric, leftCompare, rightCompare) {
  const leftScore = metric.score(leftCompare?.[metric.key]);
  const rightScore = metric.score(rightCompare?.[metric.key]);
  if (leftScore == null || rightScore == null || leftScore === rightScore) return 'tie';
  return leftScore > rightScore ? 'left' : 'right';
}

function createCompareValue(value, winner, side) {
  const cell = document.createElement('div');
  cell.className = `compare-value compare-value--${side}`;
  if (winner === side) cell.classList.add('is-better');
  if (winner === 'tie') cell.classList.add('is-tie');

  const text = document.createElement('span');
  text.className = 'compare-value__text';
  text.textContent = value;
  cell.appendChild(text);

  if (winner === side) {
    const badge = document.createElement('span');
    badge.className = 'compare-value__badge';
    badge.innerHTML = '<i class="bi bi-sparkles"></i> Edge';
    cell.appendChild(badge);
  }

  return cell;
}

function createBestForChips(product) {
  const wrap = document.createElement('div');
  wrap.className = 'compare-bestfor';
  const bestFor = Array.isArray(product.compare?.bestFor) ? product.compare.bestFor : [];

  bestFor.slice(0, 3).forEach((text) => {
    const chip = document.createElement('span');
    chip.textContent = text;
    wrap.appendChild(chip);
  });

  if (!bestFor.length) {
    const chip = document.createElement('span');
    chip.textContent = 'See full details';
    wrap.appendChild(chip);
  }

  return wrap;
}

function createCompareAction(product, side) {
  const box = document.createElement('div');
  box.className = `compare-action compare-action--${side}`;

  const title = document.createElement('div');
  title.className = 'compare-action__title';
  title.innerHTML = `<span>${side === 'left' ? 'A' : 'B'}</span><strong>${product.name}</strong>`;

  const actions = document.createElement('div');
  actions.className = 'compare-action__buttons';

  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.className = 'btn btn--details compare-action__detail';
  detailBtn.innerHTML = '<i class="bi bi-eye"></i> Details';
  detailBtn.addEventListener('click', () => openDetailModal(product.id));

  const buyBtn = document.createElement('button');
  buyBtn.type = 'button';
  buyBtn.className = 'btn btn--buy compare-action__buy';
  const sold = (product.status || '').toLowerCase() === 'sold';
  buyBtn.disabled = sold;
  buyBtn.classList.toggle('is-disabled', sold);
  buyBtn.innerHTML = sold ? '<i class="bi bi-x-circle"></i> Sold Out' : '<i class="bi bi-bag-heart"></i> Buy it';
  buyBtn.addEventListener('click', () => {
    if (sold) return;
    triggerFlash();
    openBuyModal(product.name, product.cardImage || product.images?.[0] || '');
  });

  actions.append(detailBtn, buyBtn);
  box.append(title, actions);
  return box;
}

function renderComparison() {
  if (!compareSection || !compareResults || !compareLeftSelect || !compareRightSelect) return;

  const products = getComparableProducts();
  const compareNavLink = document.querySelector('.nav__links a[href="#compare"]');

  if (products.length < 2) {
    compareSection.hidden = true;
    if (compareNavLink) compareNavLink.hidden = true;
    requestAnimationFrame(() => typeof updateActiveNav === 'function' && updateActiveNav());
    return;
  }

  compareSection.hidden = false;
  if (compareNavLink) compareNavLink.hidden = false;
  requestAnimationFrame(() => typeof updateActiveNav === 'function' && updateActiveNav());

  let leftId = compareLeftSelect.value;
  let rightId = compareRightSelect.value;

  if (!products.some((p) => p.id === leftId)) {
    leftId = products.some((p) => p.id === compareCfg.defaultLeft) ? compareCfg.defaultLeft : products[0].id;
  }
  if (!products.some((p) => p.id === rightId) || rightId === leftId) {
    rightId = products.some((p) => p.id === compareCfg.defaultRight) && compareCfg.defaultRight !== leftId
      ? compareCfg.defaultRight
      : products.find((p) => p.id !== leftId)?.id;
  }

  buildCompareOptions(compareLeftSelect, products, leftId, rightId);
  buildCompareOptions(compareRightSelect, products, rightId, leftId);

  const left = getProductById(compareLeftSelect.value);
  const right = getProductById(compareRightSelect.value);
  setComparePicker('left', left);
  setComparePicker('right', right);

  if (!left || !right || left.id === right.id) {
    compareResults.innerHTML = '<div class="compare-empty"><i class="bi bi-camera2"></i><p>Choose two different cameras to start comparing.</p></div>';
    return;
  }

  const leftCompare = left.compare || {};
  const rightCompare = right.compare || {};
  const leftWins = [];
  const rightWins = [];

  const fragment = document.createDocumentFragment();

  const top = document.createElement('div');
  top.className = 'compare-results__top';

  const leftBest = document.createElement('article');
  leftBest.className = 'compare-best compare-best--left';
  leftBest.innerHTML = `<p>Best for</p><h4>${left.name}</h4>`;
  leftBest.appendChild(createBestForChips(left));

  const center = document.createElement('div');
  center.className = 'compare-results__center';
  center.innerHTML = '<i class="bi bi-lightning-charge-fill"></i><span>Spec check</span>';

  const rightBest = document.createElement('article');
  rightBest.className = 'compare-best compare-best--right';
  rightBest.innerHTML = `<p>Best for</p><h4>${right.name}</h4>`;
  rightBest.appendChild(createBestForChips(right));

  top.append(leftBest, center, rightBest);
  fragment.appendChild(top);

  const rows = document.createElement('div');
  rows.className = 'compare-rows';

  compareMetrics.forEach((metric, index) => {
    const winner = metricWinner(metric, leftCompare, rightCompare);
    if (winner === 'left') leftWins.push(metric.label);
    if (winner === 'right') rightWins.push(metric.label);

    const row = document.createElement('div');
    row.className = 'compare-row';
    row.style.setProperty('--compare-delay', `${index * 55}ms`);

    const leftValue = metric.format(leftCompare?.[metric.key]);
    const rightValue = metric.format(rightCompare?.[metric.key]);

    const label = document.createElement('div');
    label.className = 'compare-row__metric';
    label.innerHTML = `<i class="bi ${metric.icon}"></i><span>${metric.label}</span>`;

    row.append(
      createCompareValue(leftValue, winner, 'left'),
      label,
      createCompareValue(rightValue, winner, 'right')
    );
    rows.appendChild(row);
  });

  fragment.appendChild(rows);

  const quick = document.createElement('div');
  quick.className = 'compare-quick';
  const leftLeadText = leftWins.length ? leftWins.slice(0, 3).join(', ') : 'no clear numeric lead';
  const rightLeadText = rightWins.length ? rightWins.slice(0, 3).join(', ') : 'no clear numeric lead';
  quick.innerHTML = `
    <div class="compare-quick__icon"><i class="bi bi-magic"></i></div>
    <div class="compare-quick__copy">
      <p class="compare-quick__eyebrow">quick take</p>
      <h4>Choose by what matters most to you.</h4>
      <p><strong>${left.name}</strong> has an edge in ${leftLeadText}. <strong>${right.name}</strong> has an edge in ${rightLeadText}. For battery, storage, accessories or condition, use the listed rows rather than assuming missing info.</p>
    </div>
    <div class="compare-quick__score">
      <span>${leftWins.length}</span><small>spec edges</small>
      <b>:</b>
      <span>${rightWins.length}</span><small>spec edges</small>
    </div>`;
  fragment.appendChild(quick);

  const actions = document.createElement('div');
  actions.className = 'compare-actions';
  actions.append(createCompareAction(left, 'left'), createCompareAction(right, 'right'));
  fragment.appendChild(actions);

  compareResults.innerHTML = '';
  compareResults.appendChild(fragment);
  compareResults.classList.remove('is-refreshing');
  void compareResults.offsetWidth;
  compareResults.classList.add('is-refreshing');
}

function refreshComparisonOptions() {
  if (!compareSection) return;
  renderComparison();
}

function setCompareExpanded(expanded) {
  if (!compareSection || !compareToggle) return;

  compareSection.classList.toggle('is-expanded', expanded);
  compareToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');

  if (compareToggleText) {
    compareToggleText.textContent = expanded
      ? 'Close camera comparison'
      : 'Open camera comparison';
  }
}

compareToggle?.addEventListener('click', () => {
  const expanded = compareToggle.getAttribute('aria-expanded') === 'true';
  setCompareExpanded(!expanded);
});

compareLeftSelect?.addEventListener('change', () => {
  if (compareLeftSelect.value === compareRightSelect.value) {
    const alternative = getComparableProducts().find((p) => p.id !== compareLeftSelect.value);
    if (alternative) compareRightSelect.value = alternative.id;
  }
  renderComparison();
});

compareRightSelect?.addEventListener('change', () => {
  if (compareRightSelect.value === compareLeftSelect.value) {
    const alternative = getComparableProducts().find((p) => p.id !== compareRightSelect.value);
    if (alternative) compareLeftSelect.value = alternative.id;
  }
  renderComparison();
});

compareSwap?.addEventListener('click', () => {
  const left = compareLeftSelect.value;
  const right = compareRightSelect.value;
  compareSwap.classList.remove('is-spinning');
  void compareSwap.offsetWidth;
  compareSwap.classList.add('is-spinning');
  compareLeftSelect.value = right;
  compareRightSelect.value = left;
  renderComparison();
});

/* ============================================
   Coming Soon — fully driven by product launchAt
============================================ */
const comingSoonSection = document.getElementById('coming-soon');
const cdDays = document.getElementById('cdDays');
const cdHours = document.getElementById('cdHours');
const cdMins = document.getElementById('cdMins');
const cdSecs = document.getElementById('cdSecs');
const comingSoonHeading = document.getElementById('comingSoonHeading');
const comingSoonSub = document.getElementById('comingSoonSub');
const countdownEl = document.getElementById('countdown');
const mysteryRow = document.getElementById('mysteryRow');
const notifyBtn = document.getElementById('notifyBtn');
const comingSoonDate = document.getElementById('comingSoonDate');
const heroDrop = document.getElementById('heroDrop');
const heroDropText = document.getElementById('heroDropText');
const heroDropTime = document.getElementById('heroDropTime');

const formatLaunch = (date, options) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', ...options }).format(date);

function createGift(number, launchLabel) {
  const gift = document.createElement('button');
  gift.type = 'button';
  gift.className = 'gift reveal';
  gift.setAttribute('aria-expanded', 'false');
  gift.setAttribute('aria-label', `Peek inside mystery camera ${number}`);
  const faces = (names) => names.map((name) => `<i class="gift__face gift__face--${name}"></i>`).join('');
  gift.innerHTML = `
    <span class="gift__scene" aria-hidden="true">
      <span class="gift__cube">
        <span class="gift__box">${faces(['front', 'back', 'left', 'right', 'bottom'])}</span>
        <span class="gift__peek"><i class="bi bi-camera-fill"></i><b>?</b></span>
        <span class="gift__lid">${faces(['front', 'back', 'left', 'right', 'top'])}<span class="gift__bow"></span></span>
      </span>
    </span>
    <span class="gift__label">Mystery camera ${number}</span>
    <span class="gift__date">Unwraps ${launchLabel}</span>`;
  gift.addEventListener('click', () => {
    const open = gift.classList.toggle('is-open');
    gift.setAttribute('aria-expanded', String(open));
  });
  return gift;
}

let activeCountdownTarget = null;
let countdownRefreshLock = false;

function renderComingSoon() {
  if (!comingSoonSection) return;
  const upcoming = getUpcomingProducts();
  const comingSoonNavLink = document.querySelector('.nav__links a[href="#coming-soon"]');

  if (!upcoming.length) {
    comingSoonSection.hidden = true;
    if (comingSoonNavLink) comingSoonNavLink.hidden = true;
    if (heroDrop) heroDrop.hidden = true;
    activeCountdownTarget = null;
    requestAnimationFrame(() => typeof updateActiveNav === 'function' && updateActiveNav());
    return;
  }

  comingSoonSection.hidden = false;
  if (comingSoonNavLink) comingSoonNavLink.hidden = false;
  requestAnimationFrame(() => typeof updateActiveNav === 'function' && updateActiveNav());
  const count = upcoming.length;
  const noun = count === 1 ? 'camera' : 'cameras';
  comingSoonHeading.textContent = `${count} new ${noun} dropping soon 👀`;
  comingSoonSub.textContent = `We're cleaning, testing and charming up ${count === 1 ? 'a fresh find' : `${count} fresh finds`}. Check back — or get notified the second ${count === 1 ? 'it lands' : 'they land'}.`;

  activeCountdownTarget = safeDate(upcoming[0].launchAt);
  countdownEl?.classList.remove('is-done');

  if (comingSoonDate) {
    const day = formatLaunch(activeCountdownTarget, { weekday: 'long', day: 'numeric', month: 'long' });
    const time = formatLaunch(activeCountdownTarget, { hour: 'numeric', minute: '2-digit', hour12: true });
    comingSoonDate.textContent = `${day}, ${time.toUpperCase()} Pakistan time`;
  }
  if (heroDrop) {
    // Only the cameras landing at the counted-down moment.
    const nextCount = upcoming.filter((p) => +safeDate(p.launchAt) === +activeCountdownTarget).length;
    heroDrop.hidden = false;
    heroDropText.textContent = `${nextCount} new ${nextCount === 1 ? 'camera lands' : 'cameras land'} ${formatLaunch(activeCountdownTarget, { day: 'numeric', month: 'long' })}`;
  }

  if (mysteryRow) {
    mysteryRow.innerHTML = '';
    upcoming.slice(0, 8).forEach((product, index) => {
      const label = formatLaunch(safeDate(product.launchAt), { day: 'numeric', month: 'long' });
      mysteryRow.appendChild(createGift(index + 1, label));
    });
    observeRevealElements(mysteryRow);
  }

  updateCountdown();
}

function setCountdownDigit(el, value) {
  const text = String(value).padStart(2, '0');
  if (el.textContent === text) return;
  el.textContent = text;
  if (!prefersReducedMotion) {
    el.animate(
      [{ transform: 'rotateX(80deg)', opacity: 0.25 }, { transform: 'rotateX(0)', opacity: 1 }],
      { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
  }
}

function updateCountdown() {
  if (!activeCountdownTarget || !cdDays || !cdHours || !cdMins || !cdSecs) return;
  const diff = activeCountdownTarget - new Date();

  if (diff <= 0) {
    cdDays.textContent = '00';
    cdHours.textContent = '00';
    cdMins.textContent = '00';
    cdSecs.textContent = '00';

    if (!countdownRefreshLock) {
      countdownRefreshLock = true;
      setTimeout(() => {
        renderProductAreas();
        maybeShowDropAlert();
        countdownRefreshLock = false;
      }, 650);
    }
    return;
  }

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);

  setCountdownDigit(cdDays, days);
  setCountdownDigit(cdHours, hours);
  setCountdownDigit(cdMins, mins);
  setCountdownDigit(cdSecs, secs);
  if (heroDropTime) heroDropTime.textContent = days ? `${days}d ${hours}h` : `${hours}h ${mins}m`;
}

setInterval(updateCountdown, 1000);

notifyBtn?.addEventListener('click', () => {
  triggerFlash();
  openWhatsApp(MESSAGES.notify || 'Hi Bloom Camz! 🔔 Please notify me when the new cameras drop!');
});

/* ============================================
   The Wall — auto-load numbered images
============================================ */
const wallCfg = SETTINGS.wall || {};
const WALL_FOLDER = wallCfg.folder || 'images/TheWall';
const WALL_PREFIX = wallCfg.prefix || 'image';
const WALL_EXTENSION = wallCfg.extension || 'jpeg';
const WALL_MAX_IMAGES = Number(wallCfg.maxImages || 100);
const wallItemsEl = document.getElementById('wallItems');

const wallPattern = [
  { tilt: -4, string: 26 }, { tilt: 3, string: 46 }, { tilt: -2, string: 18 },
  { tilt: 5, string: 36 }, { tilt: -5, string: 24 }, { tilt: 2, string: 40 }
];

function imageExists(src) {
  return new Promise((resolve) => {
    const testImg = new Image();
    testImg.onload = () => resolve(true);
    testImg.onerror = () => resolve(false);
    testImg.src = src;
  });
}

function appendWallPhoto(src, index) {
  if (!wallItemsEl) return;
  const p = wallPattern[index % wallPattern.length];
  const item = document.createElement('div');
  item.className = 'wall__item';

  const string = document.createElement('div');
  string.className = 'wall__string';
  string.style.height = `${p.string}px`;

  const clip = document.createElement('div');
  clip.className = 'wall__clip';

  const photoBox = document.createElement('div');
  photoBox.className = 'wall__photo';
  photoBox.style.transform = `rotate(${p.tilt}deg)`;

  const img = document.createElement('img');
  img.src = src;
  img.alt = `Bloom Camz wall photo ${index + 1}`;
  img.loading = 'lazy';

  photoBox.appendChild(img);
  item.append(string, clip, photoBox);
  wallItemsEl.appendChild(item);
}

async function loadWallPhotos() {
  if (!wallItemsEl) return;
  wallItemsEl.innerHTML = '';
  for (let i = 1; i <= WALL_MAX_IMAGES; i += 1) {
    const src = `${WALL_FOLDER}/${WALL_PREFIX}${i}.${WALL_EXTENSION}`;
    if (!(await imageExists(src))) break;
    appendWallPhoto(src, i - 1);
  }
}

loadWallPhotos();

/* ---- Wall drag / swipe ---- */
const wallScroll = document.getElementById('wallScroll');
if (wallScroll) {
  let isDown = false;
  let startX = 0;
  let startScroll = 0;
  let moved = false;

  const startDrag = (clientX) => {
    isDown = true;
    moved = false;
    startX = clientX;
    startScroll = wallScroll.scrollLeft;
    wallScroll.classList.add('is-dragging');
  };
  const duringDrag = (clientX) => {
    if (!isDown) return;
    const delta = clientX - startX;
    if (Math.abs(delta) > 4) moved = true;
    wallScroll.scrollLeft = startScroll - delta;
  };
  const endDrag = () => {
    isDown = false;
    wallScroll.classList.remove('is-dragging');
  };

  wallScroll.addEventListener('mousedown', (e) => { startDrag(e.clientX); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => duringDrag(e.clientX));
  window.addEventListener('mouseup', endDrag);
  wallScroll.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  wallScroll.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      const max = wallScroll.scrollWidth - wallScroll.clientWidth;
      const atEnd = e.deltaY > 0 ? wallScroll.scrollLeft >= max - 1 : wallScroll.scrollLeft <= 0;
      if (atEnd) return; // let the page scroll on instead of trapping it
      wallScroll.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });
}

/* ============================================
   Feedback — auto-load Feedback_1.jpeg, Feedback_2.jpeg...
============================================ */
const feedbackCfg = SETTINGS.feedback || {};
const FEEDBACK_FOLDER = feedbackCfg.folder || 'images/feedback';
const FEEDBACK_PREFIX = feedbackCfg.prefix || 'Feedback_';
const FEEDBACK_EXTENSION = feedbackCfg.extension || 'jpeg';
const FEEDBACK_MAX_IMAGES = Number(feedbackCfg.maxImages || 100);
const feedbackTilts = [-3, 2, -2, 4, -4, 3, -1, 2];
const feedbackGridEl = document.getElementById('feedbackGrid');
const feedbackPhotos = [];

async function loadFeedbackPhotos() {
  if (!feedbackGridEl) return;
  feedbackGridEl.innerHTML = '';
  feedbackPhotos.length = 0;

  for (let i = 1; i <= FEEDBACK_MAX_IMAGES; i += 1) {
    const src = `${FEEDBACK_FOLDER}/${FEEDBACK_PREFIX}${i}.${FEEDBACK_EXTENSION}`;
    if (!(await imageExists(src))) break;
    feedbackPhotos.push({ src, alt: `Customer feedback screenshot ${i}` });
  }

  feedbackPhotos.forEach((photo, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'feedback__wrap reveal';

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'feedback__card';
    card.style.setProperty('--tilt', `${feedbackTilts[i % feedbackTilts.length]}deg`);
    card.setAttribute('aria-label', `View feedback screenshot ${i + 1} full size`);

    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.alt;
    img.loading = 'lazy';

    const heart = document.createElement('span');
    heart.className = 'feedback__heart';
    heart.innerHTML = '<i class="bi bi-heart-fill"></i>';

    card.append(img, heart);
    card.addEventListener('click', () => openFeedbackLightbox(i));
    wrap.appendChild(card);
    feedbackGridEl.appendChild(wrap);
  });

  observeRevealElements(feedbackGridEl);
}

loadFeedbackPhotos();

/* ---- Feedback lightbox ---- */
const feedbackLightbox = document.getElementById('feedbackLightbox');
const feedbackLightboxImg = document.getElementById('feedbackLightboxImg');
const feedbackPrev = document.getElementById('feedbackPrev');
const feedbackNext = document.getElementById('feedbackNext');
let activeFeedbackIndex = 0;

function renderFeedbackLightbox() {
  const photo = feedbackPhotos[activeFeedbackIndex];
  if (!photo || !feedbackLightboxImg) return;
  feedbackLightboxImg.src = photo.src;
  feedbackLightboxImg.alt = photo.alt;
}

function openFeedbackLightbox(index) {
  if (!feedbackLightbox || !feedbackPhotos.length) return;
  activeFeedbackIndex = index;
  renderFeedbackLightbox();
  const hasMultiple = feedbackPhotos.length > 1;
  feedbackPrev.hidden = !hasMultiple;
  feedbackNext.hidden = !hasMultiple;
  feedbackLightbox.classList.add('is-open');
  feedbackLightbox.setAttribute('aria-hidden', 'false');
  lockPageScroll();
}

function closeFeedbackLightbox() {
  if (!feedbackLightbox) return;
  feedbackLightbox.classList.remove('is-open');
  feedbackLightbox.setAttribute('aria-hidden', 'true');
  unlockPageScroll();
}

if (feedbackLightbox) {
  feedbackLightbox.querySelectorAll('[data-feedback-close]').forEach((el) => el.addEventListener('click', closeFeedbackLightbox));
  feedbackPrev?.addEventListener('click', () => {
    activeFeedbackIndex = (activeFeedbackIndex - 1 + feedbackPhotos.length) % feedbackPhotos.length;
    renderFeedbackLightbox();
  });
  feedbackNext?.addEventListener('click', () => {
    activeFeedbackIndex = (activeFeedbackIndex + 1) % feedbackPhotos.length;
    renderFeedbackLightbox();
  });
}

/* ============================================
   Camera details modal — product data comes from data.js
============================================ */
const detailModal = document.getElementById('detailModal');
const detailMainImg = document.getElementById('detailMainImg');
const detailThumbs = document.getElementById('detailThumbs');
const detailModalTitle = document.getElementById('detailModalTitle');
const detailModalMeta = document.getElementById('detailModalMeta');
const detailModalDescription = document.getElementById('detailModalDescription');
const detailModalSpecs = document.getElementById('detailModalSpecs');
const detailSpecWrap = document.getElementById('detailSpecWrap');
const detailPrev = document.getElementById('detailPrev');
const detailNext = document.getElementById('detailNext');
const detailBuyBtn = document.getElementById('detailBuyBtn');

let activeDetail = null;
let activeDetailImageIndex = 0;

function renderDetailImage() {
  if (!activeDetail || !activeDetail.images?.length) return;
  const src = activeDetail.images[activeDetailImageIndex];
  detailMainImg.src = src;
  detailMainImg.alt = `${activeDetail.name} photo ${activeDetailImageIndex + 1}`;
  detailThumbs.querySelectorAll('.detail-modal__thumb').forEach((thumb, index) => {
    thumb.classList.toggle('is-active', index === activeDetailImageIndex);
  });
}

function openDetailModal(productId) {
  const product = getProductById(productId);
  if (!product || !isProductLive(product) || !detailModal) return;

  activeDetail = product;
  activeDetailImageIndex = 0;
  const images = product.images?.length ? product.images : [product.cardImage].filter(Boolean);
  activeDetail.images = images;

  detailModalTitle.textContent = product.name;
  detailModalMeta.textContent = product.meta || '';
  detailModalDescription.textContent = product.description || product.shortDescription || '';

  detailModalSpecs.innerHTML = '';
  (product.specs || []).forEach((spec) => {
    const li = document.createElement('li');
    li.textContent = spec;
    detailModalSpecs.appendChild(li);
  });
  detailSpecWrap.hidden = !(product.specs && product.specs.length);

  detailThumbs.innerHTML = '';
  images.forEach((src, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'detail-modal__thumb';
    btn.setAttribute('aria-label', `View ${product.name} photo ${index + 1}`);
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    btn.appendChild(img);
    btn.addEventListener('click', () => { activeDetailImageIndex = index; renderDetailImage(); });
    detailThumbs.appendChild(btn);
  });

  const multiple = images.length > 1;
  detailPrev.hidden = !multiple;
  detailNext.hidden = !multiple;
  detailThumbs.hidden = !multiple;

  const sold = (product.status || '').toLowerCase() === 'sold';
  detailBuyBtn.disabled = sold;
  detailBuyBtn.classList.toggle('is-disabled', sold);
  detailBuyBtn.textContent = sold ? 'Sold Out' : 'Buy it';

  renderDetailImage();
  detailModal.classList.add('is-open');
  detailModal.setAttribute('aria-hidden', 'false');
  lockPageScroll();
}

function closeDetailModal() {
  if (!detailModal) return;
  detailModal.classList.remove('is-open');
  detailModal.setAttribute('aria-hidden', 'true');
  unlockPageScroll();
}

if (detailModal) {
  detailModal.querySelectorAll('[data-detail-close]').forEach((el) => el.addEventListener('click', closeDetailModal));
  detailPrev.addEventListener('click', () => {
    if (!activeDetail?.images?.length) return;
    activeDetailImageIndex = (activeDetailImageIndex - 1 + activeDetail.images.length) % activeDetail.images.length;
    renderDetailImage();
  });
  detailNext.addEventListener('click', () => {
    if (!activeDetail?.images?.length) return;
    activeDetailImageIndex = (activeDetailImageIndex + 1) % activeDetail.images.length;
    renderDetailImage();
  });
  detailBuyBtn.addEventListener('click', () => {
    if (!activeDetail || detailBuyBtn.disabled) return;
    const imageSrc = activeDetail.images[activeDetailImageIndex] || activeDetail.cardImage;
    const name = activeDetail.name;
    closeDetailModal();
    triggerFlash();
    openBuyModal(name, imageSrc);
  });
}

/* ---- Product event delegation (works for future launches too) ---- */
productCards?.addEventListener('click', (e) => {
  const detailsBtn = e.target.closest('[data-details]');
  if (detailsBtn) {
    openDetailModal(detailsBtn.dataset.details);
    return;
  }

  const buyBtn = e.target.closest('[data-buy]');
  if (buyBtn && !buyBtn.disabled) {
    const product = getProductById(buyBtn.dataset.productId);
    if (!product) return;
    triggerFlash();
    openBuyModal(product.name, product.cardImage || product.images?.[0] || '');
  }
});

/* ============================================
   Buy modal
============================================ */
const buyModal = document.getElementById('buyModal');
const buyModalImg = document.getElementById('buyModalImg');
const buyModalCamera = document.getElementById('buyModalCamera');
const buyWhatsappBtn = document.getElementById('buyWhatsapp');
const buyInstagramLink = document.getElementById('buyInstagram');
let currentCameraName = '';

function openBuyModal(cameraName, imageSrc) {
  if (!buyModal) return;
  currentCameraName = cameraName;
  buyModalCamera.textContent = cameraName;
  buyModalImg.src = imageSrc;
  buyModalImg.alt = cameraName;
  buyModal.classList.add('is-open');
  buyModal.setAttribute('aria-hidden', 'false');
  lockPageScroll();
}

function closeBuyModal() {
  if (!buyModal) return;
  buyModal.classList.remove('is-open');
  buyModal.setAttribute('aria-hidden', 'true');
  unlockPageScroll();
}

if (buyModal) {
  buyModal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeBuyModal));
  buyWhatsappBtn.addEventListener('click', () => {
    const template = MESSAGES.buy || "Hi Bloom Camz! I'd like to buy the {camera} 📷";
    triggerFlash();
    openWhatsApp(formatMessage(template, { camera: currentCameraName }));
  });
  buyInstagramLink.href = INSTAGRAM_URL;
}

/* ---- Promise WhatsApp button ---- */
const promiseWhatsappBtn = document.getElementById('promiseWhatsapp');
promiseWhatsappBtn?.addEventListener('click', () => {
  openWhatsApp(DATA.promise?.whatsappMessage || 'Hi Bloom Camz! I need help with a camera I received.');
});

/* ---- General Message to Order ---- */
const messageOrderBtn = document.getElementById('messageOrderBtn');
messageOrderBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  triggerFlash();
  openWhatsApp(MESSAGES.generalOrder || "Hi Bloom Camz! 📷 I'd like to place an order.");
});

/* ============================================
   Request-a-camera modal
============================================ */
const requestModal = document.getElementById('requestModal');
const openRequestBtn = document.getElementById('openRequestModal');
const reqModelInput = document.getElementById('reqModel');
const reqBudgetFrom = document.getElementById('reqBudgetFrom');
const reqBudgetTo = document.getElementById('reqBudgetTo');
const reqNoBudget = document.getElementById('reqNoBudget');
const requestBudgetRow = document.getElementById('requestBudgetRow');
const reqSeenPrice = document.getElementById('reqSeenPrice');
const reqCustom = document.getElementById('reqCustom');
const requestCount = document.getElementById('requestCount');
const requestSendBtn = document.getElementById('requestSendBtn');

function openRequestModal() {
  if (!requestModal) return;
  requestModal.classList.add('is-open');
  requestModal.setAttribute('aria-hidden', 'false');
  lockPageScroll();
  setTimeout(() => reqModelInput?.focus(), 250);
}

function closeRequestModal() {
  if (!requestModal) return;
  requestModal.classList.remove('is-open');
  requestModal.setAttribute('aria-hidden', 'true');
  unlockPageScroll();
}

function shakeField(el) {
  if (!el) return;
  el.classList.add('is-shaking');
  el.focus();
  setTimeout(() => el.classList.remove('is-shaking'), 400);
}

if (requestModal) {
  openRequestBtn?.addEventListener('click', openRequestModal);
  requestModal.querySelectorAll('[data-request-close]').forEach((el) => el.addEventListener('click', closeRequestModal));
  reqCustom?.addEventListener('input', () => { requestCount.textContent = reqCustom.value.length; });
  reqNoBudget?.addEventListener('change', () => {
    const disabled = reqNoBudget.checked;
    requestBudgetRow.classList.toggle('is-disabled', disabled);
    reqBudgetFrom.disabled = disabled;
    reqBudgetTo.disabled = disabled;
    if (disabled) { reqBudgetFrom.value = ''; reqBudgetTo.value = ''; }
  });

  requestSendBtn?.addEventListener('click', () => {
    const model = reqModelInput.value.trim();
    const from = reqBudgetFrom.value.trim();
    const to = reqBudgetTo.value.trim();
    const noBudget = reqNoBudget.checked;
    const seenPrice = reqSeenPrice.value.trim();
    const custom = reqCustom.value.trim();

    if (!model && !custom) { shakeField(reqModelInput); return; }

    const lines = ["Hi Bloom Camz! ✨ I'm looking for a camera:", ''];
    lines.push(`Model: ${model || 'Not sure yet — open to suggestions'}`);
    if (noBudget) lines.push('Budget: No budget in mind, any range works');
    else if (from || to) lines.push(`Budget: ${from ? `Rs. ${from}` : 'Rs. 0'} to ${to ? `Rs. ${to}` : 'open'}`);
    if (seenPrice) lines.push(`Seen it elsewhere for: ${seenPrice}`);
    if (custom) lines.push(`Notes: ${custom}`);

    triggerFlash();
    openWhatsApp(lines.join('\n'));

    reqModelInput.value = '';
    reqBudgetFrom.value = '';
    reqBudgetTo.value = '';
    reqNoBudget.checked = false;
    requestBudgetRow.classList.remove('is-disabled');
    reqBudgetFrom.disabled = false;
    reqBudgetTo.disabled = false;
    reqSeenPrice.value = '';
    reqCustom.value = '';
    requestCount.textContent = '0';
    closeRequestModal();
  });
}

/* ============================================
   New Drop alert — once per browser per fresh launch
============================================ */
const dropModal = document.getElementById('dropModal');
const dropModalTitle = document.getElementById('dropModalTitle');
const dropModalSub = document.getElementById('dropModalSub');
const dropModalProducts = document.getElementById('dropModalProducts');
const dropViewBtn = document.getElementById('dropViewBtn');

function dropStorageKey(product) {
  return `bloomcamz_seen_drop_${product.id}_${product.launchAt || 'launch'}`;
}

function wasDropSeen(product) {
  try { return localStorage.getItem(dropStorageKey(product)) === '1'; }
  catch { return false; }
}

function markDropSeen(product) {
  try { localStorage.setItem(dropStorageKey(product), '1'); }
  catch { /* storage can be unavailable in strict/private modes */ }
}

function getFreshUnseenDrops() {
  const now = new Date();
  return getLiveProducts(now).filter((product) => getRecentLaunch(product, now) && !wasDropSeen(product));
}

function openDropModal(products) {
  if (!dropModal || !products.length) return;
  dropModalTitle.textContent = MESSAGES.newDropTitle || 'New cameras are live ✨';
  dropModalSub.textContent = MESSAGES.newDropSubtitle || 'Fresh Bloom Camz finds just landed.';
  dropModalProducts.innerHTML = '';

  products.slice(0, 4).forEach((product, index) => {
    const item = document.createElement('div');
    item.className = 'drop-modal__product';
    item.style.setProperty('--drop-delay', `${index * 90}ms`);

    const img = document.createElement('img');
    img.src = product.cardImage || product.images?.[0] || '';
    img.alt = product.name;

    const name = document.createElement('span');
    name.textContent = product.name;
    item.append(img, name);
    dropModalProducts.appendChild(item);
  });

  products.forEach(markDropSeen);
  dropModal.classList.add('is-open');
  dropModal.setAttribute('aria-hidden', 'false');
  lockPageScroll();
}

function closeDropModal() {
  if (!dropModal) return;
  dropModal.classList.remove('is-open');
  dropModal.setAttribute('aria-hidden', 'true');
  unlockPageScroll();
}

function maybeShowDropAlert() {
  const fresh = getFreshUnseenDrops();
  if (!fresh.length) return;
  setTimeout(() => openDropModal(fresh), loader && !loader.classList.contains('is-done') ? 1600 : 450);
}

if (dropModal) {
  dropModal.querySelectorAll('[data-drop-close]').forEach((el) => el.addEventListener('click', closeDropModal));
  dropViewBtn?.addEventListener('click', () => {
    closeDropModal();
    document.getElementById('collection')?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });
}

/* ============================================
   Hero 3D tilt
============================================ */
const heroStage = document.getElementById('heroStage');
const heroCharm = document.getElementById('heroCharm');
if (heroStage && heroCharm && window.matchMedia('(hover: hover)').matches) {
  document.addEventListener('mousemove', (e) => {
    const dx = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
    const dy = (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
    heroCharm.style.animation = 'none';
    heroCharm.style.transform = `rotateX(${8 + (-dy * 10)}deg) rotateY(${-10 + (dx * 16)}deg)`;
  });
  document.addEventListener('mouseleave', () => { heroCharm.style.animation = 'float 6s ease-in-out infinite'; });
}

/* ============================================
   Product card tilt — reusable after dynamic renders
============================================ */
function initTiltCards(root = document) {
  if (prefersReducedMotion || !window.matchMedia('(hover: hover)').matches) return;
  root.querySelectorAll('[data-tilt]').forEach((card) => {
    if (card.dataset.tiltReady === '1') return;
    card.dataset.tiltReady = '1';
    const maxTilt = 9;
    card.addEventListener('mouseenter', () => {
      card.style.transition = 'transform .15s ease-out, box-shadow .3s';
    });
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * maxTilt * 2;
      const rotateX = -(py - 0.5) * maxTilt * 2;
      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
      card.style.setProperty('--gx', `${px * 100}%`);
      card.style.setProperty('--gy', `${py * 100}%`);
    });
    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform .7s cubic-bezier(.22,1,.36,1), box-shadow .3s';
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
    });
  });
}

/* ============================================
   Scroll reveal — reusable for dynamic content
============================================ */
let revealObserver = null;
if ('IntersectionObserver' in window) {
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
}

function observeRevealElements(root = document) {
  root.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
    if (revealObserver) revealObserver.observe(el);
    else el.classList.add('is-visible');
  });
}

/* ---- Global Escape key for open dialogs ---- */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (dropModal?.classList.contains('is-open')) closeDropModal();
    if (detailModal?.classList.contains('is-open')) closeDetailModal();
    if (buyModal?.classList.contains('is-open')) closeBuyModal();
    if (requestModal?.classList.contains('is-open')) closeRequestModal();
    if (feedbackLightbox?.classList.contains('is-open')) closeFeedbackLightbox();
  }

  if (detailModal?.classList.contains('is-open') && activeDetail?.images?.length > 1) {
    if (e.key === 'ArrowLeft') detailPrev.click();
    if (e.key === 'ArrowRight') detailNext.click();
  }

  if (feedbackLightbox?.classList.contains('is-open') && feedbackPhotos.length > 1) {
    if (e.key === 'ArrowLeft') feedbackPrev.click();
    if (e.key === 'ArrowRight') feedbackNext.click();
  }
});

/* ---- Mobile nav ---- */
const burger = document.getElementById('burger');
const navLinks = document.querySelector('.nav__links');
if (burger && navLinks) {
  burger.addEventListener('click', () => {
    const open = navLinks.classList.toggle('nav__links--open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => navLinks.classList.remove('nav__links--open'));
  });
}

/* ---- Active navigation underline: slides with the current section ---- */
const nav = document.getElementById('nav');
const navActiveIndicator = document.getElementById('navActiveIndicator');
const navSectionLinks = navLinks
  ? Array.from(navLinks.querySelectorAll('a[href^="#"]'))
  : [];

function getUsableNavLinks() {
  return navSectionLinks.filter((link) => {
    if (link.hidden) return false;
    const id = link.getAttribute('href')?.slice(1);
    const section = id ? document.getElementById(id) : null;
    return section && !section.hidden;
  });
}

function moveNavIndicator(activeLink) {
  if (!navActiveIndicator || !navLinks || window.innerWidth <= 800 || !activeLink) {
    navActiveIndicator?.classList.remove('is-visible');
    return;
  }

  const navRect = navLinks.getBoundingClientRect();
  const linkRect = activeLink.getBoundingClientRect();
  const x = linkRect.left - navRect.left;

  navActiveIndicator.style.width = `${linkRect.width}px`;
  navActiveIndicator.style.transform = `translateX(${x}px)`;
  navActiveIndicator.classList.add('is-visible');
}

function updateActiveNav() {
  const usableLinks = getUsableNavLinks();
  const markerY = window.scrollY + (nav?.offsetHeight || 70) + 34;
  let activeLink = null;

  usableLinks.forEach((link) => {
    const id = link.getAttribute('href')?.slice(1);
    const section = id ? document.getElementById(id) : null;
    if (section && section.offsetTop <= markerY) {
      activeLink = link;
    }
  });

  // Keep the final section active when the user reaches the page bottom.
  if (
    usableLinks.length &&
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  ) {
    activeLink = usableLinks[usableLinks.length - 1];
  }

  navSectionLinks.forEach((link) => {
    const isActive = link === activeLink;
    link.classList.toggle('is-active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  moveNavIndicator(activeLink);
}

function updateNavChrome() {
  if (nav) {
    nav.style.boxShadow = window.scrollY > 40
      ? '0 4px 20px rgba(43,38,34,.08)'
      : 'none';
  }
  updateActiveNav();
}

window.addEventListener('scroll', updateNavChrome, { passive: true });
window.addEventListener('resize', updateActiveNav);

/* ---- Render all data-driven areas ---- */
function renderProductAreas() {
  renderProducts();
  renderPolaroids();
  renderComingSoon();
  refreshComparisonOptions();
}

renderProductAreas();
observeRevealElements(document);
initTiltCards(document);
updateActiveNav();

window.addEventListener('load', () => {
  updateActiveNav();
  maybeShowDropAlert();
});
