# مراجعات الأسئلة

هنا تنكتب نتائج وكلاء المراجعة (`/review-questions`): لكل فئة `reviews/<الفئة>.json` و `reviews/<الفئة>.md`.

الملفات هذي ما ترتفع لـ git لأن فيها الأجوبة والريبو عام. نفس الشي لـ `data/questions/`.

قبل المراجعة لازم تكون نسخة الأسئلة موجودة عندك:

```
node scripts/questions-export.mjs
```

(يحتاج `SUPABASE_SECRET_KEY` في `.env.local`)، أو خلّ Claude Code يسحبها من Supabase MCP إذا متصل.
