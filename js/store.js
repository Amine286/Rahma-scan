/* store.js — IndexedDB بسيط (مفتاح/قيمة) لتخزين ملف المنتجات */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no idb'));
      var rq = indexedDB.open('sm-store', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('kv', mode), st = t.objectStore('kv'), r = fn(st);
        t.oncomplete = function () { res(r && r.result); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  SM.store = {
    get: function (k) { return tx('readonly', function (s) { return s.get(k); }).catch(function () { return undefined; }); },
    set: function (k, v) { return tx('readwrite', function (s) { return s.put(v, k); }).catch(function () { /* التخزين ممتلئ أو ممنوع */ }); }
  };
})();
