-- صور الأسئلة + فئة «معالم الرياض» (٢١ ديسمبر ٢٠٢٦)

-- ١. مكان صور الأسئلة: الكل يقرأ، والرفع من لوحة الإدارة بس (عبر السيرفر)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-images', 'question-images', true, 3145728, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ٢. الفئة موقوفة لين تنرفع الصور وتتفعّل الأسئلة
insert into public.categories (id, name, emoji, sort, active)
values ('riyadh-landmarks', 'معالم الرياض', '🏰', 20, false)
on conflict (id) do nothing;

-- ٣. الأسئلة موقوفة: كل سؤال يحتاج صورة المعلم من لوحة الإدارة، بعدها «تفعيل»
insert into public.questions (category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active) values
('riyadh-landmarks', 1, 'وش اسم هالبرج؟', 'برج المملكة', 'برج الفيصلية', 'برج رافال', 'برج الرياض', null, null, null, false),
('riyadh-landmarks', 1, 'هالبرج اللي فوقه كرة، وش اسمه؟', 'برج الفيصلية', 'برج المملكة', 'برج الرياض', 'برج رافال', null, null, null, false),
('riyadh-landmarks', 1, 'هالقصر الطيني التاريخي وش اسمه؟', 'قصر المصمك', 'قصر المربع', 'قصر سلوى', 'قصر الحكم', null, null, null, false),
('riyadh-landmarks', 1, 'وش اسم هالمكان اللي على طرف الجرف؟', 'حافة العالم', 'روضة خريم', 'نفود الثويرات', 'وادي حنيفة', null, null, null, false),
('riyadh-landmarks', 1, 'هالحي اللي فيه الأبراج الزجاجية وش اسمه؟', 'مركز الملك عبدالله المالي (كافد)', 'حي السفارات', 'الدرعية', 'بوليفارد رياض سيتي', null, null, null, false),
('riyadh-landmarks', 1, 'وين هالمكان؟ (من فعاليات موسم الرياض)', 'بوليفارد رياض سيتي', 'بوليفارد وورلد', 'ونتر وندرلاند', 'الرياض بارك', null, null, null, false),
('riyadh-landmarks', 1, 'هالمكان اللي فيه مناطق من دول العالم، وش اسمه؟', 'بوليفارد وورلد', 'بوليفارد رياض سيتي', 'ونتر وندرلاند', 'الرياض فرونت', null, null, null, false),
('riyadh-landmarks', 1, 'وش اسم هالملعب؟', 'استاد الملك فهد الدولي', 'استاد الأمير فيصل بن فهد', 'ملعب الأول بارك', 'استاد جامعة الملك سعود', null, null, null, false),
('riyadh-landmarks', 1, 'وش اسم هالمطار؟', 'مطار الملك خالد الدولي', 'مطار الملك عبدالعزيز الدولي', 'مطار الملك فهد الدولي', 'مطار الأمير محمد بن عبدالعزيز', null, null, null, false),
('riyadh-landmarks', 2, 'هالحي التاريخي وين؟', 'حي الطريف في الدرعية', 'البلد في جدة', 'قرية رجال ألمع', 'البلدة القديمة في العلا', null, null, null, false),
('riyadh-landmarks', 2, 'هالوادي اللي يمر بالرياض وش اسمه؟', 'وادي حنيفة', 'وادي لبن', 'وادي نمار', 'وادي السلي', null, null, null, false),
('riyadh-landmarks', 2, 'وش اسم هالمبنى؟', 'المتحف الوطني', 'مكتبة الملك فهد الوطنية', 'دارة الملك عبدالعزيز', 'قصر الثقافة', null, null, null, false),
('riyadh-landmarks', 2, 'هالقصر اللي سكنه الملك عبدالعزيز، وش اسمه؟', 'قصر المربع', 'قصر المصمك', 'قصر الحكم', 'قصر سلوى', null, null, null, false),
('riyadh-landmarks', 2, 'هالبرج الطويل النحيف وش اسمه؟', 'برج الرياض (برج التلفزيون)', 'برج المملكة', 'برج الفيصلية', 'برج المياه', null, null, null, false),
('riyadh-landmarks', 2, 'هالمعلم القديم وش اسمه؟', 'برج المياه', 'برج الرياض (برج التلفزيون)', 'برج الفيصلية', 'قصر المربع', null, null, null, false),
('riyadh-landmarks', 2, 'هالجامع الكبير في قلب الرياض وش اسمه؟', 'جامع الإمام تركي بن عبدالله', 'جامع الراجحي', 'جامع الملك خالد', 'جامع الملك عبدالعزيز', null, null, null, false),
('riyadh-landmarks', 2, 'هالسوق الشعبي وش اسمه؟', 'سوق الزل', 'سوق طيبة', 'سوق المعيقلية', 'سوق العويس', null, null, null, false),
('riyadh-landmarks', 2, 'هالمطاعم والمقاهي على الوادي في الدرعية، وش اسم المكان؟', 'البجيري', 'حي الطريف', 'بوليفارد رياض سيتي', 'الرياض بارك', null, null, null, false),
('riyadh-landmarks', 3, 'هالمبنى اللي سقفه مثل الخيمة البيضاء، وش اسمه؟', 'مكتبة الملك فهد الوطنية', 'المتحف الوطني', 'مكتبة الملك عبدالعزيز العامة', 'دارة الملك عبدالعزيز', null, null, null, false),
('riyadh-landmarks', 3, 'هالجامعة وش اسمها؟', 'جامعة الأميرة نورة', 'جامعة الملك سعود', 'جامعة الإمام محمد بن سعود', 'جامعة الفيصل', null, null, null, false),
('riyadh-landmarks', 3, 'هالبرج على طريق الملك فهد وش اسمه؟', 'برج رافال', 'برج المملكة', 'برج الفيصلية', 'برج الرياض (برج التلفزيون)', null, null, null, false),
('riyadh-landmarks', 3, 'هالروضة اللي تزهر بالربيع قريب من الرياض، وش اسمها؟', 'روضة خريم', 'روضة التنهات', 'روضة نورة', 'روضة السبلة', null, null, null, false)
on conflict do nothing;
