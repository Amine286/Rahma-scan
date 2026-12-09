#!/usr/bin/env python3
"""يحوّل ملف Excel/CSV الخاص بالبرنامج إلى data/products.json (باركود + اسم + سعر البيع فقط).
الاستعمال:
  python3 tools/build_products.py "Liste_des_produits.xls" [--fixes codes_courts_200.xlsx]
لا يدخل أي عمود حساس (سعر الشراء، المخزون، المورد) في الملف الناتج."""
import sys, re, json, datetime, os
import pandas as pd

def clean(v):
    return str(v).replace('\x00', '').strip()

def ean_ok(c):
    if len(c) not in (8, 12, 13) or not c.isdigit():
        return False
    s = sum(int(ch) * (3 if i % 2 == 0 else 1) for i, ch in enumerate(reversed(c[:-1])))
    return (10 - s % 10) % 10 == int(c[-1])

def scannable(b):
    # باركود مطبوع يمكن مسحه: أرقام فقط، 8 إلى 14 رقماً، وليس كوداً داخلياً 1000000...
    return b.isdigit() and 8 <= len(b) <= 14 and not b.startswith('1000000')

def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    src = args[0]
    fixes = {}
    if '--fixes' in args:
        fx = pd.read_excel(args[args.index('--fixes') + 1], dtype=str).fillna('')
        fx = fx.apply(lambda c: c.map(clean))
        cols = list(fx.columns)
        for _, r in fx.iterrows():
            real = r[cols[4]] if len(cols) > 4 else ''
            if real and real.isdigit():
                fixes[r[cols[1]]] = real          # الكود القديم -> الباركود الحقيقي
    df = pd.read_excel(src, dtype=str) if not src.lower().endswith('.csv') else pd.read_csv(src, dtype=str)
    df = df.fillna('').apply(lambda c: c.map(clean))
    df.columns = [clean(c) for c in df.columns]
    items, skipped, seen = [], 0, set()
    for _, r in df.iterrows():
        b, n, p = r['Code barre'], re.sub(r'\s+', ' ', r['Désignation']), r['PV1 TTC']
        b = fixes.get(b, b)
        try:
            price = round(float(p), 2)
        except ValueError:
            price = 0
        if not n or price <= 0:
            skipped += 1
            continue
        price = int(price) if price == int(price) else price
        code = b if scannable(b) else ''
        if code:
            if code in seen:
                code = ''
            seen.add(code)
        items.append([code, n, price])
    items.sort(key=lambda x: x[1].upper())
    now = datetime.datetime.now()
    out = {'v': now.strftime('%Y%m%d-%H%M'), 'updated': now.strftime('%Y-%m-%d'), 'n': len(items), 'items': items}
    os.makedirs('data', exist_ok=True)
    with open('data/products.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    with open('data/version.json', 'w', encoding='utf-8') as f:
        json.dump({'v': out['v'], 'updated': out['updated'], 'n': out['n']}, f)
    sc = sum(1 for i in items if i[0])
    print(f'منتجات: {len(items)} | قابلة للمسح بالباركود: {sc} | للبحث بالاسم فقط: {len(items)-sc} | تم تجاهل (بلا اسم/سعر): {skipped}')
    print('الحجم:', os.path.getsize('data/products.json') // 1024, 'KB')

main()
