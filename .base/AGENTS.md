# AGENTS.md

## Запуск
- Статический сайт (HTML/CSS/JS). Для просмотра: `python3 -m http.server 8000 --bind 127.0.0.1`.
- HTML-файлы разделов нормализованы к LF (были CRLF).

## Хостинг
- GitHub: `SerPay-CookDev/redbookhmao` (ветка `main`).
- Vercel (production): https://workspace-gamma-ecru-65.vercel.app

## Supabase (подключён реально)
- URL: `https://cwhkfqvkpqtpjdvlimze.supabase.co`, ключ: `sb_publishable_T9Y5OVOvBSY5QlijUZxIsg_LT0nqjpu` (в `js/supabase-config.js`, `configured: true`).
- Supabase client: CDN `@supabase/supabase-js@2` в `index.html`, `auth.html` и на всех страницах разделов.

## Авторизация (Supabase Auth)
- Модуль: `js/auth.js` — `Auth.register` (signUp), `Auth.login` (signInWithPassword), `Auth.logout`, `Auth.getCurrentUser`.
- Сессия зеркалится в localStorage (`krasnaya_kniga_session`); подписка `onAuthStateChange` обновляет виджет `#auth-widget`.
- Режим заглушки (localStorage) остался как фолбэк, если `configured: false`.

## Контент из БД
- Модуль: `js/content.js` — читает таблицу `content` по `section` и рендерит в `.content_main`.
- Каждая страница раздела имеет `<main data-section="...">` (animals, plants, fungi, maps, about, contacts, mammals, birds, fishes, insects).
- Таблица `content` ещё НЕ создана → страницы пока показывают статический контент (фолбэк). Когда таблица появится, строки автоматически заменят статику.
- Схема таблицы: `id uuid pk, section text, block_type text ('title'|'heading'|'paragraph'|'info'|'list'|'table'|'cards'|'meta'), title text, text text, image text, sort_order int`.
- Готовый SQL (таблица + RLS + пример данных): `supabase/schema.sql`.
- `list` — строки через `\n`; `table` и `cards` — JSON-массивы.
