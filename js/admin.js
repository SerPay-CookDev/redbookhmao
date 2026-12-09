/* ============================================================
   ADMIN PANEL — Контент через Supabase
   ------------------------------------------------------------
   Автоматически инициализируется при загрузке admin.html.
   Работает только если SUPABASE_CONFIG.configured === true.
   Иначе показывает статус "заглушка" и использует фолбэк (localStorage).
   ------------------------------------------------------------
   API модуля admin:
     init()            — вызывать при старте (загружает список блоков)
     loadSection()     — переключение раздела
     saveBlock()       — сохранить новый/измененный блок
     deleteBlock(id)   — удалить блок по id
     clearForm()       — очистить форму
   ------------------------------------------------------------
   Зависимости (уже подключены в admin.html):
     - @supabase/supabase-js (CDN)
     - js/supabase-config.js (url, anonKey, configured)
     - js/auth.js (Auth API)
     - js/content.js (render logic for frontend)
   ============================================================ */

(function () {
    "use strict";

    // Проверяем, настроен ли Supabase
    var configured = !!(window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.configured);
    var supaEl = document.getElementById("supabase-status");
    if (supaEl) {
        supaEl.textContent = configured ? "✅ Подключен" : "⚠️ Заглушка";
        supaEl.className = configured ? "ok" : "error";
    }

    // Инициализация Supabase клиента
    var supa = null;
    if (configured) {
        try {
            supa = window.getSupabase
                ? window.getSupabase()
                : window.supabase.createClient(
                      window.SUPABASE_CONFIG.url,
                      window.SUPABASE_CONFIG.anonKey
                  );
        } catch (e) {
            console.warn("Supabase init error:", e);
            supa = null;
        }
    }

    // Текущий раздел и список блоков
    var currentSection = "animals"; //默认

    // Элементы DOM
    var sectionSelect = document.getElementById("section-select");
    var sectionName = document.getElementById("section-name");
    var contentList = document.getElementById("content-list");
    var contentForm = document.getElementById("content-form");
    var formBlockId = document.getElementById("form-block-id");
    var formSection = document.getElementById("form-section");
    var formBlockType = document.getElementById("form-block-type");
    var formTitle = document.getElementById("form-title");
    var formText = document.getElementById("form-text");
    var formImage = document.getElementById("form-image");
    var formSort = document.getElementById("form-sort");

    // Инициализация при загрузке
    document.addEventListener("DOMContentLoaded", function () {
        // Устанавливаем статус configured
        if (configured && supa) {
            // Подписываемся на изменения сессии Supabase, чтобы перезагружать список
            supa.auth.getSession().then(function (session) {
                if (session) {
                    // Пользователь авторизован — загружаем контент
                    loadSection("animals");
                } else {
                    // Не авторизован — показываем статику или редиректим
                    showAuthHint();
                }
            });
        } else {
            // Режим заглушки: читаем из localStorage (если был сохранен контент)
            loadSectionFromLocalStorage("animals");
        }

        // Обработчики
        if (sectionSelect) {
            sectionSelect.addEventListener("change", function () {
                var val = this.value;
                currentSection = val;
                if (sectionName) sectionName.textContent = val[0].toUpperCase() + val.slice(1);
                loadSection(val);
            });
        }

        if (contentForm) {
            contentForm.addEventListener("submit", function (e) {
                e.preventDefault();
                saveBlock();
            });
        }

        if (formBlockType) {
            formBlockType.addEventListener("change", toggleFormFields);
        }
    });

    // Переключение полей формы в зависимости от типа блока
    function toggleFormFields() {
        var type = formBlockType.value;
        // Сначала скрываем все строки
        ["form-title-row", "form-text-row", "form-image-row", "form-sort-row"].forEach(function (id) {
            var row = document.getElementById(id);
            if (row) row.style.display = "none";
        });
        // Показываем нужные
        if (type === "title" || type === "heading" || type === "meta") {
            document.getElementById("form-title-row").style.display = "block";
        }
        if (type === "paragraph" || type === "info") {
            document.getElementById("form-text-row").style.display = "block";
        }
        if (type === "list" || type === "table" || type === "cards") {
            document.getElementById("form-text-row").style.display = "block";
            document.getElementById("form-image-row").style.display = "block";
        }
        if (type === "cards") {
            document.getElementById("form-title-row").style.display = "block"; // для заголовка карточки
        }
    }

    // Очистка формы
    function clearForm() {
        if (formBlockId) formBlockId.value = "";
        formBlockType.selectedIndex = 0;
        formTitle.value = "";
        formText.value = "";
        formImage.value = "";
        formSort.value = "0";
        toggleFormFields();
    }

    // Загрузка списка блоков для выбранного раздела
    function loadSection(section) {
        if (!supa) {
            // Режим заглушки
            loadSectionFromLocalStorage(section);
            return;
        }

        // Показываем индикатор загрузки
        if (contentList) {
            contentList.innerHTML = "<p>Загрузка…</p>";
        }

        // Читаем из таблицы content
        supa.from("content").select("*").eq("section", section).order("sort_order", { ascending: true }).then(function (resp) {
            var data = resp.data || [];
            renderContentList(data);
        }).catch(function (err) {
            console.error("Supabase content load error:", err);
            if (contentList) contentList.innerHTML = "<p style='color:red'>Ошибка загрузки из БД</p>";
        });
    }

    // Рендеринг списка блоков в админке
    function renderContentList(rows) {
        if (!contentList) return;
        if (!rows || rows.length === 0) {
            contentList.innerHTML = "<p>Блоков нет. Добавьте первый.</p>";
            return;
        }

        var html = "";
        rows.forEach(function (r, i) {
            var blockType = r.block_type || "paragraph";
            var title = r.title || "";
            var textPreview = r.text ? (typeof r.text === "string" ? r.text.substring(0, 50) + (r.text.length > 50 ? "…" : "") : JSON.stringify(r.text).substring(0, 50) + "…") : "";
            var sortOrder = r.sort_order || 0;

            html += '<div class="admin-block-row" data-id="' + r.id + '">';
            html += '<span class="admin-block-sort">' + (i + 1) + ".</span> ";
            html += '<span class="admin-block-type">' + blockType + "</span> ";
            html += '<span class="admin-block-title">' + (title ? truncateHTML(title, 30) : "(без заголовка)") + "</span> ";
            html += '<span class="admin-block-text">' + textPreview + "</span> ";
            html += '<button class="admin-block-btn-delete" onclick="adminDeleteBlock(\'' + r.id + '\')">×</button>';
            html += "</div>";
        });
        contentList.innerHTML = html;
    }

    // Удаление блока
    function adminDeleteBlock(id) {
        if (!confirm("Удалить блок?")) return;
        if (!supa) { alert("Режим заглушки: удаление невозможно"); return; }
        supa.from("content").delete().eq("id", id).then(function () {
            loadSection(currentSection);
        }).catch(function (err) {
            console.error("Delete error:", err);
            alert("Ошибка при удалении");
        });
    }

    // Сохранение блока (нового или редактирования существующего)
    function saveBlock() {
        if (!supa) {
            // Режим заглушки: сохраняем в localStorage
            saveToLocalStorage();
            loadSection(currentSection);
            return;
        }

        var blockId = formBlockId.value;
        var section = formSection.value || currentSection;
        var blockType = formBlockType.value;
        var title = formTitle.value.trim();
        var text = formText.value.trim();
        var image = formImage.value.trim() || null;
        var sortOrder = parseInt(formSort.value, 10) || 0;

        var payload = {
            section: section,
            block_type: blockType,
            title: title || null,
            text: text || null,
            image: image,
            sort_order: sortOrder,
            created_at: new Date().toISOString()
        };

        if (blockId) {
            // Обновить существующий
            supa.from("content").update(payload).eq("id", blockId).then(function () {
                loadSection(section);
                clearForm();
            }).catch(function (err) {
                console.error("Update error:", err);
                alert("Ошибка при обновлении");
            });
        } else {
            // Добавить новый
            supa.from("content").insert(payload).then(function () {
                loadSection(section);
                clearForm();
            }).catch(function (err) {
                console.error("Insert error:", err);
                alert("Ошибка при сохранении");
            });
        }
    }

    // Режим заглушки: localStorage
    function saveToLocalStorage() {
        var key = "krasnaya_kniga_content_" + currentSection;
        var existing = JSON.parse(localStorage.getItem(key) || "[]");
        var blockType = formBlockType.value;
        var title = formTitle.value.trim();
        var text = formText.value.trim();
        var image = formImage.value.trim() || null;
        var sortOrder = parseInt(formSort.value, 10) || 0;

        var newBlock = {
            id: Date.now().toString(),
            section: currentSection,
            block_type: blockType,
            title: title || null,
            text: text || null,
            image: image,
            sort_order: sortOrder,
            created_at: new Date().toISOString()
        };

        existing.push(newBlock);
        // Сортируем по sort_order
        existing.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
        localStorage.setItem(key, JSON.stringify(existing));
    }

    function loadSectionFromLocalStorage(section) {
        currentSection = section;
        if (sectionName) sectionName.textContent = section[0].toUpperCase() + section.slice(1);
        var key = "krasnaya_kniga_content_" + section;
        var data = JSON.parse(localStorage.getItem(key) || "[]");
        renderContentList(data);
    }

    // Вспомогательная функция обрезки HTML
    function truncateHTML(str, len) {
        if (!str) return "";
        str = str.replace(/<[^>]+>/g, ""); // strip tags for preview
        return str.length > len ? str.substring(0, len) + "…" : str;
    }

    // Показ подсказки о необходимости авторизации
    function showAuthHint() {
        if (contentList) {
            contentList.innerHTML = "<p>Для управления контентом войдите в аккаунт Supabase.</p>";
        }
    }
})();

// Глобальная функция удаления блока (для onclick в HTML)
function adminDeleteBlock(id) {
    if (!confirm("Удалить блок?")) return;
    if (!supa) { alert("Режим заглушки: удаление невозможно"); return; }
    supa.from("content").delete().eq("id", id).then(function () {
        loadSection(currentSection);
    }).catch(function (err) {
        console.error("Delete error:", err);
        alert("Ошибка при удалении");
    });
}

// Экспорт для использования извне
window.adminDeleteBlock = adminDeleteBlock;