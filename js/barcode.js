/* barcode.js — فك باركود EAN-13 / EAN-8 / UPC-A من صورة الكاميرا (بدون أي مكتبة خارجية).
   يُستعمل كبديل عندما لا يدعم المتصفح BarcodeDetector (مثل iPhone). */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var L = [[3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2], [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2]];
  var G = [[1, 1, 2, 3], [1, 2, 2, 2], [2, 2, 1, 2], [1, 1, 4, 1], [2, 3, 1, 1], [1, 3, 2, 1], [4, 1, 1, 1], [2, 1, 3, 1], [3, 1, 2, 1], [2, 1, 1, 3]];
  var PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  var MAXERR = 0.9, MAXAVG = 0.38;

  function checksumOk(s) {
    var sum = 0;
    for (var i = 0; i < s.length - 1; i++) {
      var d = s.charCodeAt(s.length - 2 - i) - 48;
      sum += d * (i % 2 === 0 ? 3 : 1);
    }
    return (10 - sum % 10) % 10 === s.charCodeAt(s.length - 1) - 48;
  }
  function matchDigit(r, p, tables) {
    var sum = r[p] + r[p + 1] + r[p + 2] + r[p + 3];
    if (sum <= 0) return null;
    var best = null;
    for (var t = 0; t < tables.length; t++) {
      var tb = tables[t].tb;
      for (var d = 0; d < 10; d++) {
        var e = 0;
        for (var k = 0; k < 4; k++) { var x = r[p + k] * 7 / sum - tb[d][k]; e += x * x; }
        if (!best || e < best.e) best = { d: d, e: e, kind: tables[t].kind };
      }
    }
    return best && best.e <= MAXERR ? best : null;
  }
  function quietOk(r, i, endIdx, u) {
    // مساحة بيضاء هادئة قبل البداية وبعد النهاية (إن وُجدت الأشرطة المجاورة)
    if (i > 0 && r[i - 1] < u * 2.5) return false;
    if (endIdx < r.length && r[endIdx] < u * 2.5) return false;
    return true;
  }
  var LT = { tb: L, kind: 'L' }, GT = { tb: G, kind: 'G' };
  function guardOk(r, p, n, u) {
    for (var k = 0; k < n; k++) if (r[p + k] < u * 0.45 || r[p + k] > u * 2.1) return false;
    return true;
  }
  function tryEAN13(r, i) {
    if (i + 59 > r.length) return null;
    var u = (r[i] + r[i + 1] + r[i + 2]) / 3;
    if (u < 1 || !guardOk(r, i, 3, u)) return null;
    var p = i + 3, digits = '', par = '', err = 0;
    for (var k = 0; k < 6; k++, p += 4) {
      var m = matchDigit(r, p, [LT, GT]);
      if (!m) return null;
      digits += m.d; par += m.kind; err += m.e;
    }
    var first = PARITY.indexOf(par);
    if (first < 0) return null;
    if (!guardOk(r, p, 5, u)) return null;
    p += 5;
    for (k = 0; k < 6; k++, p += 4) {
      m = matchDigit(r, p, [LT]);
      if (!m) return null;
      digits += m.d; err += m.e;
    }
    if (!guardOk(r, p, 3, u)) return null;
    if (err / 12 > MAXAVG || !quietOk(r, i, p + 3, u)) return null;
    var code = first + digits;
    return checksumOk(code) ? code : null;
  }
  function tryEAN8(r, i) {
    if (i + 43 > r.length) return null;
    var u = (r[i] + r[i + 1] + r[i + 2]) / 3;
    if (u < 1 || !guardOk(r, i, 3, u)) return null;
    var p = i + 3, digits = '', err = 0;
    for (var k = 0; k < 4; k++, p += 4) { var m = matchDigit(r, p, [LT]); if (!m) return null; digits += m.d; err += m.e; }
    if (!guardOk(r, p, 5, u)) return null;
    p += 5;
    for (k = 0; k < 4; k++, p += 4) { m = matchDigit(r, p, [LT]); if (!m) return null; digits += m.d; err += m.e; }
    if (!guardOk(r, p, 3, u)) return null;
    if (err / 8 > MAXAVG * 0.8 || !quietOk(r, i, p + 3, u)) return null;
    return checksumOk(digits) ? digits : null;
  }
  // runs: أطوال الأشرطة المتعاقبة، firstBlack: هل الأول أسود
  function decodeRuns(runs, firstBlack) {
    for (var i = firstBlack ? 0 : 1; i < runs.length - 42; i += 2) {
      var c = tryEAN13(runs, i) || tryEAN8(runs, i);
      if (c) return c;
    }
    return null;
  }
  function rowToRuns(g) {
    var w = g.length, win = Math.max(24, Math.round(w / 6)), bs = Math.max(4, win >> 1);
    var nb = Math.ceil(w / bs), bmin = new Float32Array(nb), bmax = new Float32Array(nb);
    var i, k;
    for (k = 0; k < nb; k++) {
      var lo = 1e9, hi = -1e9;
      for (i = k * bs; i < Math.min(w, (k + 1) * bs); i++) { if (g[i] < lo) lo = g[i]; if (g[i] > hi) hi = g[i]; }
      bmin[k] = lo; bmax[k] = hi;
    }
    // عتبة محلية = منتصف أدنى وأعلى قيمة في الجوار (تعمل مع الصور الضبابية)
    var d = new Float32Array(w), h = new Float32Array(w);
    for (i = 0; i < w; i++) {
      var kk = (i / bs) | 0, lo2 = 1e9, hi2 = -1e9;
      for (k = Math.max(0, kk - 1); k <= Math.min(nb - 1, kk + 1); k++) { if (bmin[k] < lo2) lo2 = bmin[k]; if (bmax[k] > hi2) hi2 = bmax[k]; }
      var range = hi2 - lo2;
      if (range < 28) { d[i] = 1; h[i] = 0; }            // منطقة مسطّحة: ليست أشرطة
      else { d[i] = g[i] - (lo2 + hi2) / 2; h[i] = range * 0.1; }
    }
    // نقاط العبور (مع تثبيط الضجيج وحساب الموضع بدقة جزئية)
    var cross = [], state = d[0] < 0, firstBlack = state;
    for (i = 1; i < w; i++) {
      var want = state;
      if (state && d[i] > h[i]) want = false;            // أسود -> أبيض
      else if (!state && d[i] < -h[i]) want = true;      // أبيض -> أسود
      if (want !== state) {
        var j = i;
        while (j > 0 && ((d[j - 1] < 0) === (d[j] < 0)) && j > (cross.length ? cross[cross.length - 1] | 0 : 0)) j--;
        var x = j > 0 && (d[j - 1] < 0) !== (d[j] < 0) ? (j - 1) + d[j - 1] / (d[j - 1] - d[j]) : i;
        if (cross.length && x <= cross[cross.length - 1]) x = cross[cross.length - 1] + 0.01;
        cross.push(x); state = want;
      }
    }
    var runs = [], prev = 0;
    for (i = 0; i < cross.length; i++) { runs.push(cross[i] - prev); prev = cross[i]; }
    runs.push(w - prev);
    return { runs: runs, firstBlack: firstBlack };
  }
  function decodeRow(g) {
    var r = rowToRuns(g);
    var c = decodeRuns(r.runs, r.firstBlack);
    if (c) return c;
    // باركود مقلوب: نعكس الأشرطة
    var rev = r.runs.slice().reverse();
    var lastBlack = r.runs.length % 2 === 1 ? r.firstBlack : !r.firstBlack;
    return decodeRuns(rev, lastBlack);
  }
  var SM_B = SM.barcode = {};
  SM_B.checksumOk = checksumOk;
  SM_B.decodeRow = decodeRow;
  // يفك الباركود من ImageData (RGBA). يمسح عدة صفوف أفقية.
  SM_B.decodeImageData = function (img) {
    var w = img.width, h = img.height, d = img.data, g = new Float32Array(w);
    var ys = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.46, 0.54, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78];
    for (var yi = 0; yi < ys.length; yi++) {
      var y = Math.min(h - 2, Math.max(1, Math.round(h * ys[yi])));
      for (var x = 0; x < w; x++) {
        var s = 0;
        for (var dy = -1; dy <= 1; dy++) {
          var o = ((y + dy) * w + x) * 4;
          s += d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
        }
        g[x] = s / 3;
      }
      var c = decodeRow(g);
      if (c) return c;
    }
    return null;
  };
})();
