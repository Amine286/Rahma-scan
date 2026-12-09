/* config.js — الإعدادات. كل ما يخص سوقاً بعينه مُحاط بعلامة ✦✦✦ (ابحث عنها بـ Ctrl+F في كل الملفات). */
window.SM_CONFIG = {

  /* ✦✦✦ خاص بالسوق: غيّر هذه القيم لكل سوق جديد ✦✦✦ */
  APP_NAME: 'Rahma-scan',                 // اسم التطبيق (عنوان الصفحة)
  STORE_NAME: 'أسواق رحمة',                // اسم السوق بالعربية
  STORE_NAME_LATIN: 'Rahma Markets',      // اسم السوق بالحروف اللاتينية (يظهر في الفرنسية والإنجليزية)
  CURRENCY: 'دج',                         // العملة في الواجهة العربية
  WHATSAPP: '',                           // اختياري: رقم المحل لزر «اسأل المحل» بصيغة دولية 213XXXXXXXXX
  // من Supabase: Project Settings ← API (مشروع Supabase خاص بكل سوق)
  SUPABASE_URL: 'https://rpuycrmyaihzbprpymbf.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_JItfaykYnVc2LuNutSm33A_HMAjKKfD',   // المفتاح العام anon public (ليس service_role أبداً!)
  /* ✦✦✦ نهاية الخاص بالسوق ✦✦✦ */

  PROMO_SECONDS: 5,                       // مدة بقاء كل بانر (ثوانٍ)

  /* ✦✦✦ خاص بالمطوّر (Titan Works): يظهر أسفل صفحة الزبائن؛ اتركه أو غيّره حسب اتفاقك مع السوق ✦✦✦ */
  DEV_NAME: 'Titan Works',
  DEV_PHONE: '0780627173',
  /* ✦✦✦ نهاية خاص بالمطوّر ✦✦✦ */
};
