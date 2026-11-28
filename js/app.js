(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, fmt = U.fmt, P = SM.products, L = SM.list, O = SM.offers;
  var cur = function () { return U.cfg().CURRENCY || 'دج'; };
  var route = 'home', scanAdded = 0, sheetOpen = false, promoSig = '';

  /* ---------------- الشبكة ---------------- */
  function netUpdate() {
    var on = navigator.onLine !== false;
    $('net').classList.toggle('off', !on);
    $('netTxt').textContent = on ? 'متصل' : 'بدون إنترنت';
    var t = U.lastOk();
    $('netLast').textContent = t ? (on ? '· آخر تحديث ' : '· آخر اتصال ') + U.ago(t) : '';
  }

  /* ---------------- التنقل ---------------- */
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return ['home', 'search', 'scan', 'list'].indexOf(h) !== -1 ? h : 'home';
  }
  function go(r) { location.hash = '#/' + r; }
  function show() {
    var r = parseHash(), prev = route; route = r;
    if (prev === 'scan' && r !== 'scan') stopScan();
    ['home', 'search', 'list'].forEach(function (v) { $('v-' + v).classList.toggle('active', v === r); });
    $('v-scan').classList.toggle('active', r === 'scan');
    document.body.style.overflow = r === 'scan' ? 'hidden' : '';
    U.qa('.tabs a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-r') === r); });
    if (r === 'scan') startScan();
    if (r === 'list') renderList();
    if (r === 'search') { setTimeout(function () { var q = $('searchQ'); if (!q.value) q.focus(); }, 60); }
    if (r !== 'scan') window.scrollTo(0, 0);
    homeInfo();
  }

  /* ---------------- ورقة المنتج ---------------- */
  var cur_p = null, cur_q = 1, B = SM.bulk;
  function sheetShow(html) { $('sheet').innerHTML = html; $('sheetWrap').classList.add('on'); sheetOpen = true; }
  function closeSheet() {
    $('sheetWrap').classList.remove('on'); sheetOpen = false; cur_p = null;
    if (route === 'scan') SM.scanner.pause(false);
  }
  function openProduct(p) {
    if (!p.old) { var pr = O.forBarcode(p.b); if (pr) p = { n: p.n, b: p.b, p: Number(pr.promo_price), old: Number(pr.old_price) }; }
    cur_p = p; cur_q = p.q0 || 1;
    var ex = L.find(L.key(p));
    if (route === 'scan') SM.scanner.pause(true);
    sheetShow('<div class="grip"></div>' +
      '<div class="pname" dir="auto">' + esc(p.n) + '</div>' +
      (p.nobar ? '' : p.b ? '<div class="pcode">' + esc(p.b) + '</div>' : '<div class="pcode muted" style="direction:rtl">بدون باركود (بحث بالاسم)</div>') +
      '<div class="price-box' + (p.old ? ' promo-on' : '') + '"><span>' + (p.old ? 'سعر العرض<em class="promo-flag">-' + Math.round((1 - p.p / p.old) * 100) + '%</em>' : (p.kg ? 'سعر الكيلو' : p.piece ? 'سعر القطعة' : 'السعر')) + '</span><b>' + fmt(p.p) + '<small>' + cur() + (p.kg ? ' / كغ' : p.piece ? ' / قطعة' : '') + '</small></b>' + (p.old ? '<span class="old">' + fmt(p.old) + ' ' + cur() + '</span>' : '') + '</div>' +
      '<div class="sheet-row"><div class="stepper"><button type="button" data-q="-1" aria-label="أنقص">−</button><input id="shQty" type="number" inputmode="decimal" min="0.05" step="any" value="' + cur_q + '" aria-label="' + (p.kg ? 'الوزن بالكيلوغرام' : 'الكمية') + '"><button type="button" data-q="1" aria-label="زِد">+</button></div>' +
      '<button class="btn" id="shAdd" type="button"><svg class="ic"><use href="#i-plus"/></svg>أضف للقائمة</button></div>' +
      (p.kg ? '<p class="muted" style="margin:8px 0 0">الكمية بالكيلوغرام (كغ): 0.25 = ربع كيلو · 0.5 = نصف كيلو</p>' : '') +
      '<div class="total-line"><span>المجموع</span><b id="shTot">' + fmt(p.p * cur_q) + ' ' + cur() + '</b></div>' +
      (ex ? '<p class="muted" style="margin:8px 0 0">موجود في قائمتك بكمية ' + fmt(ex.q) + '</p>' : '') +
      '<div class="sheet-row" style="margin-top:12px"><button class="btn soft" id="shClose" type="button">' + (route === 'scan' ? 'متابعة المسح' : 'إغلاق') + '</button></div>');
  }
  function openNotFound(code) {
    if (route === 'scan') SM.scanner.pause(true);
    var wa = U.cfg().WHATSAPP;
    sheetShow('<div class="grip"></div><div class="notfound"><svg class="ic"><use href="#i-alert"/></svg>' +
      '<h2 style="margin:8px 0 4px">المنتج غير موجود في القائمة</h2>' +
      '<p class="muted" style="direction:ltr;margin:0 0 6px">' + esc(code) + '</p>' +
      '<p class="muted" style="margin:0">اسأل عامل المحل أو ابحث عنه بالاسم.</p></div>' +
      '<div class="sheet-row" style="margin-top:14px"><button class="btn line" id="shSearch" type="button"><svg class="ic"><use href="#i-search"/></svg>بحث بالاسم</button>' +
      '<button class="btn soft" id="shClose" type="button">' + (route === 'scan' ? 'متابعة المسح' : 'إغلاق') + '</button></div>' +
      (wa ? '<p style="text-align:center;margin:10px 0 0"><a href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">اسأل المحل على واتساب</a></p>' : ''));
  }
  function openComplaint() {
    sheetShow('<div class="grip"></div><h2 style="margin:4px 0 4px">تقديم شكوى</h2><p class="muted" style="margin:0 0 12px">اكتب شكواك ورقم هاتفك وسنتصل بك.</p>' +
      '<div class="field"><label for="cmName">الاسم (اختياري)</label><input id="cmName" maxlength="80" autocomplete="name"></div>' +
      '<div class="field"><label for="cmPhone">رقم الهاتف *</label><input id="cmPhone" type="tel" inputmode="tel" dir="ltr" maxlength="16" autocomplete="tel" placeholder="05XXXXXXXX"></div>' +
      '<div class="field"><label for="cmMsg">الشكوى *</label><textarea id="cmMsg" maxlength="1000"></textarea></div>' +
      '<p class="err" id="cmErr" hidden></p>' +
      '<div class="sheet-row"><button class="btn dg" id="cmpSend" type="button">إرسال</button><button class="btn soft" id="shClose" type="button">إلغاء</button></div>');
  }
  function sendComplaint(btn) {
    var d = { name: $('cmName').value, phone: $('cmPhone').value, message: $('cmMsg').value }, er = O.validate(d), box = $('cmErr');
    if (er) { box.textContent = er; box.hidden = false; return; }
    btn.disabled = true; box.hidden = true;
    O.submit(d).then(function (r) { closeSheet(); U.toast(r === 'sent' ? 'تم إرسال شكواك، سنتصل بك قريباً' : 'لا يوجد إنترنت. ستُرسل شكواك تلقائياً عند عودة الاتصال'); })
      .catch(function (e) { btn.disabled = false; box.textContent = e.message || 'تعذّر الإرسال'; box.hidden = false; });
  }
  function shTotal() { var t = $('shTot'); if (t && cur_p) t.textContent = fmt(cur_p.p * cur_q) + ' ' + cur(); }
  function sheetClick(e) {
    var t = e.target;
    if (t === $('sheetWrap')) return closeSheet();
    var q = t.closest('[data-q]');
    if (q && cur_p) {
      var sg = Number(q.getAttribute('data-q')), v = Number($('shQty').value) || 1;
      cur_q = cur_p.kg ? Math.max(0.05, Math.round((v + sg * 0.25) * 1000) / 1000) : Math.max(1, Math.round(v + sg));
      $('shQty').value = cur_q; shTotal(); return;
    }
    if (t.closest('#shAdd') && cur_p) {
      var qty = Number($('shQty').value); if (!(qty > 0)) qty = cur_p.q0 || 1;
      L.add(cur_p, qty); scanAdded++;
      U.toast('تمت الإضافة · المجموع ' + fmt(L.total()) + ' ' + cur());
      closeSheet(); updateScanCount(); return;
    }
    if (t.closest('#shClose')) return closeSheet();
    if (t.closest('#shSearch')) { closeSheet(); go('search'); }
    if (t.closest('#cmpSend')) return sendComplaint(t.closest('#cmpSend'));
  }

  /* ---------------- الماسح ---------------- */
  function updateScanCount() {
    var c = $('scanCount');
    if (L.count()) { c.hidden = false; c.textContent = 'في القائمة: ' + L.count() + ' · ' + fmt(L.total()) + ' ' + cur(); } else c.hidden = true;
  }
  function scanMsg(html) { var m = $('scanMsg'); m.innerHTML = html; m.hidden = !html; }
  function onCode(code) {
    var sc = B.parseScale(code), p = sc ? B.toProduct(sc.item, sc.kg) : P.byBarcode(code);
    try { if (navigator.vibrate) navigator.vibrate(p ? 70 : [60, 60, 60]); } catch (e) { /* لا شيء */ }
    if (p) openProduct(p); else openNotFound(code);
  }
  function startScan() {
    scanMsg(''); updateScanCount();
    $('scanHint').textContent = 'ضع الباركود داخل الإطار';
    SM.scanner.start($('video'), onCode).then(function () {
      $('scanTorch').hidden = !SM.scanner.hasTorch();
    }).catch(function (e) {
      var n = e && e.name, msg;
      if (n === 'NotAllowedError' || n === 'SecurityError') msg = 'لم يُسمح بالكاميرا.<br>اسمح للموقع باستعمال الكاميرا من إعدادات المتصفح، ثم أعد المحاولة.';
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') msg = 'لم نجد كاميرا في هذا الجهاز.<br>يمكنك كتابة أرقام الباركود في الأسفل.';
      else if (n === 'NoMedia') msg = 'المتصفح لا يسمح بالكاميرا هنا (يلزم رابط آمن https).<br>اكتب أرقام الباركود في الأسفل.';
      else msg = 'تعذّر تشغيل الكاميرا.<br>أغلق التطبيقات الأخرى التي تستعملها وأعد المحاولة.';
      scanMsg('<svg class="ic" style="width:46px;height:46px"><use href="#i-alert"/></svg><div>' + msg + '</div><button class="btn" id="scanRetry" type="button">إعادة المحاولة</button>');
    });
  }
  function stopScan() { SM.scanner.stop(); if (sheetOpen) closeSheet(); }

  /* ---------------- البحث ---------------- */
  function doSearch(q) {
    var box = $('searchRes'), info = $('searchInfo');
    q = String(q || '').trim();
    if (!q) { box.innerHTML = ''; info.textContent = 'اكتب اسم المنتج أو جزءاً منه.'; return; }
    if (/^\d{8,14}$/.test(q)) {
      var bp = P.byBarcode(q);
      if (bp) { openProduct(bp); }
    }
    var r = P.search(q, 60);
    info.textContent = r.length ? (r.length >= 60 ? 'أول 60 نتيجة — دقّق البحث لنتيجة أحسن' : r.length + ' نتيجة') : 'لا توجد نتائج';
    box.innerHTML = r.map(function (p, i) {
      return '<li><button class="pitem" type="button" data-i="' + i + '"><span class="nm" dir="auto">' + esc(p.n) + (p.b ? '<small>' + esc(p.b) + '</small>' : '') + '</span><span class="pr">' + fmt(p.p) + ' <small>' + cur() + '</small></span></button></li>';
    }).join('');
    box._res = r;
  }

  /* ---------------- القائمة ---------------- */
  function renderList() {
    var items = L.items(), box = $('listBody');
    if (!items.length) {
      box.innerHTML = '<div class="card empty"><svg class="ic" style="width:48px;height:48px;color:var(--pu)"><use href="#i-cart"/></svg><h2 style="margin:8px 0">قائمتك فارغة</h2><p class="muted">امسح منتجاً أو ابحث عنه وأضفه لتعرف المجموع قبل الصندوق.</p><button class="btn" id="lsScan" type="button" style="margin-top:10px"><svg class="ic"><use href="#i-scan"/></svg>ابدأ المسح</button></div>';
      return;
    }
    var total = L.total(), bud = L.budget(), st = '';
    if (bud) st = total > bud ? '<div class="st bad">تجاوزت ميزانيتك بـ ' + fmt(total - bud) + ' ' + cur() + '</div>' : '<div class="st">المتبقي من ميزانيتك: ' + fmt(bud - total) + ' ' + cur() + '</div>';
    box.innerHTML = '<div style="display:flex;flex-direction:column;gap:10px">' + items.map(function (i) {
      return '<div class="lrow" data-k="' + esc(i.k) + '"><div class="nm" dir="auto">' + esc(i.n) + '</div><div class="tot">' + fmt(L.line(i)) + ' ' + cur() + '</div>' +
        '<div class="sub">' + fmt(i.p) + ' ' + cur() + ' للوحدة</div><div></div>' +
        '<div class="acts"><div class="stepper"><button type="button" data-d="-1" aria-label="أنقص">−</button><input type="number" inputmode="decimal" min="0.1" step="any" value="' + i.q + '" data-qty aria-label="الكمية"><button type="button" data-d="1" aria-label="زِد">+</button></div>' +
        '<button class="icon-btn" type="button" data-del aria-label="حذف"><svg class="ic"><use href="#i-trash"/></svg></button></div></div>';
    }).join('') + '</div>' +
      '<div class="total-card"><div class="t"><span>المجموع (' + items.length + ' منتج)</span><b id="lsTotal">' + fmt(total) + ' ' + cur() + '</b></div>' +
      '<div class="budget"><label for="lsBud">ميزانيتي:</label><input id="lsBud" type="number" inputmode="numeric" min="0" placeholder="اختياري" value="' + (bud || '') + '"><span class="muted" style="color:#d1fae5">' + cur() + '</span><div class="st' + (bud && total > bud ? ' bad' : '') + '" id="lsBudSt">' + (bud ? (total > bud ? 'تجاوزت ميزانيتك بـ ' + fmt(total - bud) + ' ' + cur() : 'المتبقي من ميزانيتك: ' + fmt(bud - total) + ' ' + cur()) : '') + '</div></div></div>' +
      '<div class="list-actions"><button class="btn pu" id="lsWa" type="button"><svg class="ic"><use href="#i-share"/></svg>مشاركة</button>' +
      '<button class="btn soft" id="lsCopy" type="button"><svg class="ic"><use href="#i-copy"/></svg>نسخ</button>' +
      '<button class="btn soft" id="lsPrint" type="button"><svg class="ic"><use href="#i-print"/></svg>طباعة</button>' +
      '<button class="btn red" id="lsClear" type="button"><svg class="ic"><use href="#i-trash"/></svg>مسح القائمة</button></div>';
  }
  function refreshTotals() {
    var t = $('lsTotal'); if (t) t.textContent = fmt(L.total()) + ' ' + cur();
    var bud = L.budget(), total = L.total(), s = $('lsBudSt');
    if (s) { s.className = 'st' + (bud && total > bud ? ' bad' : ''); s.textContent = bud ? (total > bud ? 'تجاوزت ميزانيتك بـ ' + fmt(total - bud) + ' ' + cur() : 'المتبقي من ميزانيتك: ' + fmt(bud - total) + ' ' + cur()) : ''; }
    U.qa('.lrow').forEach(function (r) { var it = L.find(r.getAttribute('data-k')); if (it) r.querySelector('.tot').textContent = fmt(L.line(it)) + ' ' + cur(); });
  }
  function listClick(e) {
    var t = e.target;
    if (t.closest('#lsScan')) return go('scan');
    var row = t.closest('.lrow'), k = row && row.getAttribute('data-k');
    var d = t.closest('[data-d]');
    if (d && k) { var it = L.find(k); L.setQty(k, Math.max(1, Math.round(it.q + Number(d.getAttribute('data-d')))), true); row.querySelector('[data-qty]').value = L.find(k).q; return refreshTotals(); }
    if (t.closest('[data-del]') && k) { L.remove(k); return renderList(); }
    if (t.closest('#lsWa')) {
      var txt = L.text();
      if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); } else window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
      return;
    }
    if (t.closest('#lsCopy')) {
      var done = function () { U.toast('تم نسخ القائمة'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(L.text()).then(done, function () { U.toast('تعذّر النسخ', true); }); else U.toast('تعذّر النسخ', true);
      return;
    }
    if (t.closest('#lsPrint')) return printList();
    if (t.closest('#lsClear')) {
      var cb = $('lsClear');
      if (cb.getAttribute('data-sure') === '1') { L.clear(); renderList(); return; }
      cb.setAttribute('data-sure', '1'); cb.textContent = 'اضغط مرة أخرى للتأكيد';
      setTimeout(function () { var c2 = $('lsClear'); if (c2) { c2.removeAttribute('data-sure'); c2.innerHTML = '<svg class="ic"><use href="#i-trash"/></svg>مسح القائمة'; } }, 4000);
    }
  }
  function printList() {
    var w = window.open('', '_blank');
    if (!w) return U.toast('اسمح بالنوافذ المنبثقة للطباعة', true);
    w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>قائمة المشتريات</title><style>body{font-family:Tahoma,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ccc;padding:6px;text-align:right}.t{font-size:20px;font-weight:700;margin-top:14px}</style><h2>' + esc(U.cfg().STORE_NAME || '') + ' — قائمة مشترياتي</h2><table><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>المجموع</th></tr>' +
      L.items().map(function (i) { return '<tr><td>' + esc(i.n) + '</td><td>' + fmt(i.q) + '</td><td>' + fmt(i.p) + '</td><td>' + fmt(L.line(i)) + '</td></tr>'; }).join('') +
      '</table><div class="t">المجموع: ' + fmt(L.total()) + ' ' + esc(cur()) + '</div><p style="color:#666">الأسعار إرشادية، والصندوق هو المرجع.</p><script>onload=function(){print()}<\/script></html>');
    w.document.close();
  }

  /* ---------------- الرئيسية والبانر ---------------- */
  function homeInfo() {
    var n = L.count(), c = $('tabCnt'); c.hidden = !n; c.textContent = n;
    $('fabCnt').textContent = n; $('fabTot').textContent = fmt(L.total()) + ' ' + cur();
    $('fab').hidden = !n || route === 'scan' || route === 'list';
    if (P.ready) {
      $('homeCount').textContent = 'أكثر من ' + P.items.length + ' منتج في القاعدة';
      $('notice').textContent = (P.updated ? 'آخر تحديث للأسعار: ' + P.updated + ' · ' : '') + 'الأسعار إرشادية، والصندوق هو المرجع.';
    }
  }
  var offList = [];
  function renderOffers(list) {
    offList = list || [];
    $('offersSec').hidden = !offList.length;
    $('offers').innerHTML = offList.map(O.cardHtml).join('');
    U.qa('#offers img').forEach(function (im) { im.addEventListener('error', function () { im.remove(); }); });
  }
  function loadOffers() { O.fetch().then(function (r) { renderOffers(r.list); }); }
  var bulkList = [];
  function renderBulk(list) {
    bulkList = list || [];
    $('bulkSec').hidden = !bulkList.length;
    $('bulk').innerHTML = B.groups(bulkList).map(function (g) {
      return '<div class="sec-title"><h2>' + esc(g.name) + '</h2></div><div class="pgrid">' + g.items.map(function (x) { return B.cardHtml(x.it, x.i); }).join('') + '</div>';
    }).join('');
    U.qa('#bulk img').forEach(function (im) { im.addEventListener('error', function () { im.remove(); }); });
  }
  function loadBulk() { B.fetch().then(function (r) { renderBulk(r.list); }); }
  function mountPromo(list) {
    var act = SM.promo.activeNow(list);
    var sig = JSON.stringify(act.map(function (b) { return [b.id, b.title, b.description, b.image_path, b.updated_at]; }));
    if (sig === promoSig && $('promo')._promo) return;
    promoSig = sig;
    SM.promo.mount($('promo'), act);
  }
  function loadPromo() {
    SM.promo.fetch().then(function (r) { mountPromo(r.list); }); loadOffers(); loadBulk(); O.flush();
  }

  /* ---------------- التشغيل ---------------- */
  function bind() {
    window.addEventListener('hashchange', show);
    window.addEventListener('online', function () { netUpdate(); loadPromo(); });
    document.addEventListener('sm:ok', netUpdate); setInterval(netUpdate, 30000);
    // تحديث حيّ: أي تغيير من الأدمن أو العامل يظهر عند الزبون خلال ثوانٍ دون إعادة تحميل
    var liveBusy = false;
    function live() {
      if (document.hidden || navigator.onLine === false || liveBusy) return;
      liveBusy = true;
      loadPromo(); P.refreshOverlay(P.onOverlay).then(function () { liveBusy = false; }, function () { liveBusy = false; });
    }
    setInterval(live, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) live(); });
    window.addEventListener('offline', netUpdate);
    document.addEventListener('sm:list', function () { homeInfo(); updateScanCount(); });
    $('goScan').addEventListener('click', function () { go('scan'); });
    $('fab').addEventListener('click', function () { go('list'); });
    $('cmpOpen').addEventListener('click', openComplaint);
    $('offers').addEventListener('click', function (e) {
      var b = e.target.closest('[data-o]'); if (!b) return;
      var o = offList[Number(b.getAttribute('data-o'))]; if (o) openProduct({ n: o.name, b: o.barcode || '', p: Number(o.promo_price), old: Number(o.old_price) });
    });
    $('bulk').addEventListener('click', function (e) {
      var b = e.target.closest('[data-b]'); if (!b) return;
      var it = bulkList[Number(b.getAttribute('data-b'))]; if (it) openProduct(B.toProduct(it, 1));
    });
    $('sheetWrap').addEventListener('input', function (e) { if (e.target.id === 'shQty' && cur_p) { var v = Number(e.target.value); if (v > 0) { cur_q = v; shTotal(); } } });
    $('homeCodeForm').addEventListener('submit', function (e) { e.preventDefault(); var v = $('homeCode').value.replace(/\D/g, ''); if (!v) return; $('homeCode').value = ''; $('homeCode').blur(); onCode(v); });
    $('scanClose').addEventListener('click', function () { go('home'); });
    $('scanTorch').addEventListener('click', function () { SM.scanner.torch(); });
    $('v-scan').addEventListener('click', function (e) { if (e.target.closest('#scanRetry')) startScan(); });
    $('homeSearch').addEventListener('submit', function (e) { e.preventDefault(); var q = $('homeQ').value; $('searchQ').value = q; go('search'); doSearch(q); });
    $('searchForm').addEventListener('submit', function (e) { e.preventDefault(); doSearch($('searchQ').value); $('searchQ').blur(); });
    $('searchQ').addEventListener('input', U.debounce(function () { doSearch($('searchQ').value); }, 180));
    $('searchRes').addEventListener('click', function (e) {
      var b = e.target.closest('.pitem'); if (!b) return;
      var p = $('searchRes')._res && $('searchRes')._res[Number(b.getAttribute('data-i'))]; if (p) openProduct(p);
    });
    $('manualForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('manualCode').value.replace(/\D/g, '');
      if (!v) return;
      $('manualCode').value = ''; $('manualCode').blur();
      onCode(v);
    });
    $('sheetWrap').addEventListener('click', sheetClick);
    $('listBody').addEventListener('click', listClick);
    $('listBody').addEventListener('input', function (e) {
      var i = e.target;
      if (i.hasAttribute('data-qty')) { var row = i.closest('.lrow'); var v = Number(i.value); if (v > 0) { L.setQty(row.getAttribute('data-k'), v, true); refreshTotals(); } }
      else if (i.id === 'lsBud') { L.setBudget(i.value); refreshTotals(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
  }
  function boot() {
    var c = U.cfg();
    $('devName').textContent = c.DEV_NAME || ''; $('devPhone').textContent = c.DEV_PHONE || ''; $('devPhone').href = 'tel:' + (c.DEV_PHONE || '');
    renderOffers(O.cached()); renderBulk(B.cached());
    document.title = 'ماسح الأسعار — ' + (U.cfg().STORE_NAME || '');
    netUpdate(); bind();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* غير مدعوم هنا */ });
    // البانر: نعرض ما في الهاتف فوراً ثم نحدّث
    mountPromo(SM.promo.fetch ? (U.lsGet('sm_banners_v1', { list: [] }).list || []) : []);
    P.onOverlay = function () { homeInfo(); };
    P.load(function () { homeInfo(); }).then(function () {
      $('loading').hidden = true; homeInfo(); show(); loadPromo();
    }).catch(function () {
      $('loadTxt').innerHTML = 'تعذّر تحميل الأسعار.<br>تحقق من الإنترنت ثم <a href="" onclick="location.reload();return false">أعد المحاولة</a>';
    });
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
