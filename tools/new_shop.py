#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
new_shop.py — يجهّز نسخة من التطبيق لسوق جديد في دقائق.

مثال:
  python3 tools/new_shop.py --out ../سوق-النور \
      --name-ar "سوق النور" --name-latin "Souk Ennour" --app-name "Nour-scan" \
      --primary "#1D4ED8" --accent "#F59A23" --logo شعار-النور.png \
      --supabase-url https://xxxx.supabase.co --anon-key sb_publishable_xxx \
      --whatsapp 213550000000 --empty-data

لا يعدّل المجلد الأصلي: ينسخه إلى --out ثم يطبّق التغييرات هناك، ويطبع في النهاية أي كلمة
من هوية «أسواق رحمة» بقيت (للتأكد). بعدها اتبع «تجهيز-سوق-جديد.md».
"""
import argparse, colorsys, datetime, json, os, re, shutil, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OLD = dict(name_ar='أسواق رحمة', name_latin='Rahma Markets', app='Rahma-scan', primary='#0B6B3A', accent='#F59A23')

def hex2rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def rgb2hex(r, g, b): return '#%02X%02X%02X' % (round(r), round(g), round(b))
def shade(h, dl=0.0, mul=1.0, ds=0.0, l_to=None, s_mul=1.0):
    r, g, b = [c / 255 for c in hex2rgb(h)]; hh, l, s = colorsys.rgb_to_hls(r, g, b)
    l = l_to if l_to is not None else min(0.96, max(0.04, l * mul + dl)); s = min(1, max(0, s * s_mul + ds))
    r, g, b = colorsys.hls_to_rgb(hh, l, s); return rgb2hex(r * 255, g * 255, b * 255)

def sub(path, pattern, repl, count=0, flags=0, must=True):
    s = open(path, encoding='utf8').read()
    n, k = re.subn(pattern, repl, s, count=count, flags=flags)
    if must and not k: sys.exit('لم أجد النمط في %s: %s' % (path, pattern))
    open(path, 'w', encoding='utf8').write(n)

def make_icons(logo, out, primary):
    try: from PIL import Image
    except ImportError: print('! PIL غير مثبت: لم أولّد الأيقونات (انسخ شعارك يدوياً إلى icons/)'); return
    im = Image.open(logo).convert('RGBA'); icons = os.path.join(out, 'icons')
    im.save(os.path.join(icons, 'logo.png'))
    def square(size, pad, bg):
        c = Image.new('RGBA', (size, size), bg); box = int(size * (1 - 2 * pad)); t = im.copy(); t.thumbnail((box, box))
        c.paste(t, ((size - t.width) // 2, (size - t.height) // 2), t); return c
    white = (255, 255, 255, 255)
    square(192, .10, white).save(os.path.join(icons, 'icon-192.png'))
    square(512, .10, white).save(os.path.join(icons, 'icon-512.png'))
    square(512, .22, white).save(os.path.join(icons, 'icon-maskable-512.png'))     # الأيقونة القابلة للقص تحتاج هامشاً أكبر
    square(64, .06, white).save(os.path.join(icons, 'favicon.png'))
    square(128, .08, white).save(os.path.join(icons, 'mark.png'))

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--out', required=True); a.add_argument('--name-ar', required=True); a.add_argument('--name-latin', required=True)
    a.add_argument('--app-name', required=True); a.add_argument('--primary', default=OLD['primary']); a.add_argument('--accent', default=OLD['accent'])
    a.add_argument('--logo'); a.add_argument('--supabase-url', default=''); a.add_argument('--anon-key', default='')
    a.add_argument('--whatsapp', default=''); a.add_argument('--currency', default='دج')
    a.add_argument('--dev-name'); a.add_argument('--dev-phone'); a.add_argument('--empty-data', action='store_true')
    o = a.parse_args()
    out = os.path.abspath(o.out)
    if os.path.exists(out): sys.exit('المجلد موجود: ' + out)
    shutil.copytree(SRC, out, ignore=shutil.ignore_patterns('.git', '__pycache__', 'node_modules'))
    P = lambda *x: os.path.join(out, *x)
    esc = lambda s: s.replace('\\', '\\\\').replace("'", "\\'")

    # 1) config.js
    c = P('js', 'config.js')
    for key, val in [('APP_NAME', o.app_name), ('STORE_NAME', o.name_ar), ('STORE_NAME_LATIN', o.name_latin), ('CURRENCY', o.currency), ('WHATSAPP', o.whatsapp)]:
        sub(c, r"(%s:\s*')[^']*(')" % key, lambda m, v=val: m.group(1) + esc(v) + m.group(2), 1)
    if o.supabase_url: sub(c, r"(SUPABASE_URL:\s*')[^']*(')", lambda m: m.group(1) + o.supabase_url + m.group(2), 1)
    if o.anon_key: sub(c, r"(SUPABASE_ANON_KEY:\s*')[^']*(')", lambda m: m.group(1) + o.anon_key + m.group(2), 1)
    if o.dev_name: sub(c, r"(DEV_NAME:\s*')[^']*(')", lambda m: m.group(1) + esc(o.dev_name) + m.group(2), 1)
    if o.dev_phone is not None: sub(c, r"(DEV_PHONE:\s*')[^']*(')", lambda m: m.group(1) + o.dev_phone + m.group(2), 1)

    # 2) الصفحات الثلاث
    for f, tail in [('index.html', None), ('admin.html', 'لوحة الأدمن'), ('worker.html', 'بوابة العمال')]:
        p = P(f)
        sub(p, r'(<meta name="theme-color" content=")[^"]*(")', lambda m: m.group(1) + o.primary + m.group(2), 1)
        sub(p, r'(<meta name="apple-mobile-web-app-title" content=")[^"]*(")', lambda m: m.group(1) + o.app_name + m.group(2), 1)
        sub(p, r'<title>[^<]*</title>', '<title>%s — %s</title>' % (o.app_name, tail or o.name_ar), 1)
        sub(p, r'(alt=")%s(")' % re.escape(OLD['name_ar']), lambda m: m.group(1) + o.name_ar + m.group(2))
        sub(p, r'(<span id="storeName" hidden>)[^<]*(</span>)', lambda m: m.group(1) + o.name_ar + m.group(2), 1, must=False)

    # 3) manifest
    m = json.load(open(P('manifest.json'), encoding='utf8'))
    m['name'] = '%s — %s' % (o.app_name, o.name_ar); m['short_name'] = o.app_name; m['theme_color'] = o.primary
    json.dump(m, open(P('manifest.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=2)

    # 4) الألوان
    css = P('css', 'app.css'); pr, ac = o.primary, o.accent
    g, side, side2, soft = shade(pr, dl=.13, s_mul=1.0, ds=.0), shade(pr, mul=.72), shade(pr, mul=1.12), shade(pr, l_to=.94, s_mul=.55)
    r, gg, b = hex2rgb(pr)
    sub(css, r'--dg: #[0-9A-Fa-f]{6}; --g: #[0-9A-Fa-f]{6}; --side: #[0-9A-Fa-f]{6}; --side2: #[0-9A-Fa-f]{6}; --soft: #[0-9A-Fa-f]{6};',
        '--dg: %s; --g: %s; --side: %s; --side2: %s; --soft: %s;' % (pr, g, side, side2, soft), 1)
    sub(css, r'--or: #[0-9A-Fa-f]{6}; --or-d: #[0-9A-Fa-f]{6};', '--or: %s; --or-d: %s;' % (ac, shade(ac, mul=.85)), 1)
    sub(css, r'(--sh: 0 6px 20px rgba\()\d+, *\d+, *\d+', lambda mm: '%s%d, %d, %d' % (mm.group(1), r, gg, b), 1)
    sub(css, r'(html\[data-theme="dark"\] \{[^}]*?--soft: )#[0-9A-Fa-f]{6}(; --dg: )#[0-9A-Fa-f]{6}',
        lambda mm: mm.group(1) + shade(pr, l_to=.14, s_mul=.4) + mm.group(2) + shade(pr, l_to=.65, s_mul=1.0), 1, re.S)

    sub(P('js', 'xlsx.js'), r'FF0B6B3A', 'FF' + pr.lstrip('#').upper())

    # 5) الشعار والأيقونات
    if o.logo: make_icons(o.logo, out, pr)
    else: print('! لم تحدّد --logo: بقيت أيقونات أسواق رحمة في مجلد icons/ — استبدلها')

    # 6) بيانات المنتجات
    if o.empty_data:
        v = datetime.datetime.now().strftime('%Y%m%d-%H%M'); d = datetime.date.today().isoformat()
        json.dump({'v': v, 'updated': d, 'items': [], 'n': 0}, open(P('data', 'products.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        json.dump({'v': v, 'updated': d, 'n': 0}, open(P('data', 'version.json'), 'w', encoding='utf8'), ensure_ascii=False)

    # 7) النصوص في ملفات الشرح
    for f in ['README.md', 'شرح-خطوات-التحديث.md']:
        p = P(f)
        if os.path.exists(p):
            s = open(p, encoding='utf8').read()
            s = s.replace(OLD['name_ar'], o.name_ar).replace('Rahma Smart Market', o.name_latin).replace(OLD['name_latin'], o.name_latin).replace(OLD['app'], o.app_name)
            open(p, 'w', encoding='utf8').write(s)

    # 8) فحص ما بقي
    left = []
    for root, _, files in os.walk(out):
        if os.sep + 'data' in root: continue
        for f in files:
            if not f.endswith(('.html', '.js', '.css', '.json', '.md', '.yml', '.sql', '.py')): continue
            if f == 'new_shop.py': continue
            t = open(os.path.join(root, f), encoding='utf8', errors='ignore').read()
            for w in ['رحمة', 'Rahma', '0B6B3A', 'rpuycrmyaihzbprpymbf']:
                if w in t: left.append((os.path.relpath(os.path.join(root, f), out), w))
    print('تم: ' + out)
    print('بقيت كلمات من هوية رحمة في:' if left else 'لا توجد كلمات من هوية أسواق رحمة.')
    for f, w in left: print('  -', f, '←', w)
    if not o.supabase_url: print('! لم تحدّد --supabase-url/--anon-key: ما زال المشروع يشير إلى Supabase أسواق رحمة!')

if __name__ == '__main__': main()
