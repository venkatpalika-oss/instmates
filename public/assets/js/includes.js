// =========================================================
// InstMates – ROOT DOMAIN INCLUDE HANDLER (LOCKED STANDARD)
// File: /assets/js/includes.js
// =========================================================

// Phase 1 (interactive platform): both include requests start as soon as this
// script runs instead of one after the other after DOMContentLoaded, so the
// header appears sooner. Insertion order is unchanged: header, then footer.
const includeRequests = {
  siteHeader: fetch("/includes/header.html", { cache: "no-store" }),
  siteFooter: fetch("/includes/footer.html", { cache: "no-store" })
};
// A failed request is reported once, in loadInto, not as an unhandled rejection.
Object.values(includeRequests).forEach((p) => p.catch(() => {}));

document.addEventListener("DOMContentLoaded", async () => {

  async function loadInto(id, url) {
    const el = document.getElementById(id);
    if (!el) return;

    try {
      const res = await includeRequests[id];
      if (!res.ok) throw new Error(`${url} → ${res.status}`);
      el.innerHTML = await res.text();
    } catch (e) {
      console.error("Include failed:", e.message || url);
    }
  }

  // 🔒 ORIGINAL PROJECT STANDARD (DO NOT CHANGE ORDER)
  await loadInto("siteHeader", "/includes/header.html");
  await loadInto("siteFooter", "/includes/footer.html");

  // =====================================================
  // 🔐 GLOBAL AUTH LOGIC LOADER (NEW)
  // =====================================================

  // Prevent duplicate auth loading
    // Public learning workbenches are anonymous and never initialize Firebase.
    if (document.body.dataset.publicLearning !== "true" && !document.body.dataset.authLoaded) {

    const coreAuth = document.createElement("script");
    coreAuth.type = "module";
    coreAuth.src = "/assets/js/auth.js";
    document.body.appendChild(coreAuth);

    document.body.dataset.authLoaded = "true";
  }

  // =====================================================
  // 🔗 RELATED KNOWLEDGE (W1.3) — one shared mounting point.
  // Technical content pages get the related.js module; it resolves
  // the pathname against the canonical content map and renders
  // nothing when the page is not mapped. No per-page edits.
  // =====================================================

  if (/^\/(knowledge|case-studies|blog)\//.test(location.pathname) && !document.querySelector('script[src^="/assets/js/related.js"]')) {
    const related = document.createElement("script");
    related.type = "module";
    related.src = "/assets/js/related.js?v=2026-12-16c";
    document.body.appendChild(related);
  }

  // =====================================================
  // 🧩 INTERACTIVE COMPONENTS (interactive platform, Phase 2) —
  // one shared mounting point. Only pages that contain [data-im]
  // elements load the loader; every other page loads nothing new.
  // =====================================================

  if (document.querySelector("[data-im]") && !document.querySelector('script[src^="/assets/js/interactive/mount.js"]')) {
    const im = document.createElement("script");
    im.type = "module";
    im.src = "/assets/js/interactive/mount.js?v=2026-12-16c";
    document.body.appendChild(im);
  }

  // =====================================================
  // 📱 MOBILE BOTTOM NAV (GLOBAL INJECTION)
  // =====================================================

  if (!document.querySelector(".mobile-bottom-nav")) {

    const nav = document.createElement("nav");
    nav.className = "mobile-bottom-nav";

    nav.innerHTML = `
      <a href="/" data-page="home">
        <span>🏠</span>
        <small>Home</small>
      </a>

      <a href="/feed/" data-page="feed">
        <span>📰</span>
        <small>Feed</small>
      </a>

      <a href="/feed/" class="post-btn">
        <span>➕</span>
      </a>

      <a href="/profiles/" data-page="profiles">
        <span>👥</span>
        <small>Techs</small>
      </a>

      <a href="/profile/" data-page="profile">
        <span>👤</span>
        <small>Account</small>
      </a>
    `;

    document.body.appendChild(nav);

    const currentPage = document.body.dataset.page;

    nav.querySelectorAll("a[data-page]").forEach(link => {
      if (link.dataset.page === currentPage) {
        link.classList.add("active");
      }
    });
  }

});
