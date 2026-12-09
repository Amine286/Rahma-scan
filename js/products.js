/* products.js — تحميل الملف مرة واحدة وتخزينه في الهاتف، والبحث محلياً (يعمل بلا إنترنت) */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util;
  var P = SM.products = { ready: false, items: [], updated: '', version: '', fromCache: false };
  var byCode = {}, norms = [], alias = {};

  function stripZeros(c) { return String(c).replace(/^0+/, ''); }
  var baseData = null, ov = [];
  // يبني الفهرس من ملف الأسعار + تعديلات Supabase (إضافة/تغيير سعر/إخفاء)
  function index(data) {
    if (data) baseData = data;
    if (!baseData) return;
    var items = baseData.items.map(function (r) { return { b: r[0], n: r[1], p: r[2] }; });
    if (ov.length) {
      var pos = {};
      items.forEach(function (it, i) { if (it.b) pos[stripZeros(it.b)] = i; });
      ov.forEach(function (o) {
        var k = stripZeros(o.barcode), i = pos[k];
        if (o.hidden) { if (i != null) items[i] = null; return; }
        var row = { b: o.barcode, n: o.name, p: Number(o.price) };
        if (i != null) items[i] = row; else { pos[k] = items.length; items.push(row); }
      });
      items = items.filter(Boolean);
    }
    P.items = items;
    P.updated = baseData.updated || ''; P.version = baseData.v || '';
    byCode = {}; norms = new Array(items.length);
    items.forEach(function (it, i) {
      if (it.b) { byCode[it.b] = it; byCode[stripZeros(it.b)] = it; }
      norms[i] = U.norm(it.n);
    });
    P.ready = true;
  }
  // تعديلات العمال/الأدمن من Supabase (مخزنة محلياً للعمل بلا إنترنت)
  P.setOverlay = function (rows) { ov = rows || []; index(); };
  P.applyLocal = function (row) {           // بعد حفظ ناجح: نظهره فوراً
    ov = ov.filter(function (o) { return stripZeros(o.barcode) !== stripZeros(row.barcode); }); ov.push(row); index();
    SM.store.set('overlay', ov);
  };
  P.setAliases = function (rows) {
    alias = {}; (rows || []).forEach(function (r) { alias[stripZeros(r.alias)] = r.main; });
  };
  P.aliasMain = function (code) { return alias[stripZeros(String(code || '').replace(/\D/g, ''))] || null; };
  P.refreshAliases = function () {
    if (!SM.supa || !SM.supa.configured()) return Promise.resolve(false);
    var all = [];
    function page(off) {
      return SM.supa.rest('barcode_alias?select=alias,main&status=eq.approved&order=alias.asc&limit=1000&offset=' + off).then(function (r) {
        all = all.concat(r || []);
        return (r && r.length === 1000) ? page(off + 1000) : all;
      });
    }
    return page(0).then(function (rows) { P.setAliases(rows); SM.store.set('aliases', rows); return true; }).catch(function () { return false; });
  };
  P.refreshOverlay = function (onUpdate) {
    if (!SM.supa || !SM.supa.configured()) return Promise.resolve(false);
    var all = [];
    function page(off) {
      return SM.supa.rest('product_overlay?select=barcode,name,price,hidden&order=barcode.asc&limit=1000&offset=' + off).then(function (r) {
        all = all.concat(r || []);
        return (r && r.length === 1000) ? page(off + 1000) : all;
      });
    }
    P.refreshAliases();
    return page(0).then(function (rows) {
      ov = rows; index(); SM.store.set('overlay', rows); if (onUpdate) onUpdate(true); return true;
    }).catch(function () { return false; });      // بلا إنترنت أو غير مضبوط: نكمل بالمخزن
  };
  function getJSON(url, nocache) {
    return fetch(url, nocache ? { cache: 'no-store' } : undefined).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }
  // يرجع وعداً: يحمّل المخزن محلياً فوراً ثم يتحقق من نسخة أحدث في الخلفية
  P.load = function (onUpdate) {
    return Promise.all([SM.store.get('products'), SM.store.get('overlay'), SM.store.get('aliases')]).then(function (arr) {
      var cached = arr[0]; ov = Array.isArray(arr[1]) ? arr[1] : []; P.setAliases(Array.isArray(arr[2]) ? arr[2] : []);
      P.refreshOverlay(onUpdate);
      if (cached && cached.items && cached.items.length) {
        index(cached); P.fromCache = true;
        // تحقق صامت من وجود نسخة أحدث
        getJSON('data/version.json', true).then(function (v) {
          if (v && v.v && v.v !== cached.v) return getJSON('data/products.json', true).then(function (d) {
            index(d); SM.store.set('products', d); if (onUpdate) onUpdate(true);
          });
        }).catch(function () { /* بلا إنترنت: نكمل بالنسخة المخزنة */ });
        return true;
      }
      return getJSON('data/products.json', true).then(function (d) {
        index(d); P.fromCache = false; SM.store.set('products', d); return true;
      });
    });
  };
  P.byBarcode = function (code) {
    code = String(code || '').replace(/\D/g, '');
    if (!code) return null;
    var hit = byCode[code] || byCode[stripZeros(code)];
    if (hit) return hit;
    var m = alias[stripZeros(code)];                  // باركود فرعي ← المنتج الرئيسي
    return m ? (byCode[m] || byCode[stripZeros(m)] || null) : null;
  };
  var AR = {"حليب": "lait", "لبن": "lben", "زيت": "huile", "سكر": "sucre", "قهوة": "cafe", "قهوه": "cafe", "شاي": "the", "ماء": "eau", "مياه": "eau", "ماء معدني": "eau", "عصير": "jus", "جبن": "fromage", "جبنة": "fromage", "زبدة": "beurre", "زبده": "beurre", "ياغورت": "yaourt", "يوغورت": "yaourt", "دقيق": "farine", "سميد": "semoule", "ارز": "riz", "رز": "riz", "معكرونة": "pates", "مقرونة": "pates", "مقرونه": "pates", "طماطم": "tomate", "صلصة": "sauce", "مايونيز": "mayonnaise", "بيض": "oeuf", "دجاج": "poulet", "لحم": "viande", "سمك": "poisson", "تونة": "thon", "سردين": "sardine", "ملح": "sel", "فلفل": "poivre", "خل": "vinaigre", "عسل": "miel", "مربى": "confiture", "شوكولاطة": "chocolat", "شوكولاته": "chocolat", "بسكويت": "biscuit", "حلوى": "bonbon", "علكة": "chewing", "كاكاو": "cacao", "صابون": "savon", "شامبو": "shampoing", "معجون": "dentifrice", "منظف": "nettoyant", "مسحوق": "lessive", "جافيل": "javel", "ماء جافيل": "javel", "مناديل": "mouchoir", "حفاضات": "couche", "حفاظات": "couche", "ورق": "papier", "مشروب": "boisson", "غازي": "gazeuse", "كولا": "cola", "كوكا": "coca", "فانيلا": "vanille", "خميرة": "levure", "طحين": "farine", "زيتون": "olive", "تمر": "datte", "لوز": "amande", "فول": "feve", "عدس": "lentille", "حمص": "pois chiche", "جبنه": "fromage", "ماجي": "maggi"};
  // يحوّل الكلمة العربية الشائعة إلى اسمها في ملف الأسعار (الفرنسية) ليجد البحث المنتج
  function expand(toks) {
    return toks.map(function (t) { return /[\u0600-\u06FF]/.test(t) ? (AR[t] || AR[t.replace(/^ال/, '')] || t) : t; });
  }
  P.search = function (q, limit) {
    var toks = expand(U.norm(q).split(' ').filter(Boolean));
    if (!toks.length) return [];
    var starts = [], rest = [];
    for (var i = 0; i < norms.length; i++) {
      var s = norms[i], ok = true;
      for (var j = 0; j < toks.length; j++) if (s.indexOf(toks[j]) === -1) { ok = false; break; }
      if (!ok) continue;
      (s.indexOf(toks[0]) === 0 ? starts : rest).push(P.items[i]);
      if (starts.length >= (limit || 60)) break;
    }
    return starts.concat(rest).slice(0, limit || 60);
  };
  // مفتاح فريد للقائمة
  P.key = function (it) { return it.b || ('n:' + it.n); };
  // تحديث التعديلات عند عودة الاتصال أو العودة للتبويب
  var lastRef = Date.now();
  window.addEventListener('online', function () { P.refreshOverlay(P.onOverlay); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && Date.now() - lastRef > 120000) { lastRef = Date.now(); P.refreshOverlay(P.onOverlay); }
  });
})();
