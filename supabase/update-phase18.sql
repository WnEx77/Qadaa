-- لعبة «وين الصورة؟»: صور أماكن وإحداثياتها (٢٢ ديسمبر ٢٠٢٦)
create table if not exists public.geo_places (
  id uuid primary key default gen_random_uuid(),
  mode text not null default 'saudi',
  difficulty smallint not null check (difficulty between 1 and 3),
  image_url text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  place text not null,
  credit text,
  source_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (image_url)
);
alter table public.geo_places enable row level security;
drop policy if exists "read active places" on public.geo_places;
create policy "read active places" on public.geo_places for select to anon, authenticated using (active);
grant select on public.geo_places to anon, authenticated;

-- صور حرة من Wikimedia Commons (اسم المصوّر والرخصة في credit)
insert into public.geo_places (mode, difficulty, image_url, lat, lng, place, credit, source_url) values
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Kingdom_Centre%2C_Riyadh_%286129688934%29.jpg/1280px-Kingdom_Centre%2C_Riyadh_%286129688934%29.jpg', 24.7114, 46.6744, 'برج المملكة، الرياض', 'Wajahat Mahmood · CC BY-SA 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Kingdom_Centre%2C_Riyadh_%286129688934%29.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/All_Faisaliah_Tower_Riyadh%2C_2023.jpg/1280px-All_Faisaliah_Tower_Riyadh%2C_2023.jpg', 24.6905, 46.6852, 'برج الفيصلية، الرياض', 'الشيخ هيثم الدخين · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:All_Faisaliah_Tower_Riyadh%2C_2023.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Masmak_Fort_%2812753717253%29.jpg/1280px-Masmak_Fort_%2812753717253%29.jpg', 24.6312, 46.7134, 'قصر المصمك، الرياض', 'Francisco Anzola · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Masmak_Fort_%2812753717253%29.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Hegra_-_55353736432.jpg/1280px-Hegra_-_55353736432.jpg', 26.7869, 37.9551, 'الحِجر (قصر الفريد)، العلا', 'xiquinhosilva · CC BY 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Hegra_-_55353736432.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Elephant_rock%2C_Al-%27Ula_%283%29.jpg/1280px-Elephant_rock%2C_Al-%27Ula_%283%29.jpg', 26.6892, 37.9806, 'جبل الفيل، العلا', 'Radosław Botev · CC BY 3.0 pl · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Elephant_rock%2C_Al-%27Ula_%283%29.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/King_Fahd%E2%80%99s_Fountain_2025.jpg/1280px-King_Fahd%E2%80%99s_Fountain_2025.jpg', 21.515, 39.146, 'نافورة الملك فهد، جدة', 'ほっきー · CC0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:King_Fahd%E2%80%99s_Fountain_2025.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/75/Edge_of_the_World.jpg/1280px-Edge_of_the_World.jpg', 24.953, 45.993, 'حافة العالم، الرياض', 'S0lL0 TRAVELER · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Edge_of_the_World.jpg'),
('saudi', 1, 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Quba_Mosque_Full_Picture_%282024%29.jpg/1280px-Quba_Mosque_Full_Picture_%282024%29.jpg', 24.4393, 39.6173, 'مسجد قباء، المدينة المنورة', 'Kaliper1 · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Quba_Mosque_Full_Picture_%282024%29.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Old_Jeddah_-_55362214124.jpg/1280px-Old_Jeddah_-_55362214124.jpg', 21.4858, 39.1875, 'جدة التاريخية (البلد)', 'xiquinhosilva · CC BY 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Old_Jeddah_-_55362214124.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/At-Turaif_District_in_ad-Dir%27iyah_%2812%29.jpg/1280px-At-Turaif_District_in_ad-Dir%27iyah_%2812%29.jpg', 24.734, 46.573, 'حي الطريف، الدرعية', 'Radosław Botev · CC BY 3.0 pl · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:At-Turaif_District_in_ad-Dir%27iyah_%2812%29.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Rijal_Almaa_village_2021.jpg/1280px-Rijal_Almaa_village_2021.jpg', 18.2153, 42.2669, 'قرية رجال ألمع، عسير', 'Richard Mortel · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Rijal_Almaa_village_2021.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Tabuk_Fortress_2022.jpg/1280px-Tabuk_Fortress_2022.jpg', 28.3846, 36.5664, 'قلعة تبوك', 'amanderson2 · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Tabuk_Fortress_2022.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Zabalcastle1.jpg/1280px-Zabalcastle1.jpg', 29.9757, 40.2061, 'قلعة زعبل، سكاكا', 'saudipics · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Zabalcastle1.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Jabal_Qara%2C_al-Ahsa_%2813%29_%2850620559886%29.jpg/1280px-Jabal_Qara%2C_al-Ahsa_%2813%29_%2850620559886%29.jpg', 25.413, 49.668, 'جبل القارة، الأحساء', 'Richard Mortel · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Jabal_Qara%2C_al-Ahsa_%2813%29_%2850620559886%29.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Maraya_Concert_Hall_20260130_7.jpg/1280px-Maraya_Concert_Hall_20260130_7.jpg', 26.6326, 37.9163, 'مرايا، العلا', 'Z thomas · CC BY 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Maraya_Concert_Hall_20260130_7.jpg'),
('saudi', 2, 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Driving_North_On_King_Fahd_Road_%28221506175%29.jpeg/1280px-Driving_North_On_King_Fahd_Road_%28221506175%29.jpeg', 24.7136, 46.6753, 'طريق الملك فهد، الرياض', 'Francisco Anzola · CC BY 3.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Driving_North_On_King_Fahd_Road_%28221506175%29.jpeg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/Wahbah_Crater_From_An_Airplane.jpg/1280px-Wahbah_Crater_From_An_Airplane.jpg', 22.9, 41.1389, 'فوهة الوعبة، شمال الطائف', 'SariSabban · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Wahbah_Crater_From_An_Airplane.jpg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Abha-_Saudi_Arabia_-_on_the_way_to_Al_Sawda_%282518041457%29.jpg/1280px-Abha-_Saudi_Arabia_-_on_the_way_to_Al_Sawda_%282518041457%29.jpg', 18.27, 42.37, 'الطريق إلى السودة، أبها', 'marviikad · CC BY-SA 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Abha-_Saudi_Arabia_-_on_the_way_to_Al_Sawda_%282518041457%29.jpg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Al-Hada_mountain_road%2C_al-Taif%2C_Saudi_Arabia_%282%29.jpg/1280px-Al-Hada_mountain_road%2C_al-Taif%2C_Saudi_Arabia_%282%29.jpg', 21.37, 40.29, 'عقبة الهدا، الطائف', 'Richard Mortel · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Al-Hada_mountain_road%2C_al-Taif%2C_Saudi_Arabia_%282%29.jpg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Red_Sea%E2%80%99s_Northern_Harrat_Beach_in_Umluj%2C_Saudi_Arabia_%282025%29.jpg/1280px-Red_Sea%E2%80%99s_Northern_Harrat_Beach_in_Umluj%2C_Saudi_Arabia_%282025%29.jpg', 25.05, 37.26, 'شاطئ الحرّة الشمالي، أملج', 'Saudi Press Agency (SPA) · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Red_Sea%E2%80%99s_Northern_Harrat_Beach_in_Umluj%2C_Saudi_Arabia_%282025%29.jpg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Jeddah_Corniche_37.jpg/1280px-Jeddah_Corniche_37.jpg', 21.5908, 39.1072, 'كورنيش جدة', 'Tahir mq · CC BY-SA 4.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Jeddah_Corniche_37.jpg'),
('saudi', 3, 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Al_Khobar_Corniche_%2812482233074%29.jpg/1280px-Al_Khobar_Corniche_%2812482233074%29.jpg', 26.3017, 50.2275, 'كورنيش الخبر', 'Francisco Anzola · CC BY 2.0 · Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Al_Khobar_Corniche_%2812482233074%29.jpg')
on conflict (image_url) do nothing;
