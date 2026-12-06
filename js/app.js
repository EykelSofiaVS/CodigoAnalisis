/* Shared interactions for public pages, portals, and self-study. */
(function () {
  "use strict";

  const toastRegion = document.querySelector(".toast-region");
  let editingAdminRow = null;

  function showToast(message, type) {
    if (!toastRegion) return;
    const toast = document.createElement("div");
    toast.className = "toast" + (type === "error" ? " error" : "");
    toast.setAttribute("role", "status");
    toast.textContent = message;
    toastRegion.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 4200);
  }

  function showFieldError(form, name, message) {
    const error = form.querySelector('[data-error="' + name + '"]');
    const field = form.elements[name];
    if (error) error.textContent = message;
    if (field && field.classList) field.classList.toggle("invalid", Boolean(message));
  }

  function validateEnrollment(form) {
    const values = new FormData(form);
    const name = String(values.get("name") || "").trim();
    const email = String(values.get("email") || "").trim();
    const phone = String(values.get("phone") || "").trim();
    const course = String(values.get("course") || "").trim();
    const modality = String(values.get("modality") || "").trim();
    const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    const errors = {
      name: name.length < 3 ? "Ingresa al menos 3 caracteres." : "",
      email: emailIsValid ? "" : "Ingresa un correo electrónico válido.",
      phone: /^\d{8}$/.test(phone) ? "" : "El teléfono debe tener exactamente 8 dígitos.",
      course: course ? "" : "Selecciona un curso.",
      modality: modality ? "" : "Selecciona una modalidad.",
      consent: values.get("consent") ? "" : "Debes aceptar para continuar."
    };
    Object.keys(errors).forEach(function (key) { showFieldError(form, key, errors[key]); });
    return !Object.keys(errors).some(function (key) { return errors[key]; });
  }

  function validateLogin(form) {
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    const emailError = !email ? "El correo es obligatorio." : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? "" : "Ingresa un correo válido.");
    const passwordError = password ? "" : "La contraseña es obligatoria.";
    showFieldError(form, "email", emailError);
    showFieldError(form, "password", passwordError);
    return !emailError && !passwordError;
  }

  document.querySelectorAll(".enrollment-form").forEach(function (form) {
    let sending = false;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (sending || !validateEnrollment(form)) return;
      sending = true;
      const button = form.querySelector('[type="submit"]');
      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Enviando solicitud...";
      window.setTimeout(function () {
        const submission = Object.fromEntries(new FormData(form).entries());
        try {
          const previous = JSON.parse(localStorage.getItem("ea-enrollments") || "[]");
          previous.push({ name: submission.name, email: submission.email, course: submission.course, modality: submission.modality, submittedAt: new Date().toISOString() });
          localStorage.setItem("ea-enrollments", JSON.stringify(previous));
        } catch (error) {
          console.warn("No se pudo guardar la solicitud localmente.", error);
        }
        form.reset();
        form.querySelectorAll(".field-error").forEach(function (field) { field.textContent = ""; });
        showToast("¡Solicitud enviada! Nuestro equipo te contactará pronto.");
        button.disabled = false;
        button.textContent = label;
        sending = false;
      }, 900);
    });
    form.querySelectorAll("input, select").forEach(function (field) {
      field.addEventListener("input", function () {
        const error = form.querySelector('[data-error="' + field.name + '"]');
        if (error && error.textContent) showFieldError(form, field.name, "");
      });
      field.addEventListener("change", function () {
        const error = form.querySelector('[data-error="' + field.name + '"]');
        if (error && error.textContent) showFieldError(form, field.name, "");
      });
    });
  });

  document.querySelectorAll(".login-form").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!validateLogin(form)) return;
      const email = form.elements.email.value.trim().toLowerCase();
      const password = form.elements.password.value;
      const users = {
        "estudiante@test.com": { page: "estudiante-dashboard.html", role: "student" },
        "profesor@test.com": { page: "profesor-dashboard.html", role: "teacher" },
        "admin@test.com": { page: "administrador-dashboard.html", role: "admin" }
      };
      if (password !== "123456" || !users[email]) {
        showToast("Correo o contraseña incorrectos. Revisa los datos de demostración.", "error");
        return;
      }
      if (form.elements.remember.checked) {
        try {
          localStorage.setItem("ea-remembered-user", email);
          localStorage.setItem("ea-auth-role", users[email].role);
        } catch (error) { console.warn("No se pudo guardar la sesión.", error); }
      } else {
        try {
          localStorage.removeItem("ea-remembered-user");
          localStorage.removeItem("ea-auth-role");
          sessionStorage.setItem("ea-auth-role", users[email].role);
        } catch (error) { console.warn("No se pudo actualizar la sesión.", error); }
      }
      showToast("Acceso correcto. Cargando tu portal...");
      window.setTimeout(function () { window.location.href = users[email].page; }, 500);
    });
    const toggle = form.querySelector(".password-toggle");
    if (toggle) toggle.addEventListener("click", function () {
      const password = form.elements.password;
      const visible = password.type === "password";
      password.type = visible ? "text" : "password";
      toggle.textContent = visible ? "Ocultar" : "Mostrar";
      toggle.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
    });
    const remembered = (function () { try { return localStorage.getItem("ea-remembered-user"); } catch (error) { return ""; } }());
    if (remembered && form.elements.email) {
      form.elements.email.value = remembered;
      form.elements.remember.checked = true;
    }
  });

  document.querySelectorAll("[data-demo-reset]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      showToast("Para restablecer el acceso, escribe a hola@executiveacademy.edu.");
    });
  });

  /* Hero carousel with accessible manual controls and autoplay. */
  const slides = Array.from(document.querySelectorAll(".slide"));
  const dots = document.querySelector(".carousel-dots");
  if (slides.length && dots) {
    let current = 0;
    let timer;
    slides.forEach(function (_, index) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot" + (index === 0 ? " active" : "");
      dot.setAttribute("aria-label", "Ir a diapositiva " + (index + 1));
      dot.addEventListener("click", function () { goTo(index); restart(); });
      dots.appendChild(dot);
    });
    const allDots = Array.from(dots.querySelectorAll("button"));
    function goTo(index) {
      slides[current].classList.remove("active");
      allDots[current].classList.remove("active");
      current = (index + slides.length) % slides.length;
      slides[current].classList.add("active");
      allDots[current].classList.add("active");
    }
    function restart() {
      window.clearInterval(timer);
      timer = window.setInterval(function () { goTo(current + 1); }, 5500);
    }
    document.querySelector(".carousel-prev").addEventListener("click", function () { goTo(current - 1); restart(); });
    document.querySelector(".carousel-next").addEventListener("click", function () { goTo(current + 1); restart(); });
    restart();
  }

  /* Public navigation drawer. */
  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", function () {
      const open = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.textContent = open ? "×" : "☰";
    });
    navLinks.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.textContent = "☰";
      });
    });
  }

  /* Portal sidebar navigation and self-study lessons. */
  document.querySelectorAll(".portal-page").forEach(function (portal) {
    const requiredRole = portal.dataset.portal;
    if (requiredRole) {
      let activeRole = "";
      try { activeRole = localStorage.getItem("ea-auth-role") || sessionStorage.getItem("ea-auth-role") || ""; }
      catch (error) { console.warn("No se pudo comprobar el acceso local.", error); }
      if (activeRole !== requiredRole) {
        window.location.replace("login.html");
        return;
      }
    }
    const sidebar = portal.querySelector(".sidebar");
    const mobileToggle = portal.querySelector(".mobile-sidebar-toggle");
    if (mobileToggle && sidebar) mobileToggle.addEventListener("click", function () { sidebar.classList.toggle("open"); });
    portal.querySelectorAll(".sidebar-bottom a").forEach(function (link) {
      if (link.textContent.toLowerCase().indexOf("cerrar sesión") !== -1) {
        link.addEventListener("click", function () {
          try {
            localStorage.removeItem("ea-auth-role");
            localStorage.removeItem("ea-remembered-user");
            sessionStorage.removeItem("ea-auth-role");
          } catch (error) { console.warn("No se pudo cerrar la sesión local.", error); }
        });
      }
    });
    const nav = portal.querySelector(".sidebar-nav");
    if (nav) nav.querySelectorAll("[data-target]").forEach(function (link) {
      link.addEventListener("click", function () {
        const target = link.dataset.target;
        portal.querySelectorAll(".portal-view").forEach(function (view) { view.classList.toggle("active", view.id === "view-" + target); });
        nav.querySelectorAll(".side-link").forEach(function (item) { item.classList.toggle("active", item === link); });
        if (sidebar) sidebar.classList.remove("open");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    portal.querySelectorAll("[data-go]").forEach(function (button) {
      button.addEventListener("click", function () {
        const target = button.dataset.go;
        portal.querySelectorAll(".portal-view").forEach(function (view) { view.classList.toggle("active", view.id === "view-" + target); });
        if (nav) nav.querySelectorAll(".side-link").forEach(function (item) { item.classList.toggle("active", item.dataset.target === target); });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  });

  document.querySelectorAll(".lesson-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      const resource = tab.dataset.lesson;
      const panel = tab.closest(".lesson-panel");
      panel.querySelectorAll(".lesson-tab").forEach(function (item) { item.classList.toggle("active", item === tab); });
      panel.querySelectorAll(".lesson-resource").forEach(function (item) { item.classList.toggle("active", item.id === "lesson-" + resource); });
    });
  });
  document.querySelectorAll("[data-mark-complete]").forEach(function (button) {
    button.addEventListener("click", function () {
      button.textContent = "✓ Lección completada";
      button.disabled = true;
      showToast("¡Progreso actualizado! Buen trabajo.");
    });
  });

  /* Reusable modal open/close behavior. */
  document.querySelectorAll("[data-open-modal]").forEach(function (trigger) {
    trigger.addEventListener("click", function () {
      const modal = document.getElementById(trigger.dataset.openModal);
      if (modal) {
        modal.classList.add("open");
        const first = modal.querySelector("input, select, textarea, button");
        if (first) first.focus();
      }
    });
  });
  document.querySelectorAll(".modal-backdrop").forEach(function (backdrop) {
    backdrop.addEventListener("click", function (event) {
      if (event.target === backdrop || event.target.closest(".modal-close")) backdrop.classList.remove("open");
    });
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") document.querySelectorAll(".modal-backdrop.open").forEach(function (modal) { modal.classList.remove("open"); });
  });

  document.querySelectorAll(".modal-form").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const modal = form.closest(".modal-backdrop");
      if (form.matches("[data-admin-edit]")) {
        if (editingAdminRow) {
          editingAdminRow.cells[0].textContent = form.elements.displayName.value.trim();
          editingAdminRow.cells[1].textContent = form.elements.detail.value.trim();
        }
        editingAdminRow = null;
      } else if (modal && modal.id === "user-modal") {
        const values = new FormData(form);
        const row = document.querySelector("#view-usuarios .searchable-table tbody").insertRow();
        [values.get("name"), values.get("email"), values.get("role")].forEach(function (value) {
          row.insertCell().textContent = String(value).trim();
        });
        const statusCell = row.insertCell();
        const status = document.createElement("span");
        status.className = "status status-submitted";
        status.textContent = "Activo";
        statusCell.appendChild(status);
        const actions = row.insertCell();
        actions.innerHTML = '<button class="text-button" data-edit-row>Editar</button> · <button class="text-button" data-delete-row>Desactivar</button>';
        bindAdminRowActions(row);
      } else if (modal && modal.id === "course-modal") {
        const values = new FormData(form);
        const row = document.querySelector("#view-cursos .searchable-table tbody").insertRow();
        [values.get("name"), values.get("level"), values.get("modality"), "0"].forEach(function (value) {
          row.insertCell().textContent = String(value).trim();
        });
        const statusCell = row.insertCell();
        const status = document.createElement("span");
        status.className = "status status-submitted";
        status.textContent = "Activo";
        statusCell.appendChild(status);
        const actions = row.insertCell();
        actions.innerHTML = '<button class="text-button" data-edit-row>Editar</button> · <button class="text-button" data-delete-row>Eliminar</button>';
        bindAdminRowActions(row);
      }
      showToast(form.dataset.success || "Cambios guardados correctamente.");
      if (modal) modal.classList.remove("open");
      form.reset();
    });
  });

  /* Upload checks enforce the requested formats and size in the browser. */
  const uploadRules = {
    student: { extensions: [".pdf", ".docx", ".xlsx", ".pptx", ".zip"], max: 20 * 1024 * 1024, label: "PDF, DOCX, XLSX, PPTX o ZIP", size: "20 MB" },
    "teacher-material": { extensions: [".pdf", ".docx", ".xlsx", ".pptx", ".png", ".jpg", ".jpeg", ".zip"], max: 25 * 1024 * 1024, label: "PDF, DOCX, XLSX, PPTX, PNG, JPG o ZIP", size: "25 MB" },
    "teacher-video": { extensions: [".mp4"], max: 500 * 1024 * 1024, label: "MP4", size: "500 MB" }
  };
  document.querySelectorAll(".upload-form").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const rule = uploadRules[form.dataset.upload] || uploadRules.student;
      const fileInput = form.querySelector('input[type="file"]');
      const file = fileInput && fileInput.files[0];
      if (!file) {
        showToast("Selecciona un archivo antes de continuar.", "error");
        return;
      }
      const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      if (rule.extensions.indexOf(extension) === -1) {
        showToast("Formato no permitido. Usa: " + rule.label + ".", "error");
        return;
      }
      if (file.size > rule.max) {
        showToast("El archivo supera el límite de " + rule.size + ".", "error");
        return;
      }
      const button = form.querySelector('[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      const originalLabel = button.textContent;
      button.textContent = "Subiendo...";
      window.setTimeout(function () {
        showToast(form.dataset.upload === "student" ? "¡Entrega recibida correctamente!" : "¡Recurso publicado correctamente!");
        button.disabled = false;
        button.textContent = originalLabel;
        form.reset();
        const backdrop = form.closest(".modal-backdrop");
        if (backdrop) backdrop.classList.remove("open");
      }, 700);
    });
  });

  /* Lightweight client-side tables: search, role/status filtering, and demo row actions. */
  document.querySelectorAll(".portal-view").forEach(function (view) {
    const search = view.querySelector(".table-search");
    const filter = view.querySelector(".table-filter");
    const table = view.querySelector(".searchable-table");
    function filterRows() {
      if (!table) return;
      const query = search ? search.value.toLowerCase().trim() : "";
      const selected = filter ? filter.value.toLowerCase() : "";
      table.querySelectorAll("tbody tr").forEach(function (row) {
        const matchesText = row.textContent.toLowerCase().indexOf(query) !== -1;
        const matchesFilter = !selected || row.textContent.toLowerCase().indexOf(selected) !== -1;
        row.hidden = !(matchesText && matchesFilter);
      });
    }
    if (search) search.addEventListener("input", filterRows);
    if (filter) filter.addEventListener("change", filterRows);
  });
  function bindAdminRowActions(row) {
    row.querySelectorAll("[data-delete-row]").forEach(function (button) {
      button.addEventListener("click", function () {
      const row = button.closest("tr");
      if (!row) return;
      const cell = row.querySelector("td:nth-child(4)");
      if (cell && cell.querySelector(".status")) {
        cell.querySelector(".status").textContent = "Inactivo";
        cell.querySelector(".status").className = "status status-late";
      } else {
        row.remove();
      }
      showToast("Registro actualizado en la vista de demostración.");
      });
    });
    row.querySelectorAll("[data-edit-row]").forEach(function (button) {
      button.addEventListener("click", function () {
        const form = document.querySelector("[data-admin-edit]");
        const modal = document.getElementById("edit-record-modal");
        if (!form || !modal) return;
        editingAdminRow = row;
        form.elements.displayName.value = row.cells[0].textContent.trim();
        form.elements.detail.value = row.cells[1].textContent.trim();
        modal.classList.add("open");
      });
    });
  }
  document.querySelectorAll(".searchable-table tbody tr").forEach(bindAdminRowActions);
  document.querySelectorAll("[data-approve]").forEach(function (button) {
    button.addEventListener("click", function () {
      const row = button.closest("tr");
      const status = row && row.querySelector(".status");
      if (status) {
        status.textContent = "Aprobada";
        status.className = "status status-submitted";
        button.textContent = "Aprobada";
        button.disabled = true;
        showToast("Solicitud aprobada en la vista de demostración.");
      }
    });
  });
  document.querySelectorAll("[data-show-students]").forEach(function (button) {
    button.addEventListener("click", function () {
      const list = document.getElementById("student-list");
      if (list) {
        list.classList.toggle("hidden");
        list.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  });
  document.querySelectorAll("[data-download]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      showToast("Este recurso es un ejemplo de demostración.");
    });
  });

  document.querySelectorAll(".pagination").forEach(function (pagination) {
    pagination.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        pagination.querySelectorAll("button").forEach(function (item) { item.classList.remove("current"); });
        if (/^\d+$/.test(button.textContent.trim())) button.classList.add("current");
        showToast("Página de demostración seleccionada.");
      });
    });
  });
}());
