/* alias.js — ربط باركودات فرعية (نكهات/أحجام) بمنتج رئيسي. يُستعمل في الأدمن وصفحة العامل */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, esc = U.esc, S = SM.supa, P = SM.products;
  var A = SM.alias = {};
  var wrap = null, st = null;

  function build() {
    if (wrap) return;
    wrap = document.createElement('div');
    wrap.className = 'modal-wrap'; wrap.id = 'alWrap';
    wrap.innerHTML =
      '<form class="modal" id="alForm" novalidate>' +
      '<h3>ربط باركودات فرعية</h3>' +
      '<p class="hint" style="margin:0 0 10px">باركودات (نكهات/أحجام) لها نفس سعر منتج رئيسي. بعد الربط يعرضها التطبيق بسعر المنتج الرئيسي.</p>' +
      '<div class="field"><label for="alCodes">الباركودات الفرعية (واحد في كل سطر أو بمسافة)</label><textarea id="alCodes" rows="3" dir="ltr" inputmode="numeric"></textarea></div>' +
      '<div class="field"><label for="alQ">المنتج الرئيسي</label><input id="alQ" placeholder="ابحث بالاسم أو الباركود…" autocomplete="off"></div>' +
      '<div id="alSel" class="hint" style="margin:0 0 8px;font-weight:800" hidden></div>' +
      '<div id="alSug" hidden></div><div id="alRes"></div>' +
      '<p id="alErr" style="color:var(--red);font-weight:700;margin:8px 0 0" hidden></p>' +
      '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn dg" style="flex:1" type="submit" id="alSave">ربط</button><button class="btn soft" type="button" id="alCancel">إلغاء</button></div>' +
      '</form>';
    document.body.appendChild(wrap);
    var $ = function (id) { return document.getElementById(id); };
    $('alCancel').addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    $('alForm').addEventListener('submit', save);
    $('alQ').addEventListener('input', U.debounce(function () { render(); }, 150));
    $('alCodes').addEventListener('input', U.debounce(function () { suggest(); }, 250));
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      e.preventDefault(); pick(b.getAttribute('data-m'));
    });
  }
  function $(id) { return document.getElementById(id); }
  function codesOf(v) { return Array.from(new Set(String(v || '').split(/[\s,;]+/).map(function (c) { return c.replace(/\D/g, ''); }).filter(Boolean))); }
  function plen(a, b) { var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }
  // منتجات تشترك مع الباركود الأول في الأرقام الأولى (نفس الشركة المصنّعة غالباً)
  A.suggestFor = function (code) {
    if (!code || !P.ready) return [];
    if (code.length < 12) return [];
    var min = 8, out = [];
    P.items.forEach(function (it) {
      if (!it.b || it.b === code) return;
      var n = plen(code, it.b); if (n >= min) out.push({ it: it, n: n, d: Math.abs(Number(it.b) - Number(code)) });
    });
    out.sort(function (x, y) { return y.n - x.n || x.d - y.d; });
    return out.slice(0, 6).map(function (x) { return x.it; });
  };
  // أقرب منتج واحد (بادئة مشتركة طويلة) لعرضه كزر ربط سريع.
  // فقط للباركودات الطويلة (12–14 رقماً): الأقصر (مثل EAN-8 أو رموز داخلية) لا تدل أرقامها الأولى على الشركة.
  A.bestInfo = function (code) {
    if (!code || !P.ready || code.length < 12 || code.length > 14) return null;
    var min = code.length - 3, best = null;
    P.items.forEach(function (it) {
      if (!it.b || it.b === code || it.b.length < 12) return;
      var n = plen(code, it.b); if (n < min) return;
      var d = Math.abs(Number(it.b) - Number(code));
      if (!best || n > best.n || (n === best.n && d < best.d)) best = { it: it, n: n, d: d };
    });
    return best && { it: best.it, n: best.n, len: code.length, sim: best.n + '/' + code.length };
  };
  A.best = function (code) { var r = A.bestInfo(code); return r && r.it; };
  function row(it) {
    return '<button type="button" class="btn line" data-m="' + esc(it.b) + '" style="display:flex;width:100%;justify-content:space-between;gap:8px;margin-bottom:6px;text-align:start"><span dir="auto">' + esc(it.n) + '<br><small dir="ltr" style="opacity:.7;font-weight:600">' + esc(it.b) + '</small></span><b>' + esc(U.fmt(it.p)) + ' دج</b></button>';
  }
  function lastMain() { try { var c = localStorage.getItem('sm_last_main'); return c ? P.byBarcode(c) : null; } catch (e) { return null; } }
  function suggest() {
    var c = codesOf($('alCodes').value)[0], l = A.suggestFor(c), lm = lastMain();
    if (lm) l = [lm].concat(l.filter(function (x) { return x.b !== lm.b; })).slice(0, 6);
    $('alSug').hidden = !l.length;
    $('alSug').innerHTML = l.length ? '<p class="hint" style="margin:0 0 6px">اقتراحات (آخر منتج اخترته + باركودات قريبة):</p>' + l.map(row).join('') : '';
  }
  function render() {
    var q = $('alQ').value.trim(), l = [];
    if (q) l = /^\d{4,}$/.test(q) ? (P.byBarcode(q) ? [P.byBarcode(q)] : []) : P.search(q, 8);
    $('alRes').innerHTML = l.map(row).join('');
  }
  function pick(code) {
    var it = P.byBarcode(code); if (!it) return;
    st.main = it; var s = $('alSel');
    s.hidden = false; s.textContent = 'الرئيسي: ' + it.n + ' — ' + U.fmt(it.p) + ' دج (' + it.b + ')';
    $('alErr').hidden = true;
  }
  function fail(m) { $('alErr').textContent = m; $('alErr').hidden = false; }
  function errText(e) {
    var m = (e && e.message) || '';
    if (e && (e.status === 401 || e.status === 403)) return 'لا تملك صلاحية.';
    if (/duplicate|unique/i.test(m)) return 'أحد الباركودات مربوط من قبل (الأدمن يقدر يعدّله).';
    if (/relation .* does not exist|schema cache/i.test(m)) return 'شغّل ملف schema.sql المحدّث في Supabase أولاً.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'لا يوجد اتصال بالإنترنت.';
    return m || 'خطأ';
  }
  function save(ev) {
    ev.preventDefault();
    var codes = codesOf($('alCodes').value);
    if (!codes.length) return fail('اكتب باركوداً فرعياً واحداً على الأقل.');
    if (codes.some(function (c) { return c.length < 6 || c.length > 14; })) return fail('كل باركود يجب أن يكون من 6 إلى 14 رقماً.');
    if (!st.main) return fail('اختر المنتج الرئيسي من القائمة.');
    var main = st.main.b; try { localStorage.setItem('sm_last_main', main); } catch (e) { /* لا شيء */ }
    codes = codes.filter(function (c) { return c !== main; });
    // باركود له منتج مستقل في القاعدة: لا نربطه حتى لا نخفي سعره
    var own = codes.filter(function (c) { var f = P.byBarcode(c); return f && !P.aliasMain(c) && f.b.replace(/^0+/, '') === c.replace(/^0+/, ''); });
    codes = codes.filter(function (c) { return own.indexOf(c) < 0; });
    if (!codes.length) return fail('هذه الباركودات موجودة كمنتجات مستقلة، لا حاجة لربطها.');
    $('alSave').disabled = true;
    var pend = !st.upsert;   // العامل: طلب ينتظر موافقة الأدمن
    var body = codes.map(function (c) { return pend ? { alias: c, main: main, status: 'pending' } : { alias: c, main: main }; });
    var path = 'barcode_alias' + (st.upsert ? '?on_conflict=alias' : '');
    S.rest(path, { method: 'POST', auth: true, body: body, headers: { Prefer: (st.upsert ? 'resolution=merge-duplicates,' : '') + 'return=minimal' } })
      .then(function () {
        if (pend) { U.toast('أُرسل ' + codes.length + ' طلب ربط للأدمن، يُطبَّق بعد موافقته'); var cb0 = st.done; close(); if (cb0) cb0(codes, main); return; }
        var rows = []; // تحديث محلي فوري
        SM.store.get('aliases').then(function (old) {
          old = Array.isArray(old) ? old : [];
          var map = {}; old.forEach(function (r) { map[r.alias] = r; }); body.forEach(function (r) { map[r.alias] = r; });
          rows = Object.keys(map).map(function (k) { return map[k]; });
          P.setAliases(rows); SM.store.set('aliases', rows);
        }).catch(function () { P.setAliases(body); });
        U.toast('تم ربط ' + codes.length + ' باركود' + (own.length ? ' (وتخطّينا ' + own.length + ' موجود كمنتج)' : ''));
        var cb = st.done; close(); if (cb) cb(codes, main);
      })
      .catch(function (e) { fail(errText(e)); })
      .then(function () { $('alSave').disabled = false; });
  }
  function close() { if (wrap) wrap.classList.remove('on'); st = null; }
  // opts: { codes:[...], upsert:bool (الأدمن), done:fn }
  A.open = function (opts) {
    build(); opts = opts || {};
    st = { main: null, upsert: !!opts.upsert, done: opts.done };
    $('alCodes').value = (opts.codes || []).join('\n'); $('alQ').value = ''; $('alRes').innerHTML = '';
    $('alSel').hidden = true; $('alErr').hidden = true;
    wrap.classList.add('on'); suggest();
    setTimeout(function () { $((opts.codes || []).length ? 'alQ' : 'alCodes').focus(); }, 30);
  };
})();
