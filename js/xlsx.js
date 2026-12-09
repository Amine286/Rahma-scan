/* xlsx.js — قراءة وكتابة ملفات Excel (.xlsx) وقراءة CSV داخل المتصفح بلا أي مكتبة.
   SM.xlsx.read(file)  → Promise<صفوف[][]> (أول ورقة)      SM.xlsx.write([{name, rows}]) → Blob
   الكتابة بلا ضغط (ZIP stored)، والقراءة تدعم ZIP المضغوط عبر DecompressionStream (كروم/سفاري/فايرفوكس الحديثة). */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var X = SM.xlsx = {};
  var enc = new TextEncoder(), dec = new TextDecoder('utf-8');

  /* ---------- CRC32 ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  /* ---------- كتابة ZIP (بدون ضغط) ---------- */
  function zip(files) {
    var parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, data);
      var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(c.buffer, name);
      off += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (a, b) { return a + (b.byteLength != null ? b.byteLength : b.length); }, 0);
    var e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [e.buffer]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* rows: مصفوفة مصفوفات. الأرقام (number) تُكتب أرقاماً، وكل شيء آخر نصاً (فالباركود يبقى نصاً بأصفاره) */
  function sheetXml(rows) {
    var maxc = 0; rows.forEach(function (r) { if (r.length > maxc) maxc = r.length; });
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>';
    for (var c = 0; c < maxc; c++) out += '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + (c === 0 ? 20 : 24) + '" customWidth="1"/>';
    out += '</cols><sheetData>';
    rows.forEach(function (r, ri) {
      out += '<row r="' + (ri + 1) + '">';
      r.forEach(function (v, ci) {
        if (v == null || v === '') return;
        var ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
        if (typeof v === 'number' && isFinite(v)) out += '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        else out += '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      out += '</row>';
    });
    return out + '</sheetData></worksheet>';
  }

  X.write = function (sheets) {
    var files = [], ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
    var rel = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    sheets.forEach(function (s, i) {
      var n = i + 1, nm = esc(String(s.name).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31));
      ct += '<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      wb += '<sheet name="' + nm + '" sheetId="' + n + '" r:id="rId' + n + '"/>';
      rel += '<Relationship Id="rId' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + n + '.xml"/>';
      files.push({ name: 'xl/worksheets/sheet' + n + '.xml', text: sheetXml(s.rows) });
    });
    rel += '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    files.unshift(
      { name: '[Content_Types].xml', text: ct + '</Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: wb + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: rel },
      /* ✦✦✦ خاص بالسوق: لون رأس جداول Excel في السطر التالي (FF + لون الهوية) ✦✦✦ */
      { name: 'xl/styles.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B6B3A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
      /* ✦✦✦ نهاية ✦✦✦ */
    );
    return zip(files);
  };

  X.download = function (blob, filename) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  /* ---------- قراءة ZIP ---------- */
  function inflate(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    var w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf), i = u8.length - 22;
    while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) return Promise.reject(new Error('ليس ملف Excel صالحاً'));
    var n = dv.getUint16(i + 10, true), p = dv.getUint32(i + 16, true), entries = {};
    for (var k = 0; k < n; k++) {
      var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      entries[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { method: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
      p += 46 + nl + el + cl;
    }
    function get(name) {
      var e = entries[name]; if (!e) return Promise.resolve(null);
      var lh = e.off, nl2 = dv.getUint16(lh + 26, true), el2 = dv.getUint16(lh + 28, true), start = lh + 30 + nl2 + el2;
      var raw = u8.subarray(start, start + e.csize);
      return (e.method === 0 ? Promise.resolve(raw) : inflate(raw)).then(function (b) { return dec.decode(b); });
    }
    return Promise.resolve({ get: get, names: Object.keys(entries) });
  }

  function parseXml(t) { return new DOMParser().parseFromString(t, 'application/xml'); }
  function colIndex(ref) { var m = /^([A-Z]+)/.exec(ref || ''), n = 0; if (!m) return 0; for (var i = 0; i < m[1].length; i++) n = n * 26 + (m[1].charCodeAt(i) - 64); return n - 1; }
  function textOf(el) { var s = ''; Array.prototype.forEach.call(el.getElementsByTagName('t'), function (t) { s += t.textContent; }); return s; }

  function readXlsx(buf) {
    return unzip(buf).then(function (z) {
      return Promise.all([z.get('xl/workbook.xml'), z.get('xl/_rels/workbook.xml.rels'), z.get('xl/sharedStrings.xml')]).then(function (a) {
        var target = 'worksheets/sheet1.xml';
        if (a[0] && a[1]) {
          var sh = parseXml(a[0]).getElementsByTagName('sheet')[0], rid = sh && (sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
          Array.prototype.forEach.call(parseXml(a[1]).getElementsByTagName('Relationship'), function (r) { if (r.getAttribute('Id') === rid) target = r.getAttribute('Target').replace(/^\/?(xl\/)?/, ''); });
        }
        var shared = a[2] ? Array.prototype.map.call(parseXml(a[2]).getElementsByTagName('si'), textOf) : [];
        return z.get('xl/' + target).then(function (x) {
          if (!x) throw new Error('الورقة غير موجودة');
          var rows = [];
          Array.prototype.forEach.call(parseXml(x).getElementsByTagName('row'), function (r) {
            var row = [];
            Array.prototype.forEach.call(r.getElementsByTagName('c'), function (c) {
              var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
              if (t === 's') val = v ? shared[parseInt(v.textContent, 10)] || '' : '';
              else if (t === 'inlineStr') val = textOf(c);
              else if (v) val = t === 'str' || t === 'e' || t === 'b' ? v.textContent : v.textContent;
              row[colIndex(c.getAttribute('r'))] = val;
            });
            for (var i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
            rows.push(row);
          });
          return rows;
        });
      });
    });
  }

  /* ---------- CSV ---------- */
  function readCsv(text) {
    text = text.replace(/^﻿/, '');
    var first = text.split(/\r?\n/)[0] || '', d = (first.split(';').length > first.split(',').length) ? ';' : (first.split('\t').length > first.split(',').length ? '\t' : ',');
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  X.read = function (file) {
    return file.arrayBuffer().then(function (buf) {
      var u = new Uint8Array(buf);
      if (u[0] === 0x50 && u[1] === 0x4B) return readXlsx(buf);        // PK = zip = xlsx
      if (u[0] === 0xD0 && u[1] === 0xCF) throw new Error('هذا ملف Excel قديم (.xls). احفظه من Excel بصيغة .xlsx أو .csv ثم أعد المحاولة.');
      var txt = dec.decode(buf);
      if (txt.indexOf('\uFFFD') !== -1) { try { txt = new TextDecoder('windows-1256').decode(buf); } catch (e) { /* لا شيء */ } }   // CSV عربي قديم من Excel
      return readCsv(txt);
    });
  };
  X._readCsv = readCsv;
})();
