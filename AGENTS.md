# AGENTS.md

## Запуск
- Статический сайт (HTML/CSS/JS). Для просмотра: `python3 -m http.server 8000 --bind 127.0.0.1`.

## Хостинг
- GitHub: `SerPay-CookDev/redbookhmao` (ветка `main`).
- Vercel (production): https://workspace-gamma-ecru-65.vercel.app

## Supabase
- Ключи-заглушки в `js/supabase-config.js` (`url`, `anonKey`, `configured: false`).
- Пока `configured: false` — авторизация работает в режиме заглушки (localStorage).
- Чтобы включить реальный Supabase: подставить ключи и поставить `configured: true`.
- Supabase client подключается через CDN в `index.html` и `auth.html`.

## Авторизация
- Модуль: `js/auth.js` (API: `Auth.register`, `Auth.login`, `Auth.logout`, `Auth.getCurrentUser`).
- Страница входа/регистрации: `auth.html` (email + пароль, без magic link).
- Виджет аккаунта: `#auth-widget` в правой колонке `index.html`.
