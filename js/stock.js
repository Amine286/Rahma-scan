/* stock.js — «غير متوفر» + الإبلاغ عن باركودات غير موجودة */
(function () {
  'use strict';
  var S = SM.supa, U = SM.util, K = SM.stock = {};
  var KEY = 'sm_stock_v1', REP = 'sm_unknown_rep_v1', out = {};

  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); out = {}; a.forEach(function (c) { out[c] = 1; }); } catch (e) { out = {}; } }
  load();
  K.isOut = function (code) { return !!(code && out[code]); };
  K.count = function () { return Object.keys(out).length; };

  // الزبون: قائمة الباركودات غير المتوفرة
  K.fetch = function () {
    return S.rest('stock_flags?select=barcode&limit=2000').then(function (r) {
      var a = (r || []).map(function (x) { return x.barcode; });
      out = {}; a.forEach(function (c) { out[c] = 1; });
      try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* لا شيء */ }
      return a;
    });
  };

  // العامل/الأدمن: تعليم منتج غير متوفر أو إرجاعه
  K.set = function (code, name, isOut) {
    if (isOut) {
      return S.rest('stock_flags?on_conflict=barcode', { method: 'POST', auth: true, body: { barcode: code, name: name || null }, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }).then(function () { out[code] = 1; });
    }
    return S.rest('stock_flags?barcode=eq.' + encodeURIComponent(code), { method: 'DELETE', auth: true }).then(function () { delete out[code]; });
  };
  K.list = function () { return S.rest('stock_flags?select=*&order=updated_at.desc', { auth: true }); };
  K.has = function (code) { return S.rest('stock_flags?select=barcode&barcode=eq.' + encodeURIComponent(code), { auth: true }).then(function (r) { return (r || []).length > 0; }); };

  // الإبلاغ عن باركود غير موجود (مرة واحدة لكل باركود في اليوم من نفس الجهاز)
  K.report = function (code) {
    if (!/^[0-9]{6,14}$/.test(code || '')) return;
    var d = new Date().toISOString().slice(0, 10), m = {};
    try { m = JSON.parse(localStorage.getItem(REP) || '{}'); } catch (e) { m = {}; }
    if (m[code] === d) return;
    m[code] = d;
    var keys = Object.keys(m); if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(function (k) { delete m[k]; });
    try { localStorage.setItem(REP, JSON.stringify(m)); } catch (e) { /* لا شيء */ }
    S.rest('rpc/report_unknown', { method: 'POST', body: { code: code } }).catch(function () { /* صامت */ });
  };

  // إحصاء بلا بيانات شخصية: «فُتحت بطاقة هذا المنتج» (src = scan | search). نفس الباركود لا يُحسب مرتين خلال دقيقة.
  var seen = {};
  K.scanned = function (code, src) {
    if (!/^[0-9]{6,14}$/.test(code || '')) return;
    var k = src + code, now = Date.now(); if (seen[k] && now - seen[k] < 60000) return; seen[k] = now;
    S.rest('rpc/report_scan', { method: 'POST', body: { code: code, source: src } }).catch(function () { /* صامت */ });
  };
})();
