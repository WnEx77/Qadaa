---
description: يشغّل وكلاء مراجعة الأسئلة (كل فئة لها وكيل) ويجمع النتائج
argument-hint: "[فئة …] أو اتركها فاضية لكل الفئات"
---

راجع أسئلة «قعدة» بالوكلاء المخصصين لكل فئة.

الفئات المطلوبة: $ARGUMENTS
(إذا فاضية: كل الفئات اللي لها ملف في `data/questions/`)

الخطوات:

1. جهّز نسخة الأسئلة في `data/questions/` (ما ترتفع لـ git لأن الريبو عام):
   - إذا فيه `SUPABASE_SECRET_KEY` في `.env.local`: `node scripts/questions-export.mjs <الفئات>`.
   - غير كذا، إذا Supabase MCP متصل: اسحب الأسئلة المفعّلة لكل فئة (`select id, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, reports from questions where active and category = '<الفئة>'`) واكتبها في `data/questions/<الفئة>.json` بنفس صيغة السكربت: سطر لكل سؤال، و`wrong` مصفوفة.
   - إذا ولا وحدة متاحة، وقف واطلب من المستخدم يحط المفتاح في `.env.local` بنفسه (لا تطلبه منه في المحادثة).
2. لكل فئة شغّل الوكيل `q-<الفئة>` (مثلاً `q-football`)، وشغّلهم بالتوازي، بحد أقصى ٦ وكلاء في نفس الوقت. قل لكل وكيل: «راجع فئتك واكتب reviews/<الفئة>.json و reviews/<الفئة>.md».
3. بعد ما يخلصون، اقرأ ملفات `reviews/*.md` واكتب للمستخدم جدول قصير: الفئة، عدد الملاحظات، كم منها `high`، وتوزيع الصعوبة قبل وبعد.
4. اعرض أخطر الملاحظات (`wrong-fact`، `ambiguous`، `outdated`) واحدة واحدة مع السبب والمصدر.
5. **لا تطبّق أي تعديل على قاعدة البيانات** إلا بعد ما يوافق المستخدم. لما يوافق:
   - حط `"approved": true` على البنود اللي وافق عليها في `reviews/<الفئة>.json`.
   - جرّب أول: `node scripts/questions-apply.mjs <الفئة>` (يعرض بس).
   - بعدين طبّق: `node scripts/questions-apply.mjs <الفئة> --yes`.
   - أو إذا Supabase MCP متصل وما فيه مفتاح محلي، طبّقها بـ `UPDATE` لكل `id` بنفس الحقول.
6. بعد التطبيق شغّل التصدير مرة ثانية عشان `data/questions/` تتحدث. لا ترفع `data/questions/` ولا `reviews/` لـ git.
