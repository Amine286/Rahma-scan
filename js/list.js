/* list.js — قائمة المشتريات (Bon): محفوظة في الهاتف، مع المجموع والميزانية */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util;
  var KEY = 'sm_list_v1', BKEY = 'sm_budget_v1';
  var L = SM.list = {};
  var items = U.lsGet(KEY, []);
  if (!Array.isArray(items)) items = [];
  function save() { U.lsSet(KEY, items); document.dispatchEvent(new CustomEvent('sm:list')); }
  L.items = function () { return items; };
  L.count = function () { return items.length; };
  L.key = function (it) { return it.b || ('n:' + it.n); };
  L.find = function (k) { for (var i = 0; i < items.length; i++) if (items[i].k === k) return items[i]; return null; };
  L.add = function (p, qty) {
    qty = Number(qty) > 0 ? Number(qty) : 1;
    var k = L.key(p), ex = L.find(k);
    if (ex) { ex.q = Math.round((ex.q + qty) * 1000) / 1000; ex.p = p.p; }   // السعر الأحدث
    else items.push({ k: k, b: p.b, n: p.n, p: p.p, q: qty });
    save(); return L.find(k);
  };
  L.setQty = function (k, q, silent) {
    var it = L.find(k); if (!it) return;
    q = Number(q);
    if (!(q > 0)) q = 1;
    it.q = Math.round(q * 1000) / 1000;
    if (silent) U.lsSet(KEY, items); else save();
  };
  L.remove = function (k) { items = items.filter(function (i) { return i.k !== k; }); save(); };
  L.clear = function () { items = []; save(); };
  L.line = function (it) { return Math.round(it.p * it.q * 100) / 100; };
  L.total = function () { return Math.round(items.reduce(function (s, i) { return s + i.p * i.q; }, 0) * 100) / 100; };
  L.budget = function () { var b = Number(U.lsGet(BKEY, 0)); return b > 0 ? b : 0; };
  L.setBudget = function (b) { U.lsSet(BKEY, Number(b) > 0 ? Number(b) : 0); };
  L.text = function () {
    var cur = SM.cur(), t = SM.t;
    var lines = items.map(function (i) { return '• ' + i.n + ' × ' + U.fmt(i.q) + ' = ' + U.fmt(L.line(i)) + ' ' + cur; });
    return (SM.storeName() || U.cfg().STORE_NAME || '') + t('list.text.title') + '\n' + lines.join('\n') + '\n──────────\n' + t('list.text.total') + U.fmt(L.total()) + ' ' + cur + '\n' + t('list.text.note');
  };
})();
