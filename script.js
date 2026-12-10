/* ==========================================================================
   F1y/Car — Minimalist Photography Monograph Controller
   - Connects WebGL Optical Liquid Glass Compositor (refraction + dispersion)
   - Chapter hover backdrop cross-fade
   - Editorial / Contact Grid / Full Stream gallery layouts
   - Full-bleed Museum Lightbox with lossless original PNG upgrade
   ========================================================================== */

(function () {
  const GALLERIES = {
    artwork1: {
      id: "artwork1",
      index: "01",
      title: "Forza Horizon 5",
      cn: "地平线 5",
      location: "MEXICO",
      thumbBase: "picture/thumbs/Gallery/",
      origBase: "picture/Gallery/",
      backdrop: "picture/thumbs/Gallery/horizon5-background.jpg",
      imageCount: 20
    },
    artwork2: {
      id: "artwork2",
      index: "02",
      title: "Forza Motorsport",
      cn: "极限竞速",
      location: "CIRCUIT",
      thumbBase: "picture/thumbs/Gallery1/",
      origBase: "picture/Gallery1/",
      backdrop: "picture/thumbs/Gallery1/forza-background.jpg",
      imageCount: 5
    },
    artwork3: {
      id: "artwork3",
      index: "03",
      title: "Forza Horizon 6",
      cn: "地平线 6",
      location: "JAPAN",
      thumbBase: "picture/thumbs/Gallery2/",
      origBase: "picture/Gallery2/",
      backdrop: "picture/thumbs/Gallery2/horizon6-background.jpg?v=13",
      backdropOrig: "picture/Gallery2/horizon6-background.png",
      includeBackdropAsFirst: true,
      newStartIndex: 16,
      imageCount: 41
    }
  };

  const SELECTED_FRAMES = [
    { series: "03 · Forza Horizon 6", thumb: "picture/thumbs/Gallery2/image1.jpg", orig: "picture/Gallery2/image1.png", span: "span-7" },
    { series: "01 · Forza Horizon 5", thumb: "picture/thumbs/Gallery/image1.jpg", orig: "picture/Gallery/image1.png", span: "span-5" },
    { series: "02 · Forza Motorsport", thumb: "picture/thumbs/Gallery1/image1.jpg", orig: "picture/Gallery1/image1.png", span: "span-5" },
    { series: "03 · Forza Horizon 6", thumb: "picture/thumbs/Gallery2/image5.jpg", orig: "picture/Gallery2/image5.png", span: "span-7" },
    { series: "01 · Forza Horizon 5", thumb: "picture/thumbs/Gallery/image10.jpg", orig: "picture/Gallery/image10.png", span: "" },
    { series: "03 · Forza Horizon 6", thumb: "picture/thumbs/Gallery2/image9.jpg", orig: "picture/Gallery2/image9.png", span: "" }
  ];

  let glassEngine = null;
  let currentBackdropSrc = "";
  let activeLayerIdx = 0;
  let toastTimer = null;

  function showToast(message) {
    let toast = document.getElementById("lg-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "lg-toast";
      toast.className = "toast";
      toast.setAttribute("data-glass-local", "");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2000);
  }

  function setBackdrop(src) {
    if (!src || src === currentBackdropSrc) return;
    currentBackdropSrc = src;

    const layers = document.querySelectorAll(".ambient-layer");
    if (layers.length < 2) return;

    const nextIdx = activeLayerIdx === 0 ? 1 : 0;
    const nextLayer = layers[nextIdx];
    const currLayer = layers[activeLayerIdx];

    const img = new Image();
    img.onload = () => {
      if (currentBackdropSrc !== src) return;
      nextLayer.style.backgroundImage = `url("${src}")`;
      nextLayer.classList.add("active");
      currLayer.classList.remove("active");
      activeLayerIdx = nextIdx;
    };
    img.src = src;

    if (glassEngine && glassEngine.setBackdropImage) {
      glassEngine.setBackdropImage(src);
    }
  }

  function initAmbientScroll() {
    const layers = document.querySelectorAll(".ambient-layer");
    const dim = document.getElementById("ambient-dim");

    let progressBar = document.getElementById("scroll-progress");
    if (!progressBar) {
      progressBar = document.createElement("div");
      progressBar.id = "scroll-progress";
      progressBar.className = "scroll-progress";
      document.body.appendChild(progressBar);
    }

    let ticking = false;
    const update = () => {
      ticking = false;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;

      if (layers.length) {
        const shift = (ratio - 0.5) * -36;
        const scale = 1.0 + Math.min(0.04, ratio * 0.04);
        layers.forEach((l) => {
          l.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        });
      }
      if (dim) {
        const heroH = window.innerHeight * 0.82;
        const dimOpacity = Math.min(1, Math.max(0, (window.scrollY - heroH * 0.2) / (heroH * 0.78)));
        dim.style.opacity = dimOpacity.toFixed(3);
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  // ---------- Dark / Light Editorial Theme ----------
  function initTheme() {
    const saved = localStorage.getItem("f1ycar-theme");
    const isLight = saved === "light";
    applyTheme(isLight);

    const toggleBtn = document.getElementById("theme-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const nextLight = !document.body.classList.contains("light-theme");
        applyTheme(nextLight);
        localStorage.setItem("f1ycar-theme", nextLight ? "light" : "dark");
      });
    }
  }

  function applyTheme(isLight) {
    document.body.classList.toggle("light-theme", isLight);
    const sun = document.getElementById("icon-sun");
    const moon = document.getElementById("icon-moon");
    if (sun && moon) {
      sun.style.display = isLight ? "none" : "block";
      moon.style.display = isLight ? "block" : "none";
    }
    if (glassEngine) {
      glassEngine.setLightTheme(isLight);
    }
  }

  // ---------- Universal Optical Liquid Glass Initialization ----------
  function initOpticalGlass(initialBackdrop) {
    initAmbientScroll();

    if (window.createUniversalLiquidGlass) {
      glassEngine = window.createUniversalLiquidGlass();
      if (glassEngine) {
        glassEngine.setLightTheme(document.body.classList.contains("light-theme"));
        requestAnimationFrame(() => glassEngine.attachAll());
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => glassEngine.attachAll());
        }
      }
    }

    setBackdrop(initialBackdrop);
  }

  // ---------- Home Editorial Interactions ----------
  function initHome() {
    const defaultBg = "picture/thumbs/main.jpg";

    document.querySelectorAll(".chapter-spread[data-backdrop]").forEach((spread) => {
      spread.addEventListener("mouseenter", () => {
        if (spread.dataset.backdrop) setBackdrop(spread.dataset.backdrop);
      });
    });

    const archiveSection = document.getElementById("archive");
    if (archiveSection) {
      archiveSection.addEventListener("mouseleave", () => setBackdrop(defaultBg));
    }

    const selectedGrid = document.getElementById("selected-grid");
    if (selectedGrid) {
      const items = SELECTED_FRAMES.map((item, idx) => ({
        title: `NO. ${String(idx + 1).padStart(2, "0")} · ${item.series}`,
        thumb: item.thumb,
        orig: item.orig
      }));

      SELECTED_FRAMES.forEach((item, idx) => {
        const fig = document.createElement("figure");
        fig.className = `selected-item${item.span ? " " + item.span : ""}`;
        fig.innerHTML = `
          <div class="frame-box">
            <img src="${item.thumb}" alt="${item.series}" loading="lazy" decoding="async" />
          </div>
          <figcaption class="frame-caption">
            <span>NO. ${String(idx + 1).padStart(2, "0")} &nbsp;·&nbsp; ${item.series}</span>
            <span class="frame-action">INSPECT ↗</span>
          </figcaption>
        `;
        const img = fig.querySelector("img");
        if (img.complete) img.classList.add("loaded");
        else img.addEventListener("load", () => img.classList.add("loaded"));

        fig.addEventListener("click", () => openLightbox(items, idx));
        selectedGrid.appendChild(fig);
      });
    }
  }

  // ---------- Gallery Page Renderer ----------
  function initGallery() {
    const pageId = document.body.id;
    const gallery = GALLERIES[pageId];
    const grid = document.getElementById("photo-gallery");
    if (!gallery || !grid) return;

    const items = [];
    const pushFrame = (thumb, orig) => {
      const n = items.length + 1;
      items.push({
        title: `NO. ${String(n).padStart(2, "0")} · ${gallery.title}`,
        thumb,
        orig
      });
    };

    if (gallery.includeBackdropAsFirst && gallery.backdropOrig) {
      pushFrame(gallery.backdrop, gallery.backdropOrig);
    }

    if (gallery.newStartIndex && gallery.newStartIndex <= gallery.imageCount) {
      // Showcase newly added frames first, then earlier archive frames
      for (let i = gallery.newStartIndex; i <= gallery.imageCount; i++) {
        pushFrame(`${gallery.thumbBase}image${i}.jpg`, `${gallery.origBase}image${i}.png`);
      }
      for (let i = 1; i < gallery.newStartIndex; i++) {
        pushFrame(`${gallery.thumbBase}image${i}.jpg`, `${gallery.origBase}image${i}.png`);
      }
    } else {
      for (let i = 1; i <= gallery.imageCount; i++) {
        pushFrame(`${gallery.thumbBase}image${i}.jpg`, `${gallery.origBase}image${i}.png`);
      }
    }

    items.forEach((item, idx) => {
      const fig = document.createElement("figure");
      fig.className = "gallery-item";
      fig.innerHTML = `
        <div class="frame-box">
          <img src="${item.thumb}" alt="${item.title}" loading="lazy" decoding="async" />
        </div>
        <figcaption class="frame-caption">
          <span>NO. ${String(idx + 1).padStart(2, "0")}</span>
          <span class="frame-action">VIEW ↗</span>
        </figcaption>
      `;

      const img = fig.querySelector("img");
      if (img.complete) img.classList.add("loaded");
      else img.addEventListener("load", () => img.classList.add("loaded"));
      img.addEventListener("error", () => {
        if (!img.dataset.retried) {
          img.dataset.retried = "1";
          img.src = item.orig;
        }
      });

      fig.addEventListener("click", () => openLightbox(items, idx));
      grid.appendChild(fig);
    });

    // Layout mode switcher (Editorial / Contact Grid / Full Stream) with smooth relayout fade
    document.querySelectorAll(".layout-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.classList.contains("active")) return;
        const mode = btn.dataset.mode || "editorial";
        document.querySelectorAll(".layout-btn").forEach((b) => b.classList.toggle("active", b === btn));
        grid.classList.add("is-relayout");
        setTimeout(() => {
          grid.classList.remove("mode-editorial", "mode-grid", "mode-stream");
          grid.classList.add(`mode-${mode}`);
          requestAnimationFrame(() => grid.classList.remove("is-relayout"));
        }, 160);
      });
    });
  }

  // ---------- Full-Bleed Museum Lightbox ----------
  let lbItems = [];
  let lbIndex = 0;
  let lbScale = 1;
  let lbTx = 0;
  let lbTy = 0;
  let lbDragging = false;
  let lbStartX = 0;
  let lbStartY = 0;
  let lbOrigTx = 0;
  let lbOrigTy = 0;

  function ensureLightbox() {
    let lb = document.getElementById("lg-lightbox");
    if (lb) return lb;

    lb = document.createElement("div");
    lb.id = "lg-lightbox";
    lb.className = "lightbox";
    lb.innerHTML = `
      <div class="lightbox-topbar">
        <div class="lightbox-pill" data-glass-local>
          <span id="lb-title">NO. 01</span>
          <span id="lb-counter" style="opacity:0.55">01 / 01</span>
          <span class="lightbox-res" id="lb-res"></span>
        </div>
        <div class="lightbox-controls" data-glass-local>
          <button type="button" class="lb-btn" id="lb-zoom-out" aria-label="缩小">−</button>
          <button type="button" class="lb-btn" id="lb-zoom-reset">100%</button>
          <button type="button" class="lb-btn" id="lb-zoom-in" aria-label="放大">+</button>
          <a class="lb-btn" id="lb-download" download>原图</a>
          <button type="button" class="lb-btn" id="lb-close" aria-label="关闭">✕</button>
        </div>
      </div>
      <div class="lightbox-stage" id="lb-stage">
        <button type="button" class="lightbox-nav prev" id="lb-prev" data-glass-local aria-label="上一张">‹</button>
        <img class="lightbox-img" id="lb-img" alt="作品大图" draggable="false" />
        <button type="button" class="lightbox-nav next" id="lb-next" data-glass-local aria-label="下一张">›</button>
      </div>
      <div class="lightbox-strip" id="lb-strip" data-glass-local></div>
    `;
    document.body.appendChild(lb);

    const img = lb.querySelector("#lb-img");
    const stage = lb.querySelector("#lb-stage");

    const applyTransform = () => {
      img.style.transform = `translate(${lbTx}px, ${lbTy}px) scale(${lbScale})`;
      img.style.cursor = lbDragging ? "grabbing" : lbScale > 1 ? "grab" : "zoom-in";
      lb.querySelector("#lb-zoom-reset").textContent = `${Math.round(lbScale * 100)}%`;
    };

    const setScale = (next) => {
      lbScale = Math.min(4, Math.max(0.5, next));
      if (lbScale <= 1) {
        lbTx = 0;
        lbTy = 0;
      }
      applyTransform();
    };

    lb.querySelector("#lb-close").addEventListener("click", closeLightbox);
    lb.querySelector("#lb-prev").addEventListener("click", () => stepLightbox(-1));
    lb.querySelector("#lb-next").addEventListener("click", () => stepLightbox(1));
    lb.querySelector("#lb-zoom-in").addEventListener("click", () => setScale(lbScale + 0.35));
    lb.querySelector("#lb-zoom-out").addEventListener("click", () => setScale(lbScale - 0.35));
    lb.querySelector("#lb-zoom-reset").addEventListener("click", () => setScale(1));

    img.addEventListener("dblclick", () => setScale(lbScale > 1.2 ? 1 : 2.2));
    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        setScale(lbScale + (e.deltaY < 0 ? 0.18 : -0.18));
      },
      { passive: false }
    );

    img.addEventListener("pointerdown", (e) => {
      if (lbScale <= 1) return;
      e.preventDefault();
      lbDragging = true;
      lbStartX = e.clientX;
      lbStartY = e.clientY;
      lbOrigTx = lbTx;
      lbOrigTy = lbTy;
      img.setPointerCapture(e.pointerId);
      applyTransform();
    });

    img.addEventListener("pointermove", (e) => {
      if (!lbDragging) return;
      lbTx = lbOrigTx + (e.clientX - lbStartX);
      lbTy = lbOrigTy + (e.clientY - lbStartY);
      applyTransform();
    });

    const stopDrag = (e) => {
      if (!lbDragging) return;
      lbDragging = false;
      if (e && img.hasPointerCapture(e.pointerId)) img.releasePointerCapture(e.pointerId);
      applyTransform();
    };
    img.addEventListener("pointerup", stopDrag);
    img.addEventListener("pointercancel", stopDrag);

    stage.addEventListener("click", (e) => {
      if (e.target === stage) closeLightbox();
    });

    window.addEventListener("keydown", (e) => {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "+" || e.key === "=") setScale(lbScale + 0.3);
      else if (e.key === "-") setScale(lbScale - 0.3);
      else if (e.key === "0") setScale(1);
    });

    return lb;
  }

  function renderLightboxItem() {
    const lb = ensureLightbox();
    const item = lbItems[lbIndex];
    if (!item) return;

    lbScale = 1;
    lbTx = 0;
    lbTy = 0;

    const img = lb.querySelector("#lb-img");
    const res = lb.querySelector("#lb-res");
    img.style.transform = "translate(0px, 0px) scale(1)";
    img.style.cursor = "zoom-in";

    lb.querySelector("#lb-title").textContent = item.title;
    lb.querySelector("#lb-counter").textContent = `${String(lbIndex + 1).padStart(2, "0")} / ${String(lbItems.length).padStart(2, "0")}`;
    lb.querySelector("#lb-zoom-reset").textContent = "100%";

    const dl = lb.querySelector("#lb-download");
    dl.href = item.orig;
    dl.setAttribute("download", item.orig.split("/").pop() || "photo.png");

    img.classList.add("switching");
    img.src = item.thumb;
    requestAnimationFrame(() => img.classList.remove("switching"));
    res.textContent = "LOADING PNG…";

    const fullImg = new Image();
    fullImg.onload = () => {
      if (lbItems[lbIndex] === item) {
        img.src = item.orig;
        res.textContent = `${fullImg.naturalWidth} × ${fullImg.naturalHeight}`;
      }
    };
    fullImg.src = item.orig;

    lb.querySelectorAll(".lightbox-thumb").forEach((t, i) => {
      t.classList.toggle("active", i === lbIndex);
      if (i === lbIndex) t.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    });
  }

  function openLightbox(items, startIndex) {
    lbItems = items;
    lbIndex = startIndex;
    const lb = ensureLightbox();
    const strip = lb.querySelector("#lb-strip");
    strip.innerHTML = "";

    items.forEach((item, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `lightbox-thumb${i === startIndex ? " active" : ""}`;
      btn.innerHTML = `<img src="${item.thumb}" alt="${item.title}" loading="lazy" />`;
      btn.addEventListener("click", () => {
        lbIndex = i;
        renderLightboxItem();
      });
      strip.appendChild(btn);
    });

    document.body.style.overflow = "hidden";
    lb.classList.add("open");
    renderLightboxItem();
  }

  function stepLightbox(delta) {
    if (!lbItems.length) return;
    lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
    renderLightboxItem();
  }

  function closeLightbox() {
    const lb = document.getElementById("lg-lightbox");
    if (lb) lb.classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---------- One-click Copy Email ----------
  function initEmailCopy() {
    document.querySelectorAll(".email-copy-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const email = btn.dataset.email || "F1yCar@outlook.com";
        try {
          await navigator.clipboard.writeText(email);
          showToast(`COPIED · ${email}`);
        } catch {
          window.location.href = `mailto:${email}`;
        }
      });
    });
  }

  // ---------- Editorial Motion: Glint, Magnetic Pills, Sliding Gliders, Scroll Reveal, Page Fade ----------
  function initGlassMotion() {
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    // 1. Live cursor-tracking specular glint on every Liquid Glass surface
    document.querySelectorAll("[data-liquid-glass]").forEach((el) => {
      el.addEventListener(
        "pointermove",
        (e) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
          el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
          el.style.setProperty("--glint-o", "1");
        },
        { passive: true }
      );
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--glint-o", "0");
      });
    });

    // 2. Subtle magnetic pull on glass pill CTAs & theme toggle (physically slides glass over photos!)
    document.querySelectorAll(".glass-pill, .theme-btn").forEach((el) => {
      const strength = el.classList.contains("theme-btn") ? 0.24 : 0.14;
      el.addEventListener(
        "pointermove",
        (e) => {
          const r = el.getBoundingClientRect();
          const dx = Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * strength));
          const dy = Math.max(-5, Math.min(5, (e.clientY - (r.top + r.height / 2)) * strength));
          el.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 1.5).toFixed(1)}px, 0)`;
        },
        { passive: true }
      );
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });

    // 3. Spring-sliding liquid indicator pill inside nav & segmented controls
    const attachGlider = (container, itemSelector) => {
      const items = Array.from(container.querySelectorAll(itemSelector));
      if (!items.length) return;

      const glider = document.createElement("span");
      glider.className = "pill-glider";
      glider.setAttribute("aria-hidden", "true");
      container.insertBefore(glider, container.firstChild);
      container.classList.add("has-glider");

      const moveTo = (target) => {
        if (!target) {
          glider.style.opacity = "0";
          return;
        }
        const cr = container.getBoundingClientRect();
        const tr = target.getBoundingClientRect();
        if (tr.width < 4) return;
        glider.style.width = `${tr.width.toFixed(1)}px`;
        glider.style.height = `${tr.height.toFixed(1)}px`;
        glider.style.transform = `translate3d(${(tr.left - cr.left).toFixed(1)}px, ${(tr.top - cr.top).toFixed(1)}px, 0)`;
        glider.style.opacity = "1";
      };

      const syncActive = () => {
        const active = container.querySelector(`${itemSelector}.active`) || items[0];
        moveTo(active);
      };

      items.forEach((item) => {
        item.addEventListener("mouseenter", () => moveTo(item));
        item.addEventListener("click", () => requestAnimationFrame(syncActive));
      });
      container.addEventListener("mouseleave", syncActive);
      window.addEventListener("resize", syncActive, { passive: true });
      requestAnimationFrame(syncActive);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(syncActive);
      }
    };

    const navLinks = document.querySelector(".nav-links");
    if (navLinks) attachGlider(navLinks, ".nav-link");
    document.querySelectorAll(".glass-seg").forEach((seg) => attachGlider(seg, ".seg-item"));
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll(
      ".section-bar, .chapter-spread, .selected-item, .gallery-item, .next-series, .footer-bar"
    );
    if (!targets.length) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      return;
    }

    targets.forEach((el, idx) => {
      el.classList.add("reveal-up");
      const stagger = el.classList.contains("gallery-item") || el.classList.contains("selected-item")
        ? (idx % 3) * 70
        : 0;
      el.style.setProperty("--reveal-delay", `${stagger}ms`);
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    );

    targets.forEach((el) => io.observe(el));
  }

  function initPageTransitions() {
    document.querySelectorAll("a[href]").forEach((link) => {
      const href = link.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        link.hasAttribute("download") ||
        link.target === "_blank"
      ) {
        return;
      }

      link.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        document.body.classList.add("page-leaving");
        setTimeout(() => {
          window.location.href = href;
        }, 210);
      });
    });

    // Clear fade class if user navigates via browser Back/Forward cache
    window.addEventListener("pageshow", () => {
      document.body.classList.remove("page-leaving");
    });
  }

  // ---------- Bootstrap ----------
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initHome();
    initGallery();
    initEmailCopy();
    initGlassMotion();
    initScrollReveal();
    initPageTransitions();

    const pageId = document.body.id;
    const initialBg = GALLERIES[pageId]
      ? GALLERIES[pageId].backdrop
      : "picture/thumbs/main.jpg";

    initOpticalGlass(initialBg);
  });
})();
