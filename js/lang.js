/* lang.js — كل نصوص واجهة الزبون (عربي + إنجليزي) في ملف واحد.
 *
 * كيف تعدّل نصاً؟
 *   ابحث عن النص بالعربي (Ctrl+F) ثم غيّر الجزء بعد  ar:  أو  en:  فقط (بين علامتي ' ').
 *   {0} و {1} أماكن يضع فيها التطبيق أرقاماً أو أسماء — اتركها كما هي.
 *   كل قسم محاط بسطر فارغ فوقه وتحته ليسهل إيجاده.
 * اللغات الآن: العربية (ar) · الفرنسية (fr) · الإنجليزية (en). لإضافة لغة: أضف مفتاحها لكل سطر وأضفها في LANGS و DIR.
 * هذا الملف عام لكل الأسواق: اسم السوق وشعاره وألوانه في config.js و css/app.css (ابحث عن ✦✦✦).
 */
(function () {
  'use strict';
  var SM = window.SM = window.SM || {};
  var LANGS = ['ar', 'fr', 'en'];
  var DIR = { ar: 'rtl', fr: 'ltr', en: 'ltr' };

  var T = {

    /* ============================================================
       1) عام — العملة والتنقل والأزرار المشتركة
       ============================================================ */

    'cur':            { ar: 'دج', en: 'DZD', fr: 'DA' },
    'nav.home':       { ar: 'الرئيسية', en: 'Home', fr: 'Accueil' },
    'nav.search':     { ar: 'بحث', en: 'Search', fr: 'Recherche' },
    'nav.scan':       { ar: 'مسح', en: 'Scan', fr: 'Scanner' },
    'nav.list':       { ar: 'قائمتي', en: 'My list', fr: 'Ma liste' },
    'nav.aria':       { ar: 'التنقل', en: 'Navigation', fr: 'Navigation' },
    'common.close':   { ar: 'إغلاق', en: 'Close', fr: 'Fermer' },
    'common.cancel':  { ar: 'إلغاء', en: 'Cancel', fr: 'Annuler' },
    'common.send':    { ar: 'إرسال', en: 'Send', fr: 'Envoyer' },
    'common.search':  { ar: 'بحث', en: 'Search', fr: 'Rechercher' },
    'common.loading': { ar: 'جاري تحميل الأسعار…', en: 'Loading prices…', fr: 'Chargement des prix…' },
    'common.loadfail':{ ar: 'تعذّر تحميل الأسعار.<br>تحقق من الإنترنت ثم <a href="" onclick="location.reload();return false">أعد المحاولة</a>', en: 'Could not load prices.<br>Check your internet then <a href="" onclick="location.reload();return false">try again</a>', fr: 'Impossible de charger les prix.<br>Vérifiez votre connexion puis <a href="" onclick="location.reload();return false">réessayez</a>' },
    'common.perkg':   { ar: ' / كغ', en: ' / kg', fr: ' / kg' },
    'common.perpiece':{ ar: ' / قطعة', en: ' / piece', fr: ' / pièce' },
    'unit.kg':        { ar: 'كغ', en: 'kg', fr: 'kg' },
    'unit.piece':     { ar: 'قطعة', en: 'piece', fr: 'pièce' },
    'common.noprice': { ar: 'منتجات', en: 'Products', fr: 'Produits' },


    /* ============================================================
       2) حالة الاتصال
       ============================================================ */

    'net.on':         { ar: 'متصل', en: 'Online', fr: 'En ligne' },
    'net.off':        { ar: 'بدون إنترنت', en: 'Offline', fr: 'Hors ligne' },
    'net.updated':    { ar: '· آخر تحديث ', en: '· Updated ', fr: '· Mis à jour ' },
    'net.lastconn':   { ar: '· آخر اتصال ', en: '· Last online ', fr: '· Dernière connexion ' },
    'ago.never':      { ar: 'لم يتم بعد', en: 'not yet', fr: 'jamais' },
    'ago.now':        { ar: 'الآن', en: 'now', fr: 'à l\'instant' },
    'ago.min':        { ar: 'قبل {0} د', en: '{0} min ago', fr: 'il y a {0} min' },
    'ago.hour':       { ar: 'قبل {0} سا', en: '{0} h ago', fr: 'il y a {0} h' },
    'ago.day':        { ar: 'قبل {0} يوم', en: '{0} d ago', fr: 'il y a {0} j' },


    /* ============================================================
       3) الصفحة الرئيسية
       ============================================================ */

    'home.scan.title':{ ar: 'مسح الباركود', en: 'Scan barcode', fr: 'Scanner le code-barres' },
    'home.scan.sub':  { ar: 'وجّه الكاميرا نحو المنتج ويظهر سعره فوراً', en: 'Point the camera at a product to see its price instantly', fr: 'Pointez la caméra vers le produit pour voir son prix tout de suite' },
    'home.scan.go':   { ar: 'ابدأ المسح', en: 'Start scanning', fr: 'Commencer le scan' },
    'home.find':      { ar: 'أو ابحث عن منتج ', en: 'Or find a product ', fr: 'Ou cherchez un produit ' },
    'home.q.ph':      { ar: 'ابحث عن منتج بالاسم...', en: 'Search a product by name...', fr: 'Chercher un produit par nom...' },
    'home.code.ph':   { ar: 'أو اكتب رقم الباركود', en: 'Or type the barcode', fr: 'Ou saisissez le code-barres' },
    'home.count':     { ar: 'أكثر من {0} منتج في القاعدة', en: 'Over {0} products in the database', fr: 'Plus de {0} produits dans la base' },
    'home.notice':    { ar: 'الأسعار إرشادية، والصندوق هو المرجع.', en: 'Prices are indicative; the checkout price is final.', fr: 'Les prix sont indicatifs ; le prix en caisse fait foi.' },
    'home.updated':   { ar: 'آخر تحديث للأسعار: {0} · ', en: 'Prices last updated: {0} · ', fr: 'Dernière mise à jour des prix : {0} · ' },
    'home.dev':       { ar: 'تطوير: ', en: 'Developed by: ', fr: 'Développé par : ' },
    'home.offers':    { ar: 'عروض خاصة', en: 'Special offers', fr: 'Offres spéciales' },
    'home.all':       { ar: 'الكل', en: 'All', fr: 'Tout' },
    'home.showall':   { ar: 'عرض الكل ({0})', en: 'Show all ({0})', fr: 'Voir tout ({0})' },
    'home.aria.q':    { ar: 'بحث', en: 'Search', fr: 'Recherche' },


    /* ============================================================
       4) ورقة المنتج
       ============================================================ */

    'prod.nobarcode': { ar: 'بدون باركود (بحث بالاسم)', en: 'No barcode (found by name)', fr: 'Sans code-barres (trouvé par nom)' },
    'prod.offerprice':{ ar: 'سعر العرض', en: 'Offer price', fr: 'Prix promo' },
    'prod.kgprice':   { ar: 'سعر الكيلو', en: 'Price per kg', fr: 'Prix au kilo' },
    'prod.pieceprice':{ ar: 'سعر القطعة', en: 'Price per piece', fr: 'Prix à la pièce' },
    'prod.price':     { ar: 'السعر', en: 'Price', fr: 'Prix' },
    'prod.oos':       { ar: 'غير متوفر حالياً في المحل', en: 'Currently out of stock in store', fr: 'Actuellement en rupture en magasin' },
    'prod.oos.mini':  { ar: 'غير متوفر', en: 'Out of stock', fr: 'Rupture' },
    'prod.dec':       { ar: 'أنقص', en: 'Decrease', fr: 'Diminuer' },
    'prod.inc':       { ar: 'زِد', en: 'Increase', fr: 'Augmenter' },
    'prod.qty':       { ar: 'الكمية', en: 'Quantity', fr: 'Quantité' },
    'prod.weight':    { ar: 'الوزن بالكيلوغرام', en: 'Weight in kilograms', fr: 'Poids en kilogrammes' },
    'prod.add':       { ar: 'أضف للقائمة', en: 'Add to list', fr: 'Ajouter à la liste' },
    'prod.kghelp':    { ar: 'الكمية بالكيلوغرام (كغ): 0.25 = ربع كيلو · 0.5 = نصف كيلو', en: 'Quantity in kilograms: 0.25 = quarter kilo · 0.5 = half a kilo', fr: 'Quantité en kilogrammes : 0,25 = un quart de kilo · 0,5 = un demi-kilo' },
    'prod.total':     { ar: 'المجموع', en: 'Total', fr: 'Total' },
    'prod.inlist':    { ar: 'موجود في قائمتك بكمية {0}', en: 'Already in your list: {0}', fr: 'Déjà dans votre liste : {0}' },
    'prod.continue':  { ar: 'متابعة المسح', en: 'Keep scanning', fr: 'Continuer le scan' },
    'prod.added':     { ar: 'تمت الإضافة · المجموع {0} {1}', en: 'Added · Total {0} {1}', fr: 'Ajouté · Total {0} {1}' },


    /* ============================================================
       5) منتج غير موجود (باركود مجهول)
       ============================================================ */

    'nf.title':       { ar: 'هذا المنتج غير متوفر في قائمتنا حالياً', en: 'This product is not in our list yet', fr: 'Ce produit n\'est pas encore dans notre liste' },
    'nf.text':        { ar: 'أبلغنا إدارة المحل بهذا الباركود. اسأل عامل المحل أو ابحث بالاسم.', en: 'We have told the store about this barcode. Ask a staff member or search by name.', fr: 'Nous avons signalé ce code-barres au magasin. Demandez à un employé ou cherchez par nom.' },
    'nf.byname':      { ar: 'بحث بالاسم', en: 'Search by name', fr: 'Chercher par nom' },
    'nf.whatsapp':    { ar: 'اسأل المحل على واتساب', en: 'Ask the store on WhatsApp', fr: 'Demander au magasin sur WhatsApp' },


    /* ============================================================
       6) الماسح والكاميرا
       ============================================================ */

    'scan.hint':      { ar: 'ضع الباركود داخل الإطار', en: 'Place the barcode inside the frame', fr: 'Placez le code-barres dans le cadre' },
    'scan.inlist':    { ar: 'في القائمة: {0} · {1} {2}', en: 'In list: {0} · {1} {2}', fr: 'Dans la liste : {0} · {1} {2}' },
    'scan.manual.ph': { ar: 'أو اكتب أرقام الباركود', en: 'Or type the barcode digits', fr: 'Ou saisissez les chiffres du code-barres' },
    'scan.aria.code': { ar: 'رقم الباركود', en: 'Barcode number', fr: 'Numéro du code-barres' },
    'scan.aria.close':{ ar: 'إغلاق', en: 'Close', fr: 'Fermer' },
    'scan.aria.torch':{ ar: 'الفلاش', en: 'Flashlight', fr: 'Lampe torche' },
    'scan.aria.view': { ar: 'مسح الباركود', en: 'Barcode scanning', fr: 'Scan du code-barres' },
    'scan.err.denied':{ ar: 'لم يُسمح بالكاميرا.<br>اسمح للموقع باستعمال الكاميرا من إعدادات المتصفح، ثم أعد المحاولة.', en: 'Camera permission denied.<br>Allow camera access for this site in your browser settings, then try again.', fr: 'Accès à la caméra refusé.<br>Autorisez la caméra pour ce site dans les réglages du navigateur, puis réessayez.' },
    'scan.err.nocam': { ar: 'لم نجد كاميرا في هذا الجهاز.<br>يمكنك كتابة أرقام الباركود في الأسفل.', en: 'No camera found on this device.<br>You can type the barcode digits below.', fr: 'Aucune caméra détectée sur cet appareil.<br>Vous pouvez saisir les chiffres du code-barres ci-dessous.' },
    'scan.err.nomedia':{ ar: 'المتصفح لا يسمح بالكاميرا هنا (يلزم رابط آمن https).<br>اكتب أرقام الباركود في الأسفل.', en: 'The browser does not allow the camera here (a secure https link is needed).<br>Type the barcode digits below.', fr: 'Le navigateur n\'autorise pas la caméra ici (un lien sécurisé https est nécessaire).<br>Saisissez les chiffres du code-barres ci-dessous.' },
    'scan.err.other': { ar: 'تعذّر تشغيل الكاميرا.<br>أغلق التطبيقات الأخرى التي تستعملها وأعد المحاولة.', en: 'Could not start the camera.<br>Close other apps that use it and try again.', fr: 'Impossible de démarrer la caméra.<br>Fermez les autres applications qui l\'utilisent et réessayez.' },
    'scan.retry':     { ar: 'إعادة المحاولة', en: 'Try again', fr: 'Réessayer' },


    /* ============================================================
       7) البحث
       ============================================================ */

    'search.ph':      { ar: 'اكتب اسم المنتج...', en: 'Type the product name...', fr: 'Saisissez le nom du produit...' },
    'search.hint':    { ar: 'اكتب اسم المنتج أو جزءاً منه.', en: 'Type the product name or part of it.', fr: 'Saisissez le nom du produit ou une partie du nom.' },
    'search.max':     { ar: 'أول 60 نتيجة — دقّق البحث لنتيجة أحسن', en: 'First 60 results — refine your search', fr: '60 premiers résultats — précisez votre recherche' },
    'search.n':       { ar: '{0} نتيجة', en: '{0} results', fr: '{0} résultats' },
    'search.none':    { ar: 'لا توجد نتائج', en: 'No results', fr: 'Aucun résultat' },


    /* ============================================================
       8) قائمة المشتريات
       ============================================================ */

    'list.empty':     { ar: 'قائمتك فارغة', en: 'Your list is empty', fr: 'Votre liste est vide' },
    'list.emptyhint': { ar: 'امسح منتجاً أو ابحث عنه وأضفه لتعرف المجموع قبل الصندوق.', en: 'Scan or search a product and add it to know the total before checkout.', fr: 'Scannez ou cherchez un produit et ajoutez-le pour connaître le total avant la caisse.' },
    'list.startscan': { ar: 'ابدأ المسح', en: 'Start scanning', fr: 'Commencer le scan' },
    'list.perunit':   { ar: '{0} {1} للوحدة', en: '{0} {1} each', fr: '{0} {1} l\'unité' },
    'list.del':       { ar: 'حذف', en: 'Delete', fr: 'Supprimer' },
    'list.total':     { ar: 'المجموع ({0} منتج)', en: 'Total ({0} items)', fr: 'Total ({0} articles)' },
    'list.budget':    { ar: 'ميزانيتي:', en: 'My budget:', fr: 'Mon budget :' },
    'list.budget.ph': { ar: 'اختياري', en: 'optional', fr: 'facultatif' },
    'list.over':      { ar: 'تجاوزت ميزانيتك بـ {0} {1}', en: 'Over your budget by {0} {1}', fr: 'Vous dépassez votre budget de {0} {1}' },
    'list.left':      { ar: 'المتبقي من ميزانيتك: {0} {1}', en: 'Left in your budget: {0} {1}', fr: 'Il reste sur votre budget : {0} {1}' },
    'list.share':     { ar: 'مشاركة', en: 'Share', fr: 'Partager' },
    'list.copy':      { ar: 'نسخ', en: 'Copy', fr: 'Copier' },
    'list.print':     { ar: 'طباعة', en: 'Print', fr: 'Imprimer' },
    'list.clear':     { ar: 'مسح القائمة', en: 'Clear list', fr: 'Vider la liste' },
    'list.sure':      { ar: 'اضغط مرة أخرى للتأكيد', en: 'Tap again to confirm', fr: 'Appuyez encore pour confirmer' },
    'list.copied':    { ar: 'تم نسخ القائمة', en: 'List copied', fr: 'Liste copiée' },
    'list.copyfail':  { ar: 'تعذّر النسخ', en: 'Could not copy', fr: 'Copie impossible' },
    'list.popup':     { ar: 'اسمح بالنوافذ المنبثقة للطباعة', en: 'Allow pop-ups to print', fr: 'Autorisez les fenêtres pop-up pour imprimer' },
    'list.fab':       { ar: 'قائمة مشترياتي', en: 'My shopping list', fr: 'Ma liste de courses' },
    'list.text.title':{ ar: ' — قائمة مشترياتي', en: ' — my shopping list', fr: ' — ma liste de courses' },
    'list.text.total':{ ar: 'المجموع: ', en: 'Total: ', fr: 'Total : ' },
    'list.text.note': { ar: '(الأسعار إرشادية، والصندوق هو المرجع)', en: '(Prices are indicative; the checkout price is final)', fr: '(Prix indicatifs ; le prix en caisse fait foi)' },
    'print.title':    { ar: 'قائمة المشتريات', en: 'Shopping list', fr: 'Liste de courses' },
    'print.product':  { ar: 'المنتج', en: 'Product', fr: 'Produit' },
    'print.qty':      { ar: 'الكمية', en: 'Qty', fr: 'Qté' },
    'print.price':    { ar: 'السعر', en: 'Price', fr: 'Prix' },
    'print.total':    { ar: 'المجموع', en: 'Total', fr: 'Total' },


    /* ============================================================
       9) الشكاوى
       ============================================================ */

    'cmp.title':      { ar: 'شكوى عن السوق', en: 'Complaint about the store', fr: 'Réclamation sur le magasin' },
    'cmp.open':       { ar: 'تقديم شكوى عن السوق', en: 'Complaint about the store', fr: 'Faire une réclamation sur le magasin' },
    'cmp.intro':      { ar: 'اكتب شكواك ورقم هاتفك وسنتصل بك.', en: 'Write your complaint and phone number and we will call you.', fr: 'Écrivez votre réclamation et votre numéro de téléphone, nous vous rappellerons.' },
    'cmp.name':       { ar: 'الاسم (اختياري)', en: 'Name (optional)', fr: 'Nom (facultatif)' },
    'cmp.phone':      { ar: 'رقم الهاتف *', en: 'Phone number *', fr: 'Numéro de téléphone *' },
    'cmp.msg':        { ar: 'الشكوى *', en: 'Complaint *', fr: 'Réclamation *' },
    'cmp.sent':       { ar: 'تم إرسال شكواك، سنتصل بك قريباً', en: 'Your complaint was sent; we will call you soon', fr: 'Votre réclamation a été envoyée, nous vous appellerons bientôt' },
    'cmp.queued':     { ar: 'لا يوجد إنترنت. ستُرسل شكواك تلقائياً عند عودة الاتصال', en: 'No internet. Your complaint will be sent automatically when you are back online', fr: 'Pas de connexion. Votre réclamation sera envoyée automatiquement au retour de la connexion' },
    'cmp.failed':     { ar: 'تعذّر الإرسال', en: 'Could not send', fr: 'Envoi impossible' },
    'cmp.err.phone':  { ar: 'اكتب رقم هاتف صحيحاً (أرقام فقط).', en: 'Enter a valid phone number (digits only).', fr: 'Saisissez un numéro de téléphone valide (chiffres uniquement).' },
    'cmp.err.msg':    { ar: 'اكتب شكواك.', en: 'Write your complaint.', fr: 'Écrivez votre réclamation.' },
    'cmp.err.wait':   { ar: 'انتظر قليلاً قبل إرسال شكوى أخرى.', en: 'Please wait a moment before sending another complaint.', fr: 'Patientez un instant avant d\'envoyer une autre réclamation.' },
    'cmp.err.many':   { ar: 'أرسلت عدة شكاوى مؤخراً. حاول لاحقاً.', en: 'You sent several complaints recently. Try again later.', fr: 'Vous avez envoyé plusieurs réclamations récemment. Réessayez plus tard.' },
    'cmp.err.bad':    { ar: 'تعذّر الإرسال. تأكد من الرقم والنص.', en: 'Could not send. Check the number and text.', fr: 'Envoi impossible. Vérifiez le numéro et le texte.' },


    /* ============================================================
       10) العروض والمنتجات السائبة
       ============================================================ */

    'promo.welcome':  { ar: 'مرحباً بكم في {0}', en: 'Welcome to {0}', fr: 'Bienvenue chez {0}' },
    'promo.default':  { ar: 'امسح الباركود واعرف السعر قبل الصندوق', en: 'Scan the barcode and know the price before checkout', fr: 'Scannez le code-barres et connaissez le prix avant la caisse' },
    'promo.aria':     { ar: 'عروض', en: 'Offers', fr: 'Offres' },
    'promo.prev':     { ar: 'السابق', en: 'Previous', fr: 'Précédent' },
    'promo.next':     { ar: 'التالي', en: 'Next', fr: 'Suivant' },
    'promo.slide':    { ar: 'شريحة {0}', en: 'Slide {0}', fr: 'Diapositive {0}' },


    /* ============================================================
       11) الوضع الداكن واللغة وتثبيت التطبيق
       ============================================================ */

    'theme.toggle':   { ar: 'الوضع الداكن / الفاتح', en: 'Dark / light mode', fr: 'Mode sombre / clair' },
    'lang.switch':    { ar: 'FR', fr: 'EN', en: 'عربي' },
    'lang.switch.aria':{ ar: 'Passer au français', fr: 'Switch to English', en: 'التبديل إلى العربية' },
    'inst.title':     { ar: 'ثبّت التطبيق على هاتفك', en: 'Install the app on your phone', fr: 'Installez l\'application sur votre téléphone' },
    'inst.text':      { ar: 'ادخل إليه بنقرة واحدة من الشاشة الرئيسية، ويعمل حتى بدون إنترنت.', en: 'Open it with one tap from your home screen; it even works offline.', fr: 'Ouvrez-la d\'un seul geste depuis l\'écran d\'accueil ; elle fonctionne même sans internet.' },
    'inst.btn':       { ar: 'تثبيت', en: 'Install', fr: 'Installer' },
    'inst.ios':       { ar: 'اضغط زر المشاركة ثم «أضف إلى الشاشة الرئيسية».', en: 'Tap the Share button, then “Add to Home Screen”.', fr: 'Appuyez sur le bouton Partager puis « Sur l\'écran d\'accueil ».' },
    'inst.later':     { ar: 'إغلاق', en: 'Dismiss', fr: 'Fermer' }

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
  // اسم السوق حسب اللغة: العربية ← STORE_NAME، والفرنسية/الإنجليزية ← STORE_NAME_LATIN (من config.js)
  SM.storeName = function () { var c = (SM.util && SM.util.cfg()) || {}; return (lang === 'ar' ? c.STORE_NAME : (c.STORE_NAME_LATIN || c.STORE_NAME)) || ''; };
  SM.lang = lang;
  SM.cur = function () { return lang === 'ar' ? ((SM.util && SM.util.cfg().CURRENCY) || t('cur')) : t('cur'); };
  SM.setLang = function (l) {
    try { localStorage.setItem('sm_lang', l); } catch (e) { /* لا شيء */ }
    location.reload();
  };
  SM.toggleLang = function () { SM.setLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]); };   // عربي ← فرنسي ← إنجليزي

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
    var m = document.querySelector('meta[name="theme-color"]'); if (m) { if (!m.getAttribute('data-light')) m.setAttribute('data-light', m.content); m.content = theme === 'dark' ? '#0e1511' : m.getAttribute('data-light'); }
  };
})();
