/* ============================================================
   AUTH.JS — Регистрация и вход (email + пароль)
   ------------------------------------------------------------
   Работает в двух режимах:
   1) Режим ЗАГЛУШКИ (по умолчанию) — Supabase не настроен,
      данные пользователей временно хранятся в localStorage.
   2) Реальный режим — когда в supabase-config.js указаны
      настоящие ключи, используется Supabase Auth.
   ============================================================ */

(function () {
  "use strict";

  var cfg = window.SUPABASE_CONFIG || { url: "", anonKey: "", configured: false };

  // Имя ключа localStorage для хранения пользователей в режиме заглушки
  var USERS_KEY = "krasnaya_kniga_users";
  var SESSION_KEY = "krasnaya_kniga_session";

  // --- Вспомогательные функции ------------------------------------

  function isConfigured() {
    return !!cfg.configured && cfg.url.indexOf("your-project") === -1;
  }

  function getSupabase() {
    if (!window.supabase) {
      throw new Error("Supabase client не загружен. Подключите CDN-скрипт.");
    }
    return window.supabase.createClient(cfg.url, cfg.anonKey);
  }

  function getStoredUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function saveStoredUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function validatePassword(pass) {
    // Минимум 6 символов
    return typeof pass === "string" && pass.length >= 6;
  }

  function showStatus(el, message, isError) {
    if (!el) return;
    el.textContent = message;
    el.className = "auth-status " + (isError ? "error" : "ok");
    el.style.display = "block";
  }

  // --- Публичное API ------------------------------------------------

  window.Auth = {
    /**
     * Регистрация нового пользователя (email + пароль).
     * Возвращает Promise. При успехе — объект { user }.
     */
    register: function (email, password) {
      return new Promise(function (resolve, reject) {
        email = (email || "").trim().toLowerCase();

        if (!validateEmail(email)) {
          return reject(new Error("Введите корректный email."));
        }
        if (!validatePassword(password)) {
          return reject(new Error("Пароль должен содержать минимум 6 символов."));
        }

        if (isConfigured()) {
          // --- Реальный Supabase ---
          getSupabase()
            .auth.signUp({ email: email, password: password })
            .then(function (res) {
              if (res.error) return reject(res.error);
              resolve({ user: res.data.user });
            })
            .catch(reject);
        } else {
          // --- Режим заглушки (localStorage) ---
          var users = getStoredUsers();
          if (users[email]) {
            return reject(new Error("Пользователь с таким email уже зарегистрирован."));
          }
          users[email] = { email: email, password: password, createdAt: new Date().toISOString() };
          saveStoredUsers(users);
          setSession({ email: email, loggedInAt: new Date().toISOString() });
          resolve({ user: { email: email } });
        }
      });
    },

    /**
     * Вход по email и паролю.
     */
    login: function (email, password) {
      return new Promise(function (resolve, reject) {
        email = (email || "").trim().toLowerCase();

        if (!validateEmail(email) || !password) {
          return reject(new Error("Введите email и пароль."));
        }

        if (isConfigured()) {
          getSupabase()
            .auth.signInWithPassword({ email: email, password: password })
            .then(function (res) {
              if (res.error) return reject(res.error);
              resolve({ user: res.data.user });
            })
            .catch(reject);
        } else {
          var users = getStoredUsers();
          var u = users[email];
          if (!u || u.password !== password) {
            return reject(new Error("Неверный email или пароль."));
          }
          setSession({ email: email, loggedInAt: new Date().toISOString() });
          resolve({ user: { email: email } });
        }
      });
    },

    /**
     * Выход из аккаунта.
     */
    logout: function () {
      if (isConfigured()) {
        try {
          getSupabase().auth.signOut();
        } catch (e) { /* ignore */ }
      }
      setSession(null);
      window.Auth.notifyListeners();
    },

    /**
     * Текущий пользователь (или null).
     */
    getCurrentUser: function () {
      var s = getSession();
      if (s && s.email) return { email: s.email };
      return null;
    },

    /**
     * Проверка: зарегистрирован ли уже email (только в режиме заглушки).
     */
    isRegistered: function (email) {
      email = (email || "").trim().toLowerCase();
      return !!getStoredUsers()[email];
    },

    // --- Простые подписки на изменение статуса входа ---
    _listeners: [],
    onAuthChange: function (fn) {
      window.Auth._listeners.push(fn);
    },
    notifyListeners: function () {
      var user = window.Auth.getCurrentUser();
      window.Auth._listeners.forEach(function (fn) {
        try { fn(user); } catch (e) {}
      });
    },

    /**
     * Обновляет UI входа/выхода в виджете.
     */
    initWidget: function () {
      var widget = document.getElementById("auth-widget");
      if (!widget) return;

      var user = window.Auth.getCurrentUser();

      if (user) {
        widget.innerHTML =
          '<div class="auth-user">' +
          '  <div class="auth-user-email">👤 ' + escapeHtml(user.email) + '</div>' +
          '  <button type="button" class="btn btn-primary btn-full" id="auth-logout-btn">Выйти</button>' +
          '</div>';
        var logoutBtn = document.getElementById("auth-logout-btn");
        if (logoutBtn) {
          logoutBtn.addEventListener("click", function () {
            window.Auth.logout();
          });
        }
      } else {
        widget.innerHTML =
          '<div class="auth-guest">' +
          '  <p class="auth-hint">Войдите, чтобы сохранять избранное и заметки.</p>' +
          '  <a href="auth.html" class="btn btn-primary btn-full">Войти / Зарегистрироваться</a>' +
          '</div>';
      }
    }
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  // Автоматически инициализируем виджет при загрузке страницы
  document.addEventListener("DOMContentLoaded", function () {
    window.Auth.initWidget();
  });
})();
