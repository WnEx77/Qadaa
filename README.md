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

## الألعاب

| اللعبة | النوع | الملف |
|---|---|---|
| ⚡ الأسرع يكسب | فردي | `src/app/host/FastestHost.tsx` |
| 🎯 لوحة التحدي | فرق | `src/app/host/BoardHost.tsx` |
| 🕵️ برا السالفة | فردي | `src/app/host/OutsiderHost.tsx` |
| 🤐 ولا كلمة | فرق | `src/app/host/TabooHost.tsx` |
| 🔟 توب ١٠ | فرق | `src/app/host/Top10Host.tsx` (القوائم في `src/lib/top10.ts`) |
| 🗝️ الشيفرة | فرق (٢ بكل فريق) | `src/app/host/CodenamesHost.tsx` (الكلمات في `src/lib/codenames.ts`) |
| 🐝 وصّلها | فرق | `src/app/host/HiveHost.tsx` (تاخذ أسئلتها من البنك حسب أول حرف بالجواب) |
| 🎭 المافيا | فردي (٤ أو أكثر) | `src/app/host/MafiaHost.tsx` |
| 📅 تحدي اليوم | لحالك | `/daily` |

الترتيب: اللاعبين يدخلون ← تختارون اللعبة ← لو لعبة فرق تطلع شاشة توزيع الفرق ← تبدأ اللعبة.
ألعاب الفرق وأقل عدد بكل فريق في `TEAM_GAMES` داخل `src/lib/room.ts`.

للتواصل: wnexgamer@gmail.com

## المراحل

- [x] المرحلة ١: الأساس والهوية (الرئيسية، وصفحة «عن قعدة»)
- [x] المرحلة ٢: نظام الغرف (الشاشة /host، والجوال /join)
- [x] المرحلة ٣: بنك الأسئلة (٣٠٠ سؤال، صفحة الفحص /bank)
- [x] المرحلة ٤: الأسرع يكسب، ولوحة التحدي، وشاشة النتيجة
- [x] المرحلة ٥: برا السالفة، وولا كلمة
- [x] المرحلة ٦: توب ١٠ (١٩ قائمة في src/lib/top10.ts)، وتحدي اليوم (/daily)
- [x] المرحلة ٧: زر الدعم، وذاكرة ما انلعب لكل جهاز (`src/lib/seen.ts`)، ورجوع تلقائي للغرفة بعد الانقطاع
- [ ] المرحلة ٨: التلميع
- [ ] المرحلة ٩: التجربة المغلقة والإطلاق
