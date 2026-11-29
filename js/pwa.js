/* pwa.js — لافتة «ثبّت التطبيق» (مرة واحدة): أندرويد عبر beforeinstallprompt، وآيفون بشرح يدوي */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {}, KEY = 'sm_install_seen';
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* لا شيء */ } }
  if (standalone || seen()) return;

  var deferred = null;
  function show(ios) {
    if (document.getElementById('instBox')) return;
    var t = SM.t, d = document.createElement('div');
    d.className = 'install'; d.id = 'instBox'; d.setAttribute('role', 'dialog');
    d.innerHTML = '<img src="icons/icon-192.png" alt="">' +
      '<div><b>' + t('inst.title') + '</b><small>' + (ios ? t('inst.ios') : t('inst.text')) + '</small></div>' +
      (ios ? '' : '<button class="btn sm" id="instGo" type="button">' + t('inst.btn') + '</button>') +
      '<button class="x" id="instX" type="button" aria-label="' + t('inst.later') + '">×</button>';
    document.body.appendChild(d);
    function close() { mark(); d.remove(); }
    d.querySelector('#instX').addEventListener('click', close);
    var go = d.querySelector('#instGo');
    if (go) go.addEventListener('click', function () {
      if (!deferred) return close();
      deferred.prompt(); deferred.userChoice.then(close, close);
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    setTimeout(function () { if (!seen()) show(false); }, 6000);
  });
  window.addEventListener('appinstalled', mark);

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && /Safari/.test(ua) && !/CriOS|FxiOS/.test(ua)) setTimeout(function () { if (!seen()) show(true); }, 8000);
})();
