/* ============================================================
   AUTH.JS — Регистрация и вход (email + пароль)
   ------------------------------------------------------------
   Работает в двух режимах:
   1) Реальный режим (configured: true) — Supabase Auth.
   2) Режим заглушки — данные временно в localStorage.
   ============================================================ */

(function () {
  "use strict";

  var cfg = window.SUPABASE_CONFIG || { url: "", anonKey: "", configured: false };

  var SESSION_KEY = "krasnaya_kniga_session";
  var _client = null;
  var _initialized = false;

  function isConfigured() {
    return !!cfg.configured && cfg.url.indexOf("your-project") === -1 && !!cfg.anonKey;
  }

  function getSupabase() {
    if (_client) return _client;
    if (!window.supabase) {
      throw new Error("Supabase client не загружен. Подключите CDN-скрипт.");
    }
    _client = window.supabase.createClient(cfg.url, cfg.anonKey);
    return _client;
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
    return typeof pass === "string" && pass.length >= 6;
  }

  function showStatus(el, message, isError) {
    if (!el) return;
    el.textContent = message;
    el.className = "auth-status " + (isError ? "error" : "ok");
    el.style.display = "block";
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  // --- Инициализация: привязка к Supabase Auth (реальный режим) ---
  function initReal() {
    if (_initialized || !isConfigured()) return;
    _initialized = true;

    var sb;
    try {
      sb = getSupabase();
    } catch (e) {
      return;
    }

    // Синхронизируем локальную сессию со статусом Supabase
    sb.auth.getSession().then(function (res) {
      if (res.data && res.data.session && res.data.session.user) {
        setSession({ email: res.data.session.user.email, id: res.data.session.user.id });
      } else {
        setSession(null);
      }
      window.Auth.notifyListeners();
    }).catch(function () {});

    // Подписка на изменения статуса входа
    sb.auth.onAuthStateChange(function (event, session) {
      if (session && session.user) {
        setSession({ email: session.user.email, id: session.user.id });
      } else {
        setSession(null);
      }
      window.Auth.notifyListeners();
    });
  }

  // --- Публичное API ---
  window.Auth = {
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
          getSupabase()
            .auth.signUp({ email: email, password: password })
            .then(function (res) {
              if (res.error) return reject(res.error);
              // hasSession=false → в проекте включено подтверждение email,
              // пользователь ещё не авторизован (ждёт подтверждения).
              resolve({ user: res.data.user, hasSession: !!(res.data && res.data.session) });
            })
            .catch(reject);
        } else {
          // --- Режим заглушки ---
          var users = JSON.parse(localStorage.getItem("krasnaya_kniga_users")) || {};
          if (users[email]) {
            return reject(new Error("Пользователь с таким email уже зарегистрирован."));
          }
          users[email] = { email: email, password: password, createdAt: new Date().toISOString() };
          localStorage.setItem("krasnaya_kniga_users", JSON.stringify(users));
          setSession({ email: email, loggedInAt: new Date().toISOString() });
          resolve({ user: { email: email } });
        }
      });
    },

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
          var users = JSON.parse(localStorage.getItem("krasnaya_kniga_users")) || {};
          var u = users[email];
          if (!u || u.password !== password) {
            return reject(new Error("Неверный email или пароль."));
          }
          setSession({ email: email, loggedInAt: new Date().toISOString() });
          resolve({ user: { email: email } });
        }
      });
    },

    logout: function () {
      if (isConfigured()) {
        try {
          getSupabase().auth.signOut();
        } catch (e) { /* ignore */ }
      }
      setSession(null);
      window.Auth.notifyListeners();
    },

    getCurrentUser: function () {
      var s = getSession();
      if (s && s.email) return { email: s.email };
      return null;
    },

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

  // Автоматическая инициализация
  document.addEventListener("DOMContentLoaded", function () {
    initReal();
    window.Auth.initWidget();
    window.Auth.onAuthChange(function () {
      window.Auth.initWidget();
    });
  });
})();
