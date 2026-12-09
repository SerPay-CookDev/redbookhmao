-- ============================================================
-- Красная книга ХМАО — Югры | Supabase Schema
-- ------------------------------------------------------------
-- Таблица контента разделов + RLS + пример данных.
-- Выполните этот скрипт в SQL Editor вашего проекта Supabase.
-- ============================================================

-- 1. Таблица контента
create table if not exists public.content (
  id          uuid primary key default gen_random_uuid(),
  section     text not null,            -- animals, plants, fungi, maps, about, contacts, mammals, birds, fishes, insects
  block_type  text not null default 'paragraph', -- title | heading | paragraph | info | list | table | cards | meta
  title       text,                     -- заголовок (для heading/cards/title)
  text        text,                     -- содержимое: list = строки через \n; table/cards = JSON
  image       text,                     -- опциональный URL изображения
  sort_order  int not null default 0,   -- порядок вывода
  created_at  timestamptz not null default now()
);

-- 2. Индекс для быстрой выборки по разделу
create index if not exists content_section_idx
  on public.content (section, sort_order);

-- 3. Включаем RLS
alter table public.content enable row level security;

-- 4. Политики RLS
-- Чтение: доступно всем (публичный контент)
create policy "content_public_read" on public.content
  for select using (true);

-- Запись: только авторизованные пользователи
create policy "content_auth_insert" on public.content
  for insert with check (auth.uid() is not null);

create policy "content_auth_update" on public.content
  for update using (auth.uid() is not null);

create policy "content_auth_delete" on public.content
  for delete using (auth.uid() is not null);

-- ============================================================
-- 5. ПРИМЕР ДАННЫХ (заполняет раздел "animals")
--    Удалите блок ниже, если хотите начать с пустой таблицы.
-- ============================================================

insert into public.content (section, block_type, title, text, sort_order) values
  ('animals', 'title',    'Животные', NULL, 0),
  ('animals', 'paragraph', NULL, 'В Красную книгу ХМАО — Югры занесены редкие и находящиеся под угрозой исчезновения виды животных округа.', 10),
  ('animals', 'info',     NULL, 'Каждый вид имеет свой статус редкости: 0 — вероятно исчезнувшие, 1 — под угрозой исчезновения, 2 — сокращающиеся в численности.', 20),
  ('animals', 'heading',  'Млекопитающие', NULL, 30),
  ('animals', 'paragraph', NULL, 'Занесены редкие виды млекопитающих: северный олень, росомаха, выдра и другие.', 40),
  ('animals', 'heading',  'Птицы', NULL, 50),
  ('animals', 'paragraph', NULL, 'Орлан-белохвост, скопа, краснозобая казарка и другие редкие птицы.', 60),
  ('animals', 'heading',  'Рыбы', NULL, 70),
  ('animals', 'paragraph', NULL, 'Осётр сибирский, таймень, нельма — ценные виды рыб.', 80),
  ('animals', 'heading',  'Насекомые', NULL, 90),
  ('animals', 'paragraph', NULL, 'Редкие виды бабочек и жуков округа.', 100);
