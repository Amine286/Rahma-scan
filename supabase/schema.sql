-- ============================================================
--  ماسح الأسعار — إعداد قاعدة البيانات (Supabase)
--  الصق هذا الملف كاملاً في: SQL Editor ← New query ← Run
--  آمن لإعادة التشغيل أكثر من مرة.
-- ============================================================

-- 1) الأدمن: من يوجد اسمه هنا فهو أدمن
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- 2) البانرات الترويجية
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 300),
  image_path text,                         -- اسم الملف داخل bucket اسمه banners
  starts_at timestamptz,                   -- بداية العرض (فارغ = فوراً)
  ends_at timestamptz,                     -- نهاية العرض (فارغ = بلا نهاية)
  sort_order int not null default 0,       -- الترتيب (الأصغر أولاً)
  active boolean not null default true,    -- مفعّل / متوقف
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
alter table public.banners enable row level security;

-- صلاحيات الجداول لـ Data API (ضرورية إذا كان خيار Grant API access تلقائياً مُعطّلاً).
-- الأمان الفعلي تضمنه سياسات RLS أدناه، وليس هذه الصلاحيات.
grant usage on schema public to anon, authenticated;
grant select on public.banners to anon;
grant select, insert, update, delete on public.banners to authenticated;
grant select on public.admins to authenticated;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists banners_updated on public.banners;
create trigger banners_updated before update on public.banners
  for each row execute function public.set_updated_at();

-- الزبون (بلا حساب): يرى فقط البانرات المفعّلة ضمن تاريخها
drop policy if exists "banners public read live" on public.banners;
create policy "banners public read live" on public.banners
  for select to anon, authenticated
  using (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));

-- الأدمن: كل شيء
drop policy if exists "banners admin all" on public.banners;
create policy "banners admin all" on public.banners
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 3) مخزن الصور (قراءة عامة، والكتابة للأدمن فقط)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('banners', 'banners', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

drop policy if exists "banners img read" on storage.objects;
create policy "banners img read" on storage.objects for select using (bucket_id = 'banners');
drop policy if exists "banners img admin insert" on storage.objects;
create policy "banners img admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'banners' and public.is_admin());
drop policy if exists "banners img admin update" on storage.objects;
create policy "banners img admin update" on storage.objects for update to authenticated
  using (bucket_id = 'banners' and public.is_admin()) with check (bucket_id = 'banners' and public.is_admin());
drop policy if exists "banners img admin delete" on storage.objects;
create policy "banners img admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'banners' and public.is_admin());

-- ============================================================
-- 3ب) المرحلة 2: العمال + تعديلات المنتجات + سجل التدقيق
-- ============================================================

-- العمال: الأدمن يضيف إيميل العامل (بعد أن ينشئ له حساباً في Authentication ← Users)
create table if not exists public.workers (
  email text primary key check (email = lower(email)),
  name text not null check (char_length(name) between 1 and 80),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.workers enable row level security;

create or replace function public.is_worker()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.workers
        where email = lower(auth.jwt() ->> 'email') and active) $$;
grant execute on function public.is_worker() to authenticated;

create or replace function public.actor_name()
returns text language sql stable security definer set search_path = public
as $$ select coalesce((select name from public.workers where email = lower(auth.jwt() ->> 'email')),
                      auth.jwt() ->> 'email') $$;

-- تعديلات/إضافات المنتجات (تُدمج فوق ملف الأسعار عند الزبون)
create table if not exists public.product_overlay (
  barcode text primary key check (barcode ~ '^[0-9]{6,14}$'),
  name text not null check (char_length(name) between 1 and 160),
  price numeric(10,2) not null check (price > 0 and price < 10000000),
  hidden boolean not null default false,       -- الأدمن فقط: إخفاء منتج
  base_name text,                              -- القيمة الأصلية قبل أول تعديل (للسجل)
  base_price numeric(10,2),                    -- فارغة = منتج جديد كلياً
  updated_by uuid,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.product_overlay enable row level security;

-- سجل التدقيق (يكتبه المشغّل تلقائياً، ولا يستطيع أحد تجاوزه)
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  user_name text,
  action text not null,                        -- add | edit | hide | restore | revert
  barcode text,
  name text,
  old_name text,
  old_price numeric(10,2),
  new_price numeric(10,2)
);
alter table public.audit_log enable row level security;

grant select, insert, update, delete on public.workers to authenticated;
grant select (barcode, name, price, hidden, updated_at) on public.product_overlay to anon;
grant select, insert, update, delete on public.product_overlay to authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.overlay_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.barcode <> old.barcode then raise exception 'barcode cannot change'; end if;
    new.base_name := old.base_name; new.base_price := old.base_price;   -- القيمة الأصلية لا تتغير أبداً
    if not public.is_admin() then new.hidden := false; end if;
    new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid();
  new.updated_by_name := public.actor_name();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists overlay_before on public.product_overlay;
create trigger overlay_before before insert or update on public.product_overlay
  for each row execute function public.overlay_before();

create or replace function public.overlay_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
    values (auth.uid(), public.actor_name(), case when new.base_price is null then 'add' else 'edit' end,
            new.barcode, new.name, new.base_name, new.base_price, new.price);
  elsif tg_op = 'UPDATE' then
    insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
    values (auth.uid(), public.actor_name(),
            case when new.hidden and not old.hidden then 'hide'
                 when old.hidden and not new.hidden then 'restore' else 'edit' end,
            new.barcode, new.name, old.name, old.price, new.price);
  else
    insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
    values (auth.uid(), public.actor_name(), 'revert', old.barcode, old.name, old.name, old.price, null);
  end if;
  return null;
end $$;
drop trigger if exists overlay_audit on public.product_overlay;
create trigger overlay_audit after insert or update or delete on public.product_overlay
  for each row execute function public.overlay_audit();

-- سياسات: workers
drop policy if exists "workers admin all" on public.workers;
create policy "workers admin all" on public.workers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "workers read own" on public.workers;
create policy "workers read own" on public.workers
  for select to authenticated using (email = lower(auth.jwt() ->> 'email'));

-- سياسات: product_overlay
drop policy if exists "overlay public read" on public.product_overlay;
create policy "overlay public read" on public.product_overlay
  for select to anon, authenticated using (true);
drop policy if exists "overlay worker insert" on public.product_overlay;
create policy "overlay worker insert" on public.product_overlay
  for insert to authenticated with check (public.is_worker() and not hidden);
drop policy if exists "overlay worker update" on public.product_overlay;
create policy "overlay worker update" on public.product_overlay
  for update to authenticated using (public.is_worker() and not hidden) with check (public.is_worker() and not hidden);
drop policy if exists "overlay admin all" on public.product_overlay;
create policy "overlay admin all" on public.product_overlay
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- سياسات: audit_log (قراءة للأدمن فقط، بلا كتابة مباشرة)
drop policy if exists "audit admin read" on public.audit_log;
create policy "audit admin read" on public.audit_log
  for select to authenticated using (public.is_admin());

-- ============================================================
-- 3ب) مرحلة 3: عروض المنتجات (promotions) + الشكاوى (complaints)
--     شغّل هذا الجزء مرة واحدة (آمن لو أعدته).
-- ============================================================

-- عروض: منتج + سعر قديم يُشطب + سعر العرض + صورة (تُرفع في نفس bucket "banners")
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  barcode text check (barcode is null or barcode ~ '^[0-9]{6,14}$'),
  name text not null check (char_length(name) between 1 and 160),
  old_price numeric(10,2) not null check (old_price > 0 and old_price < 10000000),
  promo_price numeric(10,2) not null check (promo_price > 0 and promo_price < 10000000),
  image_path text,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (promo_price < old_price)
);
alter table public.promotions enable row level security;
grant select on public.promotions to anon;
grant select, insert, update, delete on public.promotions to authenticated;
drop policy if exists "promotions public read" on public.promotions;
create policy "promotions public read" on public.promotions
  for select to anon, authenticated using (active or public.is_admin());
drop policy if exists "promotions admin all" on public.promotions;
create policy "promotions admin all" on public.promotions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create or replace function public.touch_promo() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists promo_touch on public.promotions;
create trigger promo_touch before update on public.promotions for each row execute function public.touch_promo();

-- شكاوى الزبائن: أي زبون يستطيع الإرسال فقط، والقراءة للأدمن فقط
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(name) <= 80),
  phone text not null check (phone ~ '^[0-9+ ]{8,16}$'),
  message text not null check (char_length(message) between 3 and 1000),
  status text not null default 'new' check (status in ('new','called','done')),
  created_at timestamptz not null default now()
);
alter table public.complaints enable row level security;
grant insert (name, phone, message) on public.complaints to anon;
grant select, update, delete on public.complaints to authenticated;
drop policy if exists "complaints anyone insert" on public.complaints;
create policy "complaints anyone insert" on public.complaints
  for insert to anon, authenticated with check (status = 'new');
drop policy if exists "complaints admin all" on public.complaints;
create policy "complaints admin all" on public.complaints
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- حماية من الإزعاج: 3 شكاوى كحد أقصى لكل رقم في الساعة
create or replace function public.complaint_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.complaints where phone = new.phone and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'too many complaints';
  end if;
  return new;
end $$;
drop trigger if exists complaint_limit on public.complaints;
create trigger complaint_limit before insert on public.complaints for each row execute function public.complaint_limit();

-- ============================================================
-- 3ج) مرحلة 4: المنتجات السائبة (بقوليات...) — تُباع بالكيلوغرام عبر الميزان
--     category = القسم (بقوليات، مخبوزات...) ، unit = kg (بالكيلو) أو piece (بالقطعة)
--     code = كود المنتج في الميزان (اختياري؛ مثلاً 77 للمنتج 00077 في باركود الملصق)
--     سعر الكيلو يعدّله العمال، وكل تغيير يُسجَّل في audit_log باسم الشخص.
-- ============================================================
create table if not exists public.bulk_items (
  id uuid primary key default gen_random_uuid(),
  code int unique check (code between 1 and 99999),
  name text not null check (char_length(name) between 1 and 120),
  price numeric(10,2) not null check (price > 0 and price < 10000000),
  image_path text,
  category text not null default 'بقوليات' check (char_length(category) between 1 and 40),
  unit text not null default 'kg' check (unit in ('kg','piece')),
  active boolean not null default true,
  sort_order int not null default 0,
  updated_by uuid,
  updated_by_name text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.bulk_items enable row level security;
grant select (id, code, name, price, image_path, category, unit, active, sort_order, updated_at) on public.bulk_items to anon;
grant select, insert, update, delete on public.bulk_items to authenticated;

drop policy if exists "bulk public read" on public.bulk_items;
create policy "bulk public read" on public.bulk_items
  for select to anon, authenticated using (active or public.is_admin() or public.is_worker());
drop policy if exists "bulk worker update" on public.bulk_items;
create policy "bulk worker update" on public.bulk_items
  for update to authenticated using (public.is_worker() and active) with check (public.is_worker() and active);
drop policy if exists "bulk admin all" on public.bulk_items;
create policy "bulk admin all" on public.bulk_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- العامل يستطيع تغيير السعر فقط؛ باقي الأعمدة محمية
create or replace function public.bulk_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and not public.is_admin() then
    new.code := old.code; new.name := old.name; new.image_path := old.image_path;
    new.category := old.category; new.unit := old.unit; new.active := old.active; new.sort_order := old.sort_order;
  end if;
  if tg_op = 'INSERT' or new.price is distinct from old.price or new.name is distinct from old.name or new.active is distinct from old.active then
    new.updated_by := auth.uid(); new.updated_by_name := public.actor_name(); new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists bulk_before on public.bulk_items;
create trigger bulk_before before insert or update on public.bulk_items for each row execute function public.bulk_before();

create or replace function public.bulk_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
    values (auth.uid(), public.actor_name(), 'add', coalesce('W' || lpad(new.code::text, 5, '0'), new.category), new.name, null, null, new.price);
  elsif tg_op = 'UPDATE' then
    if new.price is distinct from old.price or new.name is distinct from old.name or new.active is distinct from old.active then
      insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
      values (auth.uid(), public.actor_name(),
              case when old.active and not new.active then 'hide' when new.active and not old.active then 'restore' else 'edit' end,
              coalesce('W' || lpad(new.code::text, 5, '0'), new.category), new.name, old.name, old.price, new.price);
    end if;
  else
    insert into public.audit_log(user_id, user_name, action, barcode, name, old_name, old_price, new_price)
    values (auth.uid(), public.actor_name(), 'revert', coalesce('W' || lpad(old.code::text, 5, '0'), old.category), old.name, old.name, old.price, null);
  end if;
  return null;
end $$;
drop trigger if exists bulk_audit on public.bulk_items;
create trigger bulk_audit after insert or update or delete on public.bulk_items for each row execute function public.bulk_audit();

-- ============================================================
-- 4) اجعل نفسك أدمن (بعد إنشاء مستخدم في Authentication ← Users):
--    بدّل البريد ببريدك ثم شغّل هذا السطر وحده:
--
-- insert into public.admins (user_id)
--   select id from auth.users where email = 'ضع-بريدك@هنا.com'
--   on conflict do nothing;
-- ============================================================

-- ============================================================
-- 3د) طلبات تسجيل العمال (تسجيل ذاتي ← موافقة الأدمن)
-- ============================================================
alter table public.workers add column if not exists phone text;

create table if not exists public.worker_requests (
  email text primary key check (email = lower(email)),
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name  text not null check (char_length(last_name) between 1 and 60),
  phone text not null check (phone ~ '^[0-9+ ]{8,16}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.worker_requests enable row level security;

grant select, delete on public.worker_requests to authenticated;
grant insert (email, first_name, last_name, phone) on public.worker_requests to authenticated;
grant update (status) on public.worker_requests to authenticated;

drop policy if exists "wr insert own" on public.worker_requests;
create policy "wr insert own" on public.worker_requests
  for insert to authenticated with check (email = lower(auth.jwt() ->> 'email') and status = 'pending');
drop policy if exists "wr read" on public.worker_requests;
create policy "wr read" on public.worker_requests
  for select to authenticated using (email = lower(auth.jwt() ->> 'email') or public.is_admin());
drop policy if exists "wr admin update" on public.worker_requests;
create policy "wr admin update" on public.worker_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "wr admin delete" on public.worker_requests;
create policy "wr admin delete" on public.worker_requests
  for delete to authenticated using (public.is_admin());

-- عند قبول الطلب يصير العامل فعّالاً، وعند الرفض أو الرجوع لـ«قيد المعالجة» يُحرم من الدخول
create or replace function public.wr_decide()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.decided_at := now();
  if new.status = 'approved' then
    insert into public.workers(email, name, phone, active)
    values (new.email, trim(new.first_name || ' ' || new.last_name), new.phone, true)
    on conflict (email) do update set name = excluded.name, phone = excluded.phone, active = true;
  else
    delete from public.workers where email = new.email;
  end if;
  return new;
end $$;
drop trigger if exists wr_decide on public.worker_requests;
create trigger wr_decide before update of status on public.worker_requests
  for each row when (old.status is distinct from new.status) execute function public.wr_decide();

-- ============================================================
-- 3هـ) «غير متوفر» + المنتجات غير المدمجة (باركودات مسحها الزبائن ولم نجدها)
-- ============================================================

-- وجود صف = المنتج «غير متوفر حالياً»؛ حذف الصف = متوفر من جديد
create table if not exists public.stock_flags (
  barcode text primary key check (barcode ~ '^[0-9]{6,14}$'),
  name text,
  updated_by_name text,
  updated_at timestamptz not null default now()
);
alter table public.stock_flags enable row level security;
grant select (barcode, updated_at) on public.stock_flags to anon;
grant select, insert, update, delete on public.stock_flags to authenticated;

drop policy if exists "stock public read" on public.stock_flags;
create policy "stock public read" on public.stock_flags for select to anon, authenticated using (true);
drop policy if exists "stock staff write" on public.stock_flags;
create policy "stock staff write" on public.stock_flags for insert to authenticated
  with check (public.is_worker() or public.is_admin());
drop policy if exists "stock staff update" on public.stock_flags;
create policy "stock staff update" on public.stock_flags for update to authenticated
  using (public.is_worker() or public.is_admin()) with check (public.is_worker() or public.is_admin());
drop policy if exists "stock staff delete" on public.stock_flags;
create policy "stock staff delete" on public.stock_flags for delete to authenticated
  using (public.is_worker() or public.is_admin());

create or replace function public.stock_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_by_name := public.actor_name();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists stock_before on public.stock_flags;
create trigger stock_before before insert or update on public.stock_flags
  for each row execute function public.stock_before();

-- باركودات لم يجدها الزبون (لا تُخزَّن أي بيانات عن الزبون، فقط الباركود وعدد المرات)
create table if not exists public.unknown_scans (
  barcode text primary key check (barcode ~ '^[0-9]{6,14}$'),
  hits int not null default 1,
  price_hint numeric(10,2),                 -- سعر من ملف استيراد (إن وُجد)
  status text not null default 'new' check (status in ('new','ignored')),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
alter table public.unknown_scans enable row level security;
grant select, insert, update, delete on public.unknown_scans to authenticated;
drop policy if exists "unknown admin all" on public.unknown_scans;
create policy "unknown admin all" on public.unknown_scans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- الزبون (بلا حساب) يبلّغ عبر هذه الدالة فقط؛ سقف 5000 صف حتى لا يُملأ الجدول عبثاً
create or replace function public.report_unknown(code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if code is null or code !~ '^[0-9]{6,14}$' then return; end if;
  if exists (select 1 from public.unknown_scans where barcode = code) then
    update public.unknown_scans set hits = hits + 1, last_at = now() where barcode = code;
  elsif (select count(*) from public.unknown_scans) < 5000 then
    insert into public.unknown_scans(barcode, hits) values (code, 1);
  end if;
end $$;
revoke all on function public.report_unknown(text) from public;
grant execute on function public.report_unknown(text) to anon, authenticated;

-- عند إضافة المنتج للقاعدة يختفي من قائمة غير المدمجة
create or replace function public.unknown_clear()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.unknown_scans where barcode = new.barcode;
  return new;
end $$;
drop trigger if exists unknown_clear on public.product_overlay;
create trigger unknown_clear after insert on public.product_overlay
  for each row execute function public.unknown_clear();


-- ============================================================
-- 3و) استيراد الأسعار + إحصاءات المسح (بلا أي بيانات شخصية)
-- ============================================================

-- الباركودات القادمة من ملف الاستيراد لم يمسحها أحد بعد: عدّاد المسح يبدأ من 0
alter table public.unknown_scans alter column hits set default 0;

-- عدّاد يومي لكل منتج: كم مرة فُتحت بطاقته (من المسح أو من البحث). لا يُخزَّن أي شيء عن الزبون.
create table if not exists public.scan_stats (
  day date not null default current_date,
  barcode text not null check (barcode ~ '^[0-9]{6,14}$'),
  src text not null default 'scan' check (src in ('scan','search')),
  hits int not null default 1,
  primary key (day, barcode, src)
);
alter table public.scan_stats enable row level security;
grant select on public.scan_stats to authenticated;
drop policy if exists "stats admin read" on public.scan_stats;
create policy "stats admin read" on public.scan_stats for select to authenticated using (public.is_admin());

create or replace function public.report_scan(code text, source text default 'scan')
returns void language plpgsql security definer set search_path = public as $$
begin
  if code is null or code !~ '^[0-9]{6,14}$' then return; end if;
  if source not in ('scan','search') then source := 'scan'; end if;
  if exists (select 1 from public.scan_stats where day = current_date and barcode = code and src = source) then
    update public.scan_stats set hits = hits + 1 where day = current_date and barcode = code and src = source;
  elsif (select count(*) from public.scan_stats where day = current_date) < 4000 then
    insert into public.scan_stats(barcode, src) values (code, source);
    delete from public.scan_stats where day < current_date - 90;    -- تنظيف: نحتفظ بـ 90 يوماً فقط
  end if;
end $$;
revoke all on function public.report_scan(text, text) from public;
grant execute on function public.report_scan(text, text) to anon, authenticated;

-- ============================================================
-- 3ز) باركودات فرعية: منتج واحد (سعر واحد) وله باركودات كثيرة (نكهات/أحجام)
--     عند مسح باركود فرعي يعرض التطبيق المنتج الرئيسي بسعره
--     ربط العامل يبقى «pending» حتى يوافق عليه الأدمن؛ الزبون لا يرى إلا المقبول
-- ============================================================
create table if not exists public.barcode_alias (
  alias text primary key check (alias ~ '^[0-9]{6,14}$'),
  main  text not null check (main ~ '^[0-9]{6,14}$' and main <> alias),
  status text not null default 'approved' check (status in ('approved','pending')),
  added_by_name text default public.actor_name(),
  created_at timestamptz not null default now()
);
alter table public.barcode_alias add column if not exists status text not null default 'approved';
alter table public.barcode_alias add column if not exists added_by_name text default public.actor_name();
alter table public.barcode_alias enable row level security;
revoke select on public.barcode_alias from anon;
grant select (alias, main, status, created_at) on public.barcode_alias to anon;
grant select, insert, update, delete on public.barcode_alias to authenticated;
drop policy if exists "alias public read" on public.barcode_alias;
create policy "alias public read" on public.barcode_alias for select to anon using (status = 'approved');
drop policy if exists "alias staff read" on public.barcode_alias;
create policy "alias staff read" on public.barcode_alias for select to authenticated
  using (status = 'approved' or public.is_admin() or public.is_worker());
drop policy if exists "alias admin all" on public.barcode_alias;
create policy "alias admin all" on public.barcode_alias for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "alias worker insert" on public.barcode_alias;
create policy "alias worker insert" on public.barcode_alias for insert to authenticated
  with check (public.is_worker() and status = 'pending');

-- عند قبول ربط باركود فرعي يختفي من قائمة غير المدمجة
create or replace function public.alias_clear()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' then
    delete from public.unknown_scans where barcode = new.alias;
  end if;
  return new;
end $$;
drop trigger if exists alias_clear on public.barcode_alias;
create trigger alias_clear after insert or update on public.barcode_alias
  for each row execute function public.alias_clear();
