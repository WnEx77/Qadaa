@AGENTS.md

# قعدة

موقع ألعاب قعدات (حفلات) سعودي: الشاشة (تلفزيون أو لابتوب) هي المضيف، والجوالات هي أذرع التحكم. الموقع: https://qaada.app

صاحب المشروع يكتب بالسعودي ويتكلم بالصوت أحياناً: **رد عليه بالعربي** وبكلام بسيط.

## التقنيات

- Next.js 16 (اقرأ `node_modules/next/dist/docs` قبل أي API، لأنه يختلف عن اللي تعرفه)، React 19 مع React Compiler (لا `setState` مباشرة داخل `useEffect`)، Tailwind v4.
- تسجيل الدخول: Firebase. البيانات والبث المباشر: Supabase (مشروع `pmirsjwkdvfdkrfxslem`). الاستضافة: Vercel، وكل push على `main` ينشر تلقائياً.
- قبل أي push: `npx tsc --noEmit -p .` و `npx eslint <الملفات>` و `npm run build`.

## هيكل الكود

- `src/app/host/` شاشة المضيف: `HostApp.tsx` يوزّع على `<Game>Host.tsx`. المضيف ينشر الحالة بـ `ctx.publish` ويرسل الأسرار بـ `ctx.sendPrivate` ويستقبل الحركات بـ `ctx.onAction`.
- `src/app/join/` الجوال: `JoinRoom.tsx` يوزّع على `<Game>Player`.
- `src/lib/room.ts` أنواع الحالة والحركات وأسماء الألعاب. `src/lib/options.ts` إعدادات كل لعبة. `src/app/host/GamePicker.tsx` و `src/lib/games.ts` قوائم الألعاب. `src/components/Scenes.tsx` رسمة كل لعبة.
- إخفاء الألعاب وترتيبها: جدول `game_settings` (يتغير من لوحة الإدارة، تبويب «الألعاب»).
- لوحة التجربة: `/host?lab=1` (للأدمن) فيها لاعبين افتراضيين.

## الأسئلة

- قاعدة البيانات: جدول `questions` (الفئة `category`، الصعوبة `difficulty` من ١ لـ ٣ = ٢٠٠/٤٠٠/٦٠٠ في لوحة التحدي) وجدول `categories`.
- نسخة للقراءة: `data/questions/<الفئة>.json` (سطر لكل سؤال). تنسحب بـ `node scripts/questions-export.mjs`، وهي و`reviews/` مستثناة من git لأن فيها الأجوبة والريبو عام.
- **المراجعة:** كل فئة لها وكيل في `.claude/agents/q-<الفئة>.md`. شغّلهم بالأمر `/review-questions` (أو `/review-questions football saudi`). النتائج تنكتب في `reviews/` وما تنطبق إلا بعد موافقة صاحب المشروع، بـ `node scripts/questions-apply.mjs <الفئة> --yes`.
- السكربتات تحتاج `SUPABASE_SECRET_KEY` في `.env.local`. صاحب المشروع يحطه بنفسه.

## ملفات المتابعة

- «قعدة: قائمة الباقي» (الكامل، فيه التفاصيل): artifact `68ad912f-43f9-42fe-a05a-32a77916e76e`. لا تلمس تبويب «منطق الألعاب».
- «قعدة: الملخص» (قصير، الأشياء اللي نبي نسويها): artifact `0eb5077a-81e7-4b2a-a033-b5b525cf0328`.
- حدّث الاثنين مع بعض، ولما صاحب المشروع يطلب «الملف» أرسل الاثنين.

## قواعد لازم تلتزم فيها

- **لا تطلب ولا تعرض** المفاتيح السرية: `SUPABASE_SECRET_KEY` و`MOYASAR_SECRET_KEY` و`GOOGLE_PLACES_KEY`. صاحب المشروع يحطها في Vercel أو `.env.local` بنفسه.
- المدفوعات مبنية بس **مطفية**. لا تشغّلها بدون طلب صريح.
- صور تقييمات قوقل لها حقوق: لا تنسخها. صور الأماكن من Google Places API بس، مع ذكر المصور، وبدون تخزين (نحفظ `place_id` بس).
- الأدمن = إيميل مكتوب في `ADMIN_EMAILS` على Vercel ومتحقق منه.
- كل المحتوى عائلي ومناسب للجمعات السعودية.
