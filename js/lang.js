/* lang.js — كل نصوص واجهة الزبون (عربي + إنجليزي) في ملف واحد.
 *
 * كيف تعدّل نصاً؟
 *   ابحث عن النص بالعربي (Ctrl+F) ثم غيّر الجزء بعد  ar:  أو  en:  فقط (بين علامتي ' ').
 *   {0} و {1} أماكن يضع فيها التطبيق أرقاماً أو أسماء — اتركها كما هي.
 *   كل قسم محاط بسطر فارغ فوقه وتحته ليسهل إيجاده.
 * كيف تضيف لغة؟ انسخ  en:  إلى  fr:  في كل سطر ثم أضف 'fr' في LANGS.
 */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var LANGS = ['ar', 'en'];
  var DIR = { ar: 'rtl', en: 'ltr' };

  var T = {

    /* ============================================================
       1) عام — العملة والتنقل والأزرار المشتركة
       ============================================================ */

    'cur':            { ar: 'دج', en: 'DZD' },
    'app.title':      { ar: 'ماسح الأسعار — ', en: 'Price Scanner — ' },
    'nav.home':       { ar: 'الرئيسية', en: 'Home' },
    'nav.search':     { ar: 'بحث', en: 'Search' },
    'nav.scan':       { ar: 'مسح', en: 'Scan' },
    'nav.list':       { ar: 'قائمتي', en: 'My list' },
    'nav.aria':       { ar: 'التنقل', en: 'Navigation' },
    'common.close':   { ar: 'إغلاق', en: 'Close' },
    'common.cancel':  { ar: 'إلغاء', en: 'Cancel' },
    'common.send':    { ar: 'إرسال', en: 'Send' },
    'common.search':  { ar: 'بحث', en: 'Search' },
    'common.loading': { ar: 'جاري تحميل الأسعار…', en: 'Loading prices…' },
    'common.loadfail':{ ar: 'تعذّر تحميل الأسعار.<br>تحقق من الإنترنت ثم <a href="" onclick="location.reload();return false">أعد المحاولة</a>', en: 'Could not load prices.<br>Check your internet then <a href="" onclick="location.reload();return false">try again</a>' },
    'common.perkg':   { ar: ' / كغ', en: ' / kg' },
    'common.perpiece':{ ar: ' / قطعة', en: ' / piece' },
    'unit.kg':        { ar: 'كغ', en: 'kg' },
    'unit.piece':     { ar: 'قطعة', en: 'piece' },
    'store.name':     { ar: '', en: 'Rahma Markets' },
    'common.noprice': { ar: 'منتجات', en: 'Products' },


    /* ============================================================
       2) حالة الاتصال
       ============================================================ */

    'net.on':         { ar: 'متصل', en: 'Online' },
    'net.off':        { ar: 'بدون إنترنت', en: 'Offline' },
    'net.updated':    { ar: '· آخر تحديث ', en: '· Updated ' },
    'net.lastconn':   { ar: '· آخر اتصال ', en: '· Last online ' },
    'ago.never':      { ar: 'لم يتم بعد', en: 'not yet' },
    'ago.now':        { ar: 'الآن', en: 'now' },
    'ago.min':        { ar: 'قبل {0} د', en: '{0} min ago' },
    'ago.hour':       { ar: 'قبل {0} سا', en: '{0} h ago' },
    'ago.day':        { ar: 'قبل {0} يوم', en: '{0} d ago' },


    /* ============================================================
       3) الصفحة الرئيسية
       ============================================================ */

    'home.scan.title':{ ar: 'مسح الباركود', en: 'Scan barcode' },
    'home.scan.sub':  { ar: 'وجّه الكاميرا نحو المنتج ويظهر سعره فوراً', en: 'Point the camera at a product to see its price instantly' },
    'home.scan.go':   { ar: 'ابدأ المسح', en: 'Start scanning' },
    'home.find':      { ar: 'أو ابحث عن منتج ', en: 'Or find a product ' },
    'home.q.ph':      { ar: 'ابحث عن منتج بالاسم...', en: 'Search a product by name...' },
    'home.code.ph':   { ar: 'أو اكتب رقم الباركود', en: 'Or type the barcode' },
    'home.count':     { ar: 'أكثر من {0} منتج في القاعدة', en: 'Over {0} products in the database' },
    'home.notice':    { ar: 'الأسعار إرشادية، والصندوق هو المرجع.', en: 'Prices are indicative; the checkout price is final.' },
    'home.updated':   { ar: 'آخر تحديث للأسعار: {0} · ', en: 'Prices last updated: {0} · ' },
    'home.dev':       { ar: 'تطوير: ', en: 'Developed by: ' },
    'home.offers':    { ar: 'عروض خاصة', en: 'Special offers' },
    'home.all':       { ar: 'الكل', en: 'All' },
    'home.showall':   { ar: 'عرض الكل ({0})', en: 'Show all ({0})' },
    'home.aria.q':    { ar: 'بحث', en: 'Search' },


    /* ============================================================
       4) ورقة المنتج
       ============================================================ */

    'prod.nobarcode': { ar: 'بدون باركود (بحث بالاسم)', en: 'No barcode (found by name)' },
    'prod.offerprice':{ ar: 'سعر العرض', en: 'Offer price' },
    'prod.kgprice':   { ar: 'سعر الكيلو', en: 'Price per kg' },
    'prod.pieceprice':{ ar: 'سعر القطعة', en: 'Price per piece' },
    'prod.price':     { ar: 'السعر', en: 'Price' },
    'prod.oos':       { ar: 'غير متوفر حالياً في المحل', en: 'Currently out of stock in store' },
    'prod.oos.mini':  { ar: 'غير متوفر', en: 'Out of stock' },
    'prod.dec':       { ar: 'أنقص', en: 'Decrease' },
    'prod.inc':       { ar: 'زِد', en: 'Increase' },
    'prod.qty':       { ar: 'الكمية', en: 'Quantity' },
    'prod.weight':    { ar: 'الوزن بالكيلوغرام', en: 'Weight in kilograms' },
    'prod.add':       { ar: 'أضف للقائمة', en: 'Add to list' },
    'prod.kghelp':    { ar: 'الكمية بالكيلوغرام (كغ): 0.25 = ربع كيلو · 0.5 = نصف كيلو', en: 'Quantity in kilograms: 0.25 = quarter kilo · 0.5 = half a kilo' },
    'prod.total':     { ar: 'المجموع', en: 'Total' },
    'prod.inlist':    { ar: 'موجود في قائمتك بكمية {0}', en: 'Already in your list: {0}' },
    'prod.continue':  { ar: 'متابعة المسح', en: 'Keep scanning' },
    'prod.added':     { ar: 'تمت الإضافة · المجموع {0} {1}', en: 'Added · Total {0} {1}' },


    /* ============================================================
       5) منتج غير موجود (باركود مجهول)
       ============================================================ */

    'nf.title':       { ar: 'هذا المنتج غير متوفر في قائمتنا حالياً', en: 'This product is not in our list yet' },
    'nf.text':        { ar: 'أبلغنا إدارة المحل بهذا الباركود. اسأل عامل المحل أو ابحث بالاسم.', en: 'We have told the store about this barcode. Ask a staff member or search by name.' },
    'nf.byname':      { ar: 'بحث بالاسم', en: 'Search by name' },
    'nf.whatsapp':    { ar: 'اسأل المحل على واتساب', en: 'Ask the store on WhatsApp' },


    /* ============================================================
       6) الماسح والكاميرا
       ============================================================ */

    'scan.hint':      { ar: 'ضع الباركود داخل الإطار', en: 'Place the barcode inside the frame' },
    'scan.inlist':    { ar: 'في القائمة: {0} · {1} {2}', en: 'In list: {0} · {1} {2}' },
    'scan.manual.ph': { ar: 'أو اكتب أرقام الباركود', en: 'Or type the barcode digits' },
    'scan.aria.code': { ar: 'رقم الباركود', en: 'Barcode number' },
    'scan.aria.close':{ ar: 'إغلاق', en: 'Close' },
    'scan.aria.torch':{ ar: 'الفلاش', en: 'Flashlight' },
    'scan.aria.view': { ar: 'مسح الباركود', en: 'Barcode scanning' },
    'scan.err.denied':{ ar: 'لم يُسمح بالكاميرا.<br>اسمح للموقع باستعمال الكاميرا من إعدادات المتصفح، ثم أعد المحاولة.', en: 'Camera permission denied.<br>Allow camera access for this site in your browser settings, then try again.' },
    'scan.err.nocam': { ar: 'لم نجد كاميرا في هذا الجهاز.<br>يمكنك كتابة أرقام الباركود في الأسفل.', en: 'No camera found on this device.<br>You can type the barcode digits below.' },
    'scan.err.nomedia':{ ar: 'المتصفح لا يسمح بالكاميرا هنا (يلزم رابط آمن https).<br>اكتب أرقام الباركود في الأسفل.', en: 'The browser does not allow the camera here (a secure https link is needed).<br>Type the barcode digits below.' },
    'scan.err.other': { ar: 'تعذّر تشغيل الكاميرا.<br>أغلق التطبيقات الأخرى التي تستعملها وأعد المحاولة.', en: 'Could not start the camera.<br>Close other apps that use it and try again.' },
    'scan.retry':     { ar: 'إعادة المحاولة', en: 'Try again' },


    /* ============================================================
       7) البحث
       ============================================================ */

    'search.ph':      { ar: 'اكتب اسم المنتج...', en: 'Type the product name...' },
    'search.hint':    { ar: 'اكتب اسم المنتج أو جزءاً منه.', en: 'Type the product name or part of it.' },
    'search.max':     { ar: 'أول 60 نتيجة — دقّق البحث لنتيجة أحسن', en: 'First 60 results — refine your search' },
    'search.n':       { ar: '{0} نتيجة', en: '{0} results' },
    'search.none':    { ar: 'لا توجد نتائج', en: 'No results' },


    /* ============================================================
       8) قائمة المشتريات
       ============================================================ */

    'list.empty':     { ar: 'قائمتك فارغة', en: 'Your list is empty' },
    'list.emptyhint': { ar: 'امسح منتجاً أو ابحث عنه وأضفه لتعرف المجموع قبل الصندوق.', en: 'Scan or search a product and add it to know the total before checkout.' },
    'list.startscan': { ar: 'ابدأ المسح', en: 'Start scanning' },
    'list.perunit':   { ar: '{0} {1} للوحدة', en: '{0} {1} each' },
    'list.del':       { ar: 'حذف', en: 'Delete' },
    'list.total':     { ar: 'المجموع ({0} منتج)', en: 'Total ({0} items)' },
    'list.budget':    { ar: 'ميزانيتي:', en: 'My budget:' },
    'list.budget.ph': { ar: 'اختياري', en: 'optional' },
    'list.over':      { ar: 'تجاوزت ميزانيتك بـ {0} {1}', en: 'Over your budget by {0} {1}' },
    'list.left':      { ar: 'المتبقي من ميزانيتك: {0} {1}', en: 'Left in your budget: {0} {1}' },
    'list.share':     { ar: 'مشاركة', en: 'Share' },
    'list.copy':      { ar: 'نسخ', en: 'Copy' },
    'list.print':     { ar: 'طباعة', en: 'Print' },
    'list.clear':     { ar: 'مسح القائمة', en: 'Clear list' },
    'list.sure':      { ar: 'اضغط مرة أخرى للتأكيد', en: 'Tap again to confirm' },
    'list.copied':    { ar: 'تم نسخ القائمة', en: 'List copied' },
    'list.copyfail':  { ar: 'تعذّر النسخ', en: 'Could not copy' },
    'list.popup':     { ar: 'اسمح بالنوافذ المنبثقة للطباعة', en: 'Allow pop-ups to print' },
    'list.fab':       { ar: 'قائمة مشترياتي', en: 'My shopping list' },
    'list.text.title':{ ar: ' — قائمة مشترياتي', en: ' — my shopping list' },
    'list.text.total':{ ar: 'المجموع: ', en: 'Total: ' },
    'list.text.note': { ar: '(الأسعار إرشادية، والصندوق هو المرجع)', en: '(Prices are indicative; the checkout price is final)' },
    'print.title':    { ar: 'قائمة المشتريات', en: 'Shopping list' },
    'print.product':  { ar: 'المنتج', en: 'Product' },
    'print.qty':      { ar: 'الكمية', en: 'Qty' },
    'print.price':    { ar: 'السعر', en: 'Price' },
    'print.total':    { ar: 'المجموع', en: 'Total' },


    /* ============================================================
       9) الشكاوى
       ============================================================ */

    'cmp.title':      { ar: 'شكوى عن السوق', en: 'Complaint about the store' },
    'cmp.open':       { ar: 'تقديم شكوى عن السوق', en: 'Complaint about the store' },
    'cmp.intro':      { ar: 'اكتب شكواك ورقم هاتفك وسنتصل بك.', en: 'Write your complaint and phone number and we will call you.' },
    'cmp.name':       { ar: 'الاسم (اختياري)', en: 'Name (optional)' },
    'cmp.phone':      { ar: 'رقم الهاتف *', en: 'Phone number *' },
    'cmp.msg':        { ar: 'الشكوى *', en: 'Complaint *' },
    'cmp.sent':       { ar: 'تم إرسال شكواك، سنتصل بك قريباً', en: 'Your complaint was sent; we will call you soon' },
    'cmp.queued':     { ar: 'لا يوجد إنترنت. ستُرسل شكواك تلقائياً عند عودة الاتصال', en: 'No internet. Your complaint will be sent automatically when you are back online' },
    'cmp.failed':     { ar: 'تعذّر الإرسال', en: 'Could not send' },
    'cmp.err.phone':  { ar: 'اكتب رقم هاتف صحيحاً (أرقام فقط).', en: 'Enter a valid phone number (digits only).' },
    'cmp.err.msg':    { ar: 'اكتب شكواك.', en: 'Write your complaint.' },
    'cmp.err.wait':   { ar: 'انتظر قليلاً قبل إرسال شكوى أخرى.', en: 'Please wait a moment before sending another complaint.' },
    'cmp.err.many':   { ar: 'أرسلت عدة شكاوى مؤخراً. حاول لاحقاً.', en: 'You sent several complaints recently. Try again later.' },
    'cmp.err.bad':    { ar: 'تعذّر الإرسال. تأكد من الرقم والنص.', en: 'Could not send. Check the number and text.' },


    /* ============================================================
       10) العروض والمنتجات السائبة
       ============================================================ */

    'promo.welcome':  { ar: 'مرحباً بكم في {0}', en: 'Welcome to {0}' },
    'promo.default':  { ar: 'امسح الباركود واعرف السعر قبل الصندوق', en: 'Scan the barcode and know the price before checkout' },
    'promo.aria':     { ar: 'عروض', en: 'Offers' },
    'promo.prev':     { ar: 'السابق', en: 'Previous' },
    'promo.next':     { ar: 'التالي', en: 'Next' },
    'promo.slide':    { ar: 'شريحة {0}', en: 'Slide {0}' },


    /* ============================================================
       11) الوضع الداكن واللغة وتثبيت التطبيق
       ============================================================ */

    'theme.toggle':   { ar: 'الوضع الداكن / الفاتح', en: 'Dark / light mode' },
    'lang.switch':    { ar: 'EN', en: 'عربي' },
    'lang.switch.aria':{ ar: 'Switch to English', en: 'التبديل إلى العربية' },
    'inst.title':     { ar: 'ثبّت التطبيق على هاتفك', en: 'Install the app on your phone' },
    'inst.text':      { ar: 'ادخل إليه بنقرة واحدة من الشاشة الرئيسية، ويعمل حتى بدون إنترنت.', en: 'Open it with one tap from your home screen; it even works offline.' },
    'inst.btn':       { ar: 'تثبيت', en: 'Install' },
    'inst.ios':       { ar: 'اضغط زر المشاركة ثم «أضف إلى الشاشة الرئيسية».', en: 'Tap the Share button, then “Add to Home Screen”.' },
    'inst.later':     { ar: 'إغلاق', en: 'Dismiss' }

  };


  /* ---------------- الآلية (لا تحتاج تعديلاً) ---------------- */

  var lang = 'ar';
  try {
    var saved = localStorage.getItem('sm_lang');
    if (saved && LANGS.indexOf(saved) !== -1) lang = saved;
  } catch (e) { /* لا شيء */ }
  if (window.SM_LANG_LOCK) lang = window.SM_LANG_LOCK;   // صفحتا العامل والأدمن: عربي فقط حالياً

  function t(key) {
    var e = T[key], s = e ? (e[lang] != null ? e[lang] : e.ar) : key;
    for (var i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(arguments[i]);
    return s;
  }
  SM.t = t;
  SM.storeName = function () { return t('store.name') || (SM.util && SM.util.cfg().STORE_NAME) || ''; };
  SM.lang = lang;
  SM.cur = function () { return lang === 'ar' ? ((SM.util && SM.util.cfg().CURRENCY) || t('cur')) : t('cur'); };
  SM.setLang = function (l) {
    try { localStorage.setItem('sm_lang', l); } catch (e) { /* لا شيء */ }
    location.reload();
  };
  SM.toggleLang = function () { SM.setLang(lang === 'ar' ? 'en' : 'ar'); };

  // يطبّق النصوص الثابتة في HTML:  data-i18n (نص) · data-i18n-html · data-i18n-ph · data-i18n-aria · data-i18n-title
  SM.applyI18n = function (root) {
    root = root || document;
    var map = { 'data-i18n': 'textContent', 'data-i18n-html': 'innerHTML' };
    Object.keys(map).forEach(function (a) { Array.prototype.forEach.call(root.querySelectorAll('[' + a + ']'), function (el) { el[map[a]] = t(el.getAttribute(a)); }); });
    [['data-i18n-ph', 'placeholder'], ['data-i18n-aria', 'aria-label'], ['data-i18n-title', 'title']].forEach(function (p) {
      Array.prototype.forEach.call(root.querySelectorAll('[' + p[0] + ']'), function (el) { el.setAttribute(p[1], t(el.getAttribute(p[0]))); });
    });
  };

  var de = document.documentElement;
  de.lang = lang; de.dir = DIR[lang];

  // الوضع الداكن: المحفوظ، وإلا حسب النظام (قبل الرسم لتفادي الوميض)
  var theme = null;
  try { theme = localStorage.getItem('sm_theme'); } catch (e) { /* لا شيء */ }
  if (window.SM_LANG_LOCK) theme = 'light';
  else if (theme !== 'dark' && theme !== 'light') theme = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  de.setAttribute('data-theme', theme);
  SM.toggleTheme = function () {
    theme = de.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    de.setAttribute('data-theme', theme);
    try { localStorage.setItem('sm_theme', theme); } catch (e) { /* لا شيء */ }
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = theme === 'dark' ? '#0e1511' : '#0B6B3A';
  };
})();
