(function () {
  'use strict';
  var SM = window.SM, U = SM.util, $ = U.$, esc = U.esc, S = SM.supa, PR = SM.promo;
  var banners = [], editing = null, newBlob = null, newPreview = '', removeImage = false;

  function show(id, on) { $(id).hidden = !on; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
  function fmtDate(iso) { if (!iso) return '—'; var d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function statusOf(b) {
    var now = Date.now();
    if (!b.active) return ['off', 'متوقف'];
    if (b.starts_at && Date.parse(b.starts_at) > now) return ['wait', 'مجدول'];
    if (b.ends_at && Date.parse(b.ends_at) < now) return ['exp', 'منتهي'];
    return ['live', 'يُعرض الآن'];
  }
  function errMsg(e) {
    if (!e) return 'خطأ غير معروف';
    if (e.status === 401 || e.status === 403) return 'ليست لديك صلاحية، أو انتهت الجلسة. أعد تسجيل الدخول.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return 'لا يوجد اتصال بالإنترنت.';
    return e.message || 'خطأ';
  }

  /* ---------------- الدخول ---------------- */
  function checkAdmin() {
    return S.rest('admins?select=user_id', { auth: true }).then(function (r) { return Array.isArray(r) && r.length > 0; });
  }
  function enter() {
    checkAdmin().then(function (ok) {
      if (!ok) {
        S.signOut(); show('panel', false); show('loginBox', true); show('who', false);
        $('loginErr').textContent = 'هذا الحساب ليس أدمن. أضفه إلى جدول admins (انظر README).'; $('loginErr').hidden = false;
        return;
      }
      var s = S.session(), em = (s && s.email) || 'أدمن'; $('who').textContent = em; $('who').setAttribute('data-ini', em.charAt(0).toUpperCase()); show('who', true);
      show('loginBox', false); show('panel', true); load(); if (SM.admin2) SM.admin2.init();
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
  function logout() { S.signOut(); location.reload(); }

  /* ---------------- القائمة ---------------- */
  function load() {
    PR.fetch({ auth: true }).then(function (r) { banners = r.list; render(); }).catch(function (e) { U.toast(errMsg(e), true); });
  }
  function render() {
    PR.mount($('livePreview'), PR.activeNow(banners));
    var box = $('blist');
    show('listMsg', !banners.length);
    $('listMsg').textContent = 'لا توجد بانرات بعد. اضغط «إضافة بانر».';
    box.innerHTML = banners.map(function (b, i) {
      var st = statusOf(b);
      var th = b.image_path ? '<img class="th" crossorigin="anonymous" src="' + esc(PR.imageUrl(b)) + '" alt="">' : '<div class="th"></div>';
      return '<div class="brow" data-id="' + esc(b.id) + '">' + th +
        '<div class="inf"><b>' + esc(b.title) + '<span class="tag ' + st[0] + '">' + st[1] + '</span></b>' +
        (b.description ? '<small>' + esc(b.description) + '</small>' : '') +
        '<small>من ' + fmtDate(b.starts_at) + ' إلى ' + fmtDate(b.ends_at) + ' · الترتيب ' + (b.sort_order || 0) + '</small></div>' +
        '<div class="btns"><label class="switch" title="تفعيل/إيقاف"><input type="checkbox" data-act="toggle"' + (b.active ? ' checked' : '') + '><i></i></label>' +
        '<button class="btn soft" data-act="edit" type="button"><svg class="ic"><use href="#i-edit"/></svg>تعديل</button>' +
        '<button class="icon-btn" data-act="up" type="button" aria-label="أعلى"' + (i === 0 ? ' disabled' : '') + '><svg class="ic"><use href="#i-up"/></svg></button>' +
        '<button class="icon-btn" data-act="down" type="button" aria-label="أسفل"' + (i === banners.length - 1 ? ' disabled' : '') + '><svg class="ic"><use href="#i-down"/></svg></button>' +
        '<button class="btn red" data-act="del" type="button"><svg class="ic"><use href="#i-trash"/></svg>حذف</button></div></div>';
    }).join('');
    U.qa('.brow img.th').forEach(function (im) { im.addEventListener('error', function () { im.replaceWith(Object.assign(document.createElement('div'), { className: 'th' })); }); });
  }
  function find(id) { for (var i = 0; i < banners.length; i++) if (banners[i].id === id) return banners[i]; return null; }
  function patch(id, body) { return S.rest('banners?id=eq.' + encodeURIComponent(id), { method: 'PATCH', auth: true, body: body, headers: { Prefer: 'return=representation' } }); }

  function rowClick(ev) {
    var t = ev.target.closest('[data-act]'); if (!t) return;
    var row = t.closest('.brow'), b = row && find(row.getAttribute('data-id')); if (!b) return;
    var act = t.getAttribute('data-act');
    if (act === 'toggle' && ev.type === 'click') return;   // نعالجه عند الحدث change فقط
    if (act === 'edit') return openForm(b);
    if (act === 'toggle') {
      var on = t.checked;
      return void patch(b.id, { active: on }).then(function () { b.active = on; render(); U.toast(on ? 'تم التفعيل' : 'تم الإيقاف'); }).catch(function (e) { t.checked = !on; U.toast(errMsg(e), true); });
    }
    if (act === 'del') {
      if (!confirm('حذف البانر «' + b.title + '» نهائياً؟')) return;
      return void S.rest('banners?id=eq.' + encodeURIComponent(b.id), { method: 'DELETE', auth: true }).then(function () {
        if (b.image_path) S.removeFile('banners', b.image_path).catch(function () { /* الملف يتيم فقط */ });
        banners = banners.filter(function (x) { return x.id !== b.id; }); render(); U.toast('تم الحذف');
      }).catch(function (e) { U.toast(errMsg(e), true); });
    }
    if (act === 'up' || act === 'down') {
      var i = banners.indexOf(b), j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= banners.length) return;
      var o = banners[j];
      // نعيد ترقيم الجميع 1..n ثم نبدّل المكانين
      var arr = banners.slice(); arr[i] = o; arr[j] = b;
      var jobs = [];
      arr.forEach(function (x, k) { if ((x.sort_order || 0) !== k + 1) { x.sort_order = k + 1; jobs.push(patch(x.id, { sort_order: k + 1 })); } });
      banners = arr; render();
      Promise.all(jobs).catch(function (e) { U.toast(errMsg(e), true); load(); });
    }
  }

  /* ---------------- النموذج ---------------- */
  function previewDraft() {
    var b = { title: $('fTitle').value.trim() || 'عنوان البانر', description: $('fDesc').value.trim(), image_path: editing && editing.image_path && !removeImage ? editing.image_path : '', updated_at: editing && editing.updated_at, preview_url: newPreview || '' };
    var d = { title: b.title, description: b.description, preview_url: b.preview_url, image_path: b.image_path, updated_at: b.updated_at };
    PR.mount($('formPreview'), [d]);
  }
  function openForm(b) {
    editing = b || null; newBlob = null; newPreview = ''; removeImage = false;
    $('formTitle').textContent = b ? 'تعديل البانر' : 'بانر جديد';
    $('fTitle').value = b ? b.title : ''; $('fDesc').value = b ? (b.description || '') : '';
    $('fStart').value = b ? toLocalInput(b.starts_at) : ''; $('fEnd').value = b ? toLocalInput(b.ends_at) : '';
    $('fOrder').value = b ? (b.sort_order || 0) : (banners.length ? Math.max.apply(null, banners.map(function (x) { return x.sort_order || 0; })) + 1 : 1);
    $('fActive').checked = b ? !!b.active : true;
    $('fFile').value = ''; $('imgInfo').textContent = b && b.image_path ? 'الصورة الحالية محفوظة. اختر صورة جديدة لاستبدالها.' : '';
    $('dropTxt').textContent = 'اضغط لاختيار صورة (يُفضّل أفقية 16:7، مثلاً 1280×560)';
    $('formErr').hidden = true; $('saveBtn').disabled = false;
    $('modalWrap').classList.add('on'); previewDraft();
  }
  function closeForm() { $('modalWrap').classList.remove('on'); if (newPreview) URL.revokeObjectURL(newPreview); newPreview = ''; newBlob = null; }

  // يقصّ الصورة بنسبة 16:7 من الوسط ويصغّرها (حتى 1280px) ويحوّلها إلى WebP
  function processImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var w = im.naturalWidth, h = im.naturalHeight, ratio = 16 / 7, cw, ch;
        if (w / h > ratio) { ch = h; cw = Math.round(h * ratio); } else { cw = w; ch = Math.round(w / ratio); }
        var sx = Math.round((w - cw) / 2), sy = Math.round((h - ch) / 2);
        var tw = Math.min(1280, cw), th = Math.round(tw / ratio);
        var c = document.createElement('canvas'); c.width = tw; c.height = th;
        c.getContext('2d').drawImage(im, sx, sy, cw, ch, 0, 0, tw, th);
        var tryType = function (type, q) { return new Promise(function (r2) { c.toBlob(r2, type, q); }); };
        tryType('image/webp', 0.82).then(function (b) { return b && b.type === 'image/webp' ? b : tryType('image/jpeg', 0.84); }).then(function (b) {
          if (!b) return rej(new Error('تعذّر معالجة الصورة'));
          // إن كانت كبيرة نخفض الجودة
          if (b.size > 1.8 * 1024 * 1024) return tryType(b.type, 0.6).then(res, rej);
          res(b);
        });
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('الملف ليس صورة صالحة')); };
      im.src = url;
    });
  }
  function onFile() {
    var f = $('fFile').files && $('fFile').files[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) { $('formErr').textContent = 'الصورة كبيرة جداً (الحد 15 ميغابايت).'; $('formErr').hidden = false; return; }
    $('imgInfo').textContent = 'جاري المعالجة…';
    processImage(f).then(function (b) {
      if (newPreview) URL.revokeObjectURL(newPreview);
      newBlob = b; newPreview = URL.createObjectURL(b);
      $('imgInfo').textContent = 'تم تصغير الصورة إلى ' + Math.round(b.size / 1024) + ' كيلوبايت (' + b.type.replace('image/', '').toUpperCase() + ')';
      $('dropTxt').textContent = f.name; $('formErr').hidden = true; previewDraft();
    }).catch(function (e) { $('imgInfo').textContent = ''; $('formErr').textContent = e.message; $('formErr').hidden = false; });
  }
  function ext(blob) { return blob.type === 'image/jpeg' ? 'jpg' : 'webp'; }
  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)); }

  function save(ev) {
    ev.preventDefault();
    var title = $('fTitle').value.trim();
    var fail = function (m) { $('formErr').textContent = m; $('formErr').hidden = false; };
    if (!title) return fail('اكتب عنواناً للبانر.');
    var st = fromLocalInput($('fStart').value), en = fromLocalInput($('fEnd').value);
    if (st && en && Date.parse(en) <= Date.parse(st)) return fail('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية.');
    var order = parseInt($('fOrder').value, 10); if (isNaN(order)) order = 0;
    var body = { title: title, description: $('fDesc').value.trim() || null, starts_at: st, ends_at: en, sort_order: order, active: $('fActive').checked };
    $('saveBtn').disabled = true; $('formErr').hidden = true;
    var oldPath = editing && editing.image_path, newPath = null;
    var step = newBlob ? (newPath = uuid() + '.' + ext(newBlob), S.upload('banners', newPath, newBlob).then(function () { body.image_path = newPath; })) : Promise.resolve();
    step.then(function () {
      return editing ? patch(editing.id, body) : S.rest('banners', { method: 'POST', auth: true, body: body, headers: { Prefer: 'return=representation' } });
    }).then(function () {
      if (newPath && oldPath) S.removeFile('banners', oldPath).catch(function () { /* لا شيء */ });
      U.toast('تم الحفظ'); closeForm(); load();
    }).catch(function (e) {
      if (newPath) S.removeFile('banners', newPath).catch(function () { /* لا شيء */ });
      $('saveBtn').disabled = false; fail(errMsg(e));
    });
  }

  function boot() {
    if (!S.configured()) { show('noCfg', true); return; }
    $('loginForm').addEventListener('submit', login);
    $('outBtn').addEventListener('click', logout);
    $('addBtn').addEventListener('click', function () { openForm(null); });
    $('blist').addEventListener('click', rowClick);
    $('blist').addEventListener('change', function (e) { if (e.target.matches('[data-act="toggle"]')) rowClick(e); });
    $('form').addEventListener('submit', save);
    $('cancelBtn').addEventListener('click', closeForm);
    $('modalWrap').addEventListener('click', function (e) { if (e.target === $('modalWrap')) closeForm(); });
    $('fFile').addEventListener('change', onFile);
    ['fTitle', 'fDesc'].forEach(function (id) { $(id).addEventListener('input', U.debounce(previewDraft, 150)); });
    if (S.session()) enter(); else show('loginBox', true);
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
