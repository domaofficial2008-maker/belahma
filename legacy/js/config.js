/* =====================================================================
   Belahma | بلحمة — الإعدادات
   المكان الوحيد اللي بيتغير فيه الربط بقاعدة البيانات.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.config = {
  supabaseUrl: 'https://rkjfxxgvvhlsvpmccyxl.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJramZ4eGd2dmhsc3ZwbWNjeXhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNTg1MTAsImV4cCI6MjExMjkzNDUxMH0.xldfyycJA6nTlSdDO5P_U1anrf7MMoXVpNYaxe5IN0Q',
  pollMs: 4000,          // كل قد إيه الشاشات بتسأل على تحديثات
  defaultLang: 'ar',     // العربية أساسي
  timezone: 'Africa/Cairo',  // توقيت المطعم (بيتقرأ من الإعدادات لو موجود)
  currency: 'ج.م',
  storageBucket: 'belahma',   // صور الأصناف في Supabase Storage
  brand: { ar: 'بلحمة', en: 'Belahma', taglineAr: 'من عالم الفحم', taglineEn: 'From the World of Charcoal' }
};
