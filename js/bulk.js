/* bulk.js — المنتجات السائبة (بقوليات...) تُباع بالكيلوغرام + قراءة ملصقات الميزان
   باركود الميزان (EAN-13 يبدأ بـ 2): [2][x][كود المنتج 5 أرقام][الوزن بالغرام 5 أرقام][رقم تحقق]
   مثال: 2500077017003 ← المنتج 77 ، الوزن 1.700 كغ */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util, esc = U.esc;
  var KEY = 'sm_bulk_v1';
  var B = SM.bulk = {};
  var list = [];

  B.cached = function () { list = (U.lsGet(KEY, { list: [] }).list) || []; return list; };
  B.imageUrl = function (it) { return it.image_path ? SM.supa.publicUrl('banners', it.image_path) + (it.updated_at ? '?v=' + encodeURIComponent(it.updated_at) : '') : ''; };
  B.fetch = function (opts) {
    opts = opts || {};
    if (!SM.supa.configured()) return Promise.resolve({ list: B.cached(), offline: true });
    var q = 'bulk_items?select=id,code,name,price,image_path,category,unit,active,sort_order,updated_at&order=sort_order.asc,name.asc';
    return SM.supa.rest(q, { auth: !!opts.auth }).then(function (r) {
      r = Array.isArray(r) ? r : [];
      if (opts.auth) return { list: r, offline: false };
      r = r.filter(function (x) { return x.active !== false; });
      U.lsSet(KEY, { at: Date.now(), list: r }); list = r;
      r.forEach(function (it) { if (it.image_path) { var im = new Image(); im.crossOrigin = 'anonymous'; im.src = B.imageUrl(it); } });
      return { list: r, offline: false };
    }).catch(function (e) { if (opts.auth) throw e; return { list: B.cached(), offline: true }; });
  };
  B.all = function () { return list; };
  B.byCode = function (n) { for (var i = 0; i < list.length; i++) if (list[i].code != null && Number(list[i].code) === n) return list[i]; return null; };
  B.label = function (it) { return it.code != null ? 'W' + ('00000' + it.code).slice(-5) : 'B' + String(it.id).replace(/-/g, '').slice(0, 10); };
  B.unitName = function (it) { return it.unit === 'piece' ? SM.t('unit.piece') : SM.t('unit.kg'); };
  B.groups = function (arr) { var g = [], m = {}; (arr || []).forEach(function (it, i) { var c = it.category || SM.t('common.noprice'); if (!m[c]) { m[c] = { name: c, items: [] }; g.push(m[c]); } m[c].items.push({ it: it, i: i }); }); return g; };
  /* منتج جاهز لورقة المنتج: السعر للكيلو، والكمية بالكيلو */
  B.toProduct = function (it, q) { return { n: it.name, b: B.label(it), p: Number(it.price), kg: it.unit !== 'piece', piece: it.unit === 'piece', q0: q || 1, nobar: it.code == null }; };
  /* قراءة باركود الميزان؛ يعيد null إذا لم يكن ملصق ميزان لمنتج معروف */
  B.parseScale = function (code) {
    var c = U.cfg(), pre = String(c.SCALE_PREFIX == null ? '2' : c.SCALE_PREFIX);
    code = String(code || '');
    if (!/^\d{13}$/.test(code) || code.indexOf(pre) !== 0) return null;
    var it = B.byCode(parseInt(code.substr(2, 5), 10)); if (!it || it.unit === 'piece') return null;
    var v = parseInt(code.substr(7, 5), 10), kg;
    if (c.SCALE_VALUE === 'price') kg = (v / 100) / Number(it.price); else kg = v / 1000;   // الافتراضي: الوزن بالغرام
    if (!(kg > 0)) return null;
    return { item: it, kg: Math.round(kg * 1000) / 1000 };
  };
  B.cardHtml = function (it, i) {
    var u = B.imageUrl(it), cu = esc(SM.cur());
    // بلا صورة: صف مضغوط (الاسم + السعر) بدل بطاقة كبيرة فارغة
    if (!u) return '<button class="prow" type="button" data-b="' + i + '"><span class="nm" dir="auto">' + esc(it.name) + '</span><b class="pr">' + esc(U.fmt(it.price)) + ' <small>' + cu + ' / ' + B.unitName(it) + '</small></b></button>';
    return '<button class="pcard" type="button" data-b="' + i + '"><div class="im">' + (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" crossorigin="anonymous">' : '<svg class="ic"><use href="#i-cart"/></svg>') + '</div>' +
      '<div class="bd"><div class="nm" dir="auto">' + esc(it.name) + '</div><div class="pr"><b style="color:var(--dg)">' + esc(U.fmt(it.price)) + ' <small>' + cu + ' / ' + B.unitName(it) + '</small></b></div></div></button>';
  };
})();
