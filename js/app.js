(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, fmt = U.fmt, P = SM.products, L = SM.list, O = SM.offers;
  var cur = function () { return SM.cur(); };
  var tx = SM.t;
  var route = 'home', scanAdded = 0, sheetOpen = false, promoSig = '';

  /* ---------------- الشبكة ---------------- */
  function netUpdate() {
    var on = navigator.onLine !== false;
    $('net').classList.toggle('off', !on);
    $('netTxt').textContent = on ? tx('net.on') : tx('net.off');
    var t = U.lastOk();
    $('netLast').textContent = t ? (on ? tx('net.updated') : tx('net.lastconn')) + U.ago(t) : '';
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
      (p.nobar ? '' : p.b ? '<div class="pcode">' + esc(p.b) + '</div>' : '<div class="pcode muted">' + tx('prod.nobarcode') + '</div>') +
      '<div class="price-box' + (p.old ? ' promo-on' : '') + '"><span>' + (p.old ? tx('prod.offerprice') + '<em class="promo-flag">-' + Math.round((1 - p.p / p.old) * 100) + '%</em>' : (p.kg ? tx('prod.kgprice') : p.piece ? tx('prod.pieceprice') : tx('prod.price'))) + '</span><b>' + fmt(p.p) + '<small>' + cur() + (p.kg ? tx('common.perkg') : p.piece ? tx('common.perpiece') : '') + '</small></b>' + (p.old ? '<span class="old">' + fmt(p.old) + ' ' + cur() + '</span>' : '') + '</div>' +
      (SM.stock.isOut(p.b) ? '<div class="oos-flag">' + tx('prod.oos') + '</div>' : '') +
      '<div class="sheet-row"><div class="stepper"><button type="button" data-q="-1" aria-label="' + tx('prod.dec') + '">−</button><input id="shQty" type="number" inputmode="decimal" min="0.05" step="any" value="' + cur_q + '" aria-label="' + (p.kg ? tx('prod.weight') : tx('prod.qty')) + '"><button type="button" data-q="1" aria-label="' + tx('prod.inc') + '">+</button></div>' +
      '<button class="btn" id="shAdd" type="button"><svg class="ic"><use href="#i-plus"/></svg>' + tx('prod.add') + '</button></div>' +
      (p.kg ? '<p class="muted" style="margin:8px 0 0">' + tx('prod.kghelp') + '</p>' : '') +
      '<div class="total-line"><span>' + tx('prod.total') + '</span><b id="shTot">' + fmt(p.p * cur_q) + ' ' + cur() + '</b></div>' +
      (ex ? '<p class="muted" style="margin:8px 0 0">' + tx('prod.inlist', fmt(ex.q)) + '</p>' : '') +
      '<div class="sheet-row" style="margin-top:12px"><button class="btn soft" id="shClose" type="button">' + (route === 'scan' ? tx('prod.continue') : tx('common.close')) + '</button></div>');
  }
  function openNotFound(code) {
    if (route === 'scan') SM.scanner.pause(true);
    SM.stock.report(code);
    var wa = U.cfg().WHATSAPP;
    sheetShow('<div class="grip"></div><div class="notfound"><svg class="ic"><use href="#i-alert"/></svg>' +
      '<h2 style="margin:8px 0 4px">' + tx('nf.title') + '</h2>' +
      '<p class="muted" style="direction:ltr;margin:0 0 6px">' + esc(code) + '</p>' +
      '<p class="muted" style="margin:0">' + tx('nf.text') + '</p></div>' +
      '<div class="sheet-row" style="margin-top:14px"><button class="btn line" id="shSearch" type="button"><svg class="ic"><use href="#i-search"/></svg>' + tx('nf.byname') + '</button>' +
      '<button class="btn soft" id="shClose" type="button">' + (route === 'scan' ? tx('prod.continue') : tx('common.close')) + '</button></div>' +
      (wa ? '<p style="text-align:center;margin:10px 0 0"><a href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">' + tx('nf.whatsapp') + '</a></p>' : ''));
  }
  function openComplaint() {
    sheetShow('<div class="grip"></div><h2 style="margin:4px 0 4px">' + tx('cmp.title') + '</h2><p class="muted" style="margin:0 0 12px">' + tx('cmp.intro') + '</p>' +
      '<div class="field"><label for="cmName">' + tx('cmp.name') + '</label><input id="cmName" maxlength="80" autocomplete="name"></div>' +
      '<div class="field"><label for="cmPhone">' + tx('cmp.phone') + '</label><input id="cmPhone" type="tel" inputmode="tel" dir="ltr" maxlength="16" autocomplete="tel" placeholder="05XXXXXXXX"></div>' +
      '<div class="field"><label for="cmMsg">' + tx('cmp.msg') + '</label><textarea id="cmMsg" maxlength="1000"></textarea></div>' +
      '<p class="err" id="cmErr" hidden></p>' +
      '<div class="sheet-row"><button class="btn dg" id="cmpSend" type="button">' + tx('common.send') + '</button><button class="btn soft" id="shClose" type="button">' + tx('common.cancel') + '</button></div>');
  }
  function sendComplaint(btn) {
    var d = { name: $('cmName').value, phone: $('cmPhone').value, message: $('cmMsg').value }, er = O.validate(d), box = $('cmErr');
    if (er) { box.textContent = er; box.hidden = false; return; }
    btn.disabled = true; box.hidden = true;
    O.submit(d).then(function (r) { closeSheet(); U.toast(r === 'sent' ? tx('cmp.sent') : tx('cmp.queued')); })
      .catch(function (e) { btn.disabled = false; box.textContent = e.message || tx('cmp.failed'); box.hidden = false; });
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
      U.toast(tx('prod.added', fmt(L.total()), cur()));
      closeSheet(); updateScanCount(); return;
    }
    if (t.closest('#shClose')) return closeSheet();
    if (t.closest('#shSearch')) { closeSheet(); go('search'); }
    if (t.closest('#cmpSend')) return sendComplaint(t.closest('#cmpSend'));
  }

  /* ---------------- الماسح ---------------- */
  function updateScanCount() {
    var c = $('scanCount');
    if (L.count()) { c.hidden = false; c.textContent = tx('scan.inlist', L.count(), fmt(L.total()), cur()); } else c.hidden = true;
  }
  function scanMsg(html) { var m = $('scanMsg'); m.innerHTML = html; m.hidden = !html; }
  function onCode(code) {
    var sc = B.parseScale(code), p = sc ? B.toProduct(sc.item, sc.kg) : P.byBarcode(code);
    try { if (navigator.vibrate) navigator.vibrate(p ? 70 : [60, 60, 60]); } catch (e) { /* لا شيء */ }
    if (p) { openProduct(p); if (!sc) SM.stock.scanned(p.b, 'scan'); } else openNotFound(code);
  }
  function startScan() {
    scanMsg(''); updateScanCount();
    $('scanHint').textContent = tx('scan.hint');
    SM.scanner.start($('video'), onCode).then(function () {
      $('scanTorch').hidden = !SM.scanner.hasTorch();
    }).catch(function (e) {
      var n = e && e.name, msg;
      if (n === 'NotAllowedError' || n === 'SecurityError') msg = tx('scan.err.denied');
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') msg = tx('scan.err.nocam');
      else if (n === 'NoMedia') msg = tx('scan.err.nomedia');
      else msg = tx('scan.err.other');
      scanMsg('<svg class="ic" style="width:46px;height:46px"><use href="#i-alert"/></svg><div>' + msg + '</div><button class="btn" id="scanRetry" type="button">' + tx('scan.retry') + '</button>');
    });
  }
  function stopScan() { SM.scanner.stop(); if (sheetOpen) closeSheet(); }

  /* ---------------- البحث ---------------- */
  function doSearch(q) {
    var box = $('searchRes'), info = $('searchInfo');
    q = String(q || '').trim();
    if (!q) { box.innerHTML = ''; info.textContent = tx('search.hint'); return; }
    if (/^\d{8,14}$/.test(q)) {
      var bp = P.byBarcode(q);
      if (bp) { openProduct(bp); }
    }
    var r = P.search(q, 60);
    info.textContent = r.length ? (r.length >= 60 ? tx('search.max') : tx('search.n', r.length)) : tx('search.none');
    box.innerHTML = r.map(function (p, i) {
      return '<li><button class="pitem" type="button" data-i="' + i + '"><span class="nm" dir="auto">' + esc(p.n) + (p.b ? '<small>' + esc(p.b) + '</small>' : '') + (SM.stock.isOut(p.b) ? '<em class="oos-mini">' + tx('prod.oos.mini') + '</em>' : '') + '</span><span class="pr">' + fmt(p.p) + ' <small>' + cur() + '</small></span></button></li>';
    }).join('');
    box._res = r;
  }

  /* ---------------- القائمة ---------------- */
  function renderList() {
    var items = L.items(), box = $('listBody');
    if (!items.length) {
      box.innerHTML = '<div class="card empty"><svg class="ic" style="width:48px;height:48px;color:var(--pu)"><use href="#i-cart"/></svg><h2 style="margin:8px 0">' + tx('list.empty') + '</h2><p class="muted">' + tx('list.emptyhint') + '</p><button class="btn" id="lsScan" type="button" style="margin-top:10px"><svg class="ic"><use href="#i-scan"/></svg>' + tx('list.startscan') + '</button></div>';
      return;
    }
    var total = L.total(), bud = L.budget(), st = '';
    if (bud) st = total > bud ? '<div class="st bad">' + tx('list.over', fmt(total - bud), cur()) + '</div>' : '<div class="st">' + tx('list.left', fmt(bud - total), cur()) + '</div>';
    box.innerHTML = '<div style="display:flex;flex-direction:column;gap:10px">' + items.map(function (i) {
      return '<div class="lrow" data-k="' + esc(i.k) + '"><div class="nm" dir="auto">' + esc(i.n) + '</div><div class="tot">' + fmt(L.line(i)) + ' ' + cur() + '</div>' +
        '<div class="sub">' + tx('list.perunit', fmt(i.p), cur()) + '</div><div></div>' +
        '<div class="acts"><div class="stepper"><button type="button" data-d="-1" aria-label="' + tx('prod.dec') + '">−</button><input type="number" inputmode="decimal" min="0.1" step="any" value="' + i.q + '" data-qty aria-label="' + tx('prod.qty') + '"><button type="button" data-d="1" aria-label="' + tx('prod.inc') + '">+</button></div>' +
        '<button class="icon-btn" type="button" data-del aria-label="' + tx('list.del') + '"><svg class="ic"><use href="#i-trash"/></svg></button></div></div>';
    }).join('') + '</div>' +
      '<div class="total-card"><div class="t"><span>' + tx('list.total', items.length) + '</span><b id="lsTotal">' + fmt(total) + ' ' + cur() + '</b></div>' +
      '<div class="budget"><label for="lsBud">' + tx('list.budget') + '</label><input id="lsBud" type="number" inputmode="numeric" min="0" placeholder="' + tx('list.budget.ph') + '" value="' + (bud || '') + '"><span class="muted" style="color:#d1fae5">' + cur() + '</span><div class="st' + (bud && total > bud ? ' bad' : '') + '" id="lsBudSt">' + (bud ? (total > bud ? tx('list.over', fmt(total - bud), cur()) : tx('list.left', fmt(bud - total), cur())) : '') + '</div></div></div>' +
      '<div class="list-actions"><button class="btn pu" id="lsWa" type="button"><svg class="ic"><use href="#i-share"/></svg>' + tx('list.share') + '</button>' +
      '<button class="btn soft" id="lsCopy" type="button"><svg class="ic"><use href="#i-copy"/></svg>' + tx('list.copy') + '</button>' +
      '<button class="btn soft" id="lsPrint" type="button"><svg class="ic"><use href="#i-print"/></svg>' + tx('list.print') + '</button>' +
      '<button class="btn red" id="lsClear" type="button"><svg class="ic"><use href="#i-trash"/></svg>' + tx('list.clear') + '</button></div>';
  }
  function refreshTotals() {
    var t = $('lsTotal'); if (t) t.textContent = fmt(L.total()) + ' ' + cur();
    var bud = L.budget(), total = L.total(), s = $('lsBudSt');
    if (s) { s.className = 'st' + (bud && total > bud ? ' bad' : ''); s.textContent = bud ? (total > bud ? tx('list.over', fmt(total - bud), cur()) : tx('list.left', fmt(bud - total), cur())) : ''; }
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
      var done = function () { U.toast(tx('list.copied')); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(L.text()).then(done, function () { U.toast(tx('list.copyfail'), true); }); else U.toast(tx('list.copyfail'), true);
      return;
    }
    if (t.closest('#lsPrint')) return printList();
    if (t.closest('#lsClear')) {
      var cb = $('lsClear');
      if (cb.getAttribute('data-sure') === '1') { L.clear(); renderList(); return; }
      cb.setAttribute('data-sure', '1'); cb.textContent = tx('list.sure');
      setTimeout(function () { var c2 = $('lsClear'); if (c2) { c2.removeAttribute('data-sure'); c2.innerHTML = '<svg class="ic"><use href="#i-trash"/></svg>' + tx('list.clear'); } }, 4000);
    }
  }
  function printList() {
    var w = window.open('', '_blank');
    if (!w) return U.toast(tx('list.popup'), true);
    w.document.write('<!doctype html><html lang="' + SM.lang + '" dir="' + (SM.lang === 'ar' ? 'rtl' : 'ltr') + '"><meta charset="utf-8"><title>' + tx('print.title') + '</title><style>body{font-family:Tahoma,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ccc;padding:6px;text-align:start}.t{font-size:20px;font-weight:700;margin-top:14px}</style><h2>' + esc(SM.storeName() || U.cfg().STORE_NAME || '') + ' ' + tx('list.text.title') + '</h2><table><tr><th>' + tx('print.product') + '</th><th>' + tx('print.qty') + '</th><th>' + tx('print.price') + '</th><th>' + tx('print.total') + '</th></tr>' +
      L.items().map(function (i) { return '<tr><td>' + esc(i.n) + '</td><td>' + fmt(i.q) + '</td><td>' + fmt(i.p) + '</td><td>' + fmt(L.line(i)) + '</td></tr>'; }).join('') +
      '</table><div class="t">' + tx('list.text.total') + fmt(L.total()) + ' ' + esc(cur()) + '</div><p style="color:#666">' + tx('home.notice') + '</p><script>onload=function(){print()}<\/script></html>');
    w.document.close();
  }

  /* ---------------- الرئيسية والبانر ---------------- */
  function homeInfo() {
    var n = L.count(), c = $('tabCnt'); c.hidden = !n; c.textContent = n;
    $('fabCnt').textContent = n; $('fabTot').textContent = fmt(L.total()) + ' ' + cur();
    $('fab').hidden = !n || route === 'scan' || route === 'list';
    if (P.ready) {
      $('homeCount').textContent = tx('home.count', P.items.length);
      $('notice').textContent = (P.updated ? tx('home.updated', P.updated) : '') + tx('home.notice');
    }
  }
  var offList = [], bulkList = [], openSecs = {}, offAll = false, OFF_PREVIEW = 6;   // كل الأقسام (العروض وغيرها) مطوية حتى يضغط عليها الزبون
  // قسم قابل للطي: عنوان (اسم القسم + العدد + سهم) ثم المنتجات داخله
  function accHtml(key, name, n, bodyHtml) {
    var on = !!openSecs[key];
    return '<section class="acc' + (on ? ' on' : '') + '" data-k="' + esc(key) + '"><button class="acc-h" type="button" data-acc="' + esc(key) + '" aria-expanded="' + on + '">' +
      '<span class="t">' + esc(name) + '</span><span class="n">' + n + '</span><svg class="ic chev"><use href="#i-chev"/></svg></button>' +
      '<div class="acc-b"' + (on ? '' : ' hidden') + '><div class="pgrid">' + bodyHtml + '</div></div></section>';
  }
  function renderSections() {
    var groups = B.groups(bulkList);
    $('secBar').hidden = true; $('secBar').innerHTML = '';
    $('offersSec').hidden = !offList.length;
    // العروض الخاصة تظهر مباشرة (بلا طي) ليراها الزبون أول ما يدخل
    var cut = offAll ? 1e9 : OFF_PREVIEW;
    $('offersTitle').innerHTML = '<div class="sec-title"><h2>' + esc(tx('home.offers')) + '</h2>' + (offList.length > cut ? '<button class="more" type="button" data-more="offers">' + tx('home.showall', offList.length) + '</button>' : '') + '</div>';
    $('offers').innerHTML = offList.map(function (p, i) { return i < cut ? O.cardHtml(p, i) : ''; }).join('');
    $('bulkSec').hidden = !bulkList.length;
    $('bulk').innerHTML = groups.map(function (g) {
      return accHtml('g:' + g.name, g.name, g.items.length, g.items.map(function (x) { return B.cardHtml(x.it, x.i); }).join(''));
    }).join('');
    U.qa('#offers img, #bulk img').forEach(function (im) { im.addEventListener('error', function () { im.remove(); }); });
  }
  function toggleSection(k) {
    openSecs[k] = !openSecs[k];
    U.qa('#v-home .acc').forEach(function (a) {
      if (a.getAttribute('data-k') !== k) return;
      var on = !!openSecs[k]; a.classList.toggle('on', on);
      a.querySelector('.acc-h').setAttribute('aria-expanded', on); a.querySelector('.acc-b').hidden = !on;
      if (on && a.scrollIntoView) setTimeout(function () { a.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
    });
  }
  function renderOffers(list) { offList = list || []; renderSections(); }
  function loadOffers() { O.fetch().then(function (r) { renderOffers(r.list); }); }
  function renderBulk(list) { bulkList = list || []; renderSections(); }
  function loadBulk() { B.fetch().then(function (r) { renderBulk(r.list); }); }
  function mountPromo(list) {
    var act = SM.promo.activeNow(list);
    var sig = JSON.stringify(act.map(function (b) { return [b.id, b.title, b.description, b.image_path, b.updated_at]; }));
    if (sig === promoSig && $('promo')._promo) return;
    promoSig = sig;
    SM.promo.mount($('promo'), act);
  }
  function loadPromo() {
    SM.promo.fetch().then(function (r) { mountPromo(r.list); }); loadOffers(); loadBulk(); O.flush(); SM.stock.fetch().catch(function () { /* لا شيء */ });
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
      loadPromo(); SM.stock.fetch().catch(function () { /* لا شيء */ }); P.refreshOverlay(P.onOverlay).then(function () { liveBusy = false; }, function () { liveBusy = false; });
    }
    setInterval(live, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) live(); });
    window.addEventListener('offline', netUpdate);
    document.addEventListener('sm:list', function () { homeInfo(); updateScanCount(); });
    $('goScan').addEventListener('click', function () { go('scan'); });
    $('fab').addEventListener('click', function () { go('list'); });
    $('cmpOpen').addEventListener('click', openComplaint);
    $('v-home').addEventListener('click', function (e) {
      var m = e.target.closest('[data-more]'); if (m) { offAll = true; renderSections(); return; }
      var b = e.target.closest('[data-acc]'); if (b) toggleSection(b.getAttribute('data-acc'));
    });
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
      var p = $('searchRes')._res && $('searchRes')._res[Number(b.getAttribute('data-i'))]; if (p) { openProduct(p); SM.stock.scanned(p.b, 'search'); }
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
    document.title = (U.cfg().APP_NAME ? U.cfg().APP_NAME + ' — ' : '') + (SM.storeName() || U.cfg().STORE_NAME || '');
    SM.applyI18n();
    $('themeBtn').addEventListener('click', SM.toggleTheme); $('langBtn').addEventListener('click', SM.toggleLang);
    netUpdate(); bind();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* غير مدعوم هنا */ });
    // البانر: نعرض ما في الهاتف فوراً ثم نحدّث
    mountPromo(SM.promo.fetch ? (U.lsGet('sm_banners_v1', { list: [] }).list || []) : []);
    P.onOverlay = function () { homeInfo(); };
    P.load(function () { homeInfo(); }).then(function () {
      $('loading').hidden = true; homeInfo(); show(); loadPromo();
    }).catch(function () {
      $('loadTxt').innerHTML = tx('common.loadfail');
    });
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
