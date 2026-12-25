(() => {
  const FALLBACK_CONFIG = {
    brand: { name: "Duplex Lab" },
    links: {
      discord: "https://discord.gg/t7YAJVBDQb",
      githubOrg: "https://github.com/duplex-lab"
    },
    repos: {
      proxy: "duplex-lab/proxy",
      client: "duplex-lab/client",
      api: "duplex-lab/api"
    },
    apiDocs: {
      markdownFilename: "DOCUMENTATION.md",
      fallbackBranch: "main"
    },
    pricing: {
      proxy: { enabled: false, plans: [] },
      client: { enabled: false, plans: [] }
    }
  };

  async function loadConfig() {
    try {
      const response = await fetch("assets/data/data.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      console.warn("Could not load assets/data/data.json, using fallback config:", err);
      return FALLBACK_CONFIG;
    }
  }

  window.DuplexConfigPromise = loadConfig();

  function safeGitHubUrl(value) {
    try {
      const url = new URL(value);
      const allowedHosts = ["github.com", "objects.githubusercontent.com", "raw.githubusercontent.com"];
      return url.protocol === "https:" && allowedHosts.includes(url.hostname) ? url.href : null;
    } catch {
      return null;
    }
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return "GitHub asset";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function applyProductStates(config) {
    const products = config?.products || {};
    const keys = ["proxy", "client", "api"];

    keys.forEach(key => {
      const state = products[key] || "live";
      if (state === "live") return;

      const selectors = [
        `a[href="${key}.html"]`,
        `[data-download-open="${key}"]`,
        `[data-download-product="${key}"]`
      ];

      document.querySelectorAll(selectors.join(",")).forEach(el => {
        if (state === "hidden") {
          el.hidden = true;
          el.style.display = "none";
          return;
        }

        if (state === "coming_soon") {
          el.classList.add("is-coming-soon");
          el.setAttribute("aria-disabled", "true");
          if (el.tagName === "A") {
            el.removeAttribute("href");
          } else if (el.tagName === "BUTTON") {
            el.disabled = true;
          }
          delete el.dataset.downloadOpen;
          delete el.dataset.downloadProduct;

          if (el.classList.contains("product-card")) {
            const footer = el.querySelector(".product-card-footer");
            if (footer) {
              footer.innerHTML = '<span>Coming Soon</span><span class="soon-badge">Soon</span>';
            }
          } else if (el.classList.contains("download-role")) {
            const title = el.querySelector("strong");
            if (title && !title.querySelector(".soon-badge")) {
              title.insertAdjacentHTML("beforeend", ' <span class="soon-badge">Soon</span>');
            }
          } else if (el.classList.contains("button") || el.classList.contains("nav-cta")) {
            el.textContent = "Coming Soon";
          } else if (!el.querySelector(".soon-badge")) {
            el.insertAdjacentHTML("beforeend", ' <span class="soon-badge">Soon</span>');
          }
        }
      });
    });
  }

  function wireDiscordLinks(config) {
    const discordUrl = config?.links?.discord || FALLBACK_CONFIG.links.discord;
    document.querySelectorAll("[data-discord]").forEach(el => {
      el.href = discordUrl;
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    });
  }

  function renderPricing(config) {
    const sections = document.querySelectorAll("[data-pricing-target]");
    sections.forEach(section => {
      const target = section.dataset.pricingTarget;
      const pricingConfig = config?.pricing?.[target];

      if (!pricingConfig || !pricingConfig.enabled || !Array.isArray(pricingConfig.plans) || pricingConfig.plans.length === 0) {
        section.hidden = true;
        section.style.display = "none";
        return;
      }

      section.hidden = false;
      section.style.display = "";

      const kickerEl = section.querySelector("[data-pricing-kicker]");
      const titleEl = section.querySelector("[data-pricing-title]");
      const subtitleEl = section.querySelector("[data-pricing-subtitle]");
      const gridEl = section.querySelector("[data-pricing-grid]");

      if (kickerEl && pricingConfig.kicker) kickerEl.textContent = pricingConfig.kicker;
      if (titleEl && pricingConfig.title) titleEl.textContent = pricingConfig.title;
      if (subtitleEl && pricingConfig.subtitle) subtitleEl.textContent = pricingConfig.subtitle;
      if (!gridEl) return;

      gridEl.replaceChildren();

      pricingConfig.plans.forEach(plan => {
        const card = document.createElement("article");
        card.className = `price-card${plan.recommended ? " recommended" : ""}`;

        if (plan.recommended) {
          const badge = document.createElement("span");
          badge.className = "recommended-label";
          badge.textContent = "Recommended";
          card.appendChild(badge);
        }

        const top = document.createElement("div");

        const name = document.createElement("h3");
        name.textContent = plan.name || "Plan";

        const price = document.createElement("p");
        price.className = "price";
        const amount = document.createElement("span");
        amount.textContent = plan.price || "$0";
        price.appendChild(amount);
        if (plan.period) {
          price.append(` / ${plan.period}`);
        }

        const subtitle = document.createElement("p");
        subtitle.className = "price-subtitle";
        subtitle.textContent = plan.subtitle || "";

        const list = document.createElement("ul");
        (plan.features || []).forEach(feature => {
          const li = document.createElement("li");
          li.textContent = feature;
          list.appendChild(li);
        });

        top.append(name, price, subtitle, list);

        const cta = document.createElement("a");
        cta.className = "button button-card";
        cta.textContent = plan.ctaText || "Continue";

        if (plan.ctaAction === "download-proxy") {
          cta.href = "#download-modal";
          cta.dataset.downloadOpen = "proxy";
        } else if (plan.ctaAction === "download-client") {
          cta.href = "#download-modal";
          cta.dataset.downloadOpen = "client";
        } else {
          cta.href = config?.links?.discord || FALLBACK_CONFIG.links.discord;
          cta.target = "_blank";
          cta.rel = "noopener noreferrer";
        }

        card.append(top, cta);
        gridEl.appendChild(card);
      });
    });
  }

  function setupMobileNav() {
    const toggle = document.querySelector(".menu-toggle");
    const mobileNav = document.getElementById("mobile-nav");
    if (!toggle || !mobileNav) return;

    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      mobileNav.hidden = expanded;
    });

    mobileNav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        mobileNav.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  function setupCopyButtons() {
    document.addEventListener("click", async event => {
      const button = event.target.closest(".copy-button");
      if (!button) return;
      const source = document.getElementById(button.dataset.copy);
      if (!source) return;

      const original = button.textContent;
      try {
        await navigator.clipboard.writeText(source.textContent);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Failed";
      }
      setTimeout(() => {
        button.textContent = original;
      }, 1400);
    });
  }

  function setupRevealAnimations() {
    const elements = document.querySelectorAll(".reveal");
    if (!elements.length) return;

    if (!("IntersectionObserver" in window)) {
      elements.forEach(el => el.classList.add("visible"));
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1 }
    );

    elements.forEach(el => observer.observe(el));
  }

  function setupDownloadModal(configPromise) {
    const modal = document.getElementById("download-modal");
    if (!modal) return;

    const dialog = modal.querySelector(".download-dialog");
    const titleEl = document.getElementById("download-title");
    const releaseMeta = document.getElementById("download-release-meta");
    const productPicker = document.getElementById("download-product-picker");
    const optionsEl = document.getElementById("download-options");
    const assetList = document.getElementById("download-asset-list");
    const statusEl = document.getElementById("download-status");
    const backBtn = document.getElementById("download-back");
    const viewReleaseLink = document.getElementById("download-view-release");

    const releaseCache = {};
    let previousFocus = null;
    let openedDirectly = false;

    function setStatus(msg) {
      if (statusEl) statusEl.textContent = msg || "";
    }

    async function fetchLatestRelease(repo) {
      if (releaseCache[repo]) return releaseCache[repo];
      const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const data = await response.json();
      releaseCache[repo] = data;
      return data;
    }

    async function showProductAssets(productKey) {
      const config = await configPromise;
      const repo = config?.repos?.[productKey];
      const labels = {
        proxy: "Duplex Proxy",
        client: "Duplex Client",
        api: "Duplex API"
      };
      const label = labels[productKey] || "Duplex";

      if (titleEl) titleEl.textContent = `Download ${label}`;
      if (productPicker) productPicker.hidden = true;
      if (optionsEl) optionsEl.hidden = false;
      if (backBtn) backBtn.hidden = openedDirectly;
      if (releaseMeta) releaseMeta.textContent = `Fetching latest release from ${repo}...`;
      if (assetList) assetList.replaceChildren();
      setStatus("");

      const fallbackReleasesUrl = `https://github.com/${repo}/releases`;
      if (viewReleaseLink) viewReleaseLink.href = fallbackReleasesUrl;

      try {
        const release = await fetchLatestRelease(repo);
        const tag = release.name || release.tag_name || "Latest";
        const published = release.published_at
          ? new Date(release.published_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
          : "";

        if (releaseMeta) {
          releaseMeta.textContent = `Latest release: ${tag}${published ? ` • ${published}` : ""}`;
        }
        if (viewReleaseLink) {
          viewReleaseLink.href = safeGitHubUrl(release.html_url) || fallbackReleasesUrl;
        }

        const assets = Array.isArray(release.assets) ? release.assets : [];
        if (assets.length === 0) {
          setStatus("No downloadable assets attached to this release. Open View Release on GitHub.");
          return;
        }

        assets.forEach(asset => {
          const url = safeGitHubUrl(asset.browser_download_url);
          if (!url) return;

          const link = document.createElement("a");
          link.className = "download-asset";
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";

          const name = document.createElement("strong");
          name.textContent = asset.name;

          const meta = document.createElement("span");
          meta.textContent = formatBytes(asset.size);

          link.append(name, meta);
          assetList.appendChild(link);
        });

        setStatus("Served directly from official GitHub Releases.");
      } catch (err) {
        console.warn("Release fetch failed:", err);
        if (releaseMeta) releaseMeta.textContent = `Could not load release metadata for ${repo}.`;
        setStatus("GitHub API may be rate-limited or the repo is not public yet. Use View Release to open GitHub.");
      }
    }

    function openModal(productKey) {
      previousFocus = document.activeElement;
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      dialog?.focus();

      if (productKey === "proxy" || productKey === "client" || productKey === "api") {
        openedDirectly = true;
        showProductAssets(productKey);
      } else {
        openedDirectly = false;
        if (titleEl) titleEl.textContent = "Download Duplex";
        if (releaseMeta) releaseMeta.textContent = "Select a product to fetch its latest GitHub Release.";
        if (productPicker) productPicker.hidden = false;
        if (optionsEl) optionsEl.hidden = true;
        if (backBtn) backBtn.hidden = true;
        setStatus("");
      }
    }

    function closeModal() {
      modal.hidden = true;
      document.body.style.overflow = "";
      previousFocus?.focus?.();
    }

    document.addEventListener("click", event => {
      const trigger = event.target.closest("[data-download-open]");
      if (trigger) {
        event.preventDefault();
        openModal(trigger.dataset.downloadOpen);
        return;
      }

      const productBtn = event.target.closest("[data-download-product]");
      if (productBtn) {
        showProductAssets(productBtn.dataset.downloadProduct);
        return;
      }

      if (event.target.closest("[data-download-close]")) {
        closeModal();
      }
    });

    backBtn?.addEventListener("click", () => {
      if (titleEl) titleEl.textContent = "Download Duplex";
      if (releaseMeta) releaseMeta.textContent = "Select a product to fetch its latest GitHub Release.";
      if (productPicker) productPicker.hidden = false;
      if (optionsEl) optionsEl.hidden = true;
      if (backBtn) backBtn.hidden = true;
      setStatus("");
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !modal.hidden) {
        closeModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    setupMobileNav();
    setupCopyButtons();
    setupRevealAnimations();
    setupDownloadModal(window.DuplexConfigPromise);

    const config = await window.DuplexConfigPromise;
    wireDiscordLinks(config);
    renderPricing(config);
    applyProductStates(config);

    if (window.Prism) {
      window.Prism.highlightAll();
    }
  });
})();
