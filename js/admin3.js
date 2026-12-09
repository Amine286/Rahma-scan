/* admin3.js — لوحة الأدمن: لوحة التحكم + العروض + الشكاوى + مكوّنات الواجهة */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, P = SM.products, O = SM.offers;
  var A = SM.admin3 = {};
  var inited = false, offers = [], cmps = [], editing = null, newBlob = null, newPrev = '';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toLocal(iso) { if (!iso) return ''; var d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fromLocal(v) { return v ? new Date(v).toISOString() : null; }
  function fmtDate(iso) { if (!iso) return '—'; var d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dt(iso) { var d = new Date(iso); return d.toLocaleDateString('fr-DZ') + ' ' + d.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' }); }
  function errMsg(e) {
    if (!e) return 'خطأ';
    if (e.status === 401 || e.status === 403) return 'لا تملك صلاحية أو انتهت الجلسة.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return 'لا يوجد اتصال بالإنترنت.';
    if (/check constraint|violates/i.test(e.message || '')) return 'قيمة غير صالحة (سعر العرض يجب أن يكون أقل من القديم).';
    if (/relation .* does not exist|schema cache/i.test(e.message || '')) return 'الجدول غير موجود: شغّل ملف schema.sql المحدّث في Supabase.';
    return e.message || 'خطأ';
  }
  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)); }

  /* ---------- لوحة التحكم ---------- */
  // إخفاء سطر من لوحة التحكم فقط (السجل الكامل يبقى محفوظاً)
  function logKey(l) { return String(l.id != null ? l.id : l.at + '|' + l.barcode); }
  function dashHidden() { try { return JSON.parse(localStorage.getItem('sm_dash_hidden') || '[]'); } catch (e) { return []; } }
  function hideLog(k) { var h = dashHidden(); h.push(k); try { localStorage.setItem('sm_dash_hidden', JSON.stringify(h.slice(-300))); } catch (e) { /* لا شيء */ } }
  function loadDash() {
    P.load().then(function () { $('stP').textContent = U.fmt(P.items.length); }).catch(function () { /* لا شيء */ });
    S.rest('workers?select=email,active', { auth: true }).then(function (r) { $('stW').textContent = (r || []).filter(function (w) { return w.active; }).length; }).catch(function () { $('stW').textContent = '—'; });
    O.fetch({ auth: true }).then(function (r) { offers = r.list; $('stO').textContent = O.live(offers).length; }).catch(function () { $('stO').textContent = '0'; });
    loadComplaints(true);
    SM.stock.list().then(function (r) { badge('stBadge', (r || []).length); }).catch(function () { /* لا شيء */ });
    S.rest('unknown_scans?select=barcode&status=eq.new', { auth: true }).then(function (r) { badge('unBadge', (r || []).length); }).catch(function () { /* لا شيء */ });
    S.rest('worker_requests?select=email&status=eq.pending', { auth: true }).then(function (r) { var n = (r || []).length, b = $('wBadge'); if (b) { b.hidden = !n; b.textContent = n; } }).catch(function () { /* لا شيء */ });
    S.rest('audit_log?select=*&order=at.desc&limit=30', { auth: true }).then(function (r) {
      var hid = dashHidden(), ACT = { add: 'إضافة', edit: 'تعديل', hide: 'إخفاء', restore: 'استرجاع', revert: 'حُذف / تراجع' };
      var list = (r || []).filter(function (l) { return hid.indexOf(logKey(l)) < 0; }), shown = list.slice(0, 5);
      $('dRecent').innerHTML = shown.length ? shown.map(function (l) {
        return '<div class="rrow" data-k="' + esc(logKey(l)) + '"><b>' + esc(l.name || '') + ' <span class="tag ' + esc(l.action) + '">' + esc(ACT[l.action] || l.action) + '</span></b><span>' + (l.new_price != null ? esc(U.fmt(l.new_price)) + ' دج' : '') + '</span><small>' + esc(l.user_name || '—') + ' · ' + esc(dt(l.at)) + '</small>' + SM.admin2.logButtons(l, true) + '</div>';
      }).join('') + '<button class="btn line block" id="dAll" type="button" style="margin-top:10px">عرض كل السجل ›</button>' : '<p class="empty">لا توجد تغييرات.</p>';
    }).catch(function () { /* لا شيء */ });
  }

  /* ---------- العروض ---------- */
  function statusOf(o) {
    var now = Date.now();
    if (!o.active) return ['off', 'متوقف'];
    if (o.starts_at && Date.parse(o.starts_at) > now) return ['wait', 'مجدول'];
    if (o.ends_at && Date.parse(o.ends_at) < now) return ['exp', 'منتهي'];
    return ['live', 'يُعرض الآن'];
  }
  function loadOffers() {
    O.fetch({ auth: true }).then(function (r) { offers = r.list; renderOffers(); }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function renderOffers() {
    $('oMsg').hidden = offers.length > 0;
    $('oList').innerHTML = offers.map(function (o, i) {
      var st = statusOf(o), u = O.imageUrl(o);
      return '<div class="brow" data-id="' + esc(o.id) + '">' + (u ? '<img class="th sq" crossorigin="anonymous" src="' + esc(u) + '" alt="">' : '<div class="th sq"></div>') +
        '<div class="inf"><b>' + esc(o.name) + '<span class="tag ' + st[0] + '">' + st[1] + '</span></b>' +
        '<small><s>' + esc(U.fmt(o.old_price)) + '</s> ← <b style="display:inline;color:var(--red)">' + esc(U.fmt(o.promo_price)) + ' دج</b> (-' + O.percent(o) + '%)</small>' +
        '<small dir="ltr" style="text-align:right">' + esc(o.barcode || '') + '</small>' +
        '<small>من ' + fmtDate(o.starts_at) + ' إلى ' + fmtDate(o.ends_at) + '</small></div>' +
        '<div class="btns"><label class="switch"><input type="checkbox" data-a="toggle"' + (o.active ? ' checked' : '') + '><i></i></label>' +
        '<button class="btn soft" data-a="edit" type="button">تعديل</button><button class="btn red" data-a="del" type="button">حذف</button></div></div>';
    }).join('');
  }
  function oFind(id) { for (var i = 0; i < offers.length; i++) if (offers[i].id === id) return offers[i]; return null; }
  function oPatch(id, body) { return S.rest('promotions?id=eq.' + encodeURIComponent(id), { method: 'PATCH', auth: true, body: body, headers: { Prefer: 'return=representation' } }); }
  function oClick(ev) {
    var t = ev.target.closest('[data-a]'); if (!t) return;
    var row = t.closest('.brow'), o = row && oFind(row.getAttribute('data-id')); if (!o) return;
    var a = t.getAttribute('data-a');
    if (a === 'toggle' && ev.type === 'click') return;
    if (a === 'edit') return openOffer(o);
    if (a === 'toggle') { var on = t.checked; return void oPatch(o.id, { active: on }).then(function () { o.active = on; renderOffers(); U.toast(on ? 'تم التفعيل' : 'تم الإيقاف'); }).catch(function (e) { t.checked = !on; U.toast(errMsg(e), true); }); }
    if (a === 'del') {
      if (!confirm('حذف العرض «' + o.name + '» نهائياً؟')) return;
      S.rest('promotions?id=eq.' + encodeURIComponent(o.id), { method: 'DELETE', auth: true }).then(function () {
        if (o.image_path) S.removeFile('banners', o.image_path).catch(function () { /* لا شيء */ });
        offers = offers.filter(function (x) { return x.id !== o.id; }); renderOffers(); U.toast('تم الحذف');
      }).catch(function (e) { U.toast(errMsg(e), true); });
    }
  }
  function openOffer(o) {
    editing = o || null; newBlob = null; if (newPrev) URL.revokeObjectURL(newPrev); newPrev = '';
    $('oTitle').textContent = o ? 'تعديل العرض' : 'عرض جديد';
    $('oSearch').value = ''; $('oPick').hidden = true;
    $('oName').value = o ? o.name : ''; $('oCode').value = o ? (o.barcode || '') : '';
    $('oOld').value = o ? o.old_price : ''; $('oNew').value = o ? o.promo_price : '';
    $('oStart').value = o ? toLocal(o.starts_at) : ''; $('oEnd').value = o ? toLocal(o.ends_at) : '';
    $('oOrder').value = o ? (o.sort_order || 0) : 0; $('oActive').checked = o ? !!o.active : true;
    $('oFile').value = ''; $('oDrop').textContent = o && o.image_path ? 'الصورة الحالية محفوظة. اختر صورة لاستبدالها.' : 'اضغط لاختيار صورة المنتج (مربعة تُقصّ تلقائياً)';
    var im = $('oPrev'); if (o && o.image_path) { im.src = O.imageUrl(o); im.style.display = 'block'; } else im.style.display = 'none';
    $('oErr').hidden = true; $('oSave').disabled = false; $('oModalWrap').classList.add('on');
  }
  function closeOffer() { $('oModalWrap').classList.remove('on'); }
  function pickSearch() {
    var q = $('oSearch').value.trim(), box = $('oPick');
    if (!q) { box.hidden = true; return; }
    var digits = q.replace(/\D/g, ''), list = (digits.length >= 6 && digits === q) ? [P.byBarcode(digits)].filter(Boolean) : P.search(q, 8);
    box.hidden = false;
    box.innerHTML = list.length ? list.map(function (it, i) { return '<button type="button" data-i="' + i + '"><span class="pn">' + esc(it.n) + '</span><b>' + esc(U.fmt(it.p)) + '</b></button>'; }).join('') : '<p class="empty" style="padding:10px">لا نتائج</p>';
    box._res = list;
  }
  function pickClick(e) {
    var b = e.target.closest('button[data-i]'); if (!b) return;
    var it = $('oPick')._res[Number(b.getAttribute('data-i'))]; if (!it) return;
    $('oName').value = it.n; $('oCode').value = it.b || ''; $('oOld').value = it.p; $('oPick').hidden = true; $('oSearch').value = ''; $('oNew').focus();
  }
  function squareImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var w = im.naturalWidth, h = im.naturalHeight, m = Math.min(w, h), sx = (w - m) / 2, sy = (h - m) / 2, T = Math.min(640, m);
        var c = document.createElement('canvas'); c.width = T; c.height = T; c.getContext('2d').drawImage(im, sx, sy, m, m, 0, 0, T, T);
        var tryT = function (t, q) { return new Promise(function (r2) { c.toBlob(r2, t, q); }); };
        tryT('image/webp', 0.82).then(function (b) { return b && b.type === 'image/webp' ? b : tryT('image/jpeg', 0.85); }).then(function (b) { b ? res(b) : rej(new Error('تعذّر معالجة الصورة')); });
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('الملف ليس صورة صالحة')); };
      im.src = url;
    });
  }
  function onOFile() {
    var f = $('oFile').files && $('oFile').files[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) { $('oErr').textContent = 'الصورة كبيرة جداً (الحد 15 ميغابايت).'; $('oErr').hidden = false; return; }
    squareImage(f).then(function (b) {
      if (newPrev) URL.revokeObjectURL(newPrev);
      newBlob = b; newPrev = URL.createObjectURL(b);
      $('oPrev').src = newPrev; $('oPrev').style.display = 'block'; $('oDrop').textContent = f.name + ' (' + Math.round(b.size / 1024) + ' ك.ب)'; $('oErr').hidden = true;
    }).catch(function (e) { $('oErr').textContent = e.message; $('oErr').hidden = false; });
  }
  function num(v) { return parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); }
  function saveOffer(ev) {
    ev.preventDefault();
    var fail = function (m) { $('oErr').textContent = m; $('oErr').hidden = false; };
    var name = $('oName').value.replace(/\s+/g, ' ').trim(), code = $('oCode').value.replace(/\D/g, ''), oldP = num($('oOld').value), newP = num($('oNew').value);
    if (!name) return fail('اختر منتجاً أو اكتب اسمه.');
    if (code && (code.length < 6 || code.length > 14)) return fail('الباركود من 6 إلى 14 رقماً (أو اتركه فارغاً).');
    if (!(oldP > 0) || !(newP > 0)) return fail('اكتب السعر القديم وسعر العرض.');
    if (newP >= oldP) return fail('سعر العرض يجب أن يكون أقل من السعر القديم.');
    var st = fromLocal($('oStart').value), en = fromLocal($('oEnd').value);
    if (st && en && Date.parse(en) <= Date.parse(st)) return fail('تاريخ الانتهاء يجب أن يكون بعد البداية.');
    var body = { name: name, barcode: code || null, old_price: Math.round(oldP * 100) / 100, promo_price: Math.round(newP * 100) / 100, starts_at: st, ends_at: en, sort_order: parseInt($('oOrder').value, 10) || 0, active: $('oActive').checked };
    $('oSave').disabled = true; $('oErr').hidden = true;
    var oldPath = editing && editing.image_path, newPath = null;
    var step = newBlob ? (newPath = 'p-' + uuid() + (newBlob.type === 'image/jpeg' ? '.jpg' : '.webp'), S.upload('banners', newPath, newBlob).then(function () { body.image_path = newPath; })) : Promise.resolve();
    step.then(function () {
      return editing ? oPatch(editing.id, body) : S.rest('promotions', { method: 'POST', auth: true, body: body, headers: { Prefer: 'return=representation' } });
    }).then(function () {
      if (newPath && oldPath) S.removeFile('banners', oldPath).catch(function () { /* لا شيء */ });
      U.toast('تم الحفظ'); closeOffer(); loadOffers();
    }).catch(function (e) { if (newPath) S.removeFile('banners', newPath).catch(function () { /* لا شيء */ }); $('oSave').disabled = false; fail(errMsg(e)); });
  }


  /* ---------- البقوليات والأقسام (منتجات بلا باركود) ---------- */
  var BK = SM.bulk, bItems = [], bEdit = null, bBlob = null, bPrev = '';
  function loadBulk() { BK.fetch({ auth: true }).then(function (r) { bItems = r.list; renderBulk(); }).catch(function (e) { U.toast(errMsg(e), true); }); }
  var bFilter = '';   // القسم المعروض الآن ('' = الكل)
  function renderBulkChips() {
    var cats = [], cnt = {};
    bItems.forEach(function (it) { var c = it.category || 'منتجات'; if (cnt[c] == null) { cnt[c] = 0; cats.push(c); } cnt[c]++; });
    if (bFilter && cnt[bFilter] == null) bFilter = '';
    $('bChips').hidden = cats.length < 2;
    $('bChips').innerHTML = '<button type="button" class="chip' + (bFilter ? '' : ' on') + '" data-c="">الكل (' + bItems.length + ')</button>' +
      cats.map(function (c) { return '<button type="button" class="chip' + (bFilter === c ? ' on' : '') + '" data-c="' + esc(c) + '">' + esc(c) + ' (' + cnt[c] + ')</button>'; }).join('');
  }
  function renderBulk() {
    renderBulkChips();
    var q = ($('bSearch').value || '').trim().toLowerCase();
    var rows = bItems.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) { return (!bFilter || (x.it.category || 'منتجات') === bFilter) && (!q || (x.it.name + ' ' + x.it.category).toLowerCase().indexOf(q) >= 0); });
    $('bMsg').hidden = bItems.length > 0;
    var groups = {}, order = [];
    rows.forEach(function (x) { var c = x.it.category || 'منتجات'; if (!groups[c]) { groups[c] = []; order.push(c); } groups[c].push(x); });
    $('bList').innerHTML = order.map(function (c) {
      return '<div class="sec-title" style="margin-top:18px"><h2>' + esc(c) + ' <small class="muted">(' + groups[c].length + ')</small></h2></div><div class="blist" style="margin-top:0">' + groups[c].map(function (x) {
        var it = x.it, u = BK.imageUrl(it);
        return '<div class="brow' + (u ? '' : ' noimg') + '" data-i="' + x.i + '">' + (u ? '<img class="th sq" crossorigin="anonymous" src="' + esc(u) + '" alt="">' : '') +
          '<div class="inf"><b>' + esc(it.name) + (it.active ? '' : '<span class="tag off">مخفي</span>') + '</b>' +
          '<small><b style="display:inline;color:var(--dg)">' + esc(U.fmt(it.price)) + ' دج</b> / ' + (it.unit === 'piece' ? 'قطعة' : 'كغ') + '</small>' +
          (it.code != null ? '<small dir="ltr" style="text-align:right">كود الميزان: ' + esc(('00000' + it.code).slice(-5)) + '</small>' : '') + '</div>' +
          '<div class="btns"><label class="switch"><input type="checkbox" data-a="toggle"' + (it.active ? ' checked' : '') + '><i></i></label>' +
          '<button class="btn soft" data-a="edit" type="button">تعديل</button><button class="btn red" data-a="del" type="button">حذف</button></div></div>';
      }).join('') + '</div>';
    }).join('');
  }
  function bPatch(id, body) { return S.rest('bulk_items?id=eq.' + encodeURIComponent(id), { method: 'PATCH', auth: true, body: body, headers: { Prefer: 'return=representation' } }); }
  function bClick(ev) {
    var t = ev.target.closest('[data-a]'); if (!t) return;
    var row = t.closest('.brow'), it = row && bItems[Number(row.getAttribute('data-i'))]; if (!it) return;
    var a = t.getAttribute('data-a');
    if (a === 'toggle') { if (ev.type === 'click') return; var on = t.checked; return void bPatch(it.id, { active: on }).then(function () { it.active = on; renderBulk(); U.toast(on ? 'ظاهر للزبائن' : 'تم الإخفاء'); }).catch(function (e) { t.checked = !on; U.toast(errMsg(e), true); }); }
    if (a === 'edit') return openBulk(it);
    if (a === 'del') {
      if (!confirm('حذف «' + it.name + '» نهائياً؟')) return;
      S.rest('bulk_items?id=eq.' + encodeURIComponent(it.id), { method: 'DELETE', auth: true }).then(function () {
        if (it.image_path) S.removeFile('banners', it.image_path).catch(function () { /* لا شيء */ });
        bItems = bItems.filter(function (x) { return x.id !== it.id; }); renderBulk(); U.toast('تم الحذف');
      }).catch(function (e) { U.toast(errMsg(e), true); });
    }
  }
  function openBulk(it) {
    bEdit = it || null; bBlob = null; if (bPrev) URL.revokeObjectURL(bPrev); bPrev = '';
    $('bTitle').textContent = it ? 'تعديل المنتج' : 'منتج جديد';
    $('bName').value = it ? it.name : ''; $('bCat').value = it ? it.category : (bFilter || 'بقوليات'); $('bUnit').value = it ? (it.unit || 'kg') : 'kg';
    $('bPrice').value = it ? it.price : ''; $('bCode').value = it && it.code != null ? it.code : '';
    $('bOrder').value = it ? (it.sort_order || 0) : 0; $('bActive').checked = it ? !!it.active : true;
    $('bFile').value = ''; $('bDrop').textContent = it && it.image_path ? 'الصورة الحالية محفوظة. اختر صورة لاستبدالها.' : 'اضغط لاختيار صورة (تُقصّ مربعة تلقائياً)';
    var im = $('bPrev'); if (it && it.image_path) { im.src = BK.imageUrl(it); im.style.display = 'block'; } else im.style.display = 'none';
    $('bErr').hidden = true; $('bSave').disabled = false; $('bModalWrap').classList.add('on');
  }
  function closeBulk() { $('bModalWrap').classList.remove('on'); }
  function onBFile() {
    var f = $('bFile').files && $('bFile').files[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) { $('bErr').textContent = 'الصورة كبيرة جداً (الحد 15 ميغابايت).'; $('bErr').hidden = false; return; }
    squareImage(f).then(function (b) {
      if (bPrev) URL.revokeObjectURL(bPrev);
      bBlob = b; bPrev = URL.createObjectURL(b); $('bPrev').src = bPrev; $('bPrev').style.display = 'block'; $('bDrop').textContent = f.name + ' (' + Math.round(b.size / 1024) + ' ك.ب)'; $('bErr').hidden = true;
    }).catch(function (e) { $('bErr').textContent = e.message; $('bErr').hidden = false; });
  }
  function saveBulk(ev) {
    ev.preventDefault();
    var fail = function (m) { $('bErr').textContent = m; $('bErr').hidden = false; };
    var name = $('bName').value.replace(/\s+/g, ' ').trim(), cat = $('bCat').value.replace(/\s+/g, ' ').trim(), price = num($('bPrice').value), codeS = $('bCode').value.replace(/\D/g, '');
    if (!name) return fail('اكتب اسم المنتج.');
    if (!cat) return fail('اكتب اسم القسم.');
    if (!(price > 0)) return fail('اكتب السعر.');
    var code = codeS ? parseInt(codeS, 10) : null;
    if (code != null && (code < 1 || code > 99999)) return fail('كود الميزان من 1 إلى 99999.');
    var body = { name: name, category: cat, unit: $('bUnit').value, price: Math.round(price * 100) / 100, code: code, sort_order: parseInt($('bOrder').value, 10) || 0, active: $('bActive').checked };
    $('bSave').disabled = true; $('bErr').hidden = true;
    var oldPath = bEdit && bEdit.image_path, newPath = null;
    var step = bBlob ? (newPath = 'b-' + uuid() + (bBlob.type === 'image/jpeg' ? '.jpg' : '.webp'), S.upload('banners', newPath, bBlob).then(function () { body.image_path = newPath; })) : Promise.resolve();
    step.then(function () {
      return bEdit ? bPatch(bEdit.id, body) : S.rest('bulk_items', { method: 'POST', auth: true, body: body, headers: { Prefer: 'return=representation' } });
    }).then(function () {
      if (newPath && oldPath) S.removeFile('banners', oldPath).catch(function () { /* لا شيء */ });
      U.toast('تم الحفظ'); closeBulk(); loadBulk();
    }).catch(function (e) {
      if (newPath) S.removeFile('banners', newPath).catch(function () { /* لا شيء */ });
      $('bSave').disabled = false;
      fail(/duplicate|unique/i.test(e.message || '') ? 'كود الميزان مستعمل لمنتج آخر.' : errMsg(e));
    });
  }


  /* ---------- غير متوفر + منتجات غير مدمجة ---------- */
  function badge(id, n) { var b = $(id); if (b) { b.hidden = !n; b.textContent = n; } }
  function loadStock() {
    SM.stock.list().then(function (r) {
      r = r || []; badge('stBadge', r.length);
      $('stList').innerHTML = r.length ? r.map(function (x) {
        var p = SM.products.byBarcode(x.barcode), nm = x.name || (p && p.n) || x.barcode;
        return '<div class="arow" data-code="' + esc(x.barcode) + '"><div><b>' + esc(nm) + '</b></div><span></span><small dir="ltr">' + esc(x.barcode) + '</small><small>' + esc(x.updated_by_name || '') + ' · ' + esc(dt(x.updated_at)) + '</small><div class="btns"><button class="btn dg" data-a="back" type="button">متوفر</button></div></div>';
      }).join('') : '<p class="empty">لا توجد منتجات غير متوفرة.</p>';
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function loadUnknown() {
    S.rest('unknown_scans?select=*&status=eq.new&order=hits.desc,last_at.desc&limit=300', { auth: true }).then(function (r) {
      r = r || []; unCount = r.length; badge('unBadge', r.length + aliasRows.filter(function (a) { return a.status === 'pending'; }).length);
      r.forEach(function (x) { var bi = SM.alias.bestInfo(x.barcode); x._best = bi && bi.it; x._sim = bi && bi.sim; });
      unBest = r.filter(function (x) { return x._best; });
      renderGroups(r);
      $('unAll').hidden = !unBest.length; $('unAllBtn').textContent = 'ربط كل المقترحات (' + unBest.length + ')';
      $('unList').innerHTML = r.length ? r.map(function (x) {
        return '<div class="arow" data-code="' + esc(x.barcode) + '" data-hint="' + esc(x.price_hint == null ? '' : x.price_hint) + '"><div><b dir="ltr" style="text-align:right">' + esc(x.barcode) + '</b><span class="tag wait">مُسح ' + esc(x.hits) + ' مرة</span></div><span>' + (x.price_hint != null ? esc(U.fmt(x.price_hint)) + ' دج' : '') + '</span><small>آخر مسح: ' + esc(dt(x.last_at)) + '</small><span></span><div class="btns"><button class="btn dg" data-a="add" type="button">إضافة</button><button class="btn line" data-a="link" type="button">ربط بمنتج</button>' + (x._best ? '<button class="btn dg" data-a="quick" data-m="' + esc(x._best.b) + '" type="button" dir="auto">ربط بـ «' + esc(x._best.n) + '» (' + esc(U.fmt(x._best.p)) + ' دج) · ' + esc(x._best.b) + ' · تشابه ' + esc(x._sim) + '</button>' : '') + '<button class="btn soft" data-a="ignore" type="button">تجاهل</button><button class="btn red" data-a="del" type="button">حذف</button></div></div>';
      }).join('') : '<p class="empty">لا توجد باركودات غير مدمجة. ممتاز!</p>';
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  var aliasRows = [], unBest = [], unCount = 0;
  // باركودات مجهولة لها نفس الأرقام الأولى (نكهات نفس المنتج غالباً): نجمعها لربطها دفعة واحدة
  var groups = [];
  function renderGroups(rows) {
    var by = {};
    rows.forEach(function (x) { var c = x.barcode, k = c.slice(0, c.length >= 12 ? 10 : 5); (by[k] = by[k] || []).push(c); });
    groups = Object.keys(by).map(function (k) { return by[k]; }).filter(function (g) { return g.length >= 2; });
    $('unGroups').innerHTML = groups.length ? '<h3 style="margin:0 0 8px">مجموعات متشابهة (' + groups.length + ')</h3>' + groups.map(function (g, i) {
      var bi = SM.alias.bestInfo(g[0]), b = bi && bi.it;
      return '<div class="arow" data-g="' + i + '"><div><b>' + g.length + ' باركودات متقاربة</b></div><span></span><small dir="ltr" style="word-break:break-all">' + esc(g.join(' · ')) + '</small><span></span><div class="btns">' +
        (b ? '<button class="btn dg" data-ga="quick" data-m="' + esc(b.b) + '" type="button" dir="auto">ربط الكل بـ «' + esc(b.n) + '» (' + esc(U.fmt(b.p)) + ' دج) · ' + esc(b.b) + ' · تشابه ' + esc(bi.sim) + '</button>' : '') +
        '<button class="btn line" data-ga="pick" type="button">ربط الكل بمنتج…</button></div></div>';
    }).join('') : '';
  }
  function groupClick(e) {
    var b = e.target.closest('[data-ga]'); if (!b) return;
    var g = groups[Number(b.closest('[data-g]').getAttribute('data-g'))]; if (!g) return;
    if (b.getAttribute('data-ga') === 'pick') return void SM.alias.open({ codes: g.slice(), upsert: true, done: function () { loadUnknown(); loadAliases(); } });
    if (!confirm('ربط ' + g.length + ' باركود بالمنتج المقترح؟ راجع الاسم والسعر.')) return;
    var m = b.getAttribute('data-m'); b.disabled = true;
    S.rest('barcode_alias?on_conflict=alias', { method: 'POST', auth: true, body: g.map(function (c) { return { alias: c, main: m }; }), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })
      .then(function () { P.refreshAliases(); U.toast('تم ربط ' + g.length + ' باركود'); loadUnknown(); loadAliases(); })
      .catch(function (er) { b.disabled = false; U.toast(errMsg(er), true); });
  }
  function linkAllBest() {
    if (!unBest.length) return;
    if (!confirm('سيتم ربط ' + unBest.length + ' باركود بأقرب منتج لكل واحد منها. تأكد أن الأسماء والأسعار صحيحة (يمكنك فك أي ربط لاحقاً). متابعة؟')) return;
    var body = unBest.map(function (x) { return { alias: x.barcode, main: x._best.b }; }), b = $('unAllBtn'); b.disabled = true;
    S.rest('barcode_alias?on_conflict=alias', { method: 'POST', auth: true, body: body, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })
      .then(function () { P.refreshAliases(); U.toast('تم ربط ' + body.length + ' باركود'); loadUnknown(); loadAliases(); })
      .catch(function (er) { U.toast(errMsg(er), true); }).then(function () { b.disabled = false; });
  }
  function loadAliases() {
    S.rest('barcode_alias?select=alias,main,status,added_by_name,created_at&order=created_at.desc&limit=2000', { auth: true }).then(function (r) { aliasRows = r || []; renderAliases(); })
      .catch(function (e) { $('alList').innerHTML = '<p class="empty">' + esc(errMsg(e)) + '</p>'; });
  }
  function renderAliases() {
    var q = U.norm($('alSearch').value || ''), by = {}, pend = aliasRows.filter(function (r) { return r.status === 'pending'; });
    $('alPend').innerHTML = pend.length ? '<h3 style="margin:0 0 8px">طلبات ربط من العمال (' + pend.length + ')</h3>' + pend.map(function (r) {
      var m = P.byBarcode(r.main);
      return '<div class="arow" data-al="' + esc(r.alias) + '"><div><b dir="ltr" style="text-align:right">' + esc(r.alias) + '</b><span class="tag wait">' + esc(r.added_by_name || 'عامل') + '</span></div><span>' + (m ? esc(U.fmt(m.p)) + ' دج' : '') + '</span><small dir="auto">← ' + esc(m ? m.n : r.main) + '</small><span></span><div class="btns"><button class="btn dg" data-ap="ok" type="button">قبول</button><button class="btn red" data-ap="no" type="button">رفض</button></div></div>';
    }).join('') : '';
    badge('unBadge', unCount + pend.length);
    aliasRows.filter(function (r) { return r.status !== 'pending'; }).forEach(function (r) {
      var m = P.byBarcode(r.main), nm = m ? m.n : r.main;
      if (q && U.norm(nm + ' ' + r.alias + ' ' + r.main).indexOf(q) < 0) return;
      (by[r.main] = by[r.main] || { name: nm, price: m ? m.p : null, list: [] }).list.push(r.alias);
    });
    var keys = Object.keys(by);
    $('alList').innerHTML = keys.length ? keys.map(function (k) {
      var g = by[k];
      return '<div class="arow"><div><b dir="auto">' + esc(g.name) + '</b><span class="tag wait">' + g.list.length + ' فرعي</span></div><span>' + (g.price != null ? esc(U.fmt(g.price)) + ' دج' : '') + '</span><small dir="ltr">' + esc(k) + '</small><span></span>' +
        '<div class="btns" style="flex-wrap:wrap">' + g.list.map(function (c) { return '<button class="btn soft sm" data-al="' + esc(c) + '" type="button" dir="ltr" title="اضغط لفك الربط">' + esc(c) + ' ✕</button>'; }).join('') + '</div></div>';
    }).join('') : '<p class="empty">لا توجد باركودات فرعية مربوطة بعد.</p>';
  }
  function aliasClick(e) {
    var ap = e.target.closest('[data-ap]');
    if (ap) {
      var c0 = ap.closest('[data-al]').getAttribute('data-al'), q0 = 'barcode_alias?alias=eq.' + encodeURIComponent(c0), ok = ap.getAttribute('data-ap') === 'ok';
      return void (ok ? S.rest(q0, { method: 'PATCH', auth: true, body: { status: 'approved' } }) : S.rest(q0, { method: 'DELETE', auth: true }))
        .then(function () { U.toast(ok ? 'تم قبول الربط' : 'تم رفض الطلب'); P.refreshAliases(); loadAliases(); loadUnknown(); })
        .catch(function (er) { U.toast(errMsg(er), true); });
    }
    var b = e.target.closest('button[data-al]'); if (!b) return;
    var c = b.getAttribute('data-al'); if (!confirm('فك ربط الباركود ' + c + '؟')) return;
    S.rest('barcode_alias?alias=eq.' + encodeURIComponent(c), { method: 'DELETE', auth: true }).then(function () {
      aliasRows = aliasRows.filter(function (r) { return r.alias !== c; }); renderAliases(); P.refreshAliases(); U.toast('تم فك الربط');
    }).catch(function (er) { U.toast(errMsg(er), true); });
  }
  function stockClick(e) {
    var b = e.target.closest('[data-a="back"]'); if (!b) return;
    var code = b.closest('[data-code]').getAttribute('data-code');
    SM.stock.set(code, null, false).then(function () { U.toast('عاد متوفراً'); loadStock(); }).catch(function (er) { U.toast(errMsg(er), true); });
  }
  function unknownClick(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var row = b.closest('[data-code]'), code = row.getAttribute('data-code'), a = b.getAttribute('data-a'), q = 'unknown_scans?barcode=eq.' + encodeURIComponent(code);
    if (a === 'add') { SM.admin2.openModal(code, row.getAttribute('data-hint')); return; }
    if (a === 'quick') {
      var m = b.getAttribute('data-m'); b.disabled = true;
      return void S.rest('barcode_alias?on_conflict=alias', { method: 'POST', auth: true, body: [{ alias: code, main: m }], headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })
        .then(function () { P.refreshAliases(); U.toast('تم الربط'); loadUnknown(); loadAliases(); })
        .catch(function (er) { b.disabled = false; U.toast(errMsg(er), true); });
    }
    if (a === 'link') return void SM.alias.open({ codes: [code], upsert: true, done: function () { loadUnknown(); loadAliases(); } });
    if (a === 'ignore') return void S.rest(q, { method: 'PATCH', auth: true, body: { status: 'ignored' } }).then(loadUnknown).catch(function (er) { U.toast(errMsg(er), true); });
    if (a === 'del' && confirm('حذف هذا الباركود من القائمة؟')) S.rest(q, { method: 'DELETE', auth: true }).then(loadUnknown).catch(function (er) { U.toast(errMsg(er), true); });
  }

  /* ---------- الشكاوى ---------- */
  var CS = { new: 'جديدة', called: 'تم الاتصال', done: 'محلولة' };
  function loadComplaints(quiet) {
    S.rest('complaints?select=*&order=created_at.desc&limit=300', { auth: true }).then(function (r) {
      cmps = r || [];
      var n = cmps.filter(function (c) { return c.status === 'new'; }).length;
      $('cmpBadge').hidden = !n; $('cmpBadge').textContent = n; $('stC').textContent = n;
      if (!quiet) renderComplaints();
    }).catch(function (e) { if (!quiet) U.toast(errMsg(e), true); else $('stC').textContent = '—'; });
  }
  function renderComplaints() {
    var f = $('cFilter').value, rows = cmps.filter(function (c) { return !f || c.status === f; });
    $('cList').innerHTML = rows.length ? rows.map(function (c) {
      var ph = String(c.phone).replace(/[^\d+]/g, ''), wa = ph.replace(/^\+/, '').replace(/^0/, '213');
      return '<div class="arow" data-id="' + esc(c.id) + '"><div><b>' + esc(c.name || 'بدون اسم') + '</b><span class="tag ' + esc(c.status) + '">' + esc(CS[c.status] || c.status) + '</span></div>' +
        '<a class="btn sm" href="tel:' + esc(ph) + '" dir="ltr"><svg class="ic" style="width:18px;height:18px"><use href="#i-phone"/></svg>' + esc(c.phone) + '</a>' +
        '<small style="color:var(--tx);font-size:15px;white-space:pre-wrap">' + esc(c.message) + '</small><small>' + esc(dt(c.created_at)) + '</small>' +
        '<div class="btns"><a class="btn line sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(wa) + '">واتساب</a>' +
        (c.status !== 'called' ? '<button class="btn soft sm" data-s="called" type="button">تم الاتصال</button>' : '') +
        (c.status !== 'done' ? '<button class="btn soft sm" data-s="done" type="button">محلولة</button>' : '') +
        (c.status !== 'new' ? '<button class="btn line sm" data-s="new" type="button">إعادة كجديدة</button>' : '') +
        '<button class="btn red sm" data-s="del" type="button">حذف</button></div></div>';
    }).join('') : '<p class="empty">لا توجد شكاوى.</p>';
  }
  function cClick(e) {
    var b = e.target.closest('button[data-s]'); if (!b) return;
    var id = b.closest('[data-id]').getAttribute('data-id'), s = b.getAttribute('data-s'), q = 'complaints?id=eq.' + encodeURIComponent(id);
    if (s === 'del') { if (!confirm('حذف هذه الشكوى؟')) return; S.rest(q, { method: 'DELETE', auth: true }).then(function () { loadComplaints(); }).catch(function (er) { U.toast(errMsg(er), true); }); return; }
    S.rest(q, { method: 'PATCH', auth: true, body: { status: s } }).then(function () { loadComplaints(); }).catch(function (er) { U.toast(errMsg(er), true); });
  }

  /* ---------- الواجهة ---------- */
  function netBar() {
    var on = navigator.onLine !== false, ok = U.lastOk();
    $('netBar').classList.toggle('off', !on);
    $('netBarTxt').textContent = (on ? 'متصل' : 'بدون إنترنت') + (ok ? ' · آخر اتصال ' + U.ago(ok) : '');
  }
  A.onTab = function (t) {
    if (t === 'dash') loadDash();
    if (t === 'offers') loadOffers();
    if (t === 'bulk') loadBulk();
    if (t === 'stock') loadStock();
    if (t === 'unknown') { loadUnknown(); loadAliases(); }
    if (t === 'complaints') loadComplaints();
  };
  A.init = function () {
    if (inited) return; inited = true;
    $('burger').addEventListener('click', function () { $('side').classList.add('open'); $('scrim').classList.add('on'); });
    $('scrim').addEventListener('click', function () { $('side').classList.remove('open'); $('scrim').classList.remove('on'); });
    U.qa('[data-go]').forEach(function (b) { b.addEventListener('click', function () {
      var t = b.getAttribute('data-go'); SM.admin2.setTab(t);
      if (t === 'banners') $('addBtn').click(); else if (t === 'offers') openOffer(null);
    }); });
    $('stList').addEventListener('click', stockClick);
    $('unList').addEventListener('click', unknownClick);
    $('unAllBtn').addEventListener('click', linkAllBest);
    $('unGroups').addEventListener('click', groupClick);
    $('alAdd').addEventListener('click', function () { SM.alias.open({ upsert: true, done: loadAliases }); });
    $('alList').addEventListener('click', aliasClick);
    $('alPend').addEventListener('click', aliasClick);
    $('alSearch').addEventListener('input', U.debounce(renderAliases, 150));
    $('bAdd').addEventListener('click', function () { openBulk(null); });
    $('bChips').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; bFilter = b.getAttribute('data-c'); renderBulk(); });
    $('bList').addEventListener('click', bClick);
    $('bList').addEventListener('change', function (e) { if (e.target.matches('[data-a="toggle"]')) bClick(e); });
    $('bForm').addEventListener('submit', saveBulk);
    $('bCancel').addEventListener('click', closeBulk);
    $('bModalWrap').addEventListener('click', function (e) { if (e.target === $('bModalWrap')) closeBulk(); });
    $('bFile').addEventListener('change', onBFile);
    $('bSearch').addEventListener('input', U.debounce(renderBulk, 150));
    $('oAdd').addEventListener('click', function () { openOffer(null); });
    $('oList').addEventListener('click', oClick);
    $('oList').addEventListener('change', function (e) { if (e.target.matches('[data-a="toggle"]')) oClick(e); });
    $('oForm').addEventListener('submit', saveOffer);
    $('oCancel').addEventListener('click', closeOffer);
    $('oModalWrap').addEventListener('click', function (e) { if (e.target === $('oModalWrap')) closeOffer(); });
    $('oFile').addEventListener('change', onOFile);
    $('oSearch').addEventListener('input', U.debounce(pickSearch, 150));
    $('oPick').addEventListener('click', pickClick);
    P.load().catch(function () { /* لا شيء */ });
    $('dRecent').addEventListener('click', function (e) {
      if (e.target.closest('#dAll')) return SM.admin2.setTab('audit');
      var h = e.target.closest('[data-la="hide"]');
      if (h) { hideLog(h.closest('[data-k]').getAttribute('data-k')); return loadDash(); }
      SM.admin2.logClick(e);
    });
    $('cList').addEventListener('click', cClick);
    $('cFilter').addEventListener('change', renderComplaints);
    window.addEventListener('online', netBar); window.addEventListener('offline', netBar); document.addEventListener('sm:ok', netBar); setInterval(netBar, 30000);
    netBar(); A.onTab('dash');
  };
  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.pwd .eye'); if (!b) return;
      var inp = b.parentNode.querySelector('input'), show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.setAttribute('aria-pressed', show ? 'true' : 'false');
      b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    });
  });
})();
