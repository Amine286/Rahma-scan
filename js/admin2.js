/* admin2.js — لوحة الأدمن: المنتجات + سجل التغييرات + العمال */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, P = SM.products;
  var A = SM.admin2 = {};
  var inited = false, tab = 'banners', ovRows = [], logRows = [], editingCode = null;

  function errMsg(e) {
    if (!e) return 'خطأ';
    if (e.status === 401 || e.status === 403) return 'لا تملك صلاحية أو انتهت الجلسة.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return 'لا يوجد اتصال بالإنترنت.';
    if (/duplicate key/i.test(e.message || '')) return 'هذا البريد مسجّل من قبل.';
    if (/check constraint/i.test(e.message || '')) return 'قيمة غير صالحة (الباركود 6–14 رقماً، السعر أكبر من صفر).';
    return e.message || 'خطأ';
  }
  function dt(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-DZ') + ' ' + d.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' });
  }
  var ACT = { add: 'إضافة', edit: 'تعديل', hide: 'إخفاء', restore: 'استرجاع', revert: 'تراجع' };

  /* ---------- التبويبات ---------- */
  var TITLES = { dash: 'لوحة التحكم', banners: 'البانرات', offers: 'العروض', bulk: 'البقوليات والأقسام', stock: 'غير متوفر', unknown: 'منتجات غير مدمجة', import: 'استيراد أسعار', reports: 'التقارير والنسخ الاحتياطي', products: 'المنتجات', audit: 'سجل التغييرات', complaints: 'الشكاوى', workers: 'العمال' };
  function setTab(t) {
    tab = t;
    U.qa('#atabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
    Object.keys(TITLES).forEach(function (n) { $('tab-' + n).hidden = n !== t; });
    $('pageTitle').textContent = TITLES[t];
    $('side').classList.remove('open'); $('scrim').classList.remove('on'); window.scrollTo(0, 0);
    if (t === 'products') loadProducts();
    if (t === 'audit') loadAudit();
    if (t === 'workers') loadWorkers();
    if (SM.admin3) SM.admin3.onTab(t);
    if (SM.admin4) SM.admin4.onTab(t);
  }
  A.setTab = setTab; A.openModal = function (c, h) { openModal(c, h); };
  // أزرار «تعديل / حذف» تحت كل عملية في السجل وآخر التغييرات (السجل نفسه يبقى محفوظاً)
  A.logButtons = function (l, dash) {
    var code = String(l.barcode || ''), isP = /^[0-9]{6,14}$/.test(code), isB = /^W[0-9]{5}$/.test(code) || (!isP && code);
    if (l.action === 'revert') return dash ? '<div class="rbtn"><button class="btn line xs" data-la="hide" type="button">إخفاء من هنا</button></div>' : '';
    return '<div class="rbtn" data-lcode="' + esc(code) + '" data-lname="' + esc(l.name || '') + '"><button class="btn soft xs" data-la="edit" type="button">تعديل</button><button class="btn red xs" data-la="del" type="button">حذف المنتج</button>' + (dash ? '<button class="btn line xs" data-la="hide" type="button">إخفاء من هنا</button>' : '') + '</div>';
  };
  A.logClick = function (e) {
    var b = e.target.closest('[data-la]'); if (!b) return;
    var box = b.closest('[data-lcode]'), code = box.getAttribute('data-lcode'), name = box.getAttribute('data-lname'), a = b.getAttribute('data-la');
    var isP = /^[0-9]{6,14}$/.test(code);
    if (a === 'edit') {
      if (isP) { setTab('products'); openModal(code); }
      else { setTab('bulk'); var s = $('bSearch'); if (s) { s.value = name; s.dispatchEvent(new Event('input')); } }
      return;
    }
    if (!confirm('حذف «' + name + '» نهائياً من المنتجات؟ سجل التغييرات يبقى محفوظاً.')) return;
    var req = isP
      ? S.rest('product_overlay?barcode=eq.' + encodeURIComponent(code), { method: 'DELETE', auth: true })
      : S.rest('bulk_items?name=eq.' + encodeURIComponent(name), { method: 'DELETE', auth: true });
    req.then(function () { U.toast('تم الحذف'); return isP ? P.refreshOverlay() : null; })
      .then(function () { if (SM.admin3) SM.admin3.onTab('dash'); loadAudit(); })
      .catch(function (er) { U.toast(errMsg(er), true); });
  };

  /* ---------- المنتجات ---------- */
  function loadProducts() {
    P.load().then(function () { runSearch(); }).catch(function () { /* لا شيء */ });
    S.rest('product_overlay?select=*&order=updated_at.desc&limit=500', { auth: true }).then(function (r) {
      ovRows = r || []; renderOverlay();
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function hiddenOf(code) { return ovRows.some(function (o) { return o.barcode === code && o.hidden; }); }
  function renderOverlay() {
    $('ovCount').textContent = ovRows.length;
    $('ovList').innerHTML = ovRows.length ? ovRows.map(function (o) {
      return '<div class="arow" data-code="' + esc(o.barcode) + '"><div><b>' + esc(o.name) + '</b>' +
        (o.hidden ? '<span class="tag hide">مخفي</span>' : (o.base_price == null ? '<span class="tag add">جديد</span>' : '<span class="tag edit">معدّل</span>')) + '</div>' +
        '<span class="pr">' + esc(U.fmt(o.price)) + ' دج</span>' +
        '<small dir="ltr">' + esc(o.barcode) + '</small><small>' + (o.base_price != null ? 'السعر الأصلي: ' + esc(U.fmt(o.base_price)) + ' دج · ' : '') + 'آخر تعديل: ' + esc(o.updated_by_name || '—') + ' · ' + esc(dt(o.updated_at)) + '</small>' +
        '<div class="btns"><button class="btn soft" data-a="edit" type="button">تعديل</button>' +
        '<button class="btn line" data-a="' + (o.hidden ? 'restore' : 'hide') + '" type="button">' + (o.hidden ? 'استرجاع' : 'إخفاء') + '</button>' +
        '<button class="btn line" data-a="revert" type="button">إلغاء التعديل</button></div></div>';
    }).join('') : '<p class="empty">لا توجد تعديلات بعد.</p>';
  }
  function runSearch() {
    var q = $('pSearch').value.trim();
    if (!q) { $('pResults').innerHTML = ''; return; }
    var digits = q.replace(/\D/g, ''), list = [];
    if (digits.length >= 6 && digits === q) { var f = P.byBarcode(digits); if (f) list = [f]; else list = []; }
    else list = P.search(q, 20);
    $('pResults').innerHTML = list.length ? list.map(function (it) {
      return '<div class="arow" data-code="' + esc(it.b) + '" data-name="' + esc(it.n) + '"><div><b>' + esc(it.n) + '</b></div><span class="pr">' + esc(U.fmt(it.p)) + ' دج</span><small dir="ltr">' + esc(it.b || 'بلا باركود قابل للمسح') + '</small>' +
        (it.b ? '<div class="btns"><button class="btn soft" data-a="edit" type="button">تعديل</button><button class="btn line" data-a="hide" type="button">إخفاء</button></div>' : '') + '</div>';
    }).join('') : '<p class="empty">' + (digits.length >= 6 && digits === q ? 'الباركود غير موجود — استعمل «منتج جديد».' : 'لا نتائج.') + '</p>';
  }
  function openModal(code, hintPrice) {
    editingCode = code || null;
    var f = code ? P.byBarcode(code) : null;
    var o = ovRows.filter(function (x) { return x.barcode === code; })[0];
    $('pmTitle').textContent = code ? (f || o ? 'تعديل منتج' : 'إضافة منتج غير مدمج') : 'منتج جديد';
    $('pmCode').value = code || ''; $('pmCode').readOnly = !!code;
    $('pmName').value = (o && o.name) || (f && f.n) || ''; $('pmPrice').value = (o && o.price) || (f && f.p) || hintPrice || '';
    $('pmErr').hidden = true; $('pModalWrap').classList.add('on'); $(code ? 'pmPrice' : 'pmCode').focus();
  }
  function closeModal() { $('pModalWrap').classList.remove('on'); }
  function saveModal(ev) {
    ev.preventDefault();
    var fail = function (m) { $('pmErr').textContent = m; $('pmErr').hidden = false; };
    var code = $('pmCode').value.replace(/\D/g, ''), name = $('pmName').value.replace(/\s+/g, ' ').trim();
    var price = parseFloat(String($('pmPrice').value).replace(',', '.'));
    if (code.length < 6 || code.length > 14) return fail('الباركود يجب أن يكون من 6 إلى 14 رقماً.');
    if (!name) return fail('اكتب الاسم.');
    if (!(price > 0)) return fail('اكتب سعراً صحيحاً.');
    price = Math.round(price * 100) / 100;
    var found = P.byBarcode(code);
    var body = { barcode: code, name: name, price: price, base_name: found ? found.n : null, base_price: found ? found.p : null };
    $('pmSave').disabled = true;
    S.rest('product_overlay?on_conflict=barcode', { method: 'POST', auth: true, body: body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } })
      .then(function () { P.applyLocal({ barcode: code, name: name, price: price, hidden: false }); U.toast('تم الحفظ'); closeModal(); loadProducts(); })
      .catch(function (e) { fail(errMsg(e)); }).then(function () { $('pmSave').disabled = false; });
  }
  function setHidden(code, name, price, hide) {
    var found = P.byBarcode(code);
    var body = { barcode: code, name: name || (found && found.n) || code, price: price || (found && found.p) || 1, hidden: hide, base_name: found ? found.n : null, base_price: found ? found.p : null };
    return S.rest('product_overlay?on_conflict=barcode', { method: 'POST', auth: true, body: body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } })
      .then(function () { P.applyLocal({ barcode: code, name: body.name, price: body.price, hidden: hide }); U.toast(hide ? 'تم الإخفاء' : 'تم الاسترجاع'); loadProducts(); })
      .catch(function (e) { U.toast(errMsg(e), true); });
  }
  function productClick(e) {
    var btn = e.target.closest('button[data-a]'); if (!btn) return;
    var row = btn.closest('[data-code]'), code = row.getAttribute('data-code'), a = btn.getAttribute('data-a');
    var o = ovRows.filter(function (x) { return x.barcode === code; })[0];
    if (a === 'edit') return openModal(code);
    if (a === 'hide') { if (!confirm('إخفاء هذا المنتج عن الزبائن؟')) return; return setHidden(code, o && o.name, o && o.price, true); }
    if (a === 'restore') return setHidden(code, o && o.name, o && o.price, false);
    if (a === 'revert') {
      if (!confirm('إلغاء كل تعديلات هذا المنتج والرجوع لقيمة ملف الأسعار؟')) return;
      S.rest('product_overlay?barcode=eq.' + encodeURIComponent(code), { method: 'DELETE', auth: true })
        .then(function () { U.toast('تم الإلغاء'); return P.refreshOverlay(); }).then(loadProducts)
        .catch(function (er) { U.toast(errMsg(er), true); });
    }
  }

  /* ---------- السجل ---------- */
  function loadAudit() {
    S.rest('audit_log?select=*&order=at.desc&limit=300', { auth: true }).then(function (r) {
      logRows = r || []; A.audit = logRows;
      var users = {}; logRows.forEach(function (l) { users[l.user_name || '—'] = (users[l.user_name || '—'] || 0) + 1; });
      var sel = $('aUser'), keep = sel.value;
      sel.innerHTML = '<option value="">الكل</option>' + Object.keys(users).map(function (u) { return '<option value="' + esc(u) + '">' + esc(u) + ' (' + users[u] + ')</option>'; }).join('');
      sel.value = keep; renderAudit();
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function renderAudit() {
    var u = $('aUser').value, q = U.norm($('aQ').value);
    var rows = logRows.filter(function (l) { return (!u || (l.user_name || '—') === u) && (!q || U.norm((l.name || '') + ' ' + (l.old_name || '')).indexOf(q) !== -1 || String(l.barcode || '').indexOf($('aQ').value.trim()) !== -1); });
    var c = { add: 0, edit: 0, hide: 0 }; rows.forEach(function (l) { if (c[l.action] != null) c[l.action]++; });
    $('aStats').textContent = rows.length + ' عملية · إضافات: ' + c.add + ' · تعديلات: ' + c.edit + ' · إخفاء: ' + c.hide;
    $('aList').innerHTML = rows.length ? rows.map(function (l) {
      var price = l.action === 'add' ? esc(U.fmt(l.new_price)) + ' دج' : (l.old_price != null && l.new_price != null && Number(l.old_price) !== Number(l.new_price) ? esc(U.fmt(l.old_price)) + ' ← ' + esc(U.fmt(l.new_price)) + ' دج' : (l.new_price != null ? esc(U.fmt(l.new_price)) + ' دج' : ''));
      return '<div class="arow"><div><span class="tag ' + esc(l.action) + '">' + esc(ACT[l.action] || l.action) + '</span><b>' + esc(l.name || '') + '</b></div><span class="pr">' + price + '</span>' +
        '<small dir="ltr">' + esc(l.barcode || '') + '</small><small>' + esc(l.user_name || '—') + ' · ' + esc(dt(l.at)) + (l.old_name && l.old_name !== l.name ? ' · الاسم السابق: ' + esc(l.old_name) : '') + '</small>' + A.logButtons(l) + '</div>';
    }).join('') : '<p class="empty">لا توجد عمليات.</p>';
  }

  /* ---------- العمال ---------- */
  var wReqs = [], pwEmail = null;
  function fnMsg(e) {
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message || '')) return 'تعذّر الاتصال بدالة الأدمن. تأكد من نشر الدالة admin-workers في Supabase (راجع الشرح) ومن وجود الإنترنت.';
    if (e.status === 404) return 'الدالة admin-workers غير منشورة بعد في Supabase. راجع الشرح.';
    return errMsg(e);
  }
  function loadWorkers() {
    Promise.all([
      S.rest('workers?select=*&order=created_at.desc', { auth: true }),
      S.rest('worker_requests?select=*&order=created_at.desc', { auth: true }).catch(function () { return []; })
    ]).then(function (res) {
      var r = res[0] || []; wReqs = res[1] || [];
      var pend = wReqs.filter(function (q) { return q.status === 'pending'; }), rej = wReqs.filter(function (q) { return q.status === 'rejected'; });
      var show = pend.concat(rej);
      $('wReqCard').hidden = !show.length; $('wReqN').textContent = pend.length;
      var bd = $('wBadge'); if (bd) { bd.hidden = !pend.length; bd.textContent = pend.length; }
      $('wReqList').innerHTML = show.map(function (q) {
        return '<div class="arow" data-email="' + esc(q.email) + '"><div><b>' + esc(q.first_name + ' ' + q.last_name) + '</b><span class="tag ' + (q.status === 'pending' ? 'wait' : 'exp') + '">' + (q.status === 'pending' ? 'قيد المعالجة' : 'مرفوض') + '</span></div><span></span>' +
          '<small dir="ltr">' + esc(q.email) + ' · ' + esc(q.phone) + '</small><small>' + esc(dt(q.created_at)) + '</small>' +
          '<div class="btns"><button class="btn dg" data-a="approve" type="button">قبول</button>' + (q.status === 'pending' ? '<button class="btn red" data-a="reject" type="button">رفض</button>' : '') + '<button class="btn line" data-a="delreq" type="button">حذف الطلب</button></div></div>';
      }).join('');
      $('wList').innerHTML = r.length ? r.map(function (w) {
        return '<div class="arow" data-email="' + esc(w.email) + '" data-name="' + esc(w.name) + '"><div><b>' + esc(w.name) + '</b><span class="tag ' + (w.active ? 'live' : 'off') + '">' + (w.active ? 'فعّال' : 'موقوف') + '</span></div><span></span><small dir="ltr">' + esc(w.email) + (w.phone ? ' · ' + esc(w.phone) : '') + '</small>' +
          '<div class="btns"><button class="btn soft" data-a="toggle" data-on="' + (w.active ? '1' : '0') + '" type="button">' + (w.active ? 'إيقاف' : 'تفعيل') + '</button><button class="btn soft" data-a="pw" type="button">كلمة المرور</button><button class="btn red" data-a="del" type="button">حذف</button></div></div>';
      }).join('') : '<p class="empty">لا يوجد عمال بعد.</p>';
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function addWorker() {
    var email = $('wEmail').value.trim().toLowerCase(), name = $('wName').value.replace(/\s+/g, ' ').trim(), phone = $('wPhone').value.trim(), pw = $('wPass').value;
    var fail = function (m) { $('wErr').textContent = m; $('wErr').hidden = false; };
    $('wErr').hidden = true;
    if (!name) return fail('اكتب اسم العامل.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('بريد غير صالح.');
    if (phone && !/^[0-9+ ]{8,16}$/.test(phone)) return fail('رقم هاتف غير صالح.');
    if (pw.length < 8) return fail('كلمة المرور 8 أحرف على الأقل.');
    $('wAdd').disabled = true;
    S.fn('admin-workers', { action: 'create', email: email, name: name, phone: phone || null, password: pw })
      .then(function () { $('wForm').reset(); U.toast('تم إنشاء حساب العامل'); loadWorkers(); })
      .catch(function (e) { fail(fnMsg(e)); }).then(function () { $('wAdd').disabled = false; });
  }
  function workerClick(e) {
    var btn = e.target.closest('button[data-a]'); if (!btn) return;
    var row = btn.closest('[data-email]'), email = row.getAttribute('data-email'), name = row.getAttribute('data-name') || email, a = btn.getAttribute('data-a');
    var q = 'workers?email=eq.' + encodeURIComponent(email), rq = 'worker_requests?email=eq.' + encodeURIComponent(email);
    var done = function () { loadWorkers(); }, bad = function (er) { U.toast(errMsg(er), true); };
    if (a === 'approve') return void S.rest(rq, { method: 'PATCH', auth: true, body: { status: 'approved' } }).then(function () { U.toast('تم قبول العامل، يستطيع الدخول الآن'); done(); }).catch(bad);
    if (a === 'reject') return void S.rest(rq, { method: 'PATCH', auth: true, body: { status: 'rejected' } }).then(function () { U.toast('تم رفض الطلب'); done(); }).catch(bad);
    if (a === 'delreq') { if (!confirm('حذف هذا الطلب؟ سيستطيع صاحبه التسجيل من جديد.')) return; return void S.fn('admin-workers', { action: 'delete', email: email }).then(done).catch(function (er) { U.toast(fnMsg(er), true); }); }
    if (a === 'toggle') return void S.rest(q, { method: 'PATCH', auth: true, body: { active: btn.getAttribute('data-on') !== '1' } }).then(done).catch(bad);
    if (a === 'pw') { pwEmail = email; $('pwFor').textContent = 'العامل: ' + name + ' (' + email + ')'; $('pwNew').value = ''; $('pwErr').hidden = true; $('pwModalWrap').classList.add('on'); $('pwNew').focus(); return; }
    if (a === 'del') {
      if (!confirm('حذف «' + name + '» نهائياً؟ يُحذف حسابه ولا يستطيع الدخول. سجل عملياته يبقى.')) return;
      S.fn('admin-workers', { action: 'delete', email: email }).then(function () { U.toast('تم حذف العامل'); done(); }).catch(function (er) { U.toast(fnMsg(er), true); });
    }
  }
  function savePw(ev) {
    ev.preventDefault();
    var pw = $('pwNew').value, fail = function (m) { $('pwErr').textContent = m; $('pwErr').hidden = false; };
    if (pw.length < 8) return fail('كلمة المرور 8 أحرف على الأقل.');
    $('pwSave').disabled = true;
    S.fn('admin-workers', { action: 'set_password', email: pwEmail, password: pw })
      .then(function () { $('pwModalWrap').classList.remove('on'); U.toast('تم تغيير كلمة المرور'); })
      .catch(function (e) { fail(fnMsg(e)); }).then(function () { $('pwSave').disabled = false; });
  }

  A.init = function () {
    if (inited) return; inited = true;
    if (SM.admin3) SM.admin3.init();
    $('atabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) setTab(b.getAttribute('data-tab')); });
    $('pSearch').addEventListener('input', U.debounce(runSearch, 200));
    $('aList').addEventListener('click', A.logClick);
    $('pAdd').addEventListener('click', function () { openModal(null); });
    $('pResults').addEventListener('click', productClick);
    $('ovList').addEventListener('click', productClick);
    $('pModal').addEventListener('submit', saveModal);
    $('pmCancel').addEventListener('click', closeModal);
    $('pModalWrap').addEventListener('click', function (e) { if (e.target === $('pModalWrap')) closeModal(); });
    $('aUser').addEventListener('change', renderAudit);
    $('aQ').addEventListener('input', U.debounce(renderAudit, 200));
    $('wAdd').addEventListener('click', addWorker);
    $('pwForm').addEventListener('submit', savePw);
    $('pwCancel').addEventListener('click', function () { $('pwModalWrap').classList.remove('on'); });
    $('wReqList').addEventListener('click', workerClick);
    $('wList').addEventListener('click', workerClick);
  };
})();
