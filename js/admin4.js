/* admin4.js — لوحة الأدمن: استيراد أسعار من Excel/CSV + نسخة احتياطية + التقارير وإحصاءات المسح */
(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, P = SM.products, X = SM.xlsx;
  var A4 = SM.admin4 = {};
  var HIGH = 0.5, LOW = -0.4;       // نفس عتبات تنبيه العامل: +50% / −40%

  function errMsg(e) {
    if (!e) return 'خطأ';
    if (e.status === 401 || e.status === 403) return 'لا تملك صلاحية أو انتهت الجلسة.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return 'لا يوجد اتصال بالإنترنت.';
    return e.message || 'خطأ';
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function fm(n) { return U.fmt(Math.round(n * 100) / 100); }

  /* =========================================================
     1) استيراد الأسعار
     ========================================================= */
  var plan = null;

  function toLatin(s) { return String(s == null ? '' : s).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6F0; }); }
  function cleanCode(v) {
    var s = toLatin(v).trim();
    if (/e\+?\d+/i.test(s)) return { bad: 'الباركود محوّل إلى صيغة علمية في Excel — اجعل العمود «نص»' };
    s = s.replace(/\.0+$/, '').replace(/[\s'"-]/g, '');
    if (!/^\d+$/.test(s)) return { bad: 'الباركود ليس أرقاماً' };
    if (s.length < 6 || s.length > 14) return { bad: 'الباركود يجب أن يكون من 6 إلى 14 رقماً' };
    return { code: s };
  }
  function cleanPrice(v) {
    var s = toLatin(v).replace(/\s/g, '').replace(/[دجDZAdza-z]/g, '').replace(',', '.');
    var n = parseFloat(s);
    if (!isFinite(n) || n <= 0) return { bad: 'السعر غير صالح' };
    if (n > 1000000) return { bad: 'السعر كبير جداً' };
    return { price: Math.round(n * 100) / 100 };
  }
  function findProduct(code) {
    var p = P.byBarcode(code);
    if (!p && code.length < 13) p = P.byBarcode('0'.repeat(13 - code.length) + code) || (code.length < 12 ? P.byBarcode('0'.repeat(12 - code.length) + code) : null);
    return p || null;
  }

  function buildPlan(rows) {
    var out = { notes: [], changes: [], same: 0, unknown: [], fresh: [], invalid: [], dups: 0, total: 0 };
    var ci = -1, pi = -1, ni = -1, start = 0, head = rows[0] || [];
    head.forEach(function (h, i) {
      var t = String(h || '').trim().toLowerCase();
      if (ci < 0 && /باركود|الباركود|barcode|code|ean|رمز/.test(t)) ci = i;
      else if (pi < 0 && /سعر|السعر|price|prix|prx/.test(t)) pi = i;
      else if (ni < 0 && /^(الاسم|اسم|name|designation)/.test(t)) ni = i;
    });
    if (ci >= 0 && pi >= 0) start = 1;
    else {
      ci = 0; pi = 1;
      start = /^\s*\d{6,}\s*$/.test(toLatin(head[0])) ? 0 : 1;
      out.notes.push('لم أجد عنوانَي «الباركود» و«السعر» — اعتمدتُ العمود الأول للباركود والثاني للسعر.');
    }
    var seen = {}, order = [], names = {};
    for (var r = start; r < rows.length; r++) {
      var row = rows[r], rawC = row[ci], rawP = row[pi];
      if ((rawC == null || String(rawC).trim() === '') && (rawP == null || String(rawP).trim() === '')) continue;
      out.total++;
      var c = cleanCode(rawC), p = cleanPrice(rawP);
      if (c.bad || p.bad) { out.invalid.push({ row: r + 1, code: String(rawC == null ? '' : rawC), price: String(rawP == null ? '' : rawP), why: c.bad || p.bad }); continue; }
      if (seen[c.code] != null) out.dups++; else order.push(c.code);
      seen[c.code] = p.price; if (ni >= 0 && String(row[ni] || '').trim()) names[c.code] = String(row[ni]).trim().slice(0, 120);
    }
    order.forEach(function (code) {
      var np = seen[code], f = findProduct(code);
      if (!f) { if (names[code]) out.fresh.push({ code: code, name: names[code], price: np }); else out.unknown.push({ code: code, price: np }); return; }
      var old = Number(f.p);
      if (Math.abs(old - np) < 0.005) { out.same++; return; }
      var pct = old > 0 ? (np - old) / old : 0;
      out.changes.push({ code: f.b || code, name: f.n, old: old, price: np, pct: pct, warn: pct > HIGH || pct < LOW, base: f, ok: !(pct > HIGH || pct < LOW) });
    });
    if (out.dups) out.notes.push('وُجد ' + out.dups + ' باركود مكرر في الملف — اعتُمد آخر سعر لكل واحد.');
    return out;
  }

  function renderPlan() {
    var p = plan, box = $('imPrev'); if (!p) { box.innerHTML = ''; $('imApply').hidden = true; return; }
    var warn = p.changes.filter(function (c) { return c.warn; }), ok = p.changes.filter(function (c) { return !c.warn; });
    var h = '<div class="stats">' +
      '<div class="stat"><div><b>' + p.changes.length + '</b><span>سيتغير سعرها</span></div></div>' +
      '<div class="stat"><div><b>' + p.fresh.length + '</b><span>منتج جديد (سيُضاف)</span></div></div>' +
      '<div class="stat"><div><b>' + p.unknown.length + '</b><span>بلا اسم (للقائمة)</span></div></div>' +
      '<div class="stat"><div><b>' + p.same + '</b><span>بدون تغيير</span></div></div>' +
      '<div class="stat"><div><b>' + p.invalid.length + '</b><span>أسطر غير صالحة</span></div></div></div>';
    p.notes.forEach(function (n) { h += '<p class="hint" style="margin:0 0 8px">⚠ ' + esc(n) + '</p>'; });
    if (warn.length) {
      h += '<h3 style="color:var(--red);margin:14px 0 6px">تغييرات كبيرة — راجعها (' + warn.length + ')</h3><p class="hint" style="margin:0 0 8px">ارتفاع أكثر من 50% أو انخفاض أكثر من 40%. لن تُطبَّق إلا إذا حدّدتها.</p>' +
        '<label class="chk" style="display:block;margin-bottom:8px"><input type="checkbox" id="imAllWarn"> تحديد الكل</label><div class="tscroll"><table class="tbl"><tr><th></th><th>المنتج</th><th>القديم</th><th>الجديد</th><th>%</th></tr>' +
        warn.map(function (c, i) { return '<tr class="warnrow"><td><input type="checkbox" data-w="' + i + '"' + (c.ok ? ' checked' : '') + '></td><td>' + esc(c.name) + '<br><small dir="ltr">' + esc(c.code) + '</small></td><td>' + fm(c.old) + '</td><td><b>' + fm(c.price) + '</b></td><td style="color:var(--red);font-weight:800" dir="ltr">' + (c.pct > 0 ? '+' : '') + Math.round(c.pct * 100) + '%</td></tr>'; }).join('') + '</table></div>';
    }
    if (ok.length) {
      h += '<h3 style="margin:14px 0 6px">تغييرات عادية (' + ok.length + ')</h3><div class="tscroll"><table class="tbl"><tr><th>المنتج</th><th>القديم</th><th>الجديد</th><th>%</th></tr>' +
        ok.slice(0, 200).map(function (c) { return '<tr><td>' + esc(c.name) + '<br><small dir="ltr">' + esc(c.code) + '</small></td><td>' + fm(c.old) + '</td><td><b>' + fm(c.price) + '</b></td><td dir="ltr">' + (c.pct > 0 ? '+' : '') + Math.round(c.pct * 100) + '%</td></tr>'; }).join('') + '</table></div>' +
        (ok.length > 200 ? '<p class="hint">يظهر أول 200 فقط، والباقي سيُطبَّق أيضاً.</p>' : '');
    }
    if (p.fresh.length) {
      h += '<h3 style="margin:14px 0 6px">منتجات جديدة ستُضاف (' + p.fresh.length + ')</h3><div class="tscroll"><table class="tbl"><tr><th>الباركود</th><th>الاسم</th><th>السعر</th></tr>' +
        p.fresh.slice(0, 200).map(function (u) { return '<tr><td dir="ltr">' + esc(u.code) + '</td><td>' + esc(u.name) + '</td><td><b>' + fm(u.price) + '</b></td></tr>'; }).join('') + '</table></div>';
    }
    if (p.unknown.length) {
      h += '<h3 style="margin:14px 0 6px">منتجات غير موجودة عندنا (' + p.unknown.length + ')</h3><p class="hint" style="margin:0 0 8px">بلا اسم في الملف فلن تُضاف تلقائياً. ستظهر في «منتجات غير مدمجة» مع سعرها لتضيفها باسمها.</p><div class="tscroll"><table class="tbl"><tr><th>الباركود</th><th>السعر</th></tr>' +
        p.unknown.slice(0, 100).map(function (u) { return '<tr><td dir="ltr">' + esc(u.code) + '</td><td>' + fm(u.price) + '</td></tr>'; }).join('') + '</table></div>';
    }
    if (p.invalid.length) {
      h += '<h3 style="margin:14px 0 6px">أسطر تم تجاهلها (' + p.invalid.length + ')</h3><div class="tscroll"><table class="tbl"><tr><th>السطر</th><th>الباركود</th><th>السعر</th><th>السبب</th></tr>' +
        p.invalid.slice(0, 50).map(function (v) { return '<tr><td>' + v.row + '</td><td dir="ltr">' + esc(v.code) + '</td><td>' + esc(v.price) + '</td><td>' + esc(v.why) + '</td></tr>'; }).join('') + '</table></div>';
    }
    box.innerHTML = h;
    var n = countApply();
    $('imApply').hidden = !(n.changes + n.unknown + n.fresh);
    $('imApply').textContent = label(n);
  }
  function label(n) { return 'تطبيق (' + n.changes + ' تحديث سعر' + (n.fresh ? ' + ' + n.fresh + ' منتج جديد' : '') + (n.unknown ? ' + ' + n.unknown + ' للقائمة' : '') + ')'; }
  function countApply() { return plan ? { changes: plan.changes.filter(function (c) { return c.ok; }).length, unknown: plan.unknown.length, fresh: plan.fresh.length } : { changes: 0, unknown: 0, fresh: 0 }; }

  function chunks(a, n) { var r = []; for (var i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; }

  function apply() {
    if (!plan) return;
    var ch = plan.changes.filter(function (c) { return c.ok; }), un = plan.unknown, fr = plan.fresh, n = ch.length;
    if (!confirm('سيتم تحديث ' + n + ' سعراً' + (fr.length ? ' وإضافة ' + fr.length + ' منتج جديد' : '') + (un.length ? ' وإضافة ' + un.length + ' باركود إلى قائمة «منتجات غير مدمجة»' : '') + '. هذا يظهر للزبائن فوراً ويُسجَّل في السجل. متابعة؟')) return;
    var btn = $('imApply'); btn.disabled = true; var done = 0;
    // base_* = الاسم/السعر المعروفان قبل التغيير (كما يفعل نموذج التعديل)
    var rows = ch.map(function (c) { return { barcode: c.code, name: c.name, price: c.price, base_name: c.name, base_price: c.old }; });
    var seq = Promise.resolve();
    chunks(rows, 100).forEach(function (part) {
      seq = seq.then(function () { return S.rest('product_overlay?on_conflict=barcode', { method: 'POST', auth: true, body: part, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }).then(function () { done += part.length; btn.textContent = 'جارٍ التطبيق… ' + done + '/' + n; }); });
    });
    chunks(fr.map(function (f) { return { barcode: f.code, name: f.name, price: f.price, base_name: null, base_price: null }; }), 100).forEach(function (part) {
      seq = seq.then(function () { return S.rest('product_overlay?on_conflict=barcode', { method: 'POST', auth: true, body: part, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); });
    });
    chunks(un.map(function (u) { return { barcode: u.code, price_hint: u.price, status: 'new' }; }), 100).forEach(function (part) {
      seq = seq.then(function () { return S.rest('unknown_scans?on_conflict=barcode', { method: 'POST', auth: true, body: part, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); });
    });
    seq.then(function () { return (n || fr.length) ? P.refreshOverlay() : null; })
      .then(function () {
        U.toast('تم: ' + n + ' سعر محدَّث' + (fr.length ? ' · ' + fr.length + ' منتج جديد' : '') + (un.length ? ' · ' + un.length + ' في قائمة غير المدمجة' : ''));
        $('imPrev').innerHTML = '<p class="hint" style="font-size:16px;color:var(--dg);font-weight:800">✔ اكتمل الاستيراد: ' + n + ' سعر محدَّث' + (fr.length ? '، و' + fr.length + ' منتج جديد' : '') + (un.length ? '، و' + un.length + ' باركود جديد ينتظرك في «منتجات غير مدمجة».' : '.') + '</p>';
        plan = null; $('imApply').hidden = true; $('imFile').value = '';
        if (SM.admin3) SM.admin3.onTab('unknown');
      })
      .catch(function (e) { U.toast(errMsg(e), true); })
      .then(function () { btn.disabled = false; });
  }

  function onFile(e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    $('imInfo').textContent = 'جارٍ قراءة «' + f.name + '»…'; plan = null; renderPlan();
    X.read(f).then(function (rows) {
      if (!rows.length) throw new Error('الملف فارغ.');
      if (rows.length > 20000) throw new Error('الملف كبير جداً (أكثر من 20 ألف سطر). قسّمه.');
      plan = buildPlan(rows);
      $('imInfo').textContent = 'تمت قراءة ' + plan.total + ' سطر من «' + f.name + '». راجع المعاينة ثم اضغط «تطبيق».';
      renderPlan();
    }).catch(function (er) { $('imInfo').textContent = ''; U.toast(errMsg(er), true); });
  }

  function template() {
    var s1 = [['الباركود', 'السعر', 'الاسم'], ['6130000000001', 250, 'اسم منتج جديد (مثال)'], ['6130000000002', 99.5, '']];
    var s2 = [['تعليمات'], ['العمود الأول: الباركود (6–14 رقماً). اجعل العمود من نوع «نص» حتى لا يحذف Excel الأصفار.'], ['العمود الثاني: السعر بالدينار (يقبل 99.5 أو 99,5).'], ['احذف السطرين المثاليين قبل أن تكتب أسعارك.'], ['العمود الثالث «الاسم» اختياري: إن كان الباركود غير موجود عندنا وكتبت اسمه يُضاف منتجاً جديداً. بلا اسم يذهب إلى «منتجات غير مدمجة».']];
    X.download(X.write([{ name: 'الأسعار', rows: s1 }, { name: 'تعليمات', rows: s2 }]), 'قالب-استيراد-الأسعار.xlsx');
  }


  /* =========================================================
     1ب) استيراد/تصدير «البقوليات والأقسام» (منتجات بلا باركود)
         أعمدة: الاسم | القسم | الوحدة | السعر | الكود     (الاسم والسعر إجباريان)
     ========================================================= */
  var bplan = null;
  var BCOLS = ['الاسم', 'القسم', 'الوحدة', 'السعر', 'الكود'];

  function bulkExport() {
    var btn = $('imbExport'); btn.disabled = true;
    SM.bulk.fetch({ auth: true }).then(function (r) {
      var rows = [BCOLS].concat(r.list.map(function (b) { return [b.name, b.category || '', b.unit === 'piece' ? 'قطعة' : 'كغ', Number(b.price), b.code == null ? '' : b.code]; }));
      X.download(X.write([{ name: 'البقوليات والأقسام', rows: rows }]), 'البقوليات-والأقسام-' + today() + '.xlsx');
      U.toast('تم تنزيل ' + r.list.length + ' منتجاً');
    }).catch(function (e) { U.toast(errMsg(e), true); }).then(function () { btn.disabled = false; });
  }

  function bulkParse(rows, existing) {
    var head = rows[0] || [], ix = { name: -1, cat: -1, unit: -1, price: -1, code: -1 };
    head.forEach(function (h, i) {
      var t = String(h || '').trim().toLowerCase();
      if (ix.name < 0 && /^(الاسم|اسم|name)/.test(t)) ix.name = i;
      else if (ix.cat < 0 && /قسم|فئة|category|كاتيقوري/.test(t)) ix.cat = i;
      else if (ix.unit < 0 && /وحدة|unit/.test(t)) ix.unit = i;
      else if (ix.price < 0 && /سعر|price/.test(t)) ix.price = i;
      else if (ix.code < 0 && /كود|code|رمز/.test(t)) ix.code = i;
    });
    if (ix.name < 0 || ix.price < 0) throw new Error('لم أجد عمودَي «الاسم» و«السعر» في أول سطر. استعمل القالب.');
    var byCode = {}, byName = {};
    existing.forEach(function (b) { if (b.code != null) byCode[b.code] = b; byName[(b.category || '') + '|' + U.norm(b.name)] = b; });
    var out = { items: [], nopr: 0, invalid: [], same: 0, total: 0, seenCode: {} };
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r], name = String(row[ix.name] == null ? '' : row[ix.name]).trim();
      if (!name) continue;
      out.total++;
      var cat = (ix.cat >= 0 ? String(row[ix.cat] || '').trim() : '') || 'بقوليات';
      var unit = ix.unit >= 0 && /قطعة|piece|pc|حبة/i.test(String(row[ix.unit] || '')) ? 'piece' : 'kg';
      var rawP = row[ix.price]; if (rawP == null || String(rawP).trim() === '') { out.nopr++; continue; }
      var pr = cleanPrice(rawP); if (pr.bad) { out.invalid.push({ row: r + 1, name: name, why: pr.bad }); continue; }
      var code = null;
      if (ix.code >= 0 && String(row[ix.code] == null ? '' : row[ix.code]).trim() !== '') {
        code = parseInt(toLatin(row[ix.code]), 10);
        if (!isFinite(code) || code < 1 || code > 99999) { out.invalid.push({ row: r + 1, name: name, why: 'الكود يجب أن يكون بين 1 و99999' }); continue; }
        if (out.seenCode[code]) { out.invalid.push({ row: r + 1, name: name, why: 'الكود ' + code + ' مكرر في الملف' }); continue; }
        out.seenCode[code] = 1;
      }
      if (name.length > 120 || cat.length > 40) { out.invalid.push({ row: r + 1, name: name, why: 'الاسم أو القسم طويل جداً' }); continue; }
      var ex = (code != null && byCode[code]) || byName[cat + '|' + U.norm(name)] || null;
      var it = { name: name, cat: cat, unit: unit, price: pr.price, code: code, ex: ex, pct: 0, warn: false };
      if (ex) {
        var same = Number(ex.price) === pr.price && ex.name === name && (ex.category || '') === cat && ex.unit === unit && ex.active !== false && (code == null || ex.code === code);
        if (same) { out.same++; continue; }
        it.kind = 'update'; it.pct = Number(ex.price) > 0 ? (pr.price - Number(ex.price)) / Number(ex.price) : 0; it.warn = it.pct > HIGH || it.pct < LOW;
      } else it.kind = 'new';
      out.items.push(it);
    }
    return out;
  }

  function bulkRender() {
    var p = bplan, box = $('imbPrev'); if (!p) { box.innerHTML = ''; $('imbApply').hidden = true; return; }
    var nw = p.items.filter(function (i) { return i.kind === 'new'; }), up = p.items.filter(function (i) { return i.kind === 'update'; });
    var h = '<div class="stats"><div class="stat"><div><b>' + nw.length + '</b><span>منتج جديد</span></div></div><div class="stat"><div><b>' + up.length + '</b><span>سيتحدّث</span></div></div><div class="stat"><div><b>' + p.nopr + '</b><span>بدون سعر (تُتجاهل)</span></div></div><div class="stat"><div><b>' + p.invalid.length + '</b><span>أسطر غير صالحة</span></div></div></div>';
    if (p.nopr) h += '<p class="hint" style="margin:0 0 8px">الأسطر التي سعرها فارغ لا تُضاف الآن. اكتب سعرها في الملف واستورده لاحقاً.</p>';
    var row = function (i) { return '<tr' + (i.warn ? ' class="warnrow"' : '') + '><td>' + esc(i.name) + '<br><small>' + esc(i.cat) + (i.code != null ? ' · كود ' + i.code : '') + '</small></td><td>' + (i.ex ? fm(Number(i.ex.price)) : '—') + '</td><td><b>' + fm(i.price) + '</b></td><td dir="ltr">' + (i.ex ? (i.pct > 0 ? '+' : '') + Math.round(i.pct * 100) + '%' : 'جديد') + '</td></tr>'; };
    if (p.items.length) h += '<div class="tscroll"><table class="tbl"><tr><th>المنتج</th><th>القديم</th><th>الجديد</th><th>%</th></tr>' + p.items.slice(0, 300).map(row).join('') + '</table></div>' + (p.items.length > 300 ? '<p class="hint">يظهر أول 300 فقط، والباقي سيُطبَّق أيضاً.</p>' : '');
    if (p.invalid.length) h += '<h3 style="margin:14px 0 6px">أسطر تم تجاهلها (' + p.invalid.length + ')</h3><div class="tscroll"><table class="tbl"><tr><th>السطر</th><th>الاسم</th><th>السبب</th></tr>' + p.invalid.slice(0, 50).map(function (v) { return '<tr><td>' + v.row + '</td><td>' + esc(v.name) + '</td><td>' + esc(v.why) + '</td></tr>'; }).join('') + '</table></div>';
    box.innerHTML = h;
    $('imbApply').hidden = !p.items.length; $('imbApply').textContent = 'تطبيق (' + nw.length + ' جديد + ' + up.length + ' تحديث)';
  }

  function bulkApply() {
    if (!bplan || !bplan.items.length) return;
    var its = bplan.items, big = its.filter(function (i) { return i.warn; }).length;
    if (!confirm('سيتم تطبيق ' + its.length + ' منتج (جديد أو محدَّث) ويظهر للزبائن فوراً' + (big ? '، منها ' + big + ' بتغيير سعر كبير' : '') + '. متابعة؟')) return;
    var btn = $('imbApply'); btn.disabled = true;
    var withCode = [], noCode = [], patches = [];
    its.forEach(function (i) {
      var base = { name: i.name, category: i.cat, unit: i.unit, price: i.price, active: true };
      if (i.ex) patches.push({ id: i.ex.id, body: i.code != null ? Object.assign({ code: i.code }, base) : base });   // موجود (بالكود أو بالاسم والقسم): نحدّثه ولا نكرّره
      else if (i.code != null) withCode.push(Object.assign({ code: i.code }, base));
      else noCode.push(base);
    });
    var seq = Promise.resolve();
    chunks(withCode, 100).forEach(function (part) { seq = seq.then(function () { return S.rest('bulk_items?on_conflict=code', { method: 'POST', auth: true, body: part, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); }); });
    chunks(noCode, 100).forEach(function (part) { seq = seq.then(function () { return S.rest('bulk_items', { method: 'POST', auth: true, body: part, headers: { Prefer: 'return=minimal' } }); }); });
    patches.forEach(function (p) { seq = seq.then(function () { return S.rest('bulk_items?id=eq.' + encodeURIComponent(p.id), { method: 'PATCH', auth: true, body: p.body, headers: { Prefer: 'return=minimal' } }); }); });
    seq.then(function () {
      U.toast('تم: ' + its.length + ' منتج');
      $('imbPrev').innerHTML = '<p class="hint" style="font-size:16px;color:var(--dg);font-weight:800">✔ اكتمل: ' + its.length + ' منتج في «البقوليات والأقسام». أضف الصور من تبويب «البقوليات والأقسام».</p>';
      bplan = null; $('imbApply').hidden = true; $('imbFile').value = '';
      if (SM.admin3) SM.admin3.onTab('bulk');
    }).catch(function (e) { U.toast(errMsg(e), true); }).then(function () { btn.disabled = false; });
  }

  function bulkFile(e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    $('imbInfo').textContent = 'جارٍ قراءة «' + f.name + '»…'; bplan = null; bulkRender();
    Promise.all([X.read(f), SM.bulk.fetch({ auth: true })]).then(function (a) {
      if (!a[0].length) throw new Error('الملف فارغ.');
      bplan = bulkParse(a[0], a[1].list);
      $('imbInfo').textContent = 'تمت قراءة ' + bplan.total + ' سطر من «' + f.name + '». راجع المعاينة ثم «تطبيق».';
      bulkRender();
    }).catch(function (er) { $('imbInfo').textContent = ''; U.toast(errMsg(er), true); });
  }

  /* تنزيل كل منتجات الباركود بأسعارها الحالية (للتعديل ثم إعادة الاستيراد) */
  function exportProducts() {
    var items = P.items || [];
    if (!items.length) return U.toast('المنتجات لم تُحمَّل بعد، انتظر لحظة', true);
    var rows = [['الباركود', 'السعر', 'اسم المنتج (يُستعمل للمنتجات الجديدة فقط)']].concat(items.map(function (p) { return [String(p.b), Number(p.p), p.n]; }));
    X.download(X.write([{ name: 'المنتجات', rows: rows }]), 'كل-المنتجات-' + today() + '.xlsx');
    U.toast('تم تنزيل ' + items.length + ' منتج');
  }

  /* =========================================================
     2) نسخة احتياطية إلى Excel
     ========================================================= */
  function backup() {
    var btn = $('bkBtn'); btn.disabled = true; var old = btn.textContent; btn.textContent = 'جارٍ التجهيز…';
    var q = function (p) { return S.rest(p, { auth: true }).then(function (r) { return r || []; }); };
    Promise.all([
      q('product_overlay?select=*&order=updated_at.desc&limit=5000'),
      q('audit_log?select=*&order=at.desc&limit=5000'),
      q('stock_flags?select=*&order=updated_at.desc&limit=2000'),
      q('unknown_scans?select=*&order=hits.desc&limit=5000'),
      q('bulk_items?select=*&order=category.asc,name.asc&limit=2000').catch(function () { return []; })
    ]).then(function (a) {
      var ACT = { add: 'إضافة', edit: 'تعديل', hide: 'إخفاء', restore: 'استرجاع', revert: 'تراجع' };
      var d = function (x) { return x ? new Date(x).toLocaleString('fr-DZ') : ''; };
      var sheets = [
        { name: 'المنتجات (التعديلات)', rows: [['الباركود', 'الاسم', 'السعر', 'مخفي', 'الاسم الأصلي', 'السعر الأصلي', 'آخر من عدّل', 'آخر تعديل']].concat(a[0].map(function (o) { return [String(o.barcode), o.name, Number(o.price), o.hidden ? 'نعم' : '', o.base_name || '', o.base_price == null ? '' : Number(o.base_price), o.updated_by_name || '', d(o.updated_at)]; })) },
        { name: 'السجل', rows: [['التاريخ', 'العامل', 'العملية', 'الباركود', 'الاسم', 'السعر القديم', 'السعر الجديد']].concat(a[1].map(function (l) { return [d(l.at), l.user_name || '', ACT[l.action] || l.action, String(l.barcode || ''), l.name || '', l.old_price == null ? '' : Number(l.old_price), l.new_price == null ? '' : Number(l.new_price)]; })) },
        { name: 'البقوليات والأقسام', rows: [['القسم', 'الاسم', 'السعر', 'الوحدة', 'الكود', 'مفعّل']].concat(a[4].map(function (b) { return [b.category || '', b.name || '', Number(b.price), b.unit === 'piece' ? 'قطعة' : 'كغ', b.code == null ? '' : String(b.code), b.active === false ? 'لا' : 'نعم']; })) },
        { name: 'غير متوفر', rows: [['الباركود', 'الاسم', 'عدّله', 'التاريخ']].concat(a[2].map(function (s) { var p = P.byBarcode(s.barcode); return [String(s.barcode), s.name || (p && p.n) || '', s.updated_by_name || '', d(s.updated_at)]; })) },
        { name: 'غير مدمجة', rows: [['الباركود', 'عدد المرات', 'سعر مقترح', 'الحالة', 'آخر مسح']].concat(a[3].map(function (u) { return [String(u.barcode), u.hits, u.price_hint == null ? '' : Number(u.price_hint), u.status === 'ignored' ? 'متجاهل' : 'جديد', d(u.last_at)]; })) }
      ];
      X.download(X.write(sheets), 'نسخة-احتياطية-' + today() + '.xlsx');
      U.toast('تم تنزيل النسخة الاحتياطية');
      try { localStorage.setItem('sm_last_backup', today()); } catch (e) { /* لا شيء */ }
      showBackupDate();
    }).catch(function (e) { U.toast(errMsg(e), true); }).then(function () { btn.disabled = false; btn.textContent = old; });
  }
  function showBackupDate() { var d = null; try { d = localStorage.getItem('sm_last_backup'); } catch (e) { /* لا شيء */ } $('bkLast').textContent = d ? 'آخر نسخة نزّلتها من هذا الجهاز: ' + d : 'لم تنزّل نسخة من هذا الجهاز بعد.'; }

  /* =========================================================
     3) التقارير وإحصاءات المسح
     ========================================================= */
  function bars(days, vals) {
    var mx = Math.max.apply(null, vals.concat([1]));
    return '<div class="bars">' + days.map(function (d, i) { return '<div class="bar"><i style="height:' + Math.max(3, Math.round(vals[i] / mx * 100)) + '%"></i><b>' + vals[i] + '</b><span>' + d.slice(5) + '</span></div>'; }).join('') + '</div>';
  }
  function nameOf(code) { var p = P.byBarcode(code); return p ? p.n : code; }
  function topList(map, n) {
    var a = Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, n);
    return a.length ? '<table class="tbl"><tr><th>المنتج</th><th>المرات</th></tr>' + a.map(function (r) { return '<tr><td>' + esc(nameOf(r[0])) + '<br><small dir="ltr">' + esc(r[0]) + '</small></td><td><b>' + r[1] + '</b></td></tr>'; }).join('') + '</table>' : '<p class="empty">لا توجد بيانات بعد.</p>';
  }
  function loadReports() {
    var since = new Date(Date.now() - 7 * 86400000).toISOString(), day0 = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    var days = []; for (var i = 6; i >= 0; i--) days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    Promise.all([
      S.rest('audit_log?select=user_name,action,barcode,name,at&at=gte.' + encodeURIComponent(since) + '&order=at.desc&limit=5000', { auth: true }),
      S.rest('scan_stats?select=*&day=gte.' + day0 + '&limit=10000', { auth: true }).catch(function () { return null; })
    ]).then(function (a) {
      var au = a[0] || [], st = a[1];
      // --- تغييرات الأسبوع ---
      var byW = {}, byP = {}, names = {};
      au.forEach(function (l) {
        var w = l.user_name || '—'; byW[w] = byW[w] || { n: 0, add: 0, edit: 0, hide: 0 };
        byW[w].n++; if (byW[w][l.action] != null) byW[w][l.action]++;
        if (l.action !== 'revert') { byP[l.barcode] = (byP[l.barcode] || 0) + 1; names[l.barcode] = l.name; }
      });
      var ws = Object.keys(byW).sort(function (x, y) { return byW[y].n - byW[x].n; });
      $('rpWorkers').innerHTML = ws.length ? '<table class="tbl"><tr><th>العامل</th><th>الكل</th><th>إضافة</th><th>تعديل</th><th>إخفاء</th></tr>' + ws.map(function (w) { var r = byW[w]; return '<tr><td>' + esc(w) + '</td><td><b>' + r.n + '</b></td><td>' + r.add + '</td><td>' + r.edit + '</td><td>' + r.hide + '</td></tr>'; }).join('') + '</table>' : '<p class="empty">لا تغييرات في آخر 7 أيام.</p>';
      var tp = Object.keys(byP).sort(function (x, y) { return byP[y] - byP[x]; }).slice(0, 8);
      $('rpChanged').innerHTML = tp.length ? '<table class="tbl"><tr><th>المنتج</th><th>مرات التغيير</th></tr>' + tp.map(function (c) { return '<tr><td>' + esc(names[c] || c) + '<br><small dir="ltr">' + esc(c) + '</small></td><td><b>' + byP[c] + '</b></td></tr>'; }).join('') + '</table>' : '<p class="empty">لا تغييرات.</p>';
      $('rpWeekTot').textContent = au.length;
      // --- إحصاءات المسح ---
      if (!st) { $('rpScanBox').innerHTML = '<p class="empty">جدول الإحصاءات غير موجود بعد — شغّل ملف schema.sql الجديد في Supabase.</p>'; return; }
      var td = today(), sc = {}, se = {}, perDay = days.map(function () { return 0; }), todayScan = 0, todaySearch = 0, wk = 0;
      st.forEach(function (r) {
        var di = days.indexOf(r.day); if (di >= 0) perDay[di] += r.hits;
        wk += r.hits;
        if (r.day === td) { if (r.src === 'scan') todayScan += r.hits; else todaySearch += r.hits; }
        var m = r.src === 'scan' ? sc : se; m[r.barcode] = (m[r.barcode] || 0) + r.hits;
      });
      $('rpToday').textContent = todayScan; $('rpTodaySearch').textContent = todaySearch; $('rpWeekScans').textContent = wk;
      $('rpBars').innerHTML = bars(days, perDay);
      $('rpTopScan').innerHTML = topList(sc, 10); $('rpTopSearch').innerHTML = topList(se, 10);
    }).catch(function (e) { U.toast(errMsg(e), true); });
  }

  A4.onTab = function (t) {
    if (t === 'reports') { loadReports(); showBackupDate(); }
  };
  function init() {
    if (!$('imFile')) return;
    $('imFile').addEventListener('change', onFile);
    $('imTpl').addEventListener('click', template);
    $('imApply').addEventListener('click', apply);
    $('imPrev').addEventListener('change', function (e) {
      if (e.target.id === 'imAllWarn') { plan.changes.forEach(function (c) { if (c.warn) c.ok = e.target.checked; }); U.qa('#imPrev [data-w]').forEach(function (b) { b.checked = e.target.checked; }); }
      else if (e.target.hasAttribute('data-w')) { var w = plan.changes.filter(function (c) { return c.warn; })[Number(e.target.getAttribute('data-w'))]; w.ok = e.target.checked; }
      else return;
      var n = countApply(); $('imApply').hidden = !(n.changes + n.unknown + n.fresh);
      $('imApply').textContent = label(n);
    });
    $('imAll').addEventListener('click', exportProducts);
    $('imbExport').addEventListener('click', bulkExport);
    $('imbFile').addEventListener('change', bulkFile);
    $('imbApply').addEventListener('click', bulkApply);
    $('bkBtn').addEventListener('click', backup);
    $('rpRefresh').addEventListener('click', loadReports);
  }
  init();
})();
