-- تشديد الأمان قبل الإطلاق (٢١ ديسمبر ٢٠٢٦)

-- ١. إحصائيات الأجوبة صارت تمر من /api/stats في السيرفر، فالدالة ما تنفتح للزوار مباشرة
revoke execute on function public.record_answers(jsonb) from public, anon, authenticated;
grant execute on function public.record_answers(jsonb) to service_role;

-- ٢. مسار بحث ثابت للدوال (ثغرة معروفة لو تُرك مفتوح)
alter function public.random_questions(text, smallint, int, uuid[]) set search_path = public;
alter function public.touch_host(text, text, text, text) set search_path = public;

-- ٣. فهارس للمفاتيح الخارجية
create index if not exists feedback_question_id_idx on public.feedback (question_id);
create index if not exists game_sessions_host_uid_idx on public.game_sessions (host_uid);
