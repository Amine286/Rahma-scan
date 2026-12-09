/* worker.js — صفحة العامل: مسح/كتابة باركود ← إضافة منتج جديد أو تعديل سعره (كل شيء يُسجَّل) */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, P = SM.products;
  S.useSessionKey('sm_worker_session');   // مستقلة عن جلسة الأدمن
  var cur = null, wRole = null;            // cur = { code, found }
  var TITLES = { home: 'الرئيسية', add: 'مسح وإضافة منتج', mine: 'منتجاتي وسجلّي', bulk: 'أسعار البقوليات والأقسام', me: 'حسابي' };
  function setPage(p) {
    U.qa('#wtabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-p') === p); });
    Object.keys(TITLES).forEach(function (n) { $('wp-' + n).classList.toggle('on', n === p); });
    $('pageTitle').textContent = TITLES[p]; $('side').classList.remove('open'); $('scrim').classList.remove('on'); window.scrollTo(0, 0);
    if (p !== 'add') stopCam();
    if (p === 'home' || p === 'mine') loadRecent();
    if (p === 'bulk') loadBulk();
  }

  function show(id, on) { $(id).hidden = !on; if (on && (id === 'loginBox' || id === 'panel' || id === 'noCfg')) { var l = $('wLoad'); if (l) l.style.display = 'none'; } }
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
      S.rest('admins?select=user_id', { auth: true }),
      S.rest('worker_requests?select=status', { auth: true }).catch(function () { return []; })
    ]).then(function (r) {
      var w = (r[0] || [])[0], isAdmin = (r[1] || []).length > 0, rq = (r[2] || [])[0];
      if (isAdmin) return { name: (S.session() || {}).email || 'أدمن' };
      if (w && w.active) return { name: w.name };
      if (rq && rq.status === 'pending') return { state: 'pending' };
      if (rq && rq.status === 'rejected') return { state: 'rejected' };
      return null;
    });
  }
  // بطاقات: الدخول / التسجيل / الحالة
  function card(which) { ['loginCard', 'regCard', 'stateCard'].forEach(function (id) { var el = id === 'loginCard' ? document.querySelector('#loginBox .login-card:not(#regCard):not(#stateCard)') : $(id); if (el) el.hidden = id !== which; }); }
  function showState(kind) {
    S.signOut(); show('panel', false); show('loginBox', true);
    $('stateTitle').textContent = kind === 'pending' ? 'طلبك قيد المعالجة' : 'تم رفض طلبك';
    $('stateTxt').textContent = kind === 'pending' ? 'وصل طلبك إلى المسؤول. عندما يوافق عليه تستطيع الدخول بنفس البريد وكلمة المرور.' : 'رفض المسؤول طلب انضمامك. للاستفسار تواصل مع صاحب المحل.';
    card('stateCard');
  }
  function register(ev) {
    ev.preventDefault();
    var first = $('rFirst').value.replace(/\s+/g, ' ').trim(), last = $('rLast').value.replace(/\s+/g, ' ').trim(), email = $('rEmail').value.trim().toLowerCase(), phone = $('rPhone').value.trim(), pw = $('rPass').value;
    var fail = function (m) { $('regErr').textContent = m; $('regErr').hidden = false; };
    $('regErr').hidden = true;
    if (!first || !last) return fail('اكتب الاسم واللقب.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('بريد غير صالح.');
    if (!/^[0-9+ ]{8,16}$/.test(phone)) return fail('رقم هاتف غير صالح.');
    if (pw.length < 8) return fail('كلمة المرور 8 أحرف على الأقل.');
    var b = $('regBtn'); b.disabled = true;
    S.signUp(email, pw).then(function () {
      return S.rest('worker_requests', { method: 'POST', auth: true, body: { email: email, first_name: first, last_name: last, phone: phone } });
    }).then(function () { $('regForm').reset(); showState('pending'); })
      .catch(function (e) {
        if (e.code === 'NO_SESSION') return fail('التسجيل غير مفعّل بعد من طرف المسؤول (تأكيد البريد). أخبره بذلك.');
        if (/already registered|already been registered/i.test(e.message)) return fail('هذا البريد مسجّل من قبل. ارجع لتسجيل الدخول.');
        if (/duplicate|unique/i.test(e.message)) { S.signOut(); return fail('هذا البريد له طلب سابق. سجّل الدخول لمعرفة حالته.'); }
        fail(errMsg(e));
      }).then(function () { b.disabled = false; });
  }
  function enter() {
    checkRole().then(function (role) {
      if (role && role.state) return showState(role.state);
      if (!role) {
        S.signOut(); show('panel', false); show('loginBox', true); show('who', false);
        $('loginErr').textContent = 'هذا الحساب غير مسجّل كعامل، أو تم إيقافه. راجع الأدمن.'; $('loginErr').hidden = false; return;
      }
      wRole = role; $('who').textContent = role.name; $('who').setAttribute('data-ini', role.name.charAt(0).toUpperCase()); show('who', true); $('hiName').textContent = role.name; $('meName').textContent = role.name; $('meEmail').textContent = (S.session() || {}).email || ''; setPage('home');
      show('loginBox', false); show('panel', true);
      P.load().catch(function () { U.toast('تعذّر تحميل المنتجات', true); });
      if (SM.offers) SM.offers.fetch().catch(function () { /* لا شيء */ });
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
      ? 'منتج موجود — <span style="color:var(--dg)">تعديل</span> (السعر الأساسي الحالي ' + esc(U.fmt(found.p)) + ' دج)'
      : 'منتج جديد — <span style="color:var(--pu)">إضافة</span> · ' + esc(code);
    var pr = null; if (SM.offers) { SM.offers.cached(); pr = SM.offers.forBarcode(cur.code); }
    $('pPromo').hidden = !pr;
    if (pr) $('pPromo').textContent = 'تنبيه: هذا المنتج في عرض بسعر ' + U.fmt(pr.promo_price) + ' دج. الحقل أدناه هو السعر الأساسي (العادي) فقط.';
    $('pErr').hidden = true; show('pForm', true);
    $(found ? 'pPrice' : 'pName').focus();
    var ab = $('pAlias'); if (ab) ab.hidden = !!found;
    var qb = $('pQuick'); cur.best = null; if (qb) { var bi = found ? null : SM.alias.bestInfo(code), bs = bi && bi.it; cur.best = bs; qb.hidden = !bs; if (bs) qb.textContent = 'ربط بـ «' + bs.n + '» (' + U.fmt(bs.p) + ' دج) · ' + bs.b + ' · تشابه ' + bi.sim; }
    if (found && P.aliasMain(code) && found.b.replace(/^0+/, '') !== code.replace(/^0+/, '')) $('pState').innerHTML = 'باركود فرعي مربوط بـ «' + esc(found.n) + '» — تعديل السعر يغيّر المنتج الرئيسي';
    var sb = $('pStock'); sb.hidden = !found;
    if (found) { sb.textContent = '…'; SM.stock.has(cur.code).then(function (o) { if (cur && cur.code === found.b) setStockBtn(o); }).catch(function () { sb.hidden = true; }); }
  }
  // زر «غير متوفر / إرجاع متوفر»
  function setStockBtn(o) {
    var sb = $('pStock'); cur.oos = o;
    sb.textContent = o ? 'هذا المنتج «غير متوفر» الآن — اضغط لإرجاعه «متوفر»' : 'تعليم المنتج «غير متوفر» (نفد من المحل)';
    sb.className = 'btn block ' + (o ? 'dg' : 'line');
  }
  function toggleStock() {
    if (!cur || !cur.found) return;
    var b = $('pStock'), want = !cur.oos, c = cur; b.disabled = true;
    SM.stock.set(c.code, $('pName').value || c.found.n, want)
      .then(function () { U.toast(want ? 'تم تعليمه غير متوفر' : 'عاد متوفراً'); if (cur === c) setStockBtn(want); })
      .catch(function (e) { U.toast(errMsg(e), true); })
      .then(function () { b.disabled = false; });
  }

  function quickAlias() {
    if (!cur || !cur.best) return;
    var c = cur, b = $('pQuick'); b.disabled = true;
    S.rest('barcode_alias', { method: 'POST', auth: true, body: [{ alias: c.code, main: c.best.b, status: 'pending' }], headers: { Prefer: 'return=minimal' } })
      .then(function () { U.toast('أُرسل طلب الربط للأدمن، يُطبَّق بعد موافقته'); if (cur === c) { cur = null; show('pForm', false); $('code').value = ''; } })
      .catch(function (e) { U.toast(/duplicate|unique/i.test(e.message || '') ? 'هذا الباركود مربوط أو ينتظر موافقة الأدمن' : errMsg(e), true); })
      .then(function () { b.disabled = false; });
  }
  function linkAlias() {
    if (!cur || cur.found) return;
    SM.alias.open({ codes: [cur.code], done: function () { cur = null; show('pForm', false); $('code').value = ''; } });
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
    // تنبيه التغيير الكبير: أكثر من +50% أو أقل من -40% يطلب تأكيداً ثانياً
    var old = cur.found ? Number(cur.found.p) : 0;
    if (old > 0 && (price > old * 1.5 || price < old * 0.6) && cur.warned !== price) {
      cur.warned = price;
      return fail('تنبيه: السعر سيتغيّر كثيراً (من ' + U.fmt(old) + ' إلى ' + U.fmt(price) + ' دج). إن كان صحيحاً اضغط «حفظ» مرة أخرى للتأكيد.');
    }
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


  /* ---- أسعار البقوليات والأقسام ---- */
  var wbItems = [];
  function loadBulk() {
    SM.bulk.fetch({ auth: true }).then(function (r) { wbItems = r.list.filter(function (x) { return x.active; }); renderBulk(); })
      .catch(function (e) { U.toast(e && e.message || 'تعذّر التحميل', true); });
  }
  function renderBulk() {
    var q = ($('wbSearch').value || '').trim().toLowerCase(), g = {}, order = [];
    wbItems.forEach(function (it, i) {
      if (q && (it.name + ' ' + it.category).toLowerCase().indexOf(q) < 0) return;
      var c = it.category || 'منتجات'; if (!g[c]) { g[c] = []; order.push(c); } g[c].push({ it: it, i: i });
    });
    $('wbList').innerHTML = order.length ? order.map(function (c) {
      return '<div class="sec-title" style="margin-top:16px"><h2>' + esc(c) + '</h2></div>' + g[c].map(function (x) {
        var it = x.it, u = SM.bulk.imageUrl(it);
        return '<div class="arow" data-i="' + x.i + '" style="grid-template-columns:56px 1fr auto;align-items:center">' +
          (u ? '<img src="' + esc(u) + '" alt="" crossorigin="anonymous" style="width:56px;height:56px;border-radius:12px;object-fit:cover">' : '<div style="width:56px;height:56px;border-radius:12px;background:var(--soft)"></div>') +
          '<div><b>' + esc(it.name) + '</b><small style="display:block">دج / ' + (it.unit === 'piece' ? 'قطعة' : 'كغ') + '</small></div>' +
          '<div style="display:flex;gap:6px;align-items:center"><input class="srch" data-wp inputmode="decimal" dir="ltr" value="' + esc(it.price) + '" style="width:92px;min-height:40px;margin:0;text-align:center"><button class="btn sm" data-save type="button">حفظ</button></div></div>';
      }).join('');
    }).join('') : '<p class="empty">لا توجد منتجات.</p>';
  }
  function saveBulkPrice(btn) {
    var row = btn.closest('[data-i]'), it = wbItems[Number(row.getAttribute('data-i'))]; if (!it) return;
    var v = parseFloat(String(row.querySelector('[data-wp]').value).replace(',', '.'));
    if (!(v > 0) || v >= 10000000) return U.toast('اكتب سعراً صحيحاً', true);
    v = Math.round(v * 100) / 100;
    if (v === Number(it.price)) return U.toast('السعر لم يتغيّر');
    btn.disabled = true;
    S.rest('bulk_items?id=eq.' + encodeURIComponent(it.id), { method: 'PATCH', auth: true, body: { price: v }, headers: { Prefer: 'return=representation' } })
      .then(function (r) { if (!r || !r.length) throw new Error('لا تملك صلاحية التعديل'); it.price = v; U.toast('تم حفظ السعر · ' + it.name); })
      .catch(function (e) { U.toast((e && e.message) || 'تعذّر الحفظ', true); })
      .then(function () { btn.disabled = false; });
  }

  /* ---- الكاميرا ---- */
  /* ---- مسح متتالي: نكهات/أحجام تُربط كلها بمنتج رئيسي مرة واحدة ---- */
  var batch = [];
  function renderBatch() {
    $('bCnt').textContent = batch.length; $('batchCard').hidden = !batch.length && !SM.scanner.running;
    $('wbtChips').innerHTML = batch.map(function (c) { return '<button type="button" class="btn soft sm" data-rm="' + esc(c) + '" dir="ltr">' + esc(c) + ' ✕</button>'; }).join('');
    $('bLinkAll').disabled = !batch.length;
  }
  function onBatchCode(code) {
    if (code.length < 6 || code.length > 14) return;
    if (batch.indexOf(code) >= 0) return;
    var f = P.byBarcode(code);
    if (f) { U.toast(f.b.replace(/^0+/, '') === code.replace(/^0+/, '') ? 'موجود كمنتج: ' + f.n : 'مربوط من قبل بـ: ' + f.n); return; }
    batch.push(code); try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* لا شيء */ }
    renderBatch();
  }
  function startBatch() {
    if (!P.ready) { U.toast('المنتجات لم تُحمَّل بعد، حاول بعد ثانية', true); return; }
    show('camBox', true); show('pForm', false); renderBatch(); $('batchCard').hidden = false;
    SM.scanner.start($('wVideo'), onBatchCode).catch(function () { stopCam(); U.toast('تعذّر فتح الكاميرا. اكتب الباركود يدوياً.', true); });
  }
  function linkBatch() {
    if (!batch.length) return;
    SM.alias.open({ codes: batch.slice(), done: function () { batch = []; stopCam(); renderBatch(); } });
  }
  function stopCam() { SM.scanner.stop(); show('camBox', false); if ($('batchCard')) renderBatch(); }
  function startCam() {
    show('camBox', true);
    SM.scanner.start($('wVideo'), function (code) { stopCam(); lookup(code); })
      .catch(function () { stopCam(); U.toast('تعذّر فتح الكاميرا. اكتب الباركود يدوياً.', true); });
  }

  function boot() {
    if (!S.configured()) { show('noCfg', true); return; }
    $('loginForm').addEventListener('submit', login);
    $('regForm').addEventListener('submit', register);
    $('goReg').addEventListener('click', function (e) { e.preventDefault(); card('regCard'); });
    $('regBack').addEventListener('click', function () { card('loginCard'); });
    $('stateBack').addEventListener('click', function () { card('loginCard'); });
    $('pStock').addEventListener('click', toggleStock);
    $('pAlias').addEventListener('click', linkAlias);
    $('pQuick').addEventListener('click', quickAlias);
    $('pPrice').addEventListener('input', function () { if (cur) cur.warned = null; });
    $('wbSearch').addEventListener('input', U.debounce(renderBulk, 150));
    $('wbList').addEventListener('click', function (e) { var b = e.target.closest('[data-save]'); if (b) saveBulkPrice(b); });
    $('outBtn').addEventListener('click', logout); $('outBtn2').addEventListener('click', logout);
    $('wtabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-p]'); if (b) setPage(b.getAttribute('data-p')); });
    U.qa('.qa [data-p]').forEach(function (b) { b.addEventListener('click', function () { setPage('add'); if (b.id === 'qaScan') startCam(); else $('code').focus(); }); });
    $('burger').addEventListener('click', function () { $('side').classList.add('open'); $('scrim').classList.add('on'); });
    $('scrim').addEventListener('click', function () { $('side').classList.remove('open'); $('scrim').classList.remove('on'); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.pwd .eye'); if (!b) return;
      var inp = b.parentNode.querySelector('input'), show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.setAttribute('aria-pressed', show ? 'true' : 'false');
      b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    });
    var nb = function () { var on = navigator.onLine !== false, ok = U.lastOk(); $('netBar').classList.toggle('off', !on); $('netBarTxt').textContent = (on ? 'متصل' : 'بدون إنترنت') + (ok ? ' · آخر اتصال ' + U.ago(ok) : ''); };
    window.addEventListener('online', nb); window.addEventListener('offline', nb); document.addEventListener('sm:ok', nb); setInterval(nb, 30000); nb();
    $('camBtn').addEventListener('click', startCam);
    $('camStop').addEventListener('click', stopCam);
    $('batchBtn').addEventListener('click', startBatch);
    $('bLinkAll').addEventListener('click', linkBatch);
    $('bClearAll').addEventListener('click', function () { batch = []; renderBatch(); });
    $('wbtChips').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; batch = batch.filter(function (c) { return c !== b.getAttribute('data-rm'); }); renderBatch(); });
    window.SM_batchAdd = onBatchCode;
    $('codeForm').addEventListener('submit', function (e) { e.preventDefault(); lookup($('code').value); });
    $('pForm').addEventListener('submit', save);
    $('pCancel').addEventListener('click', function () { cur = null; show('pForm', false); });
    if (S.session()) enter(); else show('loginBox', true);
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
