/* scanner.js — الكاميرا + المسح (BarcodeDetector إن وُجد، وإلا فاك الباركود الداخلي) */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var S = SM.scanner = { running: false, mode: '' };
  var stream = null, video = null, timer = null, detector = null, cb = null, canvas = null, ctx = null, paused = false, last = { c: '', t: 0 };

  function makeDetector() {
    if (!('BarcodeDetector' in window)) return Promise.resolve(null);
    var want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
    var p = typeof window.BarcodeDetector.getSupportedFormats === 'function' ? window.BarcodeDetector.getSupportedFormats() : Promise.resolve(want);
    return p.then(function (sup) {
      var f = want.filter(function (x) { return sup.indexOf(x) !== -1; });
      return f.length ? new window.BarcodeDetector({ formats: f }) : null;
    }).catch(function () { return null; });
  }
  // يُستدعى عند كل قراءة. نفس الباركود لا يُرسل ثانيةً حتى يغيب عن الكاميرا ~1.5 ثانية
  // (حتى لا تعاد فتح بطاقة المنتج وهو ما زال أمام الكاميرا)
  function emit(code) {
    var now = Date.now(), same = code === last.c && now - last.t < 1500;
    if (paused) { if (code === last.c) last.t = now; return; }   // أثناء ورقة المنتج: نجدّد فقط نفس الباركود الذي فتحها
    last = { c: code, t: now };
    if (same) return;
    if (cb) cb(code);
  }
  function tick() {
    if (!S.running) return;
    timer = setTimeout(tick, 110);
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    if (detector) {
      detector.detect(video).then(function (r) { if (r && r.length) emit(r[0].rawValue); }).catch(function () { /* إطار فاشل */ });
      return;
    }
    var vw = video.videoWidth, vh = video.videoHeight, w = Math.min(vw, 960), h = Math.round(vh * w / vw);
    if (!canvas) { canvas = document.createElement('canvas'); ctx = canvas.getContext('2d', { willReadFrequently: true }); }
    if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
    ctx.drawImage(video, 0, 0, w, h);
    var code = SM.barcode.decodeImageData(ctx.getImageData(0, 0, w, h));
    if (code) emit(code);
  }
  S.supported = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  S.start = function (videoEl, onCode) {
    cb = onCode; video = videoEl; paused = false;
    if (!S.supported()) return Promise.reject({ name: 'NoMedia' });
    return makeDetector().then(function (d) {
      detector = d; S.mode = d ? 'native' : 'js';
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    }).then(function (s) {
      stream = s; video.srcObject = s; video.setAttribute('playsinline', ''); video.muted = true;
      var tr = s.getVideoTracks()[0];
      try { var caps = tr.getCapabilities ? tr.getCapabilities() : {}; if (caps.focusMode && caps.focusMode.indexOf('continuous') !== -1) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(function () {}); } catch (e) { /* لا شيء */ }
      return video.play().catch(function () {});
    }).then(function () { S.running = true; clearTimeout(timer); tick(); });
  };
  S.pause = function (p) { paused = !!p; };
  S.hasTorch = function () {
    try { var tr = stream && stream.getVideoTracks()[0]; var c = tr && tr.getCapabilities && tr.getCapabilities(); return !!(c && c.torch); } catch (e) { return false; }
  };
  var torchOn = false;
  S.torch = function () {
    var tr = stream && stream.getVideoTracks()[0]; if (!tr) return Promise.resolve(false);
    torchOn = !torchOn;
    return tr.applyConstraints({ advanced: [{ torch: torchOn }] }).then(function () { return torchOn; }).catch(function () { torchOn = false; return false; });
  };
  S.stop = function () {
    S.running = false; clearTimeout(timer); torchOn = false;
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (video) video.srcObject = null;
  };
})();
