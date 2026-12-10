/* ==========================================================================
   F1y/Car — Universal Optical Liquid Glass Engine
   Tier 1 (Chrome / Edge / Arc / Chromium):
     Real-DOM `backdrop-filter: url(#svg)` using strict SVG DOM nodes
     (`createElementNS`), smooth convex-lens displacement maps & proportional
     RGB prism dispersion — refracts LIVE scrolling photos, text & backgrounds
   Tier 2 (Safari / Firefox):
     Real-Time WebGL Optical Liquid Glass Compositor with exact rounded-box
     SDF curved-bevel refraction, natural dispersion & Fresnel rim
   ========================================================================== */

(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const XLINK_NS = "http://www.w3.org/1999/xlink";

  function isChromiumEngine() {
    const ua = navigator.userAgent || "";
    const isBlink = /Chrome\/|Chromium\/|Edg\/|Electron\//i.test(ua);
    const hasBackdrop =
      typeof CSS !== "undefined" &&
      CSS.supports &&
      (CSS.supports("backdrop-filter", "blur(2px)") ||
        CSS.supports("-webkit-backdrop-filter", "blur(2px)"));
    return isBlink && hasBackdrop;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "xlink:href") {
          node.setAttributeNS(XLINK_NS, "xlink:href", String(v));
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    return node;
  }

  // Exact analytical rounded-box signed distance (negative inside)
  function sdRoundedBox(px, py, hw, hh, r) {
    const cr = Math.min(r, hw, hh);
    const qx = Math.abs(px) - hw + cr;
    const qy = Math.abs(py) - hh + cr;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - cr;
  }

  /**
   * Generates high-precision normalized convex-lens displacement PNG + Fresnel rim PNG.
   * Uses a smooth bounded convex dome slope (no 1px edge singularity) so the full
   * bezel width produces unmistakable, liquid-smooth Apple-style optical edge wrap.
   */
  function generateOpticalMaps(w, h, radius, opts) {
    const cw = Math.max(24, Math.round(w));
    const ch = Math.max(24, Math.round(h));
    const hw = cw * 0.5;
    const hh = ch * 0.5;
    const cr = Math.min(radius, hw, hh);
    const bezel = Math.min(opts.bezelPx, Math.min(hw, hh) * 0.85);

    const dispCanvas = document.createElement("canvas");
    dispCanvas.width = cw;
    dispCanvas.height = ch;
    const dispCtx = dispCanvas.getContext("2d");
    const dispImg = dispCtx.createImageData(cw, ch);
    const dispData = dispImg.data;

    const specCanvas = document.createElement("canvas");
    specCanvas.width = cw;
    specCanvas.height = ch;
    const specCtx = specCanvas.getContext("2d");
    const specImg = specCtx.createImageData(cw, ch);
    const specData = specImg.data;

    // Dedicated grazing-angle Fresnel mask for live environment-light rim caustics
    const envRimCanvas = document.createElement("canvas");
    envRimCanvas.width = cw;
    envRimCanvas.height = ch;
    const envRimCtx = envRimCanvas.getContext("2d");
    const envRimImg = envRimCtx.createImageData(cw, ch);
    const envRimData = envRimImg.data;

    // PPT Preset defaults: blur 2px, refraction 0.3, dispersion 0.2, rim 0.2, sat 100%, bri 100%, tint 10%
    const lx = -0.68;
    const ly = -0.73;

    for (let y = 0; y < ch; y++) {
      const py = y + 0.5 - hh;
      for (let x = 0; x < cw; x++) {
        const px = x + 0.5 - hw;
        const idx4 = (y * cw + x) * 4;
        const d = sdRoundedBox(px, py, hw, hh, cr);

        if (d > 0.75) {
          dispData[idx4] = 128;
          dispData[idx4 + 1] = 128;
          dispData[idx4 + 2] = 128;
          dispData[idx4 + 3] = 255;
          continue;
        }

        const depth = Math.max(0, -d);

        // Analytical outward unit normal (nx, ny); inward normal is (-nx, -ny)
        const eps = 0.75;
        const gx = sdRoundedBox(px + eps, py, hw, hh, cr) - sdRoundedBox(px - eps, py, hw, hh, cr);
        const gy = sdRoundedBox(px, py + eps, hw, hh, cr) - sdRoundedBox(px, py - eps, hw, hh, cr);
        const gl = Math.hypot(gx, gy) || 1;
        const nx = gx / gl;
        const ny = gy / gl;

        // Exact PPT Liquid Glass curve: edgeT = clamp(1 - depth / bevel, 0, 1), curve = pow(edgeT, 1.75)
        const edgeT = Math.max(0, Math.min(1, 1.0 - depth / Math.max(1, bezel)));
        const curve = Math.pow(edgeT, 1.75);

        // Inward bevel refraction + subtle center zoom (matching PPT refraction = 0.30)
        const normX = px / Math.max(1, hw);
        const normY = py / Math.max(1, hh);
        const zoomFactor = opts.refraction * 0.038 * (1.0 - edgeT);
        const dx = Math.max(-1, Math.min(1, -nx * curve - normX * zoomFactor));
        const dy = Math.max(-1, Math.min(1, -ny * curve - normY * zoomFactor));

        dispData[idx4] = Math.round(128 + dx * 127);
        dispData[idx4 + 1] = Math.round(128 + dy * 127);
        dispData[idx4 + 2] = 128;
        dispData[idx4 + 3] = 255;

        // Exact PPT Apple Fresnel specular rim (rimIntensity = 0.20)
        const rimI = opts.rimIntensity;
        const nDotL = nx * lx + ny * ly;
        const primaryRim = Math.pow(Math.max(0, Math.min(1, nDotL * 0.62 + 0.38)), 2.0);
        const secondaryRim = Math.pow(Math.max(0, Math.min(1, -nDotL * 0.62 + 0.38)), 2.5) * 0.58;
        const rimBand = Math.exp(-depth / Math.max(1.6, 2.2 + rimI * 3.0));
        const softRimBand = Math.exp(-depth / Math.max(5.0, 6.0 + rimI * 5.0));
        const fresnel = Math.pow(edgeT, 2.4);
        const caustics = Math.pow(edgeT, 3.6) * (0.14 + 0.28 * primaryRim) * rimI;
        // Top-to-bottom subtle sheen (restrained so dark-mode glass stays deep & crisp)
        const yNorm = Math.max(-1, Math.min(1, py / Math.max(1, hh)));
        const topT = Math.max(0, Math.min(1, (1.0 - yNorm) * 0.5));
        const topSheen = (topT * topT * (3 - 2 * topT)) * 0.018 * (0.4 + rimI * 0.6);

        const extraSpec =
          (rimBand * (0.26 + primaryRim * 0.82 + secondaryRim * 0.52) +
            softRimBand * (0.12 + 0.20 * primaryRim + 0.12 * secondaryRim) +
            fresnel * 0.16 +
            caustics) *
            rimI +
          topSheen;

        const edgeMask = Math.max(0, Math.min(1, 0.75 - d));
        // Minimal neutral rim anchor for pitch-black areas
        const alpha = Math.max(0, Math.min(1, extraSpec * 0.14 * edgeMask));

        specData[idx4] = 255;
        specData[idx4 + 1] = 255;
        specData[idx4 + 2] = 255;
        specData[idx4 + 3] = Math.round(alpha * 255);

        // Crisp chamfered-rim-only ambient light mask (2.2px optical edge lip — keeps glass interior dark!)
        const envLip = Math.exp(-depth / 2.2);
        const envMicroFade = Math.exp(-depth / 4.8);
        const dirMod = 0.85 + 0.15 * (primaryRim + secondaryRim * 0.65);
        const envAlpha = Math.max(
          0,
          Math.min(1, (envLip * 0.92 + envMicroFade * 0.14) * dirMod * edgeMask)
        );
        envRimData[idx4] = 255;
        envRimData[idx4 + 1] = 255;
        envRimData[idx4 + 2] = 255;
        envRimData[idx4 + 3] = Math.round(envAlpha * 255);
      }
    }

    dispCtx.putImageData(dispImg, 0, 0);
    specCtx.putImageData(specImg, 0, 0);
    envRimCtx.putImageData(envRimImg, 0, 0);

    return new Promise((resolve) => {
      let dispUrl = null;
      let specUrl = null;
      let envRimUrl = null;
      const done = () => {
        if (!dispUrl || !specUrl || !envRimUrl) return;
        const p1 = new Image();
        const p2 = new Image();
        const p3 = new Image();
        p1.src = dispUrl;
        p2.src = specUrl;
        p3.src = envRimUrl;
        Promise.all([
          p1.decode ? p1.decode().catch(() => {}) : Promise.resolve(),
          p2.decode ? p2.decode().catch(() => {}) : Promise.resolve(),
          p3.decode ? p3.decode().catch(() => {}) : Promise.resolve()
        ]).then(() => {
          resolve({ width: cw, height: ch, dispUrl, specUrl, envRimUrl });
        });
      };

      dispCanvas.toBlob((blob) => {
        dispUrl = blob ? URL.createObjectURL(blob) : dispCanvas.toDataURL("image/png");
        done();
      }, "image/png");

      specCanvas.toBlob((blob) => {
        specUrl = blob ? URL.createObjectURL(blob) : specCanvas.toDataURL("image/png");
        done();
      }, "image/png");

      envRimCanvas.toBlob((blob) => {
        envRimUrl = blob ? URL.createObjectURL(blob) : envRimCanvas.toDataURL("image/png");
        done();
      }, "image/png");
    });
  }

  /* ========================================================================
     Tier 1: Real-DOM Chromium SVG Backdrop-Filter Optical Refraction Engine
     ======================================================================== */
  class ChromiumDomLiquidGlass {
    constructor() {
      this.filterCache = new Map();
      this.elIdMap = new WeakMap();
      this.nextId = 1;
      this.observer = null;
      this.isLightTheme = false;

      // Keep SVG host 1x1 opacity:0 (some Chromium versions skip feImage inside 0x0 SVG)
      this.svg = svgEl("svg", { id: "lg-svg-defs", "aria-hidden": "true", width: 1, height: 1 });
      this.svg.style.cssText =
        "position:fixed;top:-10px;left:-10px;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1;";
      this.defs = svgEl("defs");
      this.svg.appendChild(this.defs);
      document.body.appendChild(this.svg);

      document.documentElement.classList.add("lg-refract-active");
      console.info("[F1y/Car LiquidGlass] mode=chromium-dom-refraction");
    }

    setLightTheme(isLight) {
      const next = !!isLight;
      if (this.isLightTheme === next) return;
      this.isLightTheme = next;
      this.attachAll();
    }
    setBackdropImage() {}

    getOrCreateFilter(w, h, r, variant) {
      const qw = Math.max(24, Math.ceil(w));
      const qh = Math.max(24, Math.ceil(h));
      const qr = Math.round(Math.min(r, Math.min(qw, qh) * 0.5));
      const themeKey = this.isLightTheme ? "light" : "dark";
      const key = `${qw}x${qh}r${qr}_${variant}_${themeKey}`;

      if (this.filterCache.has(key)) {
        return this.filterCache.get(key);
      }

      // Exact 1:1 port of the user's PPT preset:
      // blur=2px, refraction=0.30, dispersion=0.20, rim=0.20, saturation=100%, brightness=100%, tint=10%
      const PPT_PRESET = {
        blurPx: 2.0,
        refraction: 0.3,
        dispersion: 0.2,
        rimIntensity: 0.2,
        saturation: 1.0
      };

      // In PPT shader: dispPx = 10 + 0.3*38 = 21.4px at 2x stage (~10.7 CSS px -> SVG scale = 21.4)
      // Dispersion shift = dispUv * chroma * 0.28 = 0.2 * 0.28 = 0.056 (~0.6 CSS px)
      const opts =
        variant === "pill"
          ? {
              bezelPx: 13,
              scalePx: 21.4,
              blurStd: PPT_PRESET.blurPx * 0.55,
              dispDelta: PPT_PRESET.dispersion * 0.28,
              refraction: PPT_PRESET.refraction,
              rimIntensity: PPT_PRESET.rimIntensity,
              saturation: PPT_PRESET.saturation
            }
          : {
              bezelPx: 16,
              scalePx: 24.0,
              blurStd: PPT_PRESET.blurPx * 0.55,
              dispDelta: PPT_PRESET.dispersion * 0.28,
              refraction: PPT_PRESET.refraction,
              rimIntensity: PPT_PRESET.rimIntensity,
              saturation: PPT_PRESET.saturation
            };

      const id = `lg-opt-${this.nextId++}`;
      const promise = generateOpticalMaps(qw, qh, qr, opts).then((maps) => {
        const scaleG = opts.scalePx;
        const scaleR = scaleG * (1 + opts.dispDelta);
        const scaleB = scaleG * (1 - opts.dispDelta);

        const box = { x: 0, y: 0, width: qw, height: qh };
        // Expand filter readback region ±64px outside the glass so ambient-light sampling
        // captures approaching headlights, taillights & sky from far outside the capsule!
        const envPad = 64;
        const envBox = {
          x: -envPad,
          y: -envPad,
          width: qw + envPad * 2,
          height: qh + envPad * 2
        };
        const filter = svgEl("filter", {
          id,
          ...envBox,
          filterUnits: "userSpaceOnUse",
          primitiveUnits: "userSpaceOnUse",
          "color-interpolation-filters": "sRGB"
        });

        filter.appendChild(
          svgEl("feImage", {
            href: maps.dispUrl,
            "xlink:href": maps.dispUrl,
            ...box,
            preserveAspectRatio: "none",
            result: "dispMap"
          })
        );

        filter.appendChild(
          svgEl("feImage", {
            href: maps.specUrl,
            "xlink:href": maps.specUrl,
            ...box,
            preserveAspectRatio: "none",
            result: "specMap"
          })
        );

        filter.appendChild(
          svgEl("feImage", {
            href: maps.envRimUrl,
            "xlink:href": maps.envRimUrl,
            ...box,
            preserveAspectRatio: "none",
            result: "envRimMap"
          })
        );

        // Displace SourceGraphic directly BEFORE blur so refracted car lines stay razor-sharp
        filter.appendChild(
          svgEl("feDisplacementMap", {
            in: "SourceGraphic",
            in2: "dispMap",
            ...box,
            scale: scaleR.toFixed(2),
            xChannelSelector: "R",
            yChannelSelector: "G",
            result: "dispR"
          })
        );
        filter.appendChild(
          svgEl("feColorMatrix", {
            in: "dispR",
            ...box,
            type: "matrix",
            values: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
            result: "chanR"
          })
        );

        filter.appendChild(
          svgEl("feDisplacementMap", {
            in: "SourceGraphic",
            in2: "dispMap",
            ...box,
            scale: scaleG.toFixed(2),
            xChannelSelector: "R",
            yChannelSelector: "G",
            result: "dispG"
          })
        );
        filter.appendChild(
          svgEl("feColorMatrix", {
            in: "dispG",
            ...box,
            type: "matrix",
            values: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
            result: "chanG"
          })
        );

        filter.appendChild(
          svgEl("feDisplacementMap", {
            in: "SourceGraphic",
            in2: "dispMap",
            ...box,
            scale: scaleB.toFixed(2),
            xChannelSelector: "R",
            yChannelSelector: "G",
            result: "dispB"
          })
        );
        filter.appendChild(
          svgEl("feColorMatrix", {
            in: "dispB",
            ...box,
            type: "matrix",
            values: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
            result: "chanB"
          })
        );

        // Exact linear RGB recombination
        filter.appendChild(
          svgEl("feComposite", {
            in: "chanR",
            in2: "chanG",
            ...box,
            operator: "arithmetic",
            k1: 0,
            k2: 1,
            k3: 1,
            k4: 0,
            result: "chanRG"
          })
        );
        filter.appendChild(
          svgEl("feComposite", {
            in: "chanRG",
            in2: "chanB",
            ...box,
            operator: "arithmetic",
            k1: 0,
            k2: 1,
            k3: 1,
            k4: 0,
            result: "refracted"
          })
        );

        // Gentle post-refraction optical softness + vibrancy + Fresnel specular rim
        filter.appendChild(
          svgEl("feGaussianBlur", {
            in: "refracted",
            ...box,
            stdDeviation: opts.blurStd,
            edgeMode: "duplicate",
            result: "soft"
          })
        );
        filter.appendChild(
          svgEl("feColorMatrix", {
            in: "soft",
            ...box,
            type: "saturate",
            values: String(opts.saturation),
            result: "vivid"
          })
        );

        // Theme-tuned interior clarity BEFORE adding the colored ambient rim:
        // Dark mode stays sleek & smoked (0.72) while the 2.2px rim catches pure saturated ambient color!
        const isLight = themeKey === "light";
        const interiorSlope = isLight ? "1.02" : "0.72";
        const interiorDim = svgEl("feComponentTransfer", {
          in: "vivid",
          ...box,
          result: "baseGlass"
        });
        interiorDim.appendChild(svgEl("feFuncR", { type: "linear", slope: interiorSlope, intercept: "0" }));
        interiorDim.appendChild(svgEl("feFuncG", { type: "linear", slope: interiorSlope, intercept: "0" }));
        interiorDim.appendChild(svgEl("feFuncB", { type: "linear", slope: interiorSlope, intercept: "0" }));
        filter.appendChild(interiorDim);

        // Far-Reach Pure Saturated Ambient-Light Chamfer Rim:
        // Samples `SourceGraphic` across the ±64px expanded surround (`stdDeviation: 26`)
        // so approaching taillights, headlights & sky light up the 2.2px rim from afar!
        filter.appendChild(
          svgEl("feGaussianBlur", {
            in: "SourceGraphic",
            ...envBox,
            stdDeviation: 26,
            edgeMode: "duplicate",
            result: "envDiffuse"
          })
        );
        filter.appendChild(
          svgEl("feColorMatrix", {
            in: "envDiffuse",
            ...box,
            type: "saturate",
            values: isLight ? "2.6" : "3.9",
            result: "envSat"
          })
        );
        const envTransfer = svgEl("feComponentTransfer", {
          in: "envSat",
          ...box,
          result: "envBoost"
        });
        const rimGain = isLight ? "1.2" : "1.72";
        envTransfer.appendChild(svgEl("feFuncR", { type: "linear", slope: rimGain, intercept: "-0.04" }));
        envTransfer.appendChild(svgEl("feFuncG", { type: "linear", slope: rimGain, intercept: "-0.04" }));
        envTransfer.appendChild(svgEl("feFuncB", { type: "linear", slope: rimGain, intercept: "-0.04" }));
        filter.appendChild(envTransfer);

        // Mask pure environmental color strictly onto the crisp 2.2px chamfered rim
        filter.appendChild(
          svgEl("feComposite", {
            in: "envBoost",
            in2: "envRimMap",
            ...box,
            operator: "in",
            result: "ambientRim"
          })
        );
        // Composite colored ambient rim directly over the dark smoked interior without brightening interior!
        filter.appendChild(
          svgEl("feComposite", {
            in: "baseGlass",
            in2: "ambientRim",
            ...box,
            operator: "arithmetic",
            k1: 0,
            k2: 1,
            k3: isLight ? 0.55 : 0.92,
            k4: 0,
            result: "withAmbientRim"
          })
        );
        filter.appendChild(
          svgEl("feBlend", {
            in: "withAmbientRim",
            in2: "specMap",
            ...box,
            mode: "screen",
            result: "finalGlass"
          })
        );

        this.defs.appendChild(filter);
        return id;
      });

      this.filterCache.set(key, promise);
      return promise;
    }

    applyToElement(el) {
      if (!el) return;
      // Use untransformed layout dimensions (offsetWidth/Height) so entrance animations
      // or magnetic transforms never generate a mismatched SVG filter box!
      const w = el.offsetWidth || el.getBoundingClientRect().width;
      const h = el.offsetHeight || el.getBoundingClientRect().height;
      if (w < 12 || h < 12) return;

      const style = window.getComputedStyle(el);
      const radius = parseFloat(style.borderTopLeftRadius) || 0;
      const variant = h <= 64 ? "pill" : "panel";

      this.getOrCreateFilter(w, h, radius, variant).then((filterId) => {
        if (!el.isConnected) return;
        if (this.elIdMap.get(el) !== filterId) {
          this.elIdMap.set(el, filterId);
          el.style.backdropFilter = "none";
          el.style.webkitBackdropFilter = "none";
          requestAnimationFrame(() => {
            el.style.backdropFilter = `url(#${filterId})`;
            el.style.webkitBackdropFilter = `url(#${filterId})`;
          });
        }
      });
    }

    attachAll() {
      const nodes = document.querySelectorAll("[data-liquid-glass]");
      nodes.forEach((el) => this.applyToElement(el));

      if (typeof ResizeObserver !== "undefined") {
        if (this.observer) this.observer.disconnect();
        this.observer = new ResizeObserver((entries) => {
          for (const entry of entries) {
            this.applyToElement(entry.target);
          }
        });
        nodes.forEach((el) => this.observer.observe(el));
      }

      if (!this.loadBound) {
        this.loadBound = true;
        window.addEventListener("load", () => {
          document.querySelectorAll("[data-liquid-glass]").forEach((el) => this.applyToElement(el));
        });
      }
    }
  }

  /* ========================================================================
     Tier 2: WebGL Optical Liquid Glass Fallback (Safari & Firefox)
     Renders real curved-bevel refraction + natural dispersion on the full-bleed
     living backdrop canvas so Safari/Firefox also get genuine GPU refraction!
     ======================================================================== */
  class WebGLFallbackLiquidGlass {
    constructor(canvas, gl) {
      this.canvas = canvas;
      this.gl = gl;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dirty = true;
      this.isLightTheme = false;
      this.fade = 1;
      this.fadeStart = 0;
      this.fadeDuration = 650;
      this.currentSrc = "";
      this.pendingSrc = "";
      this.texASize = [1920, 1080];
      this.texBSize = [1920, 1080];
      this.hasInitial = false;
      this.cache = new Map();
      this.MAX = 16;

      const vsSrc = `
        attribute vec2 aPos;
        void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
      `;
      const fsSrc = `
        precision highp float;
        uniform vec2 uRes;
        uniform float uDpr;
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform vec2 uSizeA;
        uniform vec2 uSizeB;
        uniform float uFade;
        uniform float uParallax;
        uniform float uDim;
        uniform float uLight;
        uniform int uCount;
        uniform vec4 uRects[${this.MAX}];
        uniform float uRadii[${this.MAX}];

        vec2 coverUv(vec2 uv, vec2 imgSize, float pOff) {
          float ca = uRes.x / max(uRes.y, 1.0);
          float ia = imgSize.x / max(imgSize.y, 1.0);
          vec2 sc = ia > ca ? vec2(ca / ia, 1.0) : vec2(1.0, ia / ca);
          sc /= 1.08;
          vec2 outUv = (uv - 0.5) * sc + 0.5;
          outUv.y += pOff;
          return clamp(outUv, vec2(0.002), vec2(0.998));
        }

        vec3 sampleBg(vec2 pxPos) {
          vec2 uv = pxPos / uRes;
          float pOff = uParallax * 0.04;
          vec3 a = texture2D(uTexA, coverUv(uv, uSizeA, pOff)).rgb;
          if (uFade >= 0.999) return a;
          vec3 b = texture2D(uTexB, coverUv(uv, uSizeB, pOff)).rgb;
          return mix(a, b, smoothstep(0.0, 1.0, uFade));
        }

        float sdBox(vec2 p, vec2 b, float r) {
          float cr = min(r, min(b.x, b.y));
          vec2 q = abs(p) - b + vec2(cr);
          return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
        }

        float field(vec2 p, out vec2 hc, out vec2 hh) {
          float md = 1e6; hc = vec2(0.0); hh = vec2(1.0);
          for (int i = 0; i < ${this.MAX}; i++) {
            if (i >= uCount) break;
            float d = sdBox(p - uRects[i].xy, uRects[i].zw, uRadii[i]);
            if (d < md) { md = d; hc = uRects[i].xy; hh = uRects[i].zw; }
          }
          return md;
        }

        void main() {
          vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
          vec3 raw = sampleBg(px);
          vec3 bg = uLight > 0.5
            ? mix(raw, vec3(0.95, 0.96, 0.98), clamp(0.18 + uDim * 0.66, 0.0, 0.86))
            : raw * clamp(0.86 - uDim * 0.64, 0.18, 0.90);

          if (uCount <= 0) { gl_FragColor = vec4(bg, 1.0); return; }

          vec2 hc, hh;
          float d = field(px, hc, hh);
          float inside = 1.0 - smoothstep(-1.2, 1.2, d);
          if (inside <= 0.001) { gl_FragColor = vec4(bg, 1.0); return; }

          float eps = 1.25 * uDpr;
          vec2 c1, h1;
          vec2 n = normalize(vec2(
            field(px + vec2(eps, 0.0), c1, h1) - field(px - vec2(eps, 0.0), c1, h1),
            field(px + vec2(0.0, eps), c1, h1) - field(px - vec2(0.0, eps), c1, h1)
          ) + vec2(1e-5));

          float depth = max(-d, 0.0);
          float bevel = min(13.0 * uDpr, min(hh.x, hh.y) * 0.72);
          float edgeT = clamp(1.0 - depth / max(bevel, 1.0), 0.0, 1.0);
          float curve = pow(edgeT, 1.75);

          // Exact PPT preset: refraction=0.3, dispersion=0.2, rim=0.2, sat=100%, tint=10%
          vec2 refOff = -n * (curve * 10.7 * uDpr) - ((px - hc) / max(hh, vec2(1.0))) * (0.011 * min(hh.x, hh.y) * (1.0 - edgeT));
          vec2 disp = refOff * (0.20 * 0.28);

          vec3 col = vec3(
            sampleBg(px + refOff + disp).r,
            sampleBg(px + refOff).g,
            sampleBg(px + refOff - disp).b
          );
          col = uLight > 0.5 ? mix(col, vec3(1.0), 0.14) : mix(col, vec3(0.04, 0.05, 0.07), 0.24);

          // Far-reach ambient-light rim sampling (gathers color 24px..52px outside the glass edge!)
          vec3 envRaw = (
            sampleBg(px + n * 24.0 * uDpr) +
            sampleBg(px + n * 48.0 * uDpr) +
            sampleBg(px + vec2(32.0, 0.0) * uDpr) +
            sampleBg(px - vec2(32.0, 0.0) * uDpr) +
            sampleBg(px + vec2(0.0, 32.0) * uDpr) +
            sampleBg(px - vec2(0.0, 32.0) * uDpr)
          ) / 6.0;
          float envLuma = dot(envRaw, vec3(0.299, 0.587, 0.114));
          vec3 envSat = max(mix(vec3(envLuma), envRaw, 3.9), vec3(0.0));
          vec3 envCol = max(envSat * 1.72 - vec3(0.04), vec3(0.0));
          float envRim = exp(-depth / (2.2 * uDpr)) * 0.92 + exp(-depth / (4.8 * uDpr)) * 0.14;

          float rimBand = exp(-depth / (2.6 * uDpr));
          float nDotL = dot(n, normalize(vec2(-0.68, -0.73)));
          float pRim = pow(clamp(nDotL * 0.62 + 0.38, 0.0, 1.0), 2.0);
          float sRim = pow(clamp(-nDotL * 0.62 + 0.38, 0.0, 1.0), 2.5) * 0.58;
          col = clamp(col + envCol * envRim * 0.85, 0.0, 1.0);
          col += vec3(1.0) * rimBand * (0.26 + pRim * 0.82 + sRim * 0.52) * 0.03;

          gl_FragColor = vec4(mix(bg, col, inside), 1.0);
        }
      `;

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      this.prog = prog;
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const mkTex = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 12, 16, 255]));
        return t;
      };
      this.texA = mkTex();
      this.texB = mkTex();
      this.rectBuf = new Float32Array(this.MAX * 4);
      this.radBuf = new Float32Array(this.MAX);

      this.u = {
        res: gl.getUniformLocation(prog, "uRes"),
        dpr: gl.getUniformLocation(prog, "uDpr"),
        texA: gl.getUniformLocation(prog, "uTexA"),
        texB: gl.getUniformLocation(prog, "uTexB"),
        sizeA: gl.getUniformLocation(prog, "uSizeA"),
        sizeB: gl.getUniformLocation(prog, "uSizeB"),
        fade: gl.getUniformLocation(prog, "uFade"),
        parallax: gl.getUniformLocation(prog, "uParallax"),
        dim: gl.getUniformLocation(prog, "uDim"),
        light: gl.getUniformLocation(prog, "uLight"),
        count: gl.getUniformLocation(prog, "uCount"),
        rects: gl.getUniformLocation(prog, "uRects"),
        radii: gl.getUniformLocation(prog, "uRadii")
      };

      this.resize();
      window.addEventListener("scroll", () => (this.dirty = true), { passive: true });
      window.addEventListener("resize", () => this.resize(), { passive: true });
      document.documentElement.classList.add("lg-webgl-active");
      console.info("[F1y/Car LiquidGlass] mode=webgl-optical-fallback");
      this.loop();
    }

    static create() {
      const canvas = document.createElement("canvas");
      canvas.id = "lg-webgl-canvas";
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;";
      const gl = canvas.getContext("webgl2", { alpha: false }) || canvas.getContext("webgl", { alpha: false });
      if (!gl) return null;
      document.body.insertBefore(canvas, document.body.firstChild);
      try {
        return new WebGLFallbackLiquidGlass(canvas, gl);
      } catch (e) {
        canvas.remove();
        return null;
      }
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.round(window.innerWidth * this.dpr));
      this.canvas.height = Math.max(1, Math.round(window.innerHeight * this.dpr));
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.dirty = true;
    }

    setLightTheme(v) {
      this.isLightTheme = !!v;
      this.dirty = true;
    }

    attachAll() {
      this.dirty = true;
    }

    upload(tex, img) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    }

    setBackdropImage(src) {
      if (!src || (src === this.currentSrc && this.fade >= 1)) return;
      this.pendingSrc = src;
      const done = (img) => {
        if (this.pendingSrc !== src) return;
        const w = img.naturalWidth || 1920;
        const h = img.naturalHeight || 1080;
        if (!this.hasInitial) {
          this.upload(this.texA, img);
          this.upload(this.texB, img);
          this.texASize = [w, h];
          this.texBSize = [w, h];
          this.hasInitial = true;
          this.currentSrc = src;
          this.fade = 1;
        } else {
          const prev = this.cache.get(this.currentSrc);
          if (prev && this.fade >= 1) {
            this.upload(this.texA, prev);
            this.texASize = [prev.naturalWidth || 1920, prev.naturalHeight || 1080];
          }
          this.upload(this.texB, img);
          this.texBSize = [w, h];
          this.currentSrc = src;
          this.fade = 0;
          this.fadeStart = performance.now();
        }
        this.dirty = true;
      };
      const c = this.cache.get(src);
      if (c && c.complete && c.naturalWidth > 0) {
        done(c);
        return;
      }
      const img = new Image();
      img.onload = () => {
        this.cache.set(src, img);
        done(img);
      };
      img.src = src;
    }

    render(now) {
      let anim = false;
      if (this.fade < 1) {
        this.fade = Math.min(1, (now - this.fadeStart) / this.fadeDuration);
        if (this.fade < 1) anim = true;
      }
      const nodes = document.querySelectorAll("[data-liquid-glass]");
      let count = 0;
      const dpr = this.dpr;
      for (let i = 0; i < nodes.length && count < this.MAX; i++) {
        const r = nodes[i].getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom < -30 || r.top > window.innerHeight + 30) continue;
        const st = getComputedStyle(nodes[i]);
        const b = count * 4;
        this.rectBuf[b] = (r.left + r.width * 0.5) * dpr;
        this.rectBuf[b + 1] = (r.top + r.height * 0.5) * dpr;
        this.rectBuf[b + 2] = r.width * 0.5 * dpr;
        this.rectBuf[b + 3] = r.height * 0.5 * dpr;
        this.radBuf[count] = Math.min(parseFloat(st.borderTopLeftRadius) || 0, Math.min(r.width, r.height) * 0.5) * dpr;
        count++;
      }

      const gl = this.gl;
      const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxS));
      const heroH = window.innerHeight * 0.82;
      const dim = Math.min(1, Math.max(0, (window.scrollY - heroH * 0.2) / (heroH * 0.78)));

      gl.useProgram(this.prog);
      gl.uniform2f(this.u.res, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.u.dpr, dpr);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texA);
      gl.uniform1i(this.u.texA, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texB);
      gl.uniform1i(this.u.texB, 1);
      gl.uniform2f(this.u.sizeA, this.texASize[0], this.texASize[1]);
      gl.uniform2f(this.u.sizeB, this.texBSize[0], this.texBSize[1]);
      gl.uniform1f(this.u.fade, this.fade);
      gl.uniform1f(this.u.parallax, (ratio - 0.5) * 2.0);
      gl.uniform1f(this.u.dim, dim);
      gl.uniform1f(this.u.light, this.isLightTheme ? 1 : 0);
      gl.uniform1i(this.u.count, count);
      if (count > 0) {
        gl.uniform4fv(this.u.rects, this.rectBuf);
        gl.uniform1fv(this.u.radii, this.radBuf);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.dirty = anim;
    }

    loop() {
      const tick = (now) => {
        if (this.dirty) this.render(now);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  global.createUniversalLiquidGlass = function () {
    if (isChromiumEngine()) {
      return new ChromiumDomLiquidGlass();
    }
    return WebGLFallbackLiquidGlass.create();
  };
})(window);
