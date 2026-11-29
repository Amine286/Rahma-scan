/* promo.js — مكوّن الإطار الترويجي المتحرك (عرض + جلب البانرات + تخزين للعمل بلا إنترنت) */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util, esc = U.esc;
  var CACHE_KEY = 'sm_banners_v1';
  var P = SM.promo = {};

  // ---- جلب البانرات: من Supabase، وإلا من آخر نسخة مخزنة في الهاتف ----
  P.fetch = function (opts) {
    opts = opts || {};
    var cached = U.lsGet(CACHE_KEY, null);
    if (!SM.supa.configured()) return Promise.resolve({ list: cached ? cached.list : [], offline: true, cached: !!cached });
    var q = 'banners?select=id,title,description,image_path,starts_at,ends_at,sort_order,active,updated_at&order=sort_order.asc,created_at.desc';
    return SM.supa.rest(q, { auth: !!opts.auth }).then(function (list) {
      list = Array.isArray(list) ? list : [];
      if (!opts.auth) { U.lsSet(CACHE_KEY, { at: Date.now(), list: list }); P.warm(list); }
      return { list: list, offline: false };
    }).catch(function (e) {
      if (opts.auth) throw e;
      return { list: cached ? cached.list : [], offline: true, cached: !!cached, error: e };
    });
  };
  // تسخين ذاكرة الصور (ليعمل البانر بلا إنترنت عبر Service Worker)
  P.warm = function (list) {
    list.forEach(function (b) { if (b.image_path) { var im = new Image(); im.crossOrigin = 'anonymous'; im.src = P.imageUrl(b); } });
  };
  P.imageUrl = function (b) {
    if (!b.image_path) return '';
    var v = b.updated_at ? ('?v=' + encodeURIComponent(b.updated_at)) : '';
    return SM.supa.publicUrl('banners', b.image_path) + v;
  };
  // البانرات الظاهرة الآن فقط: مفعّلة + ضمن تاريخها (على ساعة الجهاز)، مرتبة
  P.activeNow = function (list, now) {
    now = now || Date.now();
    return (list || []).filter(function (b) {
      if (!b.active) return false;
      if (b.starts_at && Date.parse(b.starts_at) > now) return false;
      if (b.ends_at && Date.parse(b.ends_at) < now) return false;
      return true;
    }).sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); }).slice(0, 8);
  };

  // ---- بناء شريحة ----
  P.slideHtml = function (b) {
    var img = b.image_path || b.preview_url ? '<img src="' + esc(b.preview_url || P.imageUrl(b)) + '" alt="' + esc(b.title) + '" crossorigin="anonymous" loading="lazy" draggable="false">' : '';
    var cap = (b.title || b.description) ? '<div class="cap">' + (b.title ? '<h3>' + esc(b.title) + '</h3>' : '') + (b.description ? '<p>' + esc(b.description) + '</p>' : '') + '</div>' : '';
    return '<div class="slide' + (img ? '' : ' noimg') + '">' + img + cap + '</div>';
  };
  P.defaultSlide = function () {
    var c = U.cfg();
    return { title: SM.t('promo.welcome', SM.storeName() || c.STORE_NAME || ''), description: SM.t('promo.default') };
  };

  // ---- مكوّن الإطار المتحرك ----
  // P.mount(el, banners, {seconds}) يرجع {destroy, go, index}
  P.mount = function (el, banners, opts) {
    opts = opts || {};
    if (el._promo) el._promo.destroy();
    var items = banners && banners.length ? banners : [P.defaultSlide()];
    var n = items.length, idx = 0, timer = null, drag = null;
    var secs = (opts.seconds || U.cfg().PROMO_SECONDS || 5) * 1000;
    el.className = 'promo'; el.setAttribute('role', 'region'); el.setAttribute('aria-roledescription', 'carousel'); el.setAttribute('aria-label', SM.t('promo.aria'));
    el.innerHTML = '<div class="promo-track">' + items.map(P.slideHtml).join('') + '</div>' +
      (n > 1 ? '<button type="button" class="promo-nav prev" aria-label="' + SM.t('promo.prev') + '"><svg class="ic"><use href="#i-chev-r"/></svg></button>' +
        '<button type="button" class="promo-nav next" aria-label="' + SM.t('promo.next') + '"><svg class="ic"><use href="#i-chev-l"/></svg></button>' +
        '<div class="promo-dots">' + items.map(function (_, i) { return '<button type="button" aria-label="' + SM.t('promo.slide', i + 1) + '" data-i="' + i + '"></button>'; }).join('') + '</div>' : '');
    var track = el.querySelector('.promo-track'), dots = U.qa('.promo-dots button', el);
    // الصور التي فشل تحميلها: نحوّل الشريحة إلى نص فقط
    U.qa('img', el).forEach(function (im) { im.addEventListener('error', function () { var s = im.closest('.slide'); im.remove(); if (s) s.classList.add('noimg'); }); });
    function render() {
      track.style.transform = 'translateX(' + (idx * 100) + '%)';
      dots.forEach(function (d, i) { d.classList.toggle('on', i === idx); });
      U.qa('.slide', el).forEach(function (s, i) { s.setAttribute('aria-hidden', i === idx ? 'false' : 'true'); });
    }
    function go(i) { idx = ((i % n) + n) % n; render(); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function start() {
      stop();
      if (n < 2 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      timer = setInterval(function () { if (!document.hidden) go(idx + 1); }, secs);
    }
    var api = { destroy: function () { stop(); document.removeEventListener('visibilitychange', onVis); el._promo = null; }, go: go, index: function () { return idx; }, count: n };
    function onVis() { if (document.hidden) stop(); else start(); }
    document.addEventListener('visibilitychange', onVis);
    if (n > 1) {
      el.querySelector('.prev').addEventListener('click', function () { go(idx - 1); start(); });
      el.querySelector('.next').addEventListener('click', function () { go(idx + 1); start(); });
      dots.forEach(function (d) { d.addEventListener('click', function () { go(Number(d.getAttribute('data-i'))); start(); }); });
      el.addEventListener('mouseenter', stop); el.addEventListener('mouseleave', start);
      // السحب بالإصبع/الفأرة
      el.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag = { x: e.clientX, id: e.pointerId, dx: 0 }; stop(); });
      el.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        drag.dx = e.clientX - drag.x;
        if (Math.abs(drag.dx) > 6) { if (!el.classList.contains('drag')) { el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (er) { /* لا شيء */ } } }
        if (el.classList.contains('drag')) track.style.transform = 'translateX(calc(' + (idx * 100) + '% + ' + drag.dx + 'px))';
      });
      var end = function (e) {
        if (!drag) return;
        var dx = drag.dx, was = el.classList.contains('drag'); drag = null; el.classList.remove('drag');
        if (was && Math.abs(dx) > 40) go(dx > 0 ? idx + 1 : idx - 1); else render();
        start();
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    render(); start();
    el._promo = api;
    return api;
  };
})();
