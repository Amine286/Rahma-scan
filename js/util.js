(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util = {};
  U.$ = function (id) { return document.getElementById(id); };
  U.qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  U.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  U.fmt = function (n) {
    n = Number(n) || 0;
    var s = (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };
  U.norm = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();
  };
  U.lsGet = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  U.lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  var tt;
  U.toast = function (msg, err) {
    var el = U.$('toast');
    if (!el) return;
    el.textContent = msg; el.className = 'toast' + (err ? ' err' : ''); el.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, 2600);
  };
  U.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; };
  // آخر مرة نجح فيها اتصال بالخادم (يُحفظ في الهاتف)
  U.markOk = function () { U.lsSet('sm_last_ok', Date.now()); document.dispatchEvent(new CustomEvent('sm:ok')); };
  U.lastOk = function () { return U.lsGet('sm_last_ok', 0); };
  U.ago = function (ts) {
    if (!ts) return 'لم يتم بعد';
    var s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return 'الآن';
    if (s < 3600) return 'قبل ' + Math.floor(s / 60) + ' د';
    if (s < 86400) return 'قبل ' + Math.floor(s / 3600) + ' سا';
    return 'قبل ' + Math.floor(s / 86400) + ' يوم';
  };
  U.cfg = function () { return window.SM_CONFIG || {}; };
})();
