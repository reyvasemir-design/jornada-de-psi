(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js-anim");
  }

  /* ---------------- UTILIDADES ---------------- */
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function isSafeUrl(rawUrl, allowRelative = false) {
    if (typeof rawUrl !== "string") return false;
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;
    if (allowRelative && (trimmed.startsWith("assets/") || trimmed.startsWith("./assets/"))) {
      return !trimmed.includes("..");
    }
    try {
      const parsed = new URL(trimmed, window.location.origin);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function trackEvent(eventName, eventData) {
    if (window.umami && typeof window.umami.track === "function") {
      window.umami.track(eventName, eventData);
    }
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 4200);
  }

  function createArrowIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", "5");
    line.setAttribute("y1", "12");
    line.setAttribute("x2", "19");
    line.setAttribute("y2", "12");

    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    poly.setAttribute("points", "12 5 19 12 12 19");

    svg.append(line, poly);
    return svg;
  }

  /* ---------------- MENÚ MÓVIL ---------------- */
  const menuToggle = document.querySelector(".menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", () => {
      const expanded = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", String(!expanded));
      mobileMenu.hidden = expanded;
    });

    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menuToggle.setAttribute("aria-expanded", "false");
        mobileMenu.hidden = true;
      });
    });
  }

  /* ---------------- ESTADO DE VISOR COMPARTIDO ---------------- */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxDesc = document.getElementById("lightbox-desc");
  const lightboxCount = document.getElementById("lightbox-count");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  let lightboxItems = [];
  let currentPhotoIndex = 0;

  /* ---------------- PUBLICABLE (7 EDICIONES + TAPAS + PERSONAJES + LECTOR) ---------------- */
  const articulos = Array.isArray(window.DIARIO_ARTICULOS) ? window.DIARIO_ARTICULOS : [];
  const ediciones = Array.isArray(window.PUBLICABLE_EDICIONES) ? window.PUBLICABLE_EDICIONES : [];
  const secciones = Array.isArray(window.PUBLICABLE_SECCIONES) ? window.PUBLICABLE_SECCIONES : [];

  const portadasStrip = document.getElementById("publicable-portadas");
  const editionTabsContainer = document.getElementById("edition-tabs");
  const sectionTabsContainer = document.getElementById("section-tabs");
  const editionBanner = document.getElementById("edition-banner");
  const publicableCounter = document.getElementById("publicable-counter");
  const diarioList = document.getElementById("diario-list");

  const readerBackdrop = document.getElementById("article-reader");
  const readerScroll = document.getElementById("reader-scroll");
  const readerProgress = document.getElementById("reader-progress");
  const readerEdition = document.getElementById("reader-edition");
  const readerSection = document.getElementById("reader-section");
  const readerTitle = document.getElementById("reader-title");
  const readerAuthorPhoto = document.getElementById("reader-author-photo");
  const readerAuthorName = document.getElementById("reader-author-name");
  const readerMeta = document.getElementById("reader-meta");
  const readerCharacterImg = document.getElementById("reader-character-img");
  const readerLead = document.getElementById("reader-lead");
  const readerFigure = document.getElementById("reader-figure");
  const readerImg = document.getElementById("reader-img");
  const readerContent = document.getElementById("reader-content");
  const readerPdfBtn = document.getElementById("reader-pdf-btn");
  const readerPdfLabel = document.getElementById("reader-pdf-label");
  const readerClose = document.getElementById("reader-close");

  let selectedEdition = "todas";
  let selectedSection = "todas";
  let activeArticle = null;
  let lastFocusedEl = null;

  const coverLightboxItems = ediciones.map((ed) => ({
    src: ed.portadaImg,
    titulo: `${ed.titulo} — ${ed.subtitulo}`,
    descripcion: `Arte de portada: ${ed.portada} (${ed.fecha}) · Personaje: ${ed.personajeTitulo}`,
    categoriaLabel: "Tapa de Publicable",
  }));

  function renderPortadasStrip() {
    if (!portadasStrip) return;
    portadasStrip.replaceChildren();

    ediciones.forEach((ed, edIdx) => {
      const card = document.createElement("article");
      const active = selectedEdition === ed.numero;
      card.className = "cover-card" + (active ? " is-active" : "");

      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "cover-thumb-btn";
      thumbBtn.setAttribute("aria-label", `Seleccionar ${ed.titulo}: ${ed.subtitulo}`);

      const coverImg = document.createElement("img");
      coverImg.src = ed.portadaImg;
      coverImg.alt = `Tapa ${ed.titulo} de Publicable — ${ed.portada}`;
      coverImg.loading = "lazy";

      const charBadge = document.createElement("span");
      charBadge.className = "cover-char-badge";
      charBadge.title = ed.personajeTitulo;

      const charImg = document.createElement("img");
      charImg.src = ed.personajeImg;
      charImg.alt = ed.personajeTitulo;
      charImg.loading = "lazy";

      charBadge.appendChild(charImg);
      thumbBtn.append(coverImg, charBadge);
      thumbBtn.addEventListener("click", () => {
        selectedEdition = ed.numero;
        trackEvent("publicable-edicion", { edicion: ed.numero, origen: "portada" });
        renderPublicable();
      });

      const foot = document.createElement("div");
      foot.className = "cover-card-foot";

      const titleStrong = document.createElement("strong");
      titleStrong.textContent = ed.titulo;

      const metaSpan = document.createElement("span");
      metaSpan.textContent = `${ed.fecha.replace(" · 2026", "")} · ${ed.portada}`;

      const zoomBtn = document.createElement("button");
      zoomBtn.type = "button";
      zoomBtn.className = "cover-zoom-btn";
      zoomBtn.textContent = "Ver tapa";
      zoomBtn.addEventListener("click", () => {
        trackEvent("publicable-tapa", { edicion: ed.numero });
        openLightbox(coverLightboxItems, edIdx, zoomBtn);
      });

      foot.append(titleStrong, metaSpan, zoomBtn);
      card.append(thumbBtn, foot);
      portadasStrip.appendChild(card);
    });
  }

  function renderEditionTabs() {
    if (!editionTabsContainer) return;
    editionTabsContainer.replaceChildren();

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "edition-tab" + (selectedEdition === "todas" ? " is-active" : "");
    allBtn.setAttribute("role", "tab");
    allBtn.setAttribute("aria-selected", String(selectedEdition === "todas"));
    const allStrong = document.createElement("strong");
    allStrong.textContent = "Todas las ediciones";
    const allSmall = document.createElement("small");
    allSmall.textContent = `1ª a 7ª · ${articulos.length} notas`;
    allBtn.append(allStrong, allSmall);
    allBtn.addEventListener("click", () => {
      selectedEdition = "todas";
      trackEvent("publicable-edicion", { edicion: "todas", origen: "tab" });
      renderPublicable();
    });
    editionTabsContainer.appendChild(allBtn);

    ediciones.forEach((ed) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = selectedEdition === ed.numero;
      btn.className = "edition-tab" + (active ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(active));

      const strong = document.createElement("strong");
      strong.textContent = ed.titulo;
      const small = document.createElement("small");
      small.textContent = ed.fecha.replace(" · 2026", "");
      btn.append(strong, small);

      btn.addEventListener("click", () => {
        selectedEdition = ed.numero;
        trackEvent("publicable-edicion", { edicion: ed.numero, origen: "tab" });
        renderPublicable();
      });

      editionTabsContainer.appendChild(btn);
    });
  }

  function renderSectionTabs() {
    if (!sectionTabsContainer) return;
    sectionTabsContainer.replaceChildren();

    const options = [{ id: "todas", nombre: "Todas" }].concat(secciones);
    options.forEach((sec) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = selectedSection === sec.id;
      btn.className = "tab-btn" + (active ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(active));
      btn.textContent = sec.nombre;
      btn.addEventListener("click", () => {
        selectedSection = sec.id;
        trackEvent("publicable-seccion", { seccion: sec.id });
        renderPublicable();
      });
      sectionTabsContainer.appendChild(btn);
    });
  }

  function renderEditionBanner(filteredArticles) {
    if (!editionBanner) return;
    editionBanner.replaceChildren();

    const main = document.createElement("div");
    main.className = "edition-banner-main";

    const h3 = document.createElement("h3");
    const p = document.createElement("p");
    const meta = document.createElement("div");
    meta.className = "edition-banner-meta";

    if (selectedEdition === "todas") {
      editionBanner.className = "edition-banner";
      h3.textContent = "Archivo Completo · 1ª a 7ª Edición";
      p.textContent =
        "Elegí una tapa, un personaje de portada o filtrá por sección del diario para recorrer las crónicas, ensayos, entrevistas y columnas completas de cada número.";

      const c1 = document.createElement("span");
      c1.className = "edition-chip";
      c1.textContent = "7 ediciones publicadas";
      const c2 = document.createElement("span");
      c2.className = "edition-chip";
      c2.textContent = `${articulos.length} artículos completos`;
      const c3 = document.createElement("span");
      c3.className = "edition-chip";
      c3.textContent = "Dirección: Angélica Verón · Ed. Emiliano Reyes";
      meta.append(c1, c2, c3);

      main.append(h3, p, meta);

      const personajesStrip = document.createElement("div");
      personajesStrip.className = "personajes-strip";
      personajesStrip.setAttribute("aria-label", "Personajes de portada por edición");

      ediciones.forEach((ed) => {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "personaje-pill";
        pill.title = `${ed.titulo} · ${ed.personajeTitulo}`;

        const img = document.createElement("img");
        img.src = ed.personajeImg;
        img.alt = ed.personajeTitulo;
        img.loading = "lazy";

        const label = document.createElement("span");
        label.textContent = ed.titulo;

        pill.append(img, label);
        pill.addEventListener("click", () => {
          selectedEdition = ed.numero;
          trackEvent("publicable-edicion", { edicion: ed.numero, origen: "personaje" });
          renderPublicable();
        });
        personajesStrip.appendChild(pill);
      });

      editionBanner.append(main, personajesStrip);
      return;
    }

    const edIdx = ediciones.findIndex((item) => item.numero === selectedEdition);
    const ed = edIdx >= 0 ? ediciones[edIdx] : null;
    if (!ed) {
      editionBanner.className = "edition-banner";
      return;
    }

    editionBanner.className = "edition-banner has-visual";
    h3.textContent = `${ed.titulo} — ${ed.subtitulo}`;
    p.textContent = ed.resumen;

    const c1 = document.createElement("span");
    c1.className = "edition-chip";
    c1.textContent = ed.fecha;
    const c2 = document.createElement("span");
    c2.className = "edition-chip";
    c2.textContent = `Portada: ${ed.portada}`;
    const c3 = document.createElement("span");
    c3.className = "edition-chip";
    c3.textContent =
      filteredArticles.length === 1
        ? "1 artículo"
        : `${filteredArticles.length} artículos`;
    meta.append(c1, c2, c3);

    main.append(h3, p, meta);

    if (Array.isArray(ed.agenda) && ed.agenda.length > 0) {
      const agendaBox = document.createElement("div");
      agendaBox.className = "edition-agenda";
      const agendaTitle = document.createElement("strong");
      agendaTitle.textContent = "Agenda destacada de este número";
      const agendaList = document.createElement("ul");
      ed.agenda.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        agendaList.appendChild(li);
      });
      agendaBox.append(agendaTitle, agendaList);
      main.appendChild(agendaBox);
    }

    const charBox = document.createElement("div");
    charBox.className = "edition-character-box";

    const charThumb = document.createElement("img");
    charThumb.className = "edition-character-thumb";
    charThumb.src = ed.personajeImg;
    charThumb.alt = ed.personajeTitulo;
    charThumb.loading = "lazy";

    const charCopy = document.createElement("div");
    charCopy.className = "edition-character-copy";
    const charTitle = document.createElement("strong");
    charTitle.textContent = `Personaje de portada · ${ed.personajeTitulo}`;
    const charDesc = document.createElement("p");
    charDesc.textContent = ed.personajeDescripcion;

    const inlineCoverBtn = document.createElement("button");
    inlineCoverBtn.type = "button";
    inlineCoverBtn.className = "cover-inline-btn";
    inlineCoverBtn.textContent = "Ampliar tapa completa";
    inlineCoverBtn.addEventListener("click", () =>
      openLightbox(coverLightboxItems, edIdx, inlineCoverBtn)
    );

    charCopy.append(charTitle, charDesc, inlineCoverBtn);
    charBox.append(charThumb, charCopy);

    editionBanner.append(main, charBox);
  }

  function renderArticles(filtered) {
    if (!diarioList) return;
    diarioList.replaceChildren();

    if (publicableCounter) {
      publicableCounter.textContent =
        filtered.length === 1
          ? "1 artículo visible"
          : `${filtered.length} artículos visibles`;
    }

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "No hay artículos para esta combinación de edición y sección. Probá seleccionando «Todas» en el filtro de secciones.";
      diarioList.appendChild(empty);
      return;
    }

    filtered.forEach((art, idx) => {
      const card = document.createElement("article");
      card.className = "article-entry" + (idx === 0 && filtered.length > 1 ? " is-featured" : "");

      const thumb = document.createElement("div");
      thumb.className = "article-thumb";
      const img = document.createElement("img");
      img.src = art.imagen || "assets/img/equipo-principal.webp";
      img.alt = `${art.titulo} — ${art.autor}`;
      img.loading = "lazy";
      thumb.appendChild(img);

      const body = document.createElement("div");
      body.className = "article-body";

      const meta = document.createElement("div");
      meta.className = "article-meta";

      const secTag = document.createElement("span");
      secTag.className = "section-tag";
      secTag.dataset.sec = art.seccion;
      secTag.textContent = art.seccion;

      const edSpan = document.createElement("span");
      edSpan.className = "edition-label";
      edSpan.textContent = art.edicionNombre;

      const dot = document.createElement("span");
      dot.className = "dot";
      dot.setAttribute("aria-hidden", "true");

      const timeSpan = document.createElement("span");
      timeSpan.className = "read-time";
      timeSpan.textContent = art.lectura;

      meta.append(secTag, edSpan, dot, timeSpan);

      const h3 = document.createElement("h3");
      h3.textContent = art.titulo;

      const p = document.createElement("p");
      p.textContent = art.bajada;

      const footer = document.createElement("div");
      footer.className = "article-footer";

      const authorWrap = document.createElement("div");
      authorWrap.className = "article-author-wrap";

      if (art.autorFoto) {
        const avatar = document.createElement("img");
        avatar.className = "article-avatar";
        avatar.src = art.autorFoto;
        avatar.alt = art.autor;
        avatar.loading = "lazy";
        authorWrap.appendChild(avatar);
      }

      const author = document.createElement("span");
      author.className = "article-author";
      author.textContent = art.autor;
      authorWrap.appendChild(author);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "read-trigger";
      const btnText = document.createElement("span");
      btnText.textContent = "Leer artículo";
      btn.append(btnText, createArrowIcon());
      btn.addEventListener("click", () => openReader(art, btn));

      footer.append(authorWrap, btn);
      body.append(meta, h3, p, footer);
      card.append(thumb, body);
      diarioList.appendChild(card);
    });
  }

  function renderPublicable() {
    renderPortadasStrip();
    renderEditionTabs();
    renderSectionTabs();

    const filtered = articulos.filter((art) => {
      const matchEd = selectedEdition === "todas" || art.edicion === selectedEdition;
      const matchSec = selectedSection === "todas" || art.seccion === selectedSection;
      return matchEd && matchSec;
    });

    renderEditionBanner(filtered);
    renderArticles(filtered);
  }

  const defaultDocumentTitle = document.title;

  function setPrintArticleTitle() {
    if (!activeArticle || !readerBackdrop || readerBackdrop.hidden) return;
    document.title = `${activeArticle.titulo} — ${activeArticle.autor} | Publicable`;
  }

  function restoreDocumentTitle() {
    if (document.title !== defaultDocumentTitle) {
      document.title = defaultDocumentTitle;
    }
  }

  function openReader(article, triggerEl) {
    if (!readerBackdrop) return;
    activeArticle = article;
    lastFocusedEl = triggerEl || document.activeElement;
    trackEvent("articulo-abierto", {
      id: article.id,
      edicion: article.edicion,
      seccion: article.seccion,
    });

    readerEdition.textContent = article.edicionNombre;
    if (readerSection) readerSection.textContent = article.seccion;
    readerTitle.textContent = article.titulo;

    if (readerAuthorPhoto) {
      readerAuthorPhoto.src = article.autorFoto || article.imagen || "assets/img/logo-mark.webp";
      readerAuthorPhoto.alt = `Retrato de ${article.autor}`;
    }
    if (readerAuthorName) {
      readerAuthorName.textContent = article.autor;
    }
    readerMeta.textContent = `${article.fecha} · ${article.lectura}`;

    if (readerCharacterImg) {
      readerCharacterImg.src = article.personajeImg || "assets/img/personajes/personaje-ed1.webp";
      readerCharacterImg.alt = `Personaje de portada · ${article.edicionNombre}`;
    }

    readerLead.textContent = article.bajada;

    if (article.imagen) {
      readerImg.src = article.imagen;
      readerImg.alt = `${article.titulo} — ${article.autor}`;
      readerFigure.hidden = false;
    } else {
      readerFigure.hidden = true;
    }

    readerContent.replaceChildren();
    article.contenido.forEach((paragraph) => {
      const p = document.createElement("p");
      p.textContent = paragraph;
      readerContent.appendChild(p);
    });

    readerPdfLabel.textContent = article.pdfEdicion
      ? "Descargar edición completa (PDF)"
      : "Guardar / Imprimir artículo en PDF";

    readerProgress.style.width = "0%";
    readerBackdrop.hidden = false;
    readerBackdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("reader-open");
    document.body.style.overflow = "hidden";
    readerScroll.scrollTop = 0;
    readerClose.focus();
  }

  function closeReader() {
    if (!readerBackdrop || readerBackdrop.hidden) return;
    readerBackdrop.hidden = true;
    readerBackdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("reader-open");
    document.body.style.overflow = "";
    activeArticle = null;
    restoreDocumentTitle();
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  if (readerScroll && readerProgress) {
    readerScroll.addEventListener("scroll", () => {
      const max = readerScroll.scrollHeight - readerScroll.clientHeight;
      const pct = max > 0 ? (readerScroll.scrollTop / max) * 100 : 0;
      readerProgress.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    });
  }

  if (readerBackdrop) {
    window.addEventListener("beforeprint", setPrintArticleTitle);
    window.addEventListener("afterprint", restoreDocumentTitle);
  }

  if (readerPdfBtn) {
    readerPdfBtn.addEventListener("click", () => {
      if (activeArticle && isSafeUrl(activeArticle.pdfEdicion, true)) {
        window.open(activeArticle.pdfEdicion, "_blank", "noopener,noreferrer");
      } else {
        if (activeArticle) {
          trackEvent("articulo-pdf", {
            id: activeArticle.id,
            edicion: activeArticle.edicion,
            seccion: activeArticle.seccion,
          });
        }
        setPrintArticleTitle();
        window.print();
      }
    });
  }

  if (readerClose) {
    readerClose.addEventListener("click", closeReader);
  }
  if (readerBackdrop) {
    readerBackdrop.addEventListener("click", (e) => {
      if (e.target === readerBackdrop) closeReader();
    });
  }

  renderPublicable();

  /* ---------------- INSCRIPCIONES ---------------- */
  const eventos = Array.isArray(window.EVENTOS_INSCRIPCION) ? window.EVENTOS_INSCRIPCION : [];
  const inscripcionesGrid = document.getElementById("inscripciones-grid");

  if (inscripcionesGrid) {
    eventos.forEach((ev) => {
      const slot = document.createElement("article");
      slot.className = "inscripcion-slot";

      const top = document.createElement("div");
      const cat = document.createElement("div");
      cat.className = "slot-cat";
      cat.textContent = ev.categoria;

      const h3 = document.createElement("h3");
      h3.textContent = ev.titulo;

      const desc = document.createElement("p");
      desc.textContent = ev.descripcion;

      top.append(cat, h3, desc);

      const bottom = document.createElement("div");
      bottom.className = "slot-bottom";

      const meta = document.createElement("span");
      meta.className = "slot-meta";
      meta.textContent = ev.fechaLugar;

      const isOpen = ev.estado === "abierta" && isSafeUrl(ev.url, false);
      if (isOpen) {
        const link = document.createElement("a");
        link.className = "slot-btn";
        link.href = ev.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const label = document.createElement("span");
        label.textContent = ev.textoBoton;
        link.append(label, createArrowIcon());
        link.addEventListener("click", () => {
          trackEvent("inscripcion-clic", { id: ev.id, estado: ev.estado });
        });
        bottom.append(meta, link);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "slot-btn is-pending";
        btn.textContent = `${ev.textoBoton} · Próximamente`;
        btn.addEventListener("click", () => {
          trackEvent("inscripcion-clic", { id: ev.id, estado: ev.estado });
          showToast(
            `Las inscripciones para «${ev.titulo}» se habilitarán próximamente. Seguí @jornada.de.psicologia para enterarte apenas abran.`
          );
        });
        bottom.append(meta, btn);
      }

      slot.append(top, bottom);
      inscripcionesGrid.appendChild(slot);
    });
  }

  /* ---------------- COLABORADORES ---------------- */
  const colaboradores = Array.isArray(window.COLABORADORES) ? window.COLABORADORES : [];
  const colabGrid = document.getElementById("colaboradores-grid");

  if (colabGrid) {
    colaboradores.forEach((person) => {
      const fig = document.createElement("figure");
      fig.className = "colab-card";

      const photoWrap = document.createElement("div");
      photoWrap.className = "colab-photo";

      const img = document.createElement("img");
      img.src = person.foto;
      img.alt = person.nombre;
      img.loading = "lazy";
      photoWrap.appendChild(img);

      const cap = document.createElement("figcaption");
      cap.textContent = person.nombre;

      fig.append(photoWrap, cap);
      colabGrid.appendChild(fig);
    });
  }

  /* ---------------- GALERÍA & LIGHTBOX ---------------- */
  const fotos = Array.isArray(window.GALERIA_FOTOS) ? window.GALERIA_FOTOS : [];
  const galeriaGrid = document.getElementById("galeria-grid");
  const galeriaMoreWrap = document.getElementById("galeria-more-wrap");
  const galeriaMoreBtn = document.getElementById("galeria-more-btn");
  const galleryTabs = document.querySelectorAll("[data-gallery]");

  let visiblePhotos = fotos;
  let currentGalleryFilter = "todas";
  let showAllGallery = false;

  function renderGallery(filter = "todas") {
    if (!galeriaGrid) return;
    currentGalleryFilter = filter;
    galeriaGrid.replaceChildren();

    visiblePhotos = filter === "todas"
      ? fotos
      : fotos.filter((item) => item.categoria === filter);

    const shouldLimit = filter === "todas" && !showAllGallery && visiblePhotos.length > 10;
    const displayedPhotos = shouldLimit ? visiblePhotos.slice(0, 10) : visiblePhotos;

    displayedPhotos.forEach((foto, idx) => {
      const fig = document.createElement("figure");
      const isWide =
        filter === "todas" && (idx === 0 || idx === 5 || idx === 11 || idx === 18);
      fig.className = "gallery-item" + (isWide ? " is-wide" : "");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-btn";
      btn.setAttribute("aria-label", `Ampliar foto: ${foto.titulo}`);

      const img = document.createElement("img");
      img.src = foto.src;
      img.alt = foto.titulo;
      img.loading = "lazy";

      const overlay = document.createElement("div");
      overlay.className = "gallery-overlay";
      const small = document.createElement("small");
      small.textContent = foto.categoriaLabel;
      const strong = document.createElement("strong");
      strong.textContent = foto.titulo;
      overlay.append(small, strong);

      btn.append(img, overlay);
      btn.addEventListener("click", () => openLightbox(visiblePhotos, idx, btn));

      fig.appendChild(btn);
      galeriaGrid.appendChild(fig);
    });

    if (galeriaMoreWrap && galeriaMoreBtn) {
      if (shouldLimit) {
        galeriaMoreWrap.hidden = false;
        galeriaMoreBtn.textContent = `Ver las ${visiblePhotos.length} fotografías seleccionadas`;
      } else {
        galeriaMoreWrap.hidden = true;
      }
    }
  }

  function updateLightbox() {
    const item = lightboxItems[currentPhotoIndex];
    if (!item) return;
    lightboxImg.src = item.src;
    lightboxImg.alt = item.titulo;
    lightboxTitle.textContent = item.titulo;
    lightboxDesc.textContent = item.descripcion || "";
    lightboxCount.textContent = `${currentPhotoIndex + 1} / ${lightboxItems.length}`;
    if (lightboxPrev) lightboxPrev.hidden = lightboxItems.length <= 1;
    if (lightboxNext) lightboxNext.hidden = lightboxItems.length <= 1;
  }

  function openLightbox(items, index, triggerEl) {
    if (!lightbox || !Array.isArray(items) || items.length === 0) return;
    lastFocusedEl = triggerEl || document.activeElement;
    lightboxItems = items;
    currentPhotoIndex = Math.max(0, Math.min(index, items.length - 1));
    updateLightbox();
    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", () => {
      if (lightboxItems.length <= 1) return;
      currentPhotoIndex = (currentPhotoIndex - 1 + lightboxItems.length) % lightboxItems.length;
      updateLightbox();
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener("click", () => {
      if (lightboxItems.length <= 1) return;
      currentPhotoIndex = (currentPhotoIndex + 1) % lightboxItems.length;
      updateLightbox();
    });
  }
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  if (galeriaMoreBtn) {
    galeriaMoreBtn.addEventListener("click", () => {
      showAllGallery = true;
      trackEvent("galeria-ver-todas", { total: visiblePhotos.length });
      renderGallery(currentGalleryFilter);
    });
  }

  galleryTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      galleryTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      showAllGallery = false;
      trackEvent("galeria-filtro", { categoria: tab.dataset.gallery });
      renderGallery(tab.dataset.gallery);
    });
  });

  renderGallery("todas");

  /* ---------------- YOUTUBE (FACHADA ANTI-ERROR 153) ---------------- */
  function attachYouTubeFacade(selector, eventName, watchBaseUrl, localToast) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.addEventListener("click", () => {
        const rawId = (btn.dataset.youtubeId || "").trim();
        if (!/^[A-Za-z0-9_-]{6,20}$/.test(rawId)) return;
        const videoTitle = btn.dataset.youtubeTitle || "Video de Jornada de Psicología";
        trackEvent(eventName, { id: rawId, titulo: videoTitle });
        const frameHost = btn.parentElement;

        if (window.location.protocol === "http:" || window.location.protocol === "https:") {
          const iframe = document.createElement("iframe");
          const params = new URLSearchParams({
            autoplay: "1",
            rel: "0",
            playsinline: "1",
            origin: window.location.origin,
          });
          iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(rawId)}?${params.toString()}`;
          iframe.title = videoTitle;
          iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          iframe.setAttribute(
            "allow",
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          );
          iframe.allowFullscreen = true;
          if (frameHost) {
            frameHost.replaceChildren(iframe);
          }
        } else {
          const watchUrl = `${watchBaseUrl}${encodeURIComponent(rawId)}`;
          if (isSafeUrl(watchUrl, false)) {
            window.open(watchUrl, "_blank", "noopener,noreferrer");
          }
          showToast(localToast);
        }
      });
    });
  }

  attachYouTubeFacade(
    ".short-poster-btn[data-youtube-id]",
    "youtube-short-play",
    "https://www.youtube.com/shorts/",
    "En modo archivo local (file://) YouTube bloquea los embeds (Error 153) y el video se abre directamente en YouTube Shorts; en web se reproduce embebido."
  );

  attachYouTubeFacade(
    ".medit-video-btn[data-youtube-id]",
    "meditacion-video-play",
    "https://youtu.be/",
    "En modo archivo local (file://) YouTube bloquea los embeds (Error 153) y el video se abre en YouTube; en la web se reproduce dentro de la página."
  );

  /* ---------------- POMODORO TIMER & WEB AUDIO ---------------- */
  const pomoStage = document.getElementById("pomo-stage-card");
  if (pomoStage) {
    const CIRCUMFERENCE = 2 * Math.PI * 122; // ~766.55 matching SVG r=122
    const STORAGE_KEY = "jornada_psi_pomodoro_v1";
    const ORIGINAL_TITLE = document.title;

    const modeTabs = document.querySelectorAll("[data-pomo-mode]");
    const presetBtns = document.querySelectorAll(".pomo-preset-btn");
    const stepBtns = document.querySelectorAll(".pomo-step-btn");
    const ringProgress = document.getElementById("pomo-ring-progress");
    const timeDisplay = document.getElementById("pomo-time-display");
    const phaseLabel = document.getElementById("pomo-phase-label");
    const activeTaskEl = document.getElementById("pomo-active-task");
    const completedCountEl = document.getElementById("pomo-completed-count");
    const cycleDots = document.querySelectorAll(".pomo-cycle-dot");

    const toggleBtn = document.getElementById("pomo-toggle-btn");
    const toggleIcon = document.getElementById("pomo-toggle-icon");
    const toggleLabel = document.getElementById("pomo-toggle-label");
    const resetBtn = document.getElementById("pomo-reset-btn");
    const skipBtn = document.getElementById("pomo-skip-btn");
    const fullscreenBtn = document.getElementById("pomo-fullscreen-btn");
    const fullscreenIcon = document.getElementById("pomo-fullscreen-icon");
    const fullscreenLabel = document.getElementById("pomo-fullscreen-label");

    const workInput = document.getElementById("pomo-work-input");
    const shortInput = document.getElementById("pomo-short-input");
    const longInput = document.getElementById("pomo-long-input");
    const taskInput = document.getElementById("pomo-task-input");
    const soundSelect = document.getElementById("pomo-sound-type");
    const testSoundBtn = document.getElementById("pomo-test-sound-btn");
    const ambientBtn = document.getElementById("pomo-ambient-btn");
    const ambientLabel = document.getElementById("pomo-ambient-label");
    const autostartCheck = document.getElementById("pomo-autostart-check");

    const MODE_META = {
      work: {
        idle: "Listo para estudiar",
        running: "Enfoque en curso",
        paused: "Enfoque en pausa",
        startText: "Iniciar enfoque",
        doneMsg: "Bloque de enfoque completado. ¡Tomate un respiro!",
      },
      shortBreak: {
        idle: "Listo para descanso corto",
        running: "Descanso corto en curso",
        paused: "Descanso en pausa",
        startText: "Iniciar descanso",
        doneMsg: "Fin del descanso corto. Listo para retomar.",
      },
      longBreak: {
        idle: "Listo para descanso largo",
        running: "Descanso largo en curso",
        paused: "Descanso largo en pausa",
        startText: "Iniciar descanso",
        doneMsg: "Fin del descanso largo. ¡Ciclo renovado!",
      },
    };

    const state = {
      work: 25,
      shortBreak: 5,
      longBreak: 15,
      mode: "work",
      remainingSec: 25 * 60,
      isRunning: false,
      endTime: 0,
      completedToday: 0,
      soundType: "chime",
      ambientOn: false,
      autoStart: false,
      task: "",
      isFullscreen: false,
    };

    let resumeOnInit = false;
    let restoredEndTime = 0;

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (Number.isFinite(saved.work)) state.work = Math.min(120, Math.max(1, saved.work));
        if (Number.isFinite(saved.shortBreak)) state.shortBreak = Math.min(60, Math.max(1, saved.shortBreak));
        if (Number.isFinite(saved.longBreak)) state.longBreak = Math.min(60, Math.max(1, saved.longBreak));
        if (typeof saved.soundType === "string") state.soundType = saved.soundType;
        if (typeof saved.autoStart === "boolean") state.autoStart = saved.autoStart;
        if (typeof saved.task === "string") state.task = saved.task.slice(0, 80);
        if (typeof saved.mode === "string" && MODE_META[saved.mode]) {
          state.mode = saved.mode;
        }
        const today = new Date().toISOString().slice(0, 10);
        if (saved.date === today && Number.isFinite(saved.completedToday)) {
          state.completedToday = Math.max(0, saved.completedToday);
        }
        if (saved.isRunning && Number.isFinite(saved.endTime)) {
          const left = Math.ceil((saved.endTime - Date.now()) / 1000);
          if (left > 0) {
            state.remainingSec = left;
            resumeOnInit = true;
            restoredEndTime = saved.endTime;
          } else {
            state.remainingSec = state[state.mode] * 60;
          }
        } else if (Number.isFinite(saved.remainingSec) && saved.remainingSec > 0) {
          state.remainingSec = Math.min(state[state.mode] * 60, Math.max(1, Math.round(saved.remainingSec)));
        } else {
          state.remainingSec = state[state.mode] * 60;
        }
      }
    } catch {}

    let audioCtx = null;
    let ambientNode = null;
    let ambientGain = null;
    let tickTimer = null;

    function getAudioContext() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    }

    function playTone(ctx, freq, delay, dur, peakGain, waveType = "sine") {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = waveType;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    function playClickSound() {
      const ctx = getAudioContext();
      if (!ctx || state.soundType === "mute") return;
      playTone(ctx, 520, 0, 0.09, 0.045, "triangle");
    }

    function playCompletionSound(type) {
      if (type === "mute") return;
      const ctx = getAudioContext();
      if (!ctx) return;
      if (type === "marimba") {
        [293.66, 349.23, 440.0, 587.33].forEach((f, idx) =>
          playTone(ctx, f, idx * 0.11, 0.55, 0.14, "triangle")
        );
      } else if (type === "crystal") {
        [523.25, 783.99, 1046.5].forEach((f, idx) =>
          playTone(ctx, f, idx * 0.14, 0.9, 0.1, "sine")
        );
      } else {
        // Campana armónica cálida (acorde Fa mayor)
        [349.23, 440.0, 523.25, 698.46].forEach((f, idx) =>
          playTone(ctx, f, idx * 0.08, 1.15, 0.11, "sine")
        );
      }
    }

    function syncAmbientNoise() {
      const shouldPlay = state.ambientOn && state.isRunning && state.mode === "work";
      if (!shouldPlay) {
        if (ambientGain && audioCtx) {
          ambientGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.12);
        }
        return;
      }
      const ctx = getAudioContext();
      if (!ctx) return;
      if (!ambientNode) {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.8;
        }
        ambientNode = ctx.createBufferSource();
        ambientNode.buffer = buffer;
        ambientNode.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 420;

        ambientGain = ctx.createGain();
        ambientGain.gain.value = 0.0001;

        ambientNode.connect(filter);
        filter.connect(ambientGain);
        ambientGain.connect(ctx.destination);
        ambientNode.start();
      }
      ambientGain.gain.setTargetAtTime(0.035, ctx.currentTime, 0.25);
    }

    function savePrefs() {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            work: state.work,
            shortBreak: state.shortBreak,
            longBreak: state.longBreak,
            soundType: state.soundType,
            autoStart: state.autoStart,
            task: state.task,
            completedToday: state.completedToday,
            mode: state.mode,
            isRunning: state.isRunning,
            endTime: state.endTime,
            remainingSec: state.remainingSec,
            date: new Date().toISOString().slice(0, 10),
          })
        );
      } catch {}
    }

    function formatTime(totalSeconds) {
      const clamped = Math.max(0, Math.ceil(totalSeconds));
      const m = Math.floor(clamped / 60);
      const s = clamped % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    function syncToggleIcon(running) {
      if (!toggleIcon) return;
      toggleIcon.replaceChildren();
      if (running) {
        const r1 = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        r1.setAttribute("x", "6");
        r1.setAttribute("y", "4");
        r1.setAttribute("width", "4");
        r1.setAttribute("height", "16");
        r1.setAttribute("rx", "1");
        const r2 = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        r2.setAttribute("x", "14");
        r2.setAttribute("y", "4");
        r2.setAttribute("width", "4");
        r2.setAttribute("height", "16");
        r2.setAttribute("rx", "1");
        toggleIcon.append(r1, r2);
      } else {
        const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        poly.setAttribute("points", "6 4 20 12 6 20 6 4");
        toggleIcon.appendChild(poly);
      }
    }

    function updateUI() {
      const totalModeSec = Math.max(60, state[state.mode] * 60);
      const formatted = formatTime(state.remainingSec);
      const meta = MODE_META[state.mode];

      pomoStage.dataset.activeMode = state.mode;
      pomoStage.classList.toggle("is-running", state.isRunning);

      if (timeDisplay) timeDisplay.textContent = formatted;
      if (ringProgress) {
        const progress = Math.max(0, Math.min(1, state.remainingSec / totalModeSec));
        ringProgress.style.strokeDasharray = String(CIRCUMFERENCE);
        ringProgress.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - progress));
      }

      if (phaseLabel) {
        if (state.isRunning) {
          phaseLabel.textContent = meta.running;
        } else if (state.remainingSec < totalModeSec) {
          phaseLabel.textContent = meta.paused;
        } else {
          phaseLabel.textContent = meta.idle;
        }
      }

      if (toggleLabel) {
        toggleLabel.textContent = state.isRunning
          ? "Pausar"
          : state.remainingSec < totalModeSec
          ? "Continuar"
          : meta.startText;
      }
      syncToggleIcon(state.isRunning);

      modeTabs.forEach((btn) => {
        const active = btn.dataset.pomoMode === state.mode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });

      presetBtns.forEach((btn) => {
        const match =
          Number(btn.dataset.presetWork) === state.work &&
          Number(btn.dataset.presetShort) === state.shortBreak &&
          Number(btn.dataset.presetLong) === state.longBreak;
        btn.classList.toggle("is-active", match);
      });

      if (workInput && document.activeElement !== workInput) workInput.value = String(state.work);
      if (shortInput && document.activeElement !== shortInput) shortInput.value = String(state.shortBreak);
      if (longInput && document.activeElement !== longInput) longInput.value = String(state.longBreak);
      if (taskInput && document.activeElement !== taskInput) taskInput.value = state.task;
      if (soundSelect) soundSelect.value = state.soundType;
      if (autostartCheck) autostartCheck.checked = state.autoStart;

      if (ambientBtn && ambientLabel) {
        ambientBtn.setAttribute("aria-pressed", String(state.ambientOn));
        ambientLabel.textContent = state.ambientOn
          ? "Sonido ambiente de estudio: Encendido"
          : "Sonido ambiente de estudio: Apagado";
      }

      if (activeTaskEl) {
        if (state.task.trim()) {
          activeTaskEl.textContent = `Objetivo: ${state.task.trim()}`;
          activeTaskEl.hidden = false;
        } else {
          activeTaskEl.hidden = true;
        }
      }

      if (completedCountEl) {
        completedCountEl.textContent =
          state.completedToday === 1
            ? "1 bloque completado hoy"
            : `${state.completedToday} bloques completados hoy`;
      }

      const cycleMod = state.completedToday === 0 ? 0 : ((state.completedToday - 1) % 4) + 1;
      cycleDots.forEach((dot, idx) => {
        dot.classList.toggle("is-done", idx < cycleMod);
      });

      document.title = state.isRunning ? `${formatted} · Pomodoro | Jornada de Psicología` : ORIGINAL_TITLE;
    }

    function stopTimer() {
      state.isRunning = false;
      clearInterval(tickTimer);
      tickTimer = null;
      syncAmbientNoise();
      savePrefs();
      updateUI();
    }

    function switchMode(newMode, resetTimer = true) {
      stopTimer();
      state.mode = newMode;
      if (resetTimer) {
        state.remainingSec = state[newMode] * 60;
      }
      savePrefs();
      updateUI();
    }

    function completePhase(skipped = false) {
      const finishedMode = state.mode;
      stopTimer();

      if (!skipped) {
        pomoStage.classList.remove("is-finished");
        void pomoStage.offsetWidth;
        pomoStage.classList.add("is-finished");
        playCompletionSound(state.soundType);
        showToast(MODE_META[finishedMode].doneMsg);
        if (finishedMode === "work") {
          state.completedToday += 1;
          savePrefs();
        }
        trackEvent("pomodoro-fase-completa", { modo: finishedMode, bloques: state.completedToday });
      }

      let nextMode = "work";
      if (finishedMode === "work") {
        nextMode = state.completedToday > 0 && state.completedToday % 4 === 0 ? "longBreak" : "shortBreak";
      }
      switchMode(nextMode, true);
      if (!skipped && state.autoStart) {
        startTimer();
      }
    }

    function startTimer(customEndTime = 0) {
      if (state.isRunning) return;
      state.isRunning = true;
      state.endTime = customEndTime > Date.now() ? customEndTime : Date.now() + state.remainingSec * 1000;
      syncAmbientNoise();
      savePrefs();
      updateUI();

      tickTimer = setInterval(() => {
        const secsLeft = (state.endTime - Date.now()) / 1000;
        if (secsLeft <= 0) {
          state.remainingSec = 0;
          completePhase(false);
        } else {
          state.remainingSec = Math.ceil(secsLeft);
          updateUI();
        }
      }, 250);
    }

    function setFullscreenState(active) {
      state.isFullscreen = Boolean(active);
      pomoStage.classList.toggle("is-fullscreen", state.isFullscreen);
      document.body.classList.toggle("pomo-fullscreen-open", state.isFullscreen);
      if (fullscreenBtn) {
        fullscreenBtn.setAttribute("aria-pressed", String(state.isFullscreen));
      }
      if (fullscreenLabel) {
        fullscreenLabel.textContent = state.isFullscreen
          ? "Salir de pantalla completa"
          : "Pantalla completa";
      }
      if (fullscreenIcon) {
        fullscreenIcon.replaceChildren();
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute(
          "d",
          state.isFullscreen
            ? "M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"
            : "M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"
        );
        fullscreenIcon.appendChild(path);
      }
    }

    function toggleFullscreen() {
      const next = !state.isFullscreen;
      setFullscreenState(next);
      if (next) {
        if (pomoStage.requestFullscreen && !document.fullscreenElement) {
          pomoStage.requestFullscreen().catch(() => {});
        }
      } else if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      trackEvent("pomodoro-fullscreen", { activo: next });
    }

    if (fullscreenBtn) {
      fullscreenBtn.addEventListener("click", () => {
        playClickSound();
        toggleFullscreen();
      });
    }

    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && state.isFullscreen) {
        setFullscreenState(false);
      } else if (document.fullscreenElement === pomoStage && !state.isFullscreen) {
        setFullscreenState(true);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.isFullscreen && !document.fullscreenElement) {
        setFullscreenState(false);
        return;
      }
      if (
        (e.key === "f" || e.key === "F") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
      ) {
        e.preventDefault();
        playClickSound();
        toggleFullscreen();
      }
    });

    function updateMinutes(targetKey, rawVal) {
      const maxLim = targetKey === "work" ? 120 : 60;
      const clamped = Math.min(maxLim, Math.max(1, Math.round(Number(rawVal) || 1)));
      state[targetKey] = clamped;
      if (!state.isRunning && state.mode === targetKey) {
        state.remainingSec = clamped * 60;
      }
      savePrefs();
      updateUI();
    }

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        playClickSound();
        if (state.isRunning) {
          state.remainingSec = Math.max(1, Math.ceil((state.endTime - Date.now()) / 1000));
          stopTimer();
          trackEvent("pomodoro-accion", { accion: "pausa", modo: state.mode });
        } else {
          startTimer();
          trackEvent("pomodoro-accion", { accion: "inicio", modo: state.mode, minutos: state[state.mode] });
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        playClickSound();
        switchMode(state.mode, true);
        trackEvent("pomodoro-accion", { accion: "reinicio", modo: state.mode });
      });
    }

    if (skipBtn) {
      skipBtn.addEventListener("click", () => {
        playClickSound();
        completePhase(true);
        trackEvent("pomodoro-accion", { accion: "saltar", modo: state.mode });
      });
    }

    modeTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.pomoMode;
        if (!m || !MODE_META[m]) return;
        playClickSound();
        switchMode(m, true);
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        playClickSound();
        state.work = Number(btn.dataset.presetWork) || 25;
        state.shortBreak = Number(btn.dataset.presetShort) || 5;
        state.longBreak = Number(btn.dataset.presetLong) || 15;
        if (!state.isRunning) {
          state.remainingSec = state[state.mode] * 60;
        }
        savePrefs();
        updateUI();
        trackEvent("pomodoro-preset", { trabajo: state.work, descanso: state.shortBreak });
      });
    });

    stepBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetKey = btn.dataset.pomoTarget;
        const delta = Number(btn.dataset.pomoStep) || 0;
        if (!targetKey || !(targetKey in state)) return;
        playClickSound();
        updateMinutes(targetKey, state[targetKey] + delta);
      });
    });

    [
      [workInput, "work"],
      [shortInput, "shortBreak"],
      [longInput, "longBreak"],
    ].forEach(([inp, key]) => {
      if (!inp) return;
      inp.addEventListener("change", () => updateMinutes(key, inp.value));
    });

    if (taskInput) {
      taskInput.addEventListener("input", () => {
        state.task = taskInput.value.slice(0, 80);
        savePrefs();
        updateUI();
      });
    }

    if (soundSelect) {
      soundSelect.addEventListener("change", () => {
        state.soundType = soundSelect.value;
        savePrefs();
        playCompletionSound(state.soundType);
      });
    }

    if (testSoundBtn) {
      testSoundBtn.addEventListener("click", () => {
        if (state.soundType === "mute") {
          showToast("El timbre está silenciado; elegí una melodía para escucharlo.");
        } else {
          playCompletionSound(state.soundType);
        }
      });
    }

    if (ambientBtn) {
      ambientBtn.addEventListener("click", () => {
        state.ambientOn = !state.ambientOn;
        playClickSound();
        syncAmbientNoise();
        updateUI();
        if (state.ambientOn && (!state.isRunning || state.mode !== "work")) {
          showToast("El sonido ambiente se escuchará automáticamente al iniciar un bloque de enfoque.");
        }
      });
    }

    if (autostartCheck) {
      autostartCheck.addEventListener("change", () => {
        state.autoStart = autostartCheck.checked;
        savePrefs();
      });
    }

    if (resumeOnInit) {
      startTimer(restoredEndTime);
    } else {
      updateUI();
    }
  }

  /* ---------------- BITÁCORA PAUSA CONSCIENTE ---------------- */
  const pausaSection = document.getElementById("pausa-consciente");
  if (pausaSection) {
    const PAUSA_STORAGE_KEY = "jornada_pausa_consciente_v1";
    const pausaInputs = Array.from(pausaSection.querySelectorAll("[data-pausa-key]"));
    const pausaSaveStatus = document.getElementById("pausa-save-status");
    const pausaPrintBtn = document.getElementById("pausa-print-btn");
    const pausaClearBtn = document.getElementById("pausa-clear-btn");

    const loadPausaResponses = () => {
      try {
        const raw = localStorage.getItem(PAUSA_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    };

    const savePausaResponses = () => {
      const payload = {};
      pausaInputs.forEach((field) => {
        const key = field.dataset.pausaKey;
        const val = typeof field.value === "string" ? field.value.slice(0, 1200) : "";
        if (key && val.trim()) {
          payload[key] = val;
        }
      });
      try {
        if (Object.keys(payload).length > 0) {
          localStorage.setItem(PAUSA_STORAGE_KEY, JSON.stringify(payload));
          if (pausaSaveStatus) pausaSaveStatus.textContent = "· Guardado localmente";
        } else {
          localStorage.removeItem(PAUSA_STORAGE_KEY);
          if (pausaSaveStatus) pausaSaveStatus.textContent = "";
        }
      } catch {
        showToast("No se pudieron guardar tus respuestas en este navegador.");
      }
    };

    const saved = loadPausaResponses();
    let hasInitial = false;
    pausaInputs.forEach((field) => {
      const key = field.dataset.pausaKey;
      if (key && typeof saved[key] === "string") {
        field.value = saved[key].slice(0, 1200);
        if (field.value.trim()) hasInitial = true;
      }
      field.addEventListener("input", savePausaResponses);
    });
    if (hasInitial && pausaSaveStatus) {
      pausaSaveStatus.textContent = "· Guardado localmente";
    }

    if (pausaPrintBtn) {
      pausaPrintBtn.addEventListener("click", () => {
        trackEvent("pausa-consciente-pdf");
        window.print();
      });
    }

    if (pausaClearBtn) {
      pausaClearBtn.addEventListener("click", () => {
        pausaInputs.forEach((field) => {
          field.value = "";
        });
        try {
          localStorage.removeItem(PAUSA_STORAGE_KEY);
        } catch {
          // Ignorar bloqueo de almacenamiento
        }
        if (pausaSaveStatus) pausaSaveStatus.textContent = "";
        showToast("Reflexiones limpiadas.");
      });
    }
  }

  /* ---------------- TECLADO GLOBAL ---------------- */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeReader();
      closeLightbox();
    } else if (lightbox && !lightbox.hidden && lightboxItems.length > 1) {
      if (e.key === "ArrowLeft") {
        currentPhotoIndex = (currentPhotoIndex - 1 + lightboxItems.length) % lightboxItems.length;
        updateLightbox();
      } else if (e.key === "ArrowRight") {
        currentPhotoIndex = (currentPhotoIndex + 1) % lightboxItems.length;
        updateLightbox();
      }
    }
  });

  /* ---------------- SCROLL REVEAL ---------------- */
  const revealEls = document.querySelectorAll("[data-reveal]");
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }
})();
