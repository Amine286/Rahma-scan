/* supa.js — عميل Supabase خفيف (REST فقط، بدون مكتبة) */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var U = SM.util;
  var S = SM.supa = {};
  function cfg() { return U.cfg(); }
  S.configured = function () { return !!(cfg().SUPABASE_URL && cfg().SUPABASE_ANON_KEY); };
  S.url = function () { return String(cfg().SUPABASE_URL || '').replace(/\/+$/, ''); };

  var SESSION_KEY = 'sm_admin_session';
  S.useSessionKey = function (k) { SESSION_KEY = k; };   // صفحة العامل لها جلسة مستقلة عن الأدمن
  S.session = function () { return U.lsGet(SESSION_KEY, null); };
  function saveSession(j) {
    var s = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (S.session() && S.session().email) || '', uid: (j.user && j.user.id) || (S.session() && S.session().uid) || '' };
    U.lsSet(SESSION_KEY, s); return s;
  }
  S.signOut = function () { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* لا شيء */ } };

  function headers(token, extra) {
    var key = cfg().SUPABASE_ANON_KEY, h = { apikey: key };
    // المفاتيح الجديدة (sb_publishable_...) ليست JWT: لا تُرسل في Authorization، يكفي apikey. رمز المستخدم يُرسل دائماً.
    if (token) h.Authorization = 'Bearer ' + token; else if (!/^sb_/.test(key)) h.Authorization = 'Bearer ' + key;
    for (var k in extra) h[k] = extra[k];
    return h;
  }
  function jsonOrThrow(r) {
    return r.text().then(function (t) {
      var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* ليس JSON */ }
      if (!r.ok) {
        var e = new Error((j && (j.message || j.msg || j.error_description || j.error)) || ('HTTP ' + r.status));
        e.status = r.status; throw e;
      }
      return j;
    });
  }
  S.signIn = function (email, password) {
    return fetch(S.url() + '/auth/v1/token?grant_type=password', { method: 'POST', headers: headers(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email: email, password: password }) })
      .then(jsonOrThrow).then(saveSession);
  };
  // تسجيل حساب جديد (يتطلب تفعيل Sign-ups وإطفاء Confirm email في Supabase)
  S.signUp = function (email, password) {
    return fetch(S.url() + '/auth/v1/signup', { method: 'POST', headers: headers(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email: email, password: password }) })
      .then(jsonOrThrow).then(function (j) {
        if (!j || !j.access_token) { var e = new Error('NO_SESSION'); e.code = 'NO_SESSION'; throw e; }
        return saveSession(j);
      });
  };
  // استدعاء دالة Edge باسم الأدمن
  S.fn = function (name, body) {
    return S.token().then(function (t) {
      var h = headers(t, { 'Content-Type': 'application/json' });
      return fetch(S.url() + '/functions/v1/' + name, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(jsonOrThrow);
    });
  };
  function refresh(sess) {
    return fetch(S.url() + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: headers(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ refresh_token: sess.refresh }) })
      .then(jsonOrThrow).then(saveSession);
  }
  // يرجع رمز دخول صالحاً (يجدده تلقائياً)
  S.token = function () {
    var s = S.session();
    if (!s) return Promise.reject(Object.assign(new Error('غير مسجّل'), { status: 401 }));
    if (s.exp - 60000 > Date.now()) return Promise.resolve(s.access);
    return refresh(s).then(function (n) { return n.access; }).catch(function (e) { if (e.status === 400 || e.status === 401) S.signOut(); throw e; });
  };
  // استعلام REST. auth=true يستعمل جلسة الأدمن.
  S.rest = function (path, opt) {
    opt = opt || {};
    var go = function (token) {
      var h = headers(token, opt.headers || {});
      if (opt.body !== undefined) h['Content-Type'] = 'application/json';
      return fetch(S.url() + '/rest/v1/' + path, { method: opt.method || 'GET', headers: h, body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined }).then(jsonOrThrow).then(function (j) { U.markOk(); return j; });
    };
    return opt.auth ? S.token().then(go) : go(null);
  };
  S.upload = function (bucket, path, blob) {
    return S.token().then(function (t) {
      return fetch(S.url() + '/storage/v1/object/' + bucket + '/' + path, { method: 'POST', headers: headers(t, { 'Content-Type': blob.type || 'application/octet-stream', 'cache-control': 'max-age=31536000', 'x-upsert': 'true' }), body: blob }).then(jsonOrThrow);
    });
  };
  S.removeFile = function (bucket, path) {
    return S.token().then(function (t) {
      return fetch(S.url() + '/storage/v1/object/' + bucket + '/' + path, { method: 'DELETE', headers: headers(t) }).then(jsonOrThrow);
    });
  };
  S.publicUrl = function (bucket, path) { return S.url() + '/storage/v1/object/public/' + bucket + '/' + path; };
})();
