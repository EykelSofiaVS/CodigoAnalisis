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

  const studyVideo = document.querySelector(".study-video");
  if (studyVideo) {
    const videoFrame = document.createElement("iframe");
    videoFrame.className = "video-player study-video";
    videoFrame.src = "https://www.youtube-nocookie.com/embed/ecF1y2bI2T4?rel=0";
    videoFrame.title = "Learn How To Talk About Your Daily Routine in English - Bob the Canadian";
    videoFrame.loading = "lazy";
    videoFrame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    videoFrame.allowFullscreen = true;
    studyVideo.replaceWith(videoFrame);
    const caption = document.querySelector("#lesson-video .resource-caption");
    if (caption) {
      caption.querySelector("h2").textContent = "Talk about your daily routine";
      caption.querySelector(".muted").textContent = "Lección de inglés · Bob the Canadian";
    }
  }

  const audioResource = document.querySelector(".audio-resource");
  if (audioResource) {
    audioResource.innerHTML = '<span class="resource-icon">♫</span><span class="tag">AUDIO · INGLÉS</span><h2>A day in my life</h2><p>Escucha una breve lección sobre la rutina diaria y repite las frases clave.</p><div class="audio-actions"><button class="button button-primary button-small" type="button" data-audio-play>▶ Escuchar</button><button class="button button-outline button-small" type="button" data-audio-pause>Pausar</button><button class="text-button" type="button" data-audio-stop>Detener</button></div><p class="audio-status muted" aria-live="polite">Listo para escuchar.</p><div class="audio-transcript"><b>Transcripción</b><p>I usually wake up at seven o’clock. I have breakfast at seven thirty. Then I go to work and start at nine. In the evening, I study English and read a book. What do you do every day?</p></div>';
    const audioScript = "I usually wake up at seven o'clock. I have breakfast at seven thirty. Then I go to work and start at nine. In the evening, I study English and read a book. What do you do every day?";
    const audioStatus = audioResource.querySelector(".audio-status");
    let activeUtterance = null;
    audioResource.querySelector("[data-audio-play]").addEventListener("click", function () {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        audioStatus.textContent = "Este navegador no admite la reproducción de audio.";
        showToast("Este navegador no admite la reproducción de audio.", "error");
        return;
      }
      activeUtterance = null;
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(audioScript);
      utterance.lang = "en-US";
      utterance.rate = 0.88;
      const englishVoice = window.speechSynthesis.getVoices().find(function (voice) { return voice.lang.toLowerCase().indexOf("en") === 0; });
      if (englishVoice) utterance.voice = englishVoice;
      activeUtterance = utterance;
      utterance.onend = function () {
        if (activeUtterance !== utterance) return;
        activeUtterance = null;
        audioStatus.textContent = "Audio finalizado. Presiona Escuchar para volver a reproducirlo.";
      };
      utterance.onerror = function () {
        if (activeUtterance !== utterance) return;
        activeUtterance = null;
        audioStatus.textContent = "No se pudo completar la reproducción.";
        showToast("No fue posible reproducir el audio.", "error");
      };
      audioStatus.textContent = "Reproduciendo audio en inglés...";
      window.speechSynthesis.speak(utterance);
    });
    audioResource.querySelector("[data-audio-pause]").addEventListener("click", function () {
      if (window.speechSynthesis && window.speechSynthesis.speaking) {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
          audioStatus.textContent = "Reproduciendo audio en inglés...";
        } else {
          window.speechSynthesis.pause();
          audioStatus.textContent = "Audio pausado.";
        }
      }
    });
    audioResource.querySelector("[data-audio-stop]").addEventListener("click", function () {
      activeUtterance = null;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      audioStatus.textContent = "Audio detenido.";
    });
    window.addEventListener("pagehide", function () {
      activeUtterance = null;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    });
  }

  const studentPortal = document.querySelector('.portal-page[data-portal="student"]');
  if (studentPortal) {
    studentPortal.querySelectorAll('a[href="matricula.html"]').forEach(function (link) {
      link.target = "_blank";
      link.rel = "noopener";
    });
    const recordingsView = studentPortal.querySelector("#view-grabaciones");
    const oldVideo = recordingsView && recordingsView.querySelector("video.video-player");
    if (oldVideo) {
      const videoFrame = document.createElement("iframe");
      videoFrame.className = "video-player recording-embed";
      videoFrame.title = "Daily routine English lesson";
      videoFrame.loading = "lazy";
      videoFrame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      videoFrame.allowFullscreen = true;
      oldVideo.replaceWith(videoFrame);

      const videoTitle = recordingsView.querySelector(".panel-wide h3");
      const videoDetails = recordingsView.querySelector(".panel-wide .muted");
      const library = recordingsView.querySelector(".dashboard-grid > .panel:not(.panel-wide)");
      const recordings = [
        { id: "ecF1y2bI2T4", title: "My daily routine: Talk about your day", course: "Inglés Básico · 45 min · 10 oct 2025", category: "Rutinas", teacher: "Bob the Canadian" },
        { id: "dAz3UmAKvDU", title: "Present simple: Everyday activities", course: "Inglés Básico · 32 min · 8 oct 2025", category: "Gramática", teacher: "Bob the Canadian" },
        { id: "bq6GBbh3uhU", title: "Daily routine: Easy English conversation", course: "Speaking Lab · 18 min · 5 oct 2025", category: "Conversación", teacher: "BBC Learning English" },
        { id: "99XSZHP0Wgk", title: "Our daily routines: Class lesson", course: "Inglés Básico · 40 min · 2 oct 2025", category: "Rutinas", teacher: "Bob the Canadian" },
        { id: "xap9JJYFx5Y", title: "Morning routines: Present simple", course: "Inglés Básico · 22 min · 28 sep 2025", category: "Gramática", teacher: "English With Presence" },
        { id: "3Mhoq1zfnYE", title: "Talk about your day in English", course: "Speaking Lab · 26 min · 24 sep 2025", category: "Conversación", teacher: "Mr. English Channel" }
      ];

      if (library) {
        library.innerHTML = '<h2>Explorar grabaciones</h2><div class="filter-row recording-filters"><input type="search" placeholder="Buscar clase..." aria-label="Buscar grabación" data-recording-search><select aria-label="Filtrar por tema" data-recording-filter><option value="">Todos los temas</option><option>Rutinas</option><option>Gramática</option><option>Conversación</option></select></div><p class="recording-count muted" aria-live="polite"></p><div class="recording-list" data-recording-list></div><div class="recording-navigation"><button class="button button-outline button-small" type="button" data-recording-prev>← Anterior</button><button class="button button-outline button-small" type="button" data-recording-next>Siguiente →</button></div>';
        const recordingList = library.querySelector("[data-recording-list]");
        const countLabel = library.querySelector(".recording-count");
        const searchField = library.querySelector("[data-recording-search]");
        const categoryFilter = library.querySelector("[data-recording-filter]");
        const previousButton = library.querySelector("[data-recording-prev]");
        const nextButton = library.querySelector("[data-recording-next]");
        let visibleRecordings = recordings.slice();
        let selectedRecording = recordings[0];
        const recordingButtons = recordings.map(function (recording) {
          const button = document.createElement("button");
          button.className = "recording-item";
          button.type = "button";
          button.setAttribute("aria-pressed", "false");
          const icon = document.createElement("span");
          icon.className = "recording-play-icon";
          icon.textContent = "▷";
          const content = document.createElement("span");
          const title = document.createElement("b");
          title.textContent = recording.title;
          const metadata = document.createElement("small");
          metadata.textContent = recording.category + " · " + recording.teacher;
          content.appendChild(title);
          content.appendChild(metadata);
          button.appendChild(icon);
          button.appendChild(content);
          button.addEventListener("click", function () { selectRecording(recording); });
          recordingList.appendChild(button);
          return { recording: recording, button: button };
        });

        function selectRecording(recording) {
          selectedRecording = recording;
          if (recordingsView.classList.contains("active") || recordingsView.dataset.visited === "true") {
            videoFrame.src = "https://www.youtube-nocookie.com/embed/" + recording.id + "?rel=0";
          }
          videoFrame.title = recording.title + " - " + recording.teacher;
          if (videoTitle) videoTitle.textContent = recording.title;
          if (videoDetails) videoDetails.textContent = recording.course + " · " + recording.teacher;
          recordingButtons.forEach(function (item) {
            const active = item.recording === recording;
            item.button.classList.toggle("active", active);
            item.button.setAttribute("aria-pressed", String(active));
          });
          updateRecordingNavigation();
        }

        function updateRecordingNavigation() {
          const selectedIndex = visibleRecordings.indexOf(selectedRecording);
          countLabel.textContent = visibleRecordings.length
            ? "Clase " + (selectedIndex < 0 ? 1 : selectedIndex + 1) + " de " + visibleRecordings.length
            : "No se encontraron grabaciones.";
          previousButton.disabled = visibleRecordings.length < 2;
          nextButton.disabled = visibleRecordings.length < 2;
        }

        function filterRecordings() {
          const query = searchField.value.trim().toLocaleLowerCase();
          const category = categoryFilter.value;
          visibleRecordings = recordings.filter(function (recording) {
            const searchText = (recording.title + " " + recording.teacher + " " + recording.category).toLocaleLowerCase();
            return (!query || searchText.indexOf(query) !== -1) && (!category || recording.category === category);
          });
          recordingButtons.forEach(function (item) {
            item.button.hidden = visibleRecordings.indexOf(item.recording) === -1;
          });
          if (visibleRecordings.indexOf(selectedRecording) === -1 && visibleRecordings.length) selectRecording(visibleRecordings[0]);
          updateRecordingNavigation();
        }

        function moveRecording(step) {
          if (visibleRecordings.length < 2) return;
          const index = visibleRecordings.indexOf(selectedRecording);
          selectRecording(visibleRecordings[(index + step + visibleRecordings.length) % visibleRecordings.length]);
        }

        searchField.addEventListener("input", filterRecordings);
        categoryFilter.addEventListener("change", filterRecordings);
        previousButton.addEventListener("click", function () { moveRecording(-1); });
        nextButton.addEventListener("click", function () { moveRecording(1); });
        const recordingsLink = studentPortal.querySelector('.sidebar-nav [data-target="grabaciones"]');
        if (recordingsLink) recordingsLink.addEventListener("click", function () {
          recordingsView.dataset.visited = "true";
          selectRecording(selectedRecording);
        });
        selectRecording(selectedRecording);
      }
    }
  }

  document.querySelectorAll("[data-mark-complete]").forEach(function (button) {
    button.addEventListener("click", function () {
      button.textContent = "✓ Lección completada";
      button.disabled = true;
      showToast("¡Progreso actualizado! Buen trabajo.");
    });
  });

  /* Administrative role permissions (demo only). Each role has its own catalog. */
  const roleCatalog = {
    Estudiante: ["Consultar cursos propios", "Acceder a contenidos y materiales", "Consultar y entregar tareas", "Consultar calificaciones y retroalimentación", "Acceder a autoestudio"],
    Profesor: ["Consultar grupos y estudiantes asignados", "Registrar y modificar clases", "Publicar materiales y grabaciones", "Crear tareas", "Consultar entregas", "Calificar y registrar retroalimentación"],
    Administrador: ["Gestionar usuarios", "Gestionar cursos", "Gestionar solicitudes de matrícula", "Asignar roles", "Administrar permisos"]
  };
  const rolePermissions = {};
  Object.keys(roleCatalog).forEach(function (role) {
    rolePermissions[role] = Object.fromEntries(roleCatalog[role].map(function (permission) { return [permission, true]; }));
  });
  const roleForm = document.querySelector("[data-role-permissions]");
  function renderRolePermissions(role) {
    if (!roleForm || !roleCatalog[role]) return;
    const list = roleForm.querySelector("[data-role-permission-list]");
    list.replaceChildren();
    roleCatalog[role].forEach(function (permission) {
      const label = document.createElement("label");
      label.className = "role-permission-row";
      const text = document.createElement("span");
      text.textContent = permission;
      const select = document.createElement("select");
      select.dataset.permission = permission;
      select.setAttribute("aria-label", permission);
      select.add(new Option("Activado", "active"));
      select.add(new Option("Desactivado", "inactive"));
      select.value = rolePermissions[role][permission] ? "active" : "inactive";
      label.append(text, select);
      list.appendChild(label);
    });
  }
  function renderPermissionTable() {
    const body = document.querySelector("#view-permisos tbody");
    if (!body) return;
    body.replaceChildren();
    const roles = Object.keys(roleCatalog);
    roles.forEach(function (owner) {
      roleCatalog[owner].forEach(function (permission) {
        const row = body.insertRow();
        row.insertCell().textContent = permission;
        roles.forEach(function (role) {
          const cell = row.insertCell();
          const applies = role === owner;
          const enabled = applies && rolePermissions[role][permission];
          cell.textContent = enabled ? "Activado" : (applies ? "Desactivado" : "—");
          cell.className = enabled ? "yes" : (applies ? "permission-off" : "");
          if (!applies) cell.setAttribute("aria-label", "No aplica al rol");
        });
      });
    });
  }
  if (roleForm) {
    roleForm.elements.role.addEventListener("change", function () { renderRolePermissions(this.value); });
    roleForm.querySelector("[data-cancel-role]").addEventListener("click", function () {
      roleForm.closest(".modal-backdrop").classList.remove("open");
    });
    renderPermissionTable();
  }

  /* Reusable modal open/close behavior. */
  document.querySelectorAll("[data-open-modal]").forEach(function (trigger) {
    trigger.addEventListener("click", function () {
      const modal = document.getElementById(trigger.dataset.openModal);
      if (modal) {
        if (modal.id === "role-modal" && roleForm) {
          roleForm.elements.role.value = trigger.dataset.configureRole || "Estudiante";
          renderRolePermissions(roleForm.elements.role.value);
        }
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
      if (form.matches("[data-role-permissions]")) {
        const role = form.elements.role.value;
        form.querySelectorAll("[data-permission]").forEach(function (select) {
          rolePermissions[role][select.dataset.permission] = select.value === "active";
        });
        renderPermissionTable();
        showToast("Permisos de " + role + " actualizados correctamente.");
        modal.classList.remove("open");
        return;
      } else if (form.matches("[data-admin-edit]")) {
        if (editingAdminRow) {
          editingAdminRow.cells[0].textContent = form.elements.displayName.value.trim();
          editingAdminRow.cells[1].textContent = form.elements.detail.value.trim();
          refreshTable(editingAdminRow);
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
        status.className = "status";
        statusCell.appendChild(status);
        const actions = row.insertCell();
        actions.innerHTML = '<button class="text-button" data-edit-row>Editar</button> · <button class="text-button" data-toggle-status></button>';
        setAdminRowStatus(row, values.get("status") || "Activo");
        bindAdminRowActions(row);
        updateUserCount();
        refreshTable(row);
      } else if (modal && modal.id === "course-modal") {
        const values = new FormData(form);
        const row = document.querySelector("#view-cursos .searchable-table tbody").insertRow();
        [values.get("name"), values.get("level"), values.get("modality"), "0"].forEach(function (value) {
          row.insertCell().textContent = String(value).trim();
        });
        const statusCell = row.insertCell();
        const status = document.createElement("span");
        status.className = "status";
        statusCell.appendChild(status);
        const actions = row.insertCell();
        actions.innerHTML = '<button class="text-button" data-edit-row>Editar</button> · <button class="text-button" data-toggle-status></button>';
        setAdminRowStatus(row, values.get("status") || "Activo");
        bindAdminRowActions(row);
        refreshTable(row);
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

  /* Lightweight client-side tables: search, exact role/status filters and demo actions. */
  const tableFilters = new Map();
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
        let matchesFilter = !selected;
        if (selected) {
          if (view.id === "view-usuarios") {
            matchesFilter = row.cells[2].textContent.trim().toLowerCase() === selected;
          } else if (view.id === "view-cursos" || view.id === "view-solicitudes") {
            const status = row.querySelector(".status");
            matchesFilter = Boolean(status && status.textContent.trim().toLowerCase() === selected);
          } else {
            matchesFilter = row.textContent.toLowerCase().indexOf(selected) !== -1;
          }
        }
        row.hidden = !(matchesText && matchesFilter);
      });
    }
    tableFilters.set(view, filterRows);
    if (search) search.addEventListener("input", filterRows);
    if (filter) filter.addEventListener("change", filterRows);
  });
  function refreshTable(row) {
    const filterRows = tableFilters.get(row.closest(".portal-view"));
    if (filterRows) filterRows();
  }
  function updateUserCount() {
    const count = document.querySelector("[data-admin-user-count]");
    if (count) count.textContent = "Mostrando " + document.querySelectorAll("#view-usuarios tbody tr").length + " usuarios de demostración";
  }
  function setAdminRowStatus(row, state) {
    const status = row.querySelector(".status");
    const button = row.querySelector("[data-toggle-status]");
    if (!status || !button) return;
    const active = state === "Activo";
    status.textContent = active ? "Activo" : "Inactivo";
    status.className = "status " + (active ? "status-submitted" : "status-late");
    button.textContent = active ? "Desactivar" : "Activar";
    button.classList.toggle("action-danger", active);
  }
  /* Confirmación visual exclusiva de las acciones administrativas. */
function confirmAdminAction(options) {
    const dialog = document.getElementById("confirm-modal");

    if (!dialog || dialog.open) return Promise.resolve(false);

    const accept = dialog.querySelector("[data-confirm-accept]");

    dialog.querySelector("[data-confirm-title]").textContent = options.title;

    dialog.querySelector("[data-confirm-message]").textContent = options.message;

    dialog.querySelector("[data-confirm-icon]").textContent = options.danger ? "!" : "✓";

    dialog.dataset.danger = String(options.danger);

    accept.textContent = options.confirmText;

    accept.className = "button " + (
        options.danger ? "admin-confirm-danger" : "button-primary"
    );

    dialog.returnValue = "cancel";

    return new Promise(function (resolve) {
        dialog.addEventListener("close", function () {
            resolve(dialog.returnValue === "accept");
        }, { once: true });

        dialog.showModal();
    });
}
  function bindAdminRowActions(row) {
    row.querySelectorAll("[data-toggle-status]").forEach(function (button) {
      const status = row.querySelector(".status");
      if (!status) return;
      setAdminRowStatus(row, status.textContent.trim());
     button.addEventListener("click", async function () {
        const next = status.textContent.trim() === "Activo" ? "Inactivo" : "Activo";
        const action = next === "Activo" ? "activar" : "desactivar";
        const kind = row.closest("#view-usuarios") ? "usuario" : "curso";
       if (!(await confirmAdminAction({
    title: (next === "Activo" ? "Activar " : "Desactivar ") + kind,

    message: "¿Deseas " + action + " el " + kind +
        " «" + row.cells[0].textContent.trim() + "»?",

    confirmText: next === "Activo" ? "Sí, activar" : "Sí, desactivar",

    danger: next !== "Activo"
}))) return;
        setAdminRowStatus(row, next);
        refreshTable(row);
        showToast((kind === "usuario" ? "Usuario" : "Curso") + (next === "Activo" ? " activado" : " desactivado") + " correctamente.");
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
  function updatePendingCount() {
    const pending = Array.from(document.querySelectorAll("#view-solicitudes tbody .status")).filter(function (status) { return status.textContent.trim() === "Pendiente"; }).length;
    const badge = document.querySelector('[data-target="solicitudes"] .nav-badge');
    const metric = document.querySelector("[data-pending-count]");
    if (badge) badge.textContent = pending;
    if (metric) metric.textContent = pending;
  }
  document.querySelectorAll("[data-request-state]").forEach(function (button) {
   button.addEventListener("click", async function () {
      const row = button.closest("tr");
      const status = row && row.querySelector(".status");
      if (!status || status.textContent.trim() !== "Pendiente") return;
      const next = button.dataset.requestState;
      if (next === "Aprobada") {
        const course = Array.from(document.querySelectorAll("#view-cursos tbody tr")).find(function (item) { return item.cells[0].textContent.trim() === row.cells[2].textContent.trim(); });
        if (!course || course.querySelector(".status").textContent.trim() !== "Activo") {
          showToast("No se puede aprobar: el curso no está activo.", "error");
          return;
        }
        const duplicate = Array.from(document.querySelectorAll("#view-solicitudes tbody tr")).some(function (item) {
          return item !== row && item.cells[1].textContent.trim().toLowerCase() === row.cells[1].textContent.trim().toLowerCase() && item.cells[2].textContent.trim() === row.cells[2].textContent.trim() && item.querySelector(".status").textContent.trim() === "Aprobada";
        });
        if (duplicate) { showToast("Ya existe una solicitud aprobada para ese correo y curso.", "error"); return; }
      }
      if (!(await confirmAdminAction({
    title: next === "Aprobada" ? "Aprobar solicitud" : "Rechazar solicitud",

    message: "¿Deseas " +
        (next === "Aprobada" ? "aprobar" : "rechazar") +
        " la solicitud de «" + row.cells[0].textContent.trim() + "»?",

    confirmText: next === "Aprobada" ? "Sí, aprobar" : "Sí, rechazar",

    danger: next !== "Aprobada"
}))) return;
      status.textContent = next;
      status.className = "status " + (next === "Aprobada" ? "status-submitted" : "status-late");
      button.closest("td").textContent = "Procesada";
      document.querySelectorAll("#view-inicio tbody tr").forEach(function (recent) {
        if (recent.cells[0].textContent.trim() === row.cells[0].textContent.trim() && recent.cells[1].textContent.trim() === row.cells[2].textContent.trim()) {
          const recentStatus = recent.querySelector(".status");
          if (recentStatus) { recentStatus.textContent = next; recentStatus.className = status.className; }
        }
      });
      updatePendingCount();
      refreshTable(row);
      showToast("Solicitud " + next.toLowerCase() + " correctamente.");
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
