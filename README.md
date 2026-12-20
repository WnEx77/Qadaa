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

- الجداول و١٢٠٠ سؤال في ملف واحد: `supabase/setup.sql`. شغّله مرة وحدة في Supabase (SQL Editor ← New query ← الصق ← Run). تقدر تعيد تشغيله بأمان.
- الأسئلة الأصلية في `data/questions.csv`، والفئات في `data/categories.csv`.
- بعد أي تعديل على ملفات CSV: `npm run seed` يفحصها ويولّد `supabase/seed.sql` من جديد.
- تضيف أسئلة بنفسك: عبّ ورقة «قالب الإضافة» في `data/qadaa-questions-v2.xlsx`، احفظها CSV UTF-8، وارفعها من Supabase: Table Editor ← questions ← Insert ← Import data from CSV.
- صفحة `/bank` تعرض عدد الأسئلة في كل فئة، وتتأكد إن الموقع متصل بقاعدة البيانات.
- **تحديث المرحلة ٨** (لو عندك قاعدة البيانات من قبل): شغّل `supabase/update-phase8.sql` مرة وحدة. يضيف ٩٠٠ سؤال وجدول البلاغات.

## البلاغات والاقتراحات

- زر 🚩 «فيه غلط؟» يطلع بعد كشف الجواب (الأسرع يكسب، لوحة التحدي، وصّلها، ومراجعة تحدي اليوم)، وصفحة `/suggest` لاقتراح أسئلة.
- كلها تنحفظ في جدول `feedback` في Supabase (Table Editor ← feedback). الزوار يرسلون بس، وما يقدرون يقرون شي.
- لو الجدول مو موجود، الموقع يفتح إيميل جاهز لـ qaada.support@gmail.com بدل ما يضيع البلاغ.

## الإحصائيات

- Vercel Analytics بدون كوكيز. فعّلها من Vercel: المشروع ← Analytics ← Enable.
- أحداث مخصصة: `game_start` (اللعبة وعدد اللاعبين)، `game_end`، `daily_done`. الأحداث المخصصة تحتاج خطة Pro في Vercel، وزيارات الصفحات تشتغل بالمجاني.

## الأصوات

- كلها تتولّد بالكود في `src/lib/sound.ts` (بدون ملفات)، وزر 🔊 بزاوية شاشة التلفزيون يكتمها.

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
| 💡 تلميحة | فرق (٢ بكل فريق) | `src/app/host/CodenamesHost.tsx` (الكلمات في `src/lib/codenames.ts`) |
| 🐝 وصّلها | فرق | `src/app/host/HiveHost.tsx` (تاخذ أسئلتها من البنك حسب أول حرف بالجواب) |
| 🎭 المافيا | فردي (٤ أو أكثر) | `src/app/host/MafiaHost.tsx` |
| 🎨 ارسمها | كل واحد لحاله (٣ أو أكثر) | `src/app/host/DrawHost.tsx` (الكلمات في `src/lib/drawwords.ts`، الخطوط في `src/lib/ink.ts`) |
| 👀 مين فينا؟ | الكل يصوّت (٣ أو أكثر) | `src/app/host/WhoisHost.tsx` (الأسئلة في `src/lib/whois.ts`) |
| 📅 تحدي اليوم | لحالك | `/daily` |

الترتيب: اللاعبين يدخلون ← تختارون اللعبة ← لو لعبة فرق تطلع شاشة توزيع الفرق ← تبدأ اللعبة.
ألعاب الفرق وأقل عدد بكل فريق في `TEAM_GAMES` داخل `src/lib/room.ts`.

للتواصل: qaada.support@gmail.com

## المراحل

- [x] المرحلة ١: الأساس والهوية (الرئيسية، وصفحة «عن قعدة»)
- [x] المرحلة ٢: نظام الغرف (الشاشة /host، والجوال /join)
- [x] المرحلة ٣: بنك الأسئلة (٣٠٠ سؤال، صفحة الفحص /bank)
- [x] المرحلة ٤: الأسرع يكسب، ولوحة التحدي، وشاشة النتيجة
- [x] المرحلة ٥: برا السالفة، وولا كلمة
- [x] المرحلة ٦: توب ١٠ (١٩ قائمة في src/lib/top10.ts)، وتحدي اليوم (/daily)
- [x] المرحلة ٧: زر الدعم، وذاكرة ما انلعب لكل جهاز (`src/lib/seen.ts`)، ورجوع تلقائي للغرفة بعد الانقطاع
- [x] المرحلة ٨: أصوات، حركات دلّول، صفحات الخصوصية والشروط، بلاغ واقتراح سؤال، إحصائيات، و١٢٠٠ سؤال
- [ ] المرحلة ٩: التجربة المغلقة والإطلاق

## تسجيل الدخول ولوحة الإدارة (المرحلة ١٠)

- الشاشة (`/host`) تطلب تسجيل دخول بقوقل عن طريق Firebase. اللاعبين بالجوالات ما يسجّلون.
- لوحة الإدارة في `/admin`: إحصائيات، الأسئلة (بحث وتعديل وإيقاف وحذف)، رفع ملف إكسل، إضافة يدوية، الفئات، الملاحظات، المستخدمين.
- لو متغيرات Firebase مو موجودة، الشاشة تشتغل بدون تسجيل دخول واللوحة تقول إن Firebase ما انربط.

### متغيرات البيئة في Vercel

| المتغير | من وين | سري؟ |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase ← Project settings ← Your apps (Web) | لا |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | نفس المكان (مثل `xxx.firebaseapp.com`) | لا |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | نفس المكان | لا |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | نفس المكان | لا |
| `SUPABASE_SECRET_KEY` | Supabase ← Project Settings ← API Keys ← Secret key | **نعم، لا ينرسل لأحد** |
| `ADMIN_EMAILS` | إيميلات قوقل للإدارة، مفصولة بفاصلة | لا |

وشغّل `supabase/update-phase10.sql` مرة وحدة (جداول `hosts` و`game_sessions`).
