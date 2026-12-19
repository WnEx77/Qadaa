# قعدة ☕

موقع ألعاب أسئلة وتحديات للجمعات: الشاشة على التلفزيون، والجوالات هي الجرس.

## التشغيل على جهازك

```bash
npm install
npm run dev
```

بعدها افتح http://localhost:3000

## الإعدادات

انسخ `.env.example` إلى `.env.local` وحط رابط صفحتك في Buy Me a Coffee:

```
NEXT_PUBLIC_SUPPORT_URL=https://buymeacoffee.com/WnEx77
```

وفي Vercel: Settings ← Environment Variables، وأضف نفس المتغير.

## بنك الأسئلة

- الجداول وأول ٣٠٠ سؤال في ملف واحد: `supabase/setup.sql`. شغّله مرة وحدة في Supabase (SQL Editor ← New query ← الصق ← Run). تقدر تعيد تشغيله بأمان.
- الأسئلة الأصلية في `data/questions.csv`، والفئات في `data/categories.csv`.
- بعد أي تعديل على ملفات CSV: `npm run seed` يفحصها ويولّد `supabase/seed.sql` من جديد.
- تضيف أسئلة بنفسك: عبّ ورقة «قالب الإضافة» في `data/qadaa-questions-v1.xlsx`، احفظها CSV UTF-8، وارفعها من Supabase: Table Editor ← questions ← Insert ← Import data from CSV.
- صفحة `/bank` تعرض عدد الأسئلة في كل فئة، وتتأكد إن الموقع متصل بقاعدة البيانات.

## الهوية

- الألوان والخطوط في `src/app/globals.css`
- دلّول (الشخصية) في `src/components/Dallool.tsx` بأربع تعابير: `happy`، `wow`، `think`، `sad`
- قائمة الألعاب في `src/lib/games.ts`

## المراحل

- [x] المرحلة ١: الأساس والهوية (الرئيسية، وصفحة «عن قعدة»)
- [x] المرحلة ٢: نظام الغرف (الشاشة /host، والجوال /join)
- [x] المرحلة ٣: بنك الأسئلة (٣٠٠ سؤال، صفحة الفحص /bank)
- [x] المرحلة ٤: الأسرع يكسب، ولوحة التحدي، وشاشة النتيجة
- [x] المرحلة ٥: برا السالفة، وولا كلمة
- [x] المرحلة ٦: توب ١٠ (١٩ قائمة في src/lib/top10.ts)، وتحدي اليوم (/daily)
- [ ] المرحلة ٧: زر الدعم وحفظ التقدم
- [ ] المرحلة ٨: التلميع
- [ ] المرحلة ٩: التجربة المغلقة والإطلاق
