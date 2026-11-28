/* offers.js — عروض المنتجات (سعر قديم مشطوب + سعر العرض) وشكاوى الزبائن */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util, esc = U.esc;
  var KEY = 'sm_offers_v1', QKEY = 'sm_cmp_queue_v1';
  var O = SM.offers = {};
  var live = [];

  function liveOf(arr, now) {
    now = now || Date.now();
    return (arr || []).filter(function (p) {
      if (p.active === false) return false;
      if (p.starts_at && Date.parse(p.starts_at) > now) return false;
      if (p.ends_at && Date.parse(p.ends_at) < now) return false;
      return Number(p.promo_price) > 0 && Number(p.promo_price) < Number(p.old_price);
    }).sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
  }
  O.live = liveOf;
  O.cached = function () { live = liveOf((U.lsGet(KEY, { list: [] }).list) || []); return live; };
  O.imageUrl = function (p) { return p.image_path ? SM.supa.publicUrl('banners', p.image_path) + (p.updated_at ? '?v=' + encodeURIComponent(p.updated_at) : '') : ''; };
  O.fetch = function (opts) {
    opts = opts || {};
    if (!SM.supa.configured()) return Promise.resolve({ list: O.cached(), offline: true });
    var q = 'promotions?select=id,barcode,name,old_price,promo_price,image_path,starts_at,ends_at,sort_order,active,updated_at&order=sort_order.asc,created_at.desc';
    return SM.supa.rest(q, { auth: !!opts.auth }).then(function (r) {
      r = Array.isArray(r) ? r : [];
      if (opts.auth) return { list: r, offline: false };
      U.lsSet(KEY, { at: Date.now(), list: r });
      live = liveOf(r);
      live.forEach(function (p) { if (p.image_path) { var im = new Image(); im.crossOrigin = 'anonymous'; im.src = O.imageUrl(p); } });
      return { list: live, offline: false };
    }).catch(function (e) { if (opts.auth) throw e; return { list: O.cached(), offline: true }; });
  };
  O.forBarcode = function (code) {
    if (!code) return null;
    for (var i = 0; i < live.length; i++) if (live[i].barcode === code) return live[i];
    return null;
  };
  O.percent = function (p) { return Math.round((1 - Number(p.promo_price) / Number(p.old_price)) * 100); };
  O.cardHtml = function (p, i) {
    var u = O.imageUrl(p), cu = esc(U.cfg().CURRENCY || 'دج');
    return '<button class="pcard" type="button" data-o="' + i + '"><div class="im">' + (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" crossorigin="anonymous">' : '<svg class="ic"><use href="#i-cart"/></svg>') + '</div>' +
      '<span class="off">-' + O.percent(p) + '%</span>' +
      '<div class="bd"><div class="nm" dir="auto">' + esc(p.name) + '</div><div class="pr"><b>' + esc(U.fmt(p.promo_price)) + ' <small>' + cu + '</small></b><s>' + esc(U.fmt(p.old_price)) + '</s></div></div></button>';
  };

  /* ---------- الشكاوى ---------- */
  O.validate = function (d) {
    if (!/^[0-9+ ]{8,16}$/.test(String(d.phone || '').trim())) return 'اكتب رقم هاتف صحيحاً (أرقام فقط).';
    if (String(d.message || '').trim().length < 3) return 'اكتب شكواك.';
    if (Date.now() - U.lsGet('sm_cmp_last', 0) < 30000) return 'انتظر قليلاً قبل إرسال شكوى أخرى.';
    return '';
  };
  function clean(d) { var c = { phone: String(d.phone).replace(/\s+/g, ' ').trim(), message: String(d.message).trim().slice(0, 1000) }; var n = String(d.name || '').trim().slice(0, 80); if (n) c.name = n; return c; }
  function post(c) { return SM.supa.rest('complaints', { method: 'POST', body: c, headers: { Prefer: 'return=minimal' } }); }
  O.submit = function (d) {
    var c = clean(d);
    return post(c).then(function () { U.lsSet('sm_cmp_last', Date.now()); return 'sent'; }).catch(function (e) {
      if (!e.status || e.status >= 500) {   // لا اتصال: نحفظها ونرسلها لاحقاً تلقائياً
        var q = U.lsGet(QKEY, []); q.push(c); U.lsSet(QKEY, q.slice(-5)); U.lsSet('sm_cmp_last', Date.now()); return 'queued';
      }
      if (e.status === 429 || /too many/i.test(e.message || '')) throw new Error('أرسلت عدة شكاوى مؤخراً. حاول لاحقاً.');
      throw new Error('تعذّر الإرسال. تأكد من الرقم والنص.');
    });
  };
  var flushing = false;
  O.flush = function () {
    var q = U.lsGet(QKEY, []);
    if (flushing || !q.length || navigator.onLine === false || !SM.supa.configured()) return;
    flushing = true;
    var next = q[0], done = function () { U.lsSet(QKEY, U.lsGet(QKEY, []).slice(1)); flushing = false; O.flush(); };
    post(next).then(done).catch(function (e) {
      if (e && e.status && e.status < 500 && e.status !== 429) done(); else flushing = false;   // خطأ مؤقت: نعيد المحاولة لاحقاً
    });
  };
})();
