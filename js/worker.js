/* worker.js — صفحة العامل: مسح/كتابة باركود ← إضافة منتج جديد أو تعديل سعره (كل شيء يُسجَّل) */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, P = SM.products;
  S.useSessionKey('sm_worker_session');   // مستقلة عن جلسة الأدمن
  var cur = null, wRole = null;            // cur = { code, found }
  var TITLES = { home: 'الرئيسية', add: 'مسح وإضافة منتج', mine: 'منتجاتي وسجلّي', me: 'حسابي' };
  function setPage(p) {
    U.qa('#wtabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-p') === p); });
    Object.keys(TITLES).forEach(function (n) { $('wp-' + n).classList.toggle('on', n === p); });
    $('pageTitle').textContent = TITLES[p]; $('side').classList.remove('open'); $('scrim').classList.remove('on'); window.scrollTo(0, 0);
    if (p !== 'add') stopCam();
    if (p === 'home' || p === 'mine') loadRecent();
  }

  function show(id, on) { $(id).hidden = !on; }
  function errMsg(e) {
    if (!e) return 'خطأ غير معروف';
    if (e.status === 401 || e.status === 403) {
      if (/row-level security|permission denied/i.test(e.message || '')) return 'لا تملك صلاحية هذا الإجراء (قد يكون المنتج مخفياً من الأدمن).';
      return 'انتهت الجلسة أو لا تملك صلاحية. أعد تسجيل الدخول.';
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return 'لا يوجد اتصال بالإنترنت. الحفظ يحتاج اتصالاً.';
    if (/check constraint|violates/i.test(e.message || '')) return 'قيمة غير صالحة (راجع الباركود والاسم والسعر).';
    return e.message || 'خطأ';
  }

  /* ---- الدخول ---- */
  function checkRole() {
    return Promise.all([
      S.rest('workers?select=name,active', { auth: true }),
      S.rest('admins?select=user_id', { auth: true })
    ]).then(function (r) {
      var w = (r[0] || [])[0], isAdmin = (r[1] || []).length > 0;
      if (isAdmin) return { name: (S.session() || {}).email || 'أدمن' };
      if (w && w.active) return { name: w.name };
      return null;
    });
  }
  function enter() {
    checkRole().then(function (role) {
      if (!role) {
        S.signOut(); show('panel', false); show('loginBox', true); show('who', false);
        $('loginErr').textContent = 'هذا الحساب غير مسجّل كعامل، أو تم إيقافه. راجع الأدمن.'; $('loginErr').hidden = false; return;
      }
      wRole = role; $('who').textContent = role.name; $('who').setAttribute('data-ini', role.name.charAt(0).toUpperCase()); show('who', true); $('hiName').textContent = role.name; $('meName').textContent = role.name; $('meEmail').textContent = (S.session() || {}).email || ''; setPage('home');
      show('loginBox', false); show('panel', true);
      P.load().catch(function () { U.toast('تعذّر تحميل المنتجات', true); });
      loadRecent();
    }).catch(function (e) {
      if (e.status === 401 || e.status === 400) { S.signOut(); show('panel', false); show('loginBox', true); }
      else { U.toast(errMsg(e), true); show('loginBox', true); }
    });
  }
  function login(ev) {
    ev.preventDefault();
    var b = $('loginBtn'); b.disabled = true; $('loginErr').hidden = true;
    S.signIn($('email').value.trim(), $('pass').value).then(function () { $('pass').value = ''; enter(); })
      .catch(function (e) { $('loginErr').textContent = /Invalid login/i.test(e.message) ? 'البريد أو كلمة المرور غير صحيحة.' : errMsg(e); $('loginErr').hidden = false; })
      .then(function () { b.disabled = false; });
  }
  function logout() { stopCam(); S.signOut(); location.reload(); }

  /* ---- البحث عن الباركود ---- */
  function lookup(raw) {
    var code = String(raw || '').replace(/\D/g, '');
    $('code').value = code;
    if (code.length < 6 || code.length > 14) { U.toast('الباركود يجب أن يكون من 6 إلى 14 رقماً', true); return; }
    if (!P.ready) { U.toast('المنتجات لم تُحمَّل بعد، حاول بعد ثانية', true); return; }
    var found = P.byBarcode(code);
    cur = { code: found && found.b ? found.b : code, found: found };
    $('pName').value = found ? found.n : ''; $('pPrice').value = found ? String(found.p) : '';
    $('pState').innerHTML = found
      ? 'منتج موجود — <span style="color:var(--dg)">تعديل</span> (السعر الحالي ' + esc(U.fmt(found.p)) + ' دج)'
      : 'منتج جديد — <span style="color:var(--pu)">إضافة</span> · ' + esc(code);
    $('pErr').hidden = true; show('pForm', true);
    $(found ? 'pPrice' : 'pName').focus();
  }

  /* ---- الحفظ ---- */
  function save(ev) {
    ev.preventDefault();
    if (!cur) return;
    var fail = function (m) { $('pErr').textContent = m; $('pErr').hidden = false; };
    var name = $('pName').value.replace(/\s+/g, ' ').trim();
    var price = parseFloat(String($('pPrice').value).replace(',', '.').replace(/\s/g, ''));
    if (!name) return fail('اكتب اسم المنتج.');
    if (!(price > 0) || price >= 10000000) return fail('اكتب سعراً صحيحاً أكبر من صفر.');
    price = Math.round(price * 100) / 100;
    $('pSave').disabled = true; $('pErr').hidden = true;
    var body = { barcode: cur.code, name: name, price: price, base_name: cur.found ? cur.found.n : null, base_price: cur.found ? cur.found.p : null };
    S.rest('product_overlay?on_conflict=barcode', { method: 'POST', auth: true, body: body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } })
      .then(function () {
        P.applyLocal({ barcode: cur.code, name: name, price: price, hidden: false });
        U.toast(cur.found ? 'تم تعديل السعر' : 'تمت إضافة المنتج');
        cur = null; show('pForm', false); $('code').value = ''; loadRecent();
      })
      .catch(function (e) { fail(errMsg(e)); })
      .then(function () { $('pSave').disabled = false; });
  }

  function loadRecent() {
    var s = S.session(); if (!s || !s.uid) return;
    S.rest('product_overlay?select=barcode,name,price,hidden,base_price,updated_at&updated_by=eq.' + encodeURIComponent(s.uid) + '&order=updated_at.desc&limit=200', { auth: true })
      .then(function (rows) {
        rows = rows || [];
        var day = new Date(); day.setHours(0, 0, 0, 0);
        $('sToday').textContent = rows.filter(function (r) { return Date.parse(r.updated_at) >= day.getTime(); }).length;
        $('sNew').textContent = rows.filter(function (r) { return r.base_price == null; }).length;
        $('sAll').textContent = rows.length; $('meCount').textContent = rows.length;
        var when = function (r) { var d = new Date(r.updated_at); return d.toLocaleDateString('fr-DZ') + ' ' + d.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' }); };
        $('recentHome').innerHTML = rows.length ? rows.slice(0, 5).map(function (r) {
          return '<div class="rrow"><b>' + esc(r.name) + '</b><span>' + esc(U.fmt(r.price)) + ' دج</span><small dir="ltr">' + esc(r.barcode) + ' · ' + when(r) + '</small></div>';
        }).join('') : '<p class="empty">لم تسجّل أي منتج بعد.</p>';
        $('recentEmpty').hidden = rows.length > 0;
        $('recent').innerHTML = rows.map(function (r) {
          return '<tr><td><b>' + esc(r.name) + '</b></td><td dir="ltr">' + esc(r.barcode) + '</td><td><b>' + esc(U.fmt(r.price)) + '</b> دج</td><td><span class="tag ' + (r.hidden ? 'hide' : 'live') + '">' + (r.hidden ? 'مخفي' : 'مطبّق') + '</span> <span class="tag ' + (r.base_price == null ? 'add' : 'edit') + '">' + (r.base_price == null ? 'جديد' : 'تعديل') + '</span></td><td>' + when(r) + '</td></tr>';
        }).join('');
      }).catch(function () { /* لا شيء */ });
  }

  /* ---- الكاميرا ---- */
  function stopCam() { SM.scanner.stop(); show('camBox', false); }
  function startCam() {
    show('camBox', true);
    SM.scanner.start($('wVideo'), function (code) { stopCam(); lookup(code); })
      .catch(function () { stopCam(); U.toast('تعذّر فتح الكاميرا. اكتب الباركود يدوياً.', true); });
  }

  function boot() {
    if (!S.configured()) { show('noCfg', true); return; }
    $('loginForm').addEventListener('submit', login);
    $('outBtn').addEventListener('click', logout); $('outBtn2').addEventListener('click', logout);
    $('wtabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-p]'); if (b) setPage(b.getAttribute('data-p')); });
    U.qa('.qa [data-p]').forEach(function (b) { b.addEventListener('click', function () { setPage('add'); if (b.id === 'qaScan') startCam(); else $('code').focus(); }); });
    $('burger').addEventListener('click', function () { $('side').classList.add('open'); $('scrim').classList.add('on'); });
    $('scrim').addEventListener('click', function () { $('side').classList.remove('open'); $('scrim').classList.remove('on'); });
    $('pwToggle').addEventListener('click', function () { var p = $('pass'), sh = p.type === 'password'; p.type = sh ? 'text' : 'password'; $('pwToggle').textContent = sh ? 'إخفاء' : 'إظهار'; });
    var nb = function () { var on = navigator.onLine !== false, ok = U.lastOk(); $('netBar').classList.toggle('off', !on); $('netBarTxt').textContent = (on ? 'متصل' : 'بدون إنترنت') + (ok ? ' · آخر اتصال ' + U.ago(ok) : ''); };
    window.addEventListener('online', nb); window.addEventListener('offline', nb); document.addEventListener('sm:ok', nb); setInterval(nb, 30000); nb();
    $('camBtn').addEventListener('click', startCam);
    $('camStop').addEventListener('click', stopCam);
    $('codeForm').addEventListener('submit', function (e) { e.preventDefault(); lookup($('code').value); });
    $('pForm').addEventListener('submit', save);
    $('pCancel').addEventListener('click', function () { cur = null; show('pForm', false); });
    if (S.session()) enter(); else show('loginBox', true);
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
