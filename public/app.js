const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const [pageContent, fields] = await Promise.all([
  fetch('/api/content', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    .then(response => { if (!response.ok) throw new Error('Content unavailable'); return response.json(); })
    .then(data => data.content)
    .catch(() => fetch('/content.json').then(response => response.json())),
  fetch('/admin/fields.json').then(response => response.json()),
]);
const works = pageContent.products.filter(work => work.visible);
// Editors enter plain text. No content from the CMS is interpreted as HTML.
const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
fields.forEach(field => $$(field.selector).forEach(element => {
  const value = pageContent.sections[field.id];
  if (field.attribute) {
    element.setAttribute(field.attribute, field.type === 'phone' ? `tel:${value}` : value);
  } else {
    const icons = [...element.querySelectorAll(':scope > svg')];
    if (field.id === 'looksTitle' && value.includes('\n')) {
      const [first, ...rest] = value.split('\n');
      const accent = document.createElement('span'); accent.textContent = rest.join('\n');
      element.replaceChildren(document.createTextNode(first + '\n'), accent);
    } else element.replaceChildren(document.createTextNode(value), ...icons);
    element.style.whiteSpace = 'pre-line';
  }
}));
let whatsappPhone = pageContent.sections.phone.replace(/\D/g, '');
if (whatsappPhone.length === 10) whatsappPhone = '7' + whatsappPhone;
else if (whatsappPhone.length === 11 && whatsappPhone.startsWith('8')) whatsappPhone = '7' + whatsappPhone.slice(1);
$$('.whatsapp-link').forEach(link => link.href = `https://wa.me/${whatsappPhone}`);
$('.question-list').replaceChildren(...pageContent.faq.map(item => {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const plus = document.createElement('span'); plus.textContent = '+'; plus.setAttribute('aria-hidden', 'true');
  summary.append(document.createTextNode(item.question), plus);
  const answer = document.createElement('p'); answer.textContent = item.answer;
  details.append(summary, answer); return details;
}));
pageContent.steps.forEach((step, index) => {
  const item = $$('.steps li')[index];
  item.querySelector('h3').textContent = step.title;
  item.querySelector('p').textContent = step.text;
});
const stories = [...pageContent.stories, ...(pageContent.extraStories || [])];
const dots = $('.slide-dots');
stories.forEach((story, index) => {
  let image = $(`[data-slide-image="${index}"]`);
  let dot = $(`[data-slide="${index}"]`);
  if (!image) {
    image = document.createElement('img');
    image.className = 'hero-photo';
    image.dataset.slideImage = index;
    $('.hero-track').append(image);
    dot = document.createElement('button');
    dot.type = 'button';
    dot.dataset.slide = index;
    dots.append(dot);
  } else {
    image.src = story.image;
  }
  image.alt = story.name;
  dot.setAttribute('aria-label', story.name);
});
$('.slide-counter span:last-child').textContent = '/ ' + String(stories.length).padStart(2, '0');
$('[data-filter="all"] span').textContent = works.length;
const defaultCollections = [['earrings','Серьги'],['pendants','Подвески'],['rings','Кольца'],['wedding','Для невесты']].map(([id, name]) => ({id, name}));
const filters = $('.filters');
const earringFilters = $('.earring-filters');
const earringSeries = new Set(['earrings-ice', 'earrings-russian', 'earrings-floral', 'earrings-knight', 'earrings-vintage', 'earrings-angels']);
filters.querySelectorAll('[data-filter]:not([data-filter="all"])').forEach(button => button.remove());
for (const collection of pageContent.collections ?? defaultCollections) {
  const button = document.createElement('button'); button.type = 'button'; button.dataset.filter = collection.id;
  button.textContent = collection.name; button.setAttribute('aria-pressed', 'false');
  (earringSeries.has(collection.id) ? earringFilters : filters).append(button);
}
$('#selected-work').replaceChildren(new Option('Пока выбираю', 'Пока выбираю'), ...works.map(work => new Option(work.name, work.id)), new Option('Своя идея', 'Своя идея'));
$('#empty-state').hidden = works.length > 0;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const scrollBehavior = () => reduceMotion.matches ? 'instant' : 'smooth';
const arrow = '<svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>';
const grid = $('#works-grid');

const looksGrid = $('.looks-grid');
for (const look of pageContent.extraLooks || []) {
  const figure = looksGrid.firstElementChild.cloneNode(true);
  const image = figure.querySelector('img');
  image.src = look.image;
  image.alt = look.caption || 'Образ с украшениями Фарфории';
  const caption = figure.querySelector('figcaption');
  caption.textContent = look.caption;
  caption.hidden = !look.caption;
  looksGrid.append(figure);
}

function enablePhotoSwipe(button, move) {
  let start;
  button.classList.add('swipe-photo');
  button.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  button.addEventListener('touchmove', event => {
    if (!start || !event.cancelable) return;
    const touch = event.touches[0];
    const distance = Math.abs(touch.clientX - start.clientX);
    if (distance >= 6 && distance > Math.abs(touch.clientY - start.clientY) * 1.5) {
      event.preventDefault();
    }
  }, {passive: false});
  button.addEventListener('touchcancel', () => { start = null; });
  button.addEventListener('touchend', event => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.clientX;
    const dy = touch.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (event.cancelable) event.preventDefault();
      move(dx < 0 ? 1 : -1);
    }
  }, {passive: false});
}

function addPreviewControls(photo, images, title, renderSlide) {
  if (images.length < 2) return;
  const frame = document.createElement('div');
  frame.className = 'preview-frame';
  photo.replaceWith(frame);
  frame.append(photo);
  const image = photo.querySelector('img');
  const controls = document.createElement('div');
  controls.className = 'preview-controls';
  const status = document.createElement('span');
  status.setAttribute('aria-live', 'polite');
  status.textContent = `1 / ${images.length}`;
  let workHint;
  if (photo.closest('.work-card')) {
    workHint = document.createElement('span');
    workHint.className = 'work-swipe-hint';
    workHint.textContent = `↔ Листайте фото · 1 / ${images.length}`;
    frame.append(workHint);
  }
  function move(step) {
    const index = (Number(photo.dataset.photoIndex || 0) + step + images.length) % images.length;
    photo.dataset.photoIndex = index;
    if (renderSlide) renderSlide(index);
    else {
      image.src = images[index];
      image.alt = `${title}. Фото ${index + 1} из ${images.length}`;
    }
    status.textContent = `${index + 1} / ${images.length}`;
    if (workHint) workHint.textContent = `↔ Листайте фото · ${index + 1} / ${images.length}`;
  }
  function control(label, symbol, step) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.setAttribute('aria-label', `${label} · ${title}`);
    button.addEventListener('click', () => move(step));
    return button;
  }
  controls.append(control('Назад', '‹', -1), status, control('Вперёд', '›', 1));
  frame.append(controls);
  if (!photo.closest('.journal-card')) enablePhotoSwipe(photo, move);
  frame.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

const isVideo = url => /\.(mp4|webm)$/i.test(url);

function renderJournal(key) {
  const items = (pageContent[key] || []).filter(item => item.visible);
  const section = $('#' + key); section.hidden = !items.length;
  $$(`a[href="#${key}"]`).forEach(link => link.hidden = !items.length);
  const target = $('#' + key + '-grid');
  items.forEach(item => {
    const card = document.createElement('article'); card.className = 'journal-card'; card.dataset.reveal = '';
    const open = document.createElement('button'); open.type = 'button'; open.className = 'journal-open';
    open.setAttribute('aria-label', `Рассмотреть: ${item.title}`);
    let preview;
    const slides = [...(item.images || []), ...(item.videos || [])];
    if (slides.length) {
      const photo = document.createElement('div'); photo.className = 'journal-cover';
      function cover(index) {
        const url = slides[index];
        if (isVideo(url)) {
          const video = document.createElement('video');
          video.muted = true; video.playsInline = true; video.preload = 'metadata'; video.src = url;
          const play = document.createElement('span');
          play.className = 'review-play'; play.textContent = '▶ Смотреть видео';
          photo.replaceChildren(video, play);
        } else {
          const img = document.createElement('img');
          img.alt = item.title; img.loading = 'lazy'; img.src = url;
          photo.replaceChildren(img);
        }
      }
      cover(0);
      if (slides.length > 1) {
        preview = open.cloneNode(false);
        preview.append(photo);
        card.append(preview);
        addPreviewControls(preview, slides, item.title, cover);
      } else {
        open.append(photo);
      }
    }
    const copy = document.createElement('div'); copy.className = 'journal-card-copy';
    if (key === 'events' && item.date) { const date = document.createElement('time'); date.dateTime = item.date; date.textContent = eventDate(item.date); copy.append(date); }
    const title = document.createElement('h3'); title.textContent = item.title; copy.append(title);
    if (item.text) { const text = document.createElement('p'); text.textContent = item.text; copy.append(text); }
    const more = document.createElement('span'); more.className = 'text-link'; more.textContent = slides.length ? 'Рассмотреть историю ↗' : 'Читать историю ↗'; copy.append(more);
    open.append(copy); card.append(open); target.append(card);
    function openStory() {
      $('#journal-title').textContent = item.title; $('#journal-text').textContent = item.text;
      $('#journal-date').textContent = key === 'events' && item.date ? eventDate(item.date) : key === 'reviews' ? 'Фото и отзывы покупательниц' : 'Проект Фарфории';
      $('#journal-source').hidden = !item.source; $('#journal-source').href = item.source || pageContent.sections.telegram;
      renderGallery($('#journal-gallery'), slides, item.title, Number(preview?.dataset.photoIndex || 0));
      $('#journal-dialog').showModal(); animateDialog($('#journal-dialog'));
      $('#journal-gallery video')?.play().catch(() => {});
    }
    open.addEventListener('click', openStory);
    preview?.addEventListener('click', openStory);
  });
}
const formatDate = date => new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {day:'numeric',month:'long',year:'numeric'});
const eventDate = date => `${new Date(date + 'T23:59:59') < new Date() ? 'Из архива · ' : ''}${formatDate(date)}`;
renderJournal('reviews'); renderJournal('events');
$('#journal-dialog').addEventListener('close', () => $('#journal-gallery video')?.pause());

function renderGallery(target, images, title, initialIndex = 0) {
  target.replaceChildren(); target.hidden = !images.length;
  if (!images.length) return;
  let index = 0;
  const stage = document.createElement('div'); stage.className = 'gallery-stage';
  const zoom = document.createElement('button'); zoom.type = 'button'; zoom.className = 'gallery-photo'; zoom.setAttribute('aria-label', 'Рассмотреть фотографию крупнее');
  const image = document.createElement('img'); image.alt = title; zoom.append(image); stage.append(zoom);
  const error = document.createElement('p'); error.className = 'gallery-error'; error.hidden = true; error.textContent = 'Фото не загрузилось. Попробуйте другой снимок или откройте публикацию мастера.'; stage.append(error);
  image.addEventListener('error', () => { error.hidden = false; }); image.addEventListener('load', () => { error.hidden = true; });
  const controls = document.createElement('div'); controls.className = 'gallery-controls'; controls.hidden = images.length < 2;
  const previous = document.createElement('button'); previous.type = 'button'; previous.textContent = '←'; previous.setAttribute('aria-label','Назад');
  const status = document.createElement('span'); status.setAttribute('aria-live','polite');
  const next = document.createElement('button'); next.type = 'button'; next.textContent = '→'; next.setAttribute('aria-label','Вперёд');
  controls.append(previous,status,next);
  const thumbs = document.createElement('div'); thumbs.className = 'gallery-thumbs'; thumbs.hidden = images.length < 2; thumbs.setAttribute('role','group'); thumbs.setAttribute('aria-label','Выбор кадра');
  const buttons = images.map((url,i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.setAttribute('aria-label', `${isVideo(url) ? 'Видео' : 'Фото'} ${i+1}`);
    if (isVideo(url)) b.textContent = '▶';
    else {
      const img = document.createElement('img'); img.src = url; img.alt = ''; img.loading = 'lazy'; b.append(img);
    }
    b.addEventListener('click', () => show(i)); thumbs.append(b); return b;
  });
  function show(i) {
    index = (i + images.length) % images.length;
    const url = images[index];
    const previousVideo = stage.querySelector('video');
    if (previousVideo) { previousVideo.pause(); previousVideo.remove(); }
    error.hidden = true;
    zoom.hidden = isVideo(url);
    if (zoom.hidden) {
      const video = document.createElement('video');
      video.controls = true; video.playsInline = true; video.preload = 'metadata';
      video.setAttribute('aria-label', title);
      video.src = url;
      video.addEventListener('error', () => { error.textContent = 'Видео не загрузилось.'; error.hidden = false; });
      stage.prepend(video);
    } else {
      error.textContent = 'Фото не загрузилось. Попробуйте другой снимок или откройте публикацию мастера.';
      image.src = url; image.alt = `${title}. Фото ${index+1} из ${images.length}`;
    }
    status.textContent = `${index+1} / ${images.length}`;
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
  }
  previous.addEventListener('click', () => show(index-1)); next.addEventListener('click', () => show(index+1));
  target.onkeydown = event => { if (event.target.tagName !== 'VIDEO' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) { event.preventDefault(); show(index+(event.key === 'ArrowLeft' ? -1 : 1)); } };
  if (images.length > 1) enablePhotoSwipe(zoom, step => show(index + step));
  zoom.addEventListener('click', () => {
    $('#photo-large').src = images[index]; $('#photo-large').alt = image.alt;
    $('#photo-zoom').classList.remove('is-zoomed'); $('#photo-zoom').setAttribute('aria-pressed','false'); $('#photo-zoom').setAttribute('aria-label','Увеличить фотографию');
    $('#photo-dialog').showModal();
  });
  target.append(stage, controls, thumbs); show(initialIndex);
}
$('#photo-zoom').addEventListener('click', () => {
  const zoom = $('#photo-zoom'); const active = zoom.classList.toggle('is-zoomed');
  zoom.setAttribute('aria-pressed',String(active)); zoom.setAttribute('aria-label',active ? 'Уменьшить фотографию' : 'Увеличить фотографию');
});

const workPhotos = works.map(work => [...new Set([work.image, ...(work.images || [])])]);
works.forEach((work, index) => {
  const card = document.createElement('article');
  card.className = 'work-card';
  card.dataset.reveal = '';
  card.dataset.types = work.types.join(' ');
  card.style.setProperty('--reveal-delay', `${index % 3 * 80}ms`);
  card.innerHTML = `<button type="button" class="work-photo media" data-work="${index}" aria-label="Рассмотреть: ${escapeHTML(work.name)}"><img src="${escapeHTML(work.image)}" alt="${escapeHTML(work.name)}, украшение Ирины Маркиной" loading="lazy" width="600" height="750"><span class="image-fallback" hidden>Фото не загрузилось. Откройте карточку, чтобы перейти к публикации.</span><span class="work-category">${escapeHTML(work.category)}</span></button><div class="work-info"><div><h3>${escapeHTML(work.name)}</h3><p>${escapeHTML(work.detail)}</p>${work.price ? `<p class="work-price">${escapeHTML(work.price)}</p>` : ''}<button type="button" class="work-open text-link" data-work="${index}" aria-label="Подробнее: ${escapeHTML(work.name)}">Подробнее${arrow}</button></div><span>${String(index + 1).padStart(2, '0')}</span></div>`;
  addPreviewControls(card.querySelector('.work-photo'), workPhotos[index], work.name);
  grid.append(card);
});

$$('.media img').forEach(img => {
  const media = img.closest('.media');
  const fallback = media.querySelector('.image-fallback');
  const loaded = () => {
    media.classList.add('is-loaded');
    img.hidden = false;
    if (fallback) fallback.hidden = true;
  };
  const failed = () => {
    img.hidden = true;
    if (fallback) fallback.hidden = false;
  };
  img.addEventListener('load', loaded);
  img.addEventListener('error', failed);
  if (img.complete) img.naturalWidth > 0 ? loaded() : failed();
});

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: .12 });
document.body.classList.add('motion-ready');
$$('[data-reveal]').forEach(el => revealObserver.observe(el));

const workCards = $$('.work-card');
const mobileWorks = matchMedia('(max-width: 600px)');
let currentWorkFilter = 'all';
let currentWorkPage = 0;
const categoryArea = $('.mobile-categories');
const categoryPages = $('.mobile-category-pages');
const categoryBack = $('.mobile-categories-back');
const categoryCollections = (pageContent.collections ?? defaultCollections).filter(collection => !earringSeries.has(collection.id));
const matchingWorks = id => works.filter(work => work.types.some(type => type === id || (id === 'earrings' && earringSeries.has(type))));
function enableCategoryPhotoSwipe(button, image, items) {
  const images = [...new Set(items.map(item => item.image).filter(Boolean))];
  if (images.length < 2) return;
  let index = 0;
  const hint = document.createElement('span');
  hint.className = 'category-swipe-hint';
  hint.setAttribute('aria-hidden', 'true');
  const updateHint = () => { hint.textContent = `↔ Листайте фото · ${index + 1} / ${images.length}`; };
  updateHint();
  image.after(hint);
  enablePhotoSwipe(button, step => {
    index = (index + step + images.length) % images.length;
    image.src = images[index];
    updateHint();
  });
}
earringFilters.querySelectorAll('[data-filter]').forEach(button => {
  const items = matchingWorks(button.dataset.filter);
  if (!items.length) { button.classList.add('empty-series'); return; }
  const image = document.createElement('img'); image.src = items[0].image; image.alt = ''; image.loading = 'lazy';
  const name = document.createElement('strong'); name.textContent = button.textContent;
  button.replaceChildren(image, name);
  enableCategoryPhotoSwipe(button, image, items);
});
const populatedCategories = categoryCollections.map(collection => ({...collection, items: matchingWorks(collection.id)})).filter(collection => collection.items.length);
const modelWord = count => count % 100 >= 11 && count % 100 <= 14 ? 'моделей' : count % 10 === 1 ? 'модель' : count % 10 >= 2 && count % 10 <= 4 ? 'модели' : 'моделей';
for (let i = 0; i < populatedCategories.length; i += 4) {
  const page = document.createElement('div'); page.className = 'mobile-category-page';
  populatedCategories.slice(i, i + 4).forEach(collection => {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'mobile-category-card';
    const image = document.createElement('img'); image.src = collection.items[0].image; image.alt = ''; image.loading = 'lazy';
    const name = document.createElement('strong'); name.textContent = collection.name;
    const count = document.createElement('span'); count.textContent = `${collection.items.length} ${modelWord(collection.items.length)}`;
    button.append(image, name, count);
    enableCategoryPhotoSwipe(button, image, collection.items);
    button.addEventListener('click', () => openMobileCategory(collection.id));
    page.append(button);
  });
  categoryPages.append(page);
}
let categoryPage = 0;
function showCategoryPage() {
  [...categoryPages.children].forEach((page, index) => page.hidden = index !== categoryPage);
  $('.category-prev').disabled = categoryPage === 0;
  $('.category-next').disabled = categoryPage >= categoryPages.children.length - 1;
  $('.category-dots').textContent = `${categoryPage + 1} / ${categoryPages.children.length}`;
  $('.mobile-category-nav').hidden = categoryPages.children.length <= 1;
}
function openMobileCategory(id) {
  document.querySelectorAll('[data-filter]').forEach(button => { if (button.dataset.filter === id) button.click(); });
  $('#works').classList.add('mobile-category-open'); categoryBack.hidden = false;
  categoryBack.scrollIntoView({behavior: scrollBehavior(), block: 'start'});
}
categoryBack.addEventListener('click', () => {
  $('#works').classList.remove('mobile-category-open'); categoryBack.hidden = true;
  document.querySelector('[data-filter="all"]').click();
  $('.mobile-catalog-title').scrollIntoView({behavior: scrollBehavior(), block: 'start'});
});
$('.mobile-all-works').addEventListener('click', () => openMobileCategory('all'));
$('.category-prev').addEventListener('click', () => { if (categoryPage > 0) { categoryPage--; showCategoryPage(); } });
$('.category-next').addEventListener('click', () => { if (categoryPage < categoryPages.children.length - 1) { categoryPage++; showCategoryPage(); } });
let categoryTouchX = null;
categoryPages.addEventListener('touchstart', event => { categoryTouchX = event.target.closest('.mobile-category-card') ? null : event.touches[0].clientX; }, {passive:true});
categoryPages.addEventListener('touchend', event => { if (categoryTouchX === null) return; const delta = event.changedTouches[0].clientX - categoryTouchX; categoryTouchX = null; if (Math.abs(delta) > 60) { categoryPage = Math.max(0, Math.min(categoryPages.children.length - 1, categoryPage + (delta < 0 ? 1 : -1))); showCategoryPage(); } }, {passive:true});
showCategoryPage();
function showWorkPage(scroll = false) {
  const filtered = workCards.filter(card => currentWorkFilter === 'all' || card.dataset.types.split(' ').some(type => type === currentWorkFilter || (currentWorkFilter === 'earrings' && earringSeries.has(type))));
  const pageSize = mobileWorks.matches ? 4 : 6;
  const pageCount = Math.ceil(filtered.length / pageSize);
  currentWorkPage = Math.min(currentWorkPage, Math.max(0, pageCount - 1));
  const visible = new Set(filtered.slice(currentWorkPage * pageSize, (currentWorkPage + 1) * pageSize));
  workCards.forEach(card => {
    card.hidden = !visible.has(card);
    if (!card.hidden) card.classList.add('is-visible');
  });
  $('#empty-state').hidden = filtered.length > 0;
  $('#works .works-pagination').hidden = pageCount <= 1;
  $('#works .works-page-line').hidden = pageCount <= 1;
  $('#works .works-swipe-hint').hidden = pageCount <= 1;
  $('#works-previous').disabled = currentWorkPage === 0;
  $('#works-next').disabled = currentWorkPage >= pageCount - 1;
  $('[data-works-page=previous]').disabled = currentWorkPage === 0;
  $('[data-works-page=next]').disabled = currentWorkPage >= pageCount - 1;
  $('#works-page-status').textContent = `Страница ${currentWorkPage + 1} из ${pageCount}`;
  if (scroll) grid.scrollIntoView({behavior: scrollBehavior(), block: 'start'});
}
$$('[data-filter]').forEach(button => button.addEventListener('click', () => {
  currentWorkFilter = button.dataset.filter;
  const selectedName = currentWorkFilter === 'all' ? 'Все работы' : (pageContent.collections ?? defaultCollections).find(collection => collection.id === currentWorkFilter)?.name || '';
  const earringsName = (pageContent.collections ?? defaultCollections).find(collection => collection.id === 'earrings')?.name || 'Серьги';
  $('.mobile-selected-category').textContent = earringSeries.has(currentWorkFilter) ? `${earringsName} / ${selectedName}` : selectedName;
  currentWorkPage = 0;
  earringFilters.hidden = !(currentWorkFilter === 'earrings' || earringSeries.has(currentWorkFilter));
  $$('[data-filter]').forEach(other => {
    const selected = other === button || (other.dataset.filter === 'earrings' && earringSeries.has(currentWorkFilter));
    other.classList.toggle('is-current', selected);
    other.setAttribute('aria-pressed', String(selected));
  });
  showWorkPage();
}));
function changeWorkPage(step) {
  const button = $(step < 0 ? '#works-previous' : '#works-next');
  if (button.disabled || $('#works .works-pagination').hidden) return;
  currentWorkPage += step; showWorkPage();
}
$('#works-previous').addEventListener('click', () => changeWorkPage(-1));
$('#works-next').addEventListener('click', () => changeWorkPage(1));
$('[data-works-page=previous]').addEventListener('click', () => { changeWorkPage(-1); grid.scrollIntoView({behavior:scrollBehavior(), block:'start'}); });
$('[data-works-page=next]').addEventListener('click', () => { changeWorkPage(1); grid.scrollIntoView({behavior:scrollBehavior(), block:'start'}); });
function enablePageSwipe(target, change, canMove) {
  let start = null, dragging = false, offset = 0, moving = false;
  const easing = 'cubic-bezier(.22, 1, .36, 1)';
  const reset = () => { target.style.transform = ''; target.style.willChange = ''; };
  function settle(from) {
    reset();
    if (!reduceMotion.matches && from) target.animate([{transform:`translateX(${from}px)`}, {transform:'translateX(0)'}], {duration:250,easing});
  }
  target.addEventListener('touchstart', event => {
    if (moving || event.touches.length !== 1 || event.target.closest('.preview-controls') || (matchMedia('(max-width: 600px)').matches && event.target.closest('.work-card .swipe-photo'))) { start = null; return; }
    target.getAnimations().forEach(animation => animation.cancel());
    start = {x:event.touches[0].clientX, y:event.touches[0].clientY}; dragging = false; offset = 0;
  }, {passive:true});
  target.addEventListener('touchmove', event => {
    if (!start || event.touches.length !== 1) return;
    const dx = event.touches[0].clientX - start.x, dy = event.touches[0].clientY - start.y;
    if (!dragging && Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { start = null; return; }
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5) dragging = true;
    if (!dragging) return;
    if (event.cancelable) event.preventDefault();
    if (reduceMotion.matches) return;
    const direction = dx < 0 ? 1 : -1;
    offset = Math.max(-target.clientWidth, Math.min(target.clientWidth, dx * (canMove(direction) ? 1 : .2)));
    target.style.willChange = 'transform'; target.style.transform = `translateX(${offset}px)`;
  }, {passive:false});
  target.addEventListener('touchcancel', () => { start = null; dragging = false; settle(offset); offset = 0; });
  target.addEventListener('touchend', async event => {
    if (!start || event.touches.length || !event.changedTouches.length) { start = null; settle(offset); offset = 0; return; }
    const dx = event.changedTouches[0].clientX - start.x, dy = event.changedTouches[0].clientY - start.y;
    start = null;
    const step = dx < 0 ? 1 : -1;
    if (!dragging || Math.abs(dx) <= 45 || Math.abs(dx) <= Math.abs(dy) * 1.5) { settle(offset); offset = 0; return; }
    if (event.cancelable) event.preventDefault();
    if (!canMove(step)) { settle(offset); offset = 0; return; }
    if (reduceMotion.matches) { reset(); change(step); return; }
    moving = true;
    const width = target.clientWidth, from = offset;
    reset();
    const outgoing = target.animate([{transform:`translateX(${from}px)`}, {transform:`translateX(${-step * width}px)`}], {duration:180,easing,fill:'forwards'});
    try { await outgoing.finished; } catch { moving = false; return; }
    change(step); outgoing.cancel();
    const incoming = target.animate([{transform:`translateX(${step * width}px)`}, {transform:'translateX(0)'}], {duration:260,easing});
    try { await incoming.finished; } catch { /* An interrupted transition is safe to end. */ }
    moving = false; offset = 0;
  }, {passive:false});
}
enablePageSwipe(grid, changeWorkPage, step => !$(step < 0 ? '#works-previous' : '#works-next').disabled && !$('#works .works-pagination').hidden);
function paginateJournal(key) {
  const section = $('#' + key), target = $('#' + key + '-grid');
  const cards = [...target.querySelectorAll('.journal-card')];
  const side = section.querySelector('.works-pagination'), bottom = section.querySelector('.pager-bottom');
  const hint = section.querySelector('.works-swipe-hint');
  const previous = section.querySelectorAll('.pager-previous'), next = section.querySelectorAll('.pager-next');
  const narrow = matchMedia('(max-width: 600px)'), medium = matchMedia('(max-width: 1100px)');
  let page = 0, pages = 0;
  function show() {
    const count = narrow.matches ? 1 : medium.matches ? 2 : 3;
    pages = Math.ceil(cards.length / count); page = Math.min(page, Math.max(0, pages - 1));
    cards.forEach((card, index) => { card.hidden = index < page * count || index >= (page + 1) * count; if (!card.hidden) card.classList.add('is-visible'); });
    side.hidden = bottom.hidden = hint.hidden = pages <= 1;
    previous.forEach(button => button.disabled = page === 0);
    next.forEach(button => button.disabled = page >= pages - 1);
    section.querySelector('.journal-page-status').textContent = `Страница ${page + 1} из ${pages}`;
  }
  function change(step) { if (page + step < 0 || page + step >= pages) return; page += step; show(); }
  for (const [buttons, step] of [[previous,-1],[next,1]]) buttons.forEach(button => button.addEventListener('click', () => {
    change(step); if (button.closest('.pager-bottom')) target.scrollIntoView({behavior:scrollBehavior(),block:'start'});
  }));
  enablePageSwipe(target, change, step => page + step >= 0 && page + step < pages);
  for (const breakpoint of [narrow, medium]) breakpoint.addEventListener('change', () => { page = 0; show(); });
  show();
}
paginateJournal('reviews'); paginateJournal('events');
mobileWorks.addEventListener('change', () => { currentWorkPage = 0; showWorkPage(); });
showWorkPage();

let currentStory = 0;
let storyTimer;
let stageVisible = false;
let manuallyPaused = false;
let hovered = false, storySwiping = false;
const stage = $('.hero-stage');
const pauseButton = $('#pause-slides');
function syncStories() {
  clearTimeout(storyTimer);
  const paused = manuallyPaused || reduceMotion.matches;
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.setAttribute('aria-label', reduceMotion.matches
    ? 'Автоматическая смена фото отключена настройкой уменьшения движения'
    : paused ? 'Продолжить смену фото' : 'Приостановить смену фото');
  pauseButton.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
  pauseButton.disabled = reduceMotion.matches;
  if (!paused && stageVisible && !hovered && !storySwiping && !document.hidden) {
    storyTimer = setTimeout(() => {
      showStory((currentStory + 1) % stories.length);
      syncStories();
    }, 5500);
  }
}
function showStory(index) {
  currentStory = index;
  $$('[data-slide-image]').forEach((image, i) => {
    if ((i === index || i === index + 1) && !image.hasAttribute('src')) image.src = stories[i].image;
    image.classList.toggle('is-current', i === index);
    image.setAttribute('aria-hidden', String(i !== index));
  });
  $$('[data-slide]').forEach((button, i) => {
    button.classList.toggle('is-current', i === index);
    button.setAttribute('aria-pressed', String(i === index));
  });
  const dot = dots.children[index];
  dots.scrollLeft = dot.offsetLeft - (dots.clientWidth - dot.offsetWidth) / 2;
  $('#slide-current').textContent = String(index + 1).padStart(2, '0');
}
new IntersectionObserver(entries => {
  stageVisible = entries[0].isIntersecting;
  syncStories();
}, { threshold: .3 }).observe(stage);
$$('[data-slide]').forEach(button => button.addEventListener('click', () => {
  showStory(Number(button.dataset.slide));
  syncStories();
}));
pauseButton.addEventListener('click', () => { manuallyPaused = !manuallyPaused; syncStories(); });
stage.addEventListener('mouseenter', () => { hovered = true; syncStories(); });
stage.addEventListener('mouseleave', () => { hovered = false; syncStories(); });
stage.addEventListener('focusin', () => { hovered = true; syncStories(); });
stage.addEventListener('focusout', event => {
  if (!stage.contains(event.relatedTarget)) { hovered = false; syncStories(); }
});
const heroTrack = $('.hero-track');
heroTrack.addEventListener('touchstart', () => { storySwiping = true; syncStories(); }, {passive:true});
for (const name of ['touchend', 'touchcancel']) heroTrack.addEventListener(name, () => { storySwiping = false; syncStories(); }, {passive:true});
enablePageSwipe(heroTrack, step => {
  const photos = $$('[data-slide-image]');
  photos.forEach(photo => photo.style.transition = 'none');
  showStory((currentStory + step + stories.length) % stories.length);
  void heroTrack.offsetHeight;
  photos.forEach(photo => photo.style.transition = '');
  syncStories();
}, () => stories.length > 1);
document.addEventListener('visibilitychange', syncStories);
reduceMotion.addEventListener('change', syncStories);
showStory(0);
syncStories();

// Word activation is tied to scroll progress, rather than replaying a timed headline loop.
const tagline = $('.tagline-text');
$$('.tagline-line').forEach(line => {
  const words = line.textContent.split(' ');
  line.replaceChildren(...words.flatMap((word, index) => {
    const span = document.createElement('span');
    span.className = 'tagline-word';
    span.textContent = word;
    return index ? [document.createTextNode(' '), span] : [span];
  }));
});
const taglineWords = $$('.tagline-word');
let taglineVisible = false;
let pendingTaglineFrame = false;
function paintTagline() {
  pendingTaglineFrame = false;
  const box = tagline.getBoundingClientRect();
  const progress = Math.max(0, Math.min(1, (innerHeight * .85 - box.top) / (box.height + innerHeight * .15)));
  taglineWords.forEach((word, i) => word.classList.toggle('is-lit', reduceMotion.matches || progress >= i / taglineWords.length));
}
const taglineObserver = new IntersectionObserver(entries => {
  taglineVisible = entries[0].isIntersecting;
  if (taglineVisible) paintTagline();
});
taglineObserver.observe(tagline);
window.addEventListener('scroll', () => {
  if (taglineVisible && !pendingTaglineFrame) {
    pendingTaglineFrame = true;
    requestAnimationFrame(paintTagline);
  }
}, { passive: true });
window.addEventListener('resize', () => { if (taglineVisible) paintTagline(); });
reduceMotion.addEventListener('change', paintTagline);

const enteringDialogs = new WeakMap();
const closingDialogs = new WeakMap();
function animateDialog(dialog) {
  if (reduceMotion.matches) return;
  const animation = dialog.animate([
    { opacity: 0, transform: 'translateY(24px) scale(.985)' },
    { opacity: 1, transform: 'translateY(0) scale(1)' },
  ], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
  enteringDialogs.set(dialog, animation);
  animation.finished.then(() => {
    if (enteringDialogs.get(dialog) === animation) enteringDialogs.delete(dialog);
  }).catch(() => {});
}
function closeDialog(dialog) {
  if (!dialog.open) return Promise.resolve();
  if (closingDialogs.has(dialog)) return closingDialogs.get(dialog);
  const finished = (async () => {
    if (reduceMotion.matches) { dialog.close(); return; }
    const style = getComputedStyle(dialog);
    const from = { opacity: style.opacity, transform: style.transform };
    enteringDialogs.get(dialog)?.cancel();
    enteringDialogs.delete(dialog);
    dialog.classList.add('is-closing');
    const animation = dialog.animate([
      from,
      { opacity: 0, transform: 'translateY(16px) scale(.985)' },
    ], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    try { await animation.finished; } catch { /* Finish closing if the animation is cancelled. */ }
    dialog.close();
    animation.cancel();
    dialog.classList.remove('is-closing');
  })().finally(() => closingDialogs.delete(dialog));
  closingDialogs.set(dialog, finished);
  return finished;
}
$$('[data-close]').forEach(button => button.addEventListener('click', () => closeDialog(button.closest('dialog'))));
$$('dialog').forEach(dialog => dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDialog(dialog);
}));
$$('dialog').forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target !== dialog || dialog.classList.contains('mobile-menu')) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(dialog);
}));
const workDialog = $('#work-dialog');
let selectedWork = works[0];
$$('[data-work]').forEach(button => button.addEventListener('click', () => {
  const workIndex = Number(button.dataset.work);
  const photo = button.closest('.work-card').querySelector('.work-photo');
  selectedWork = works[workIndex];
  renderGallery($('#work-gallery'), workPhotos[workIndex], selectedWork.name, Number(photo.dataset.photoIndex || 0));
  $('#work-title').textContent = selectedWork.name;
  $('#work-type').textContent = `${selectedWork.category} · ${selectedWork.detail}`;
  $('#work-description').textContent = selectedWork.description;
  $('#work-price').textContent = selectedWork.price || '';
  $('#work-price').hidden = !selectedWork.price;
  $('#work-source').href = selectedWork.source || pageContent.sections.telegram;
  $('#work-source').hidden = !selectedWork.source;
  workDialog.showModal();
  animateDialog(workDialog);
}));
$('#choose-work').addEventListener('click', async () => {
  $('#selected-work').value = selectedWork.id;
  $('#message-result').hidden = true;
  await closeDialog(workDialog);
  $('#contact').scrollIntoView({ behavior: scrollBehavior() });
  $('#wishes').focus({ preventScroll: true });
});

const menuDialog = $('#mobile-menu');
const menuToggle = $('.menu-toggle');
menuToggle.addEventListener('click', () => {
  if (menuDialog.open) { closeDialog(menuDialog); return; }
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', 'Закрыть меню');
  menuDialog.showModal();
  animateDialog(menuDialog);
  requestAnimationFrame(() => menuDialog.classList.add('is-open'));
});
menuDialog.addEventListener('close', () => {
  menuDialog.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Открыть меню');
});
$$('#mobile-menu nav a').forEach(link => link.addEventListener('click', async event => {
  event.preventDefault();
  await closeDialog(menuDialog);
  if (location.hash !== link.hash) location.hash = link.hash;
  else $(link.hash)?.scrollIntoView({ behavior: scrollBehavior() });
}));
matchMedia('(min-width:801px)').addEventListener('change', event => { if (event.matches && menuDialog.open) closeDialog(menuDialog); });
const navObserver = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  $$('.desktop-links a').forEach(link => {
    if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}), { rootMargin: '-20% 0px -60% 0px' });
['#works', '#maker', '#reviews', '#events', '#questions'].forEach(id => navObserver.observe($(id)));

$('#contact-form').addEventListener('submit', event => {
  event.preventDefault();
  const wishes = $('#wishes');
  if (!wishes.value.trim()) {
    $('#wishes-error').textContent = 'Напишите несколько слов о вашем украшении, чтобы подготовить сообщение.';
    $('#wishes-error').hidden = false;
    wishes.setAttribute('aria-invalid', 'true');
    wishes.focus();
    return;
  }
  wishes.removeAttribute('aria-invalid');
  $('#wishes-error').hidden = true;
  const work = works.find(item => item.id === $('#selected-work').value);
  $('#message-text').value = [
    'Ирина, здравствуйте! Увидела ваши украшения на сайте «Фарфория».',
    `Мне интересно: ${work?.name || $('#selected-work').value}.`,
    work?.source ? `Понравилась работа: ${work.source}` : '',
    $('#occasion').value.trim() ? `Повод: ${$('#occasion').value.trim()}` : '',
    `Мои пожелания: ${wishes.value.trim()}`,
    'Подскажите, пожалуйста, возможность заказа, стоимость, сроки и способ получения.',
  ].filter(Boolean).join('\n\n');
  $('#message-result').hidden = false;
  $('#copy-status').textContent = 'Сообщение подготовлено. Скопируйте его и отправьте Ирине в диалоге.';
  $('#message-result').scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
});
$('#contact-form').addEventListener('input', event => {
  if (event.target.id !== 'message-text') $('#message-result').hidden = true;
  if (event.target.id === 'wishes' && event.target.value.trim()) {
    $('#wishes-error').hidden = true;
    event.target.removeAttribute('aria-invalid');
  }
});
$('#selected-work').addEventListener('change', () => { $('#message-result').hidden = true; });
$('#copy-message').addEventListener('click', async () => {
  const field = $('#message-text');
  try {
    await navigator.clipboard.writeText(field.value);
    $('#copy-status').textContent = 'Текст скопирован. Откройте диалог VK, вставьте сообщение и отправьте его Ирине.';
  } catch {
    field.focus();
    field.select();
    $('#copy-status').textContent = 'Не удалось скопировать автоматически. Текст выделен, скопируйте его вручную.';
  }
});

const info = {
  privacy: { title: 'Конфиденциальность', paragraphs: [
    'Текст обращения подготавливается в вашем браузере. Сайт не отправляет его Ирине автоматически и не сохраняет заявки на сервере.',
    'Веб сервер ведёт стандартный журнал обращений. Он может содержать IP адрес, время запроса, адрес страницы и сведения о браузере.',
    'На сайте используется Яндекс.Метрика: статистика посещений, карта кликов и Вебвизор. Сервис получает технические сведения о посещении и действиях на сайте и может использовать cookies. Содержимое полей обращения скрыто от записи Вебвизора.',
    'Шрифт загружается из Google Fonts. Ссылки на VK, Telegram и Instagram открывают внешние сервисы, где действуют их собственные правила обработки данных.',
    'Форма не запрашивает платёжные данные. Не указывайте в ней информацию, которую не хотите передавать в личном диалоге с мастером.',
  ] },
  terms: { title: 'Условия обращения', paragraphs: [
    'На странице представлены примеры работ Ирины Маркиной. Галерея не подтверждает наличие украшения или возможность его точного повтора.',
    'Подготовка сообщения не оформляет заказ. Стоимость, материалы, сроки, оплату и способ получения необходимо согласовать непосредственно с мастером.',
    `Контакты и фотографии взяты из авторского канала «Фарфория». Уточнить актуальные условия можно по телефону ${pageContent.sections.phoneLabel} или в личном диалоге VK.`,
  ] },
};
$$('[data-info]').forEach(button => button.addEventListener('click', () => {
  const content = info[button.dataset.info];
  $('#info-title').textContent = content.title;
  $('#info-content').replaceChildren(...content.paragraphs.map(text => {
    const p = document.createElement('p'); p.textContent = text; return p;
  }));
  $('#info-dialog').showModal();
  animateDialog($('#info-dialog'));
}));
