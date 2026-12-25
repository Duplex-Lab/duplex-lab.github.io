(() => {
  function slugify(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "endpoint";
  }

  function createMetaCard(label, value) {
    const card = document.createElement("div");
    card.className = "docs-meta-card";
    const span = document.createElement("span");
    span.textContent = label;
    const strong = document.createElement("strong");
    strong.textContent = value;
    card.append(span, strong);
    return card;
  }

  function createCodeBlock(codeText, lang, id) {
    const wrapper = document.createElement("div");
    wrapper.className = "docs-code";

    const header = document.createElement("div");
    header.className = "docs-code-header";
    const langLabel = document.createElement("span");
    langLabel.textContent = (lang || "json").toUpperCase();

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-button";
    copyBtn.dataset.copy = id;
    copyBtn.textContent = "Copy";

    header.append(langLabel, copyBtn);

    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.id = id;
    code.className = `language-${lang || "json"}`;
    code.textContent = codeText;
    pre.appendChild(code);

    wrapper.append(header, pre);
    return wrapper;
  }

  function parseHeaderSection(headerBlock) {
    const lines = headerBlock.split(/\r?\n/).map(l => l.trim());
    const meta = {
      title: "Duplex Client HTTP API",
      baseUrl: "",
      apiVersion: "",
      supportedVersions: "",
      overview: [],
      ijnNote: ""
    };

    let inOverview = false;
    lines.forEach((line, idx) => {
      if (!line) return;
      if (idx === 0 && !line.includes(":")) {
        meta.title = line;
        return;
      }
      if (/^Base URL:/i.test(line)) {
        meta.baseUrl = line.replace(/^Base URL:/i, "").trim();
        return;
      }
      if (/^API Version:/i.test(line)) {
        meta.apiVersion = line.replace(/^API Version:/i, "").trim();
        return;
      }
      if (/^Currently supported game versions:/i.test(line)) {
        meta.supportedVersions = line.replace(/^Currently supported game versions:/i, "").trim();
        return;
      }
      if (/^Overview$/i.test(line)) {
        inOverview = true;
        return;
      }
      if (/^IJN:/i.test(line)) {
        inOverview = false;
        meta.ijnNote = line;
        return;
      }
      if (/^API Endpoints$/i.test(line)) {
        inOverview = false;
        return;
      }
      if (inOverview) {
        meta.overview.push(line);
      }
    });

    return meta;
  }

  function isEndpointTitle(title) {
    return /^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)(\/(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS))*\s+\//i.test(title);
  }

  function isTableSeparator(line) {
    return /^\|?(\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/.test(line.trim());
  }

  function splitTableRow(line) {
    return line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map(cell => cell.trim().replace(/^"(.*)"$/, "$1"));
  }

  function createTableElement(headers, rows) {
    const wrap = document.createElement("div");
    wrap.className = "docs-table-wrap";

    const table = document.createElement("table");
    table.className = "docs-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    headers.forEach(h => {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    const tbody = document.createElement("tbody");
    rows.forEach(row => {
      const tr = document.createElement("tr");
      headers.forEach((_, idx) => {
        const td = document.createElement("td");
        td.textContent = row[idx] ?? "";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function parseEndpointBlock(rawBlock, index) {
    const lines = rawBlock.split(/\r?\n/);
    const nonEmpty = lines.map(l => l.trimEnd());

    let titleLineIdx = nonEmpty.findIndex(l => /^["'`]?[A-Z/]+\s+\/[^\s"'`]*["'`]?$/.test(l.trim()));
    if (titleLineIdx === -1) {
      titleLineIdx = nonEmpty.findIndex(l => l.trim().length > 0 && !/^API Endpoints$/i.test(l.trim()));
    }
    if (titleLineIdx === -1) return null;

    const rawTitle = nonEmpty[titleLineIdx].trim().replace(/^["']|["']$/g, "");
    const isEndpoint = isEndpointTitle(rawTitle);
    const parts = rawTitle.split(/\s+/);
    const methods = isEndpoint ? parts[0] : "";
    const path = isEndpoint ? parts.slice(1).join(" ") : "";
    const id = `${slugify(rawTitle)}-${index}`;

    let requiresInjection = false;
    const contentNodes = [];
    let i = titleLineIdx + 1;

    while (i < nonEmpty.length) {
      const line = nonEmpty[i].trim();

      if (!line || /^API Endpoints$/i.test(line)) {
        i++;
        continue;
      }

      if (line === "IJN") {
        requiresInjection = true;
        i++;
        continue;
      }

      if (line.startsWith("```")) {
        const lang = line.slice(3).trim() || "json";
        const codeLines = [];
        i++;
        while (i < nonEmpty.length && !nonEmpty[i].trim().startsWith("```")) {
          codeLines.push(nonEmpty[i]);
          i++;
        }
        contentNodes.push({
          type: "code",
          lang,
          content: codeLines.join("\n").trim()
        });
        i++;
        continue;
      }

      // Markdown table: header line with '|' followed by separator line
      if (line.includes("|") && i + 1 < nonEmpty.length && isTableSeparator(nonEmpty[i + 1])) {
        const headers = splitTableRow(line);
        const rows = [];
        i += 2;
        while (i < nonEmpty.length && nonEmpty[i].trim().includes("|")) {
          rows.push(splitTableRow(nonEmpty[i]));
          i++;
        }
        contentNodes.push({ type: "table", headers, rows });
        continue;
      }

      if (/^(optional body:|body:|Response|Example|Example Usage)$/i.test(line)) {
        contentNodes.push({ type: "label", text: line.replace(/:$/, "") });
        i++;
        continue;
      }

      if (/^[A-Za-z0-9_]+\s+Reference$/i.test(line)) {
        contentNodes.push({ type: "subheading", text: line });
        i++;
        continue;
      }

      contentNodes.push({ type: "paragraph", text: line });
      i++;
    }

    return {
      id,
      rawTitle,
      isEndpoint,
      methods,
      path,
      requiresInjection,
      contentNodes
    };
  }

  function renderDocumentation(markdown, sourceMeta) {
    const container = document.getElementById("docs-dynamic-root");
    const nav = document.getElementById("docs-nav");
    if (!container || !nav) return;

    const blocks = markdown.split(/\r?\n---\r?\n/);
    const header = parseHeaderSection(blocks[0] || "");

    const intro = document.createElement("div");
    intro.className = "docs-intro";

    const kicker = document.createElement("div");
    kicker.className = "eyebrow";
    kicker.textContent = `Duplex API Documentation • ${sourceMeta.tag || "Latest Release"}`;

    const h1 = document.createElement("h1");
    h1.textContent = header.title || "Duplex Client HTTP API";

    const lead = document.createElement("p");
    lead.className = "docs-lead";
    lead.textContent = header.overview.join(" ") || "Auto-generated from the latest GitHub release DOCUMENTATION.md.";

    const metaGrid = document.createElement("div");
    metaGrid.className = "docs-meta-grid";
    if (header.baseUrl) metaGrid.appendChild(createMetaCard("Base URL", header.baseUrl));
    if (header.apiVersion) metaGrid.appendChild(createMetaCard("API Version", header.apiVersion));
    if (header.supportedVersions) metaGrid.appendChild(createMetaCard("Supported Versions", header.supportedVersions));
    if (sourceMeta.tag) metaGrid.appendChild(createMetaCard("Release Tag", sourceMeta.tag));

    intro.append(kicker, h1, lead, metaGrid);

    if (header.ijnNote) {
      const ijnNote = document.createElement("p");
      ijnNote.style.marginTop = "18px";
      ijnNote.style.fontSize = "0.82rem";
      ijnNote.style.color = "#888";
      ijnNote.textContent = header.ijnNote;
      intro.appendChild(ijnNote);
    }

    container.replaceChildren(intro);
    nav.replaceChildren();

    const navGroup = document.createElement("div");
    navGroup.className = "docs-nav-group";
    navGroup.textContent = "Endpoints";
    nav.appendChild(navGroup);

    let codeCounter = 0;
    const sections = [];

    blocks.slice(1).forEach((block, idx) => {
      const parsed = parseEndpointBlock(block, idx);
      if (!parsed) return;

      const section = document.createElement("section");
      section.className = "docs-section";
      section.id = parsed.id;
      section.dataset.searchText = `${parsed.rawTitle} ${parsed.contentNodes.map(n => n.text || n.content || "").join(" ")}`.toLowerCase();

      const head = document.createElement("div");
      head.className = "docs-endpoint-head";

      const h2 = document.createElement("h2");
      h2.textContent = parsed.rawTitle;
      head.appendChild(h2);

      if (parsed.requiresInjection) {
        const ijn = document.createElement("span");
        ijn.className = "ijn-badge";
        ijn.title = "Injection Needed";
        ijn.textContent = "IJN";
        head.appendChild(ijn);
      }

      section.append(head);

      if (parsed.isEndpoint) {
        const endpointBar = document.createElement("div");
        endpointBar.className = "endpoint";
        const methodBadge = document.createElement("span");
        methodBadge.className = "method-badge";
        methodBadge.textContent = parsed.methods;
        const pathText = document.createElement("span");
        pathText.textContent = parsed.path;
        endpointBar.append(methodBadge, pathText);
        section.append(endpointBar);
      }

      parsed.contentNodes.forEach(node => {
        if (node.type === "label") {
          const label = document.createElement("div");
          label.className = "docs-label";
          label.textContent = node.text;
          section.appendChild(label);
        } else if (node.type === "subheading") {
          const h3 = document.createElement("h3");
          h3.className = "docs-subheading";
          h3.textContent = node.text;
          section.appendChild(h3);
        } else if (node.type === "table") {
          section.appendChild(createTableElement(node.headers, node.rows));
        } else if (node.type === "code") {
          codeCounter += 1;
          section.appendChild(createCodeBlock(node.content, node.lang, `doc-code-${codeCounter}`));
        } else {
          const p = document.createElement("p");
          p.textContent = node.text;
          section.appendChild(p);
        }
      });

      container.appendChild(section);
      sections.push(section);

      const navLink = document.createElement("a");
      navLink.href = `#${parsed.id}`;
      navLink.dataset.targetId = parsed.id;
      const navLabel = document.createElement("span");
      navLabel.textContent = parsed.rawTitle;
      navLink.appendChild(navLabel);
      if (parsed.requiresInjection) {
        const miniIjn = document.createElement("span");
        miniIjn.className = "ijn-badge";
        miniIjn.textContent = "IJN";
        navLink.appendChild(miniIjn);
      }
      nav.appendChild(navLink);
    });

    if (window.Prism) {
      window.Prism.highlightAllUnder(container);
    }

    setupDocsFiltering(sections, nav);
  }

  function setupDocsFiltering(sections, nav) {
    const searchInput = document.getElementById("docs-search");
    const mobileMenuBtn = document.getElementById("docs-mobile-menu");

    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("open");
        mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        const query = searchInput.value.trim().toLowerCase();
        sections.forEach(section => {
          const visible = !query || section.dataset.searchText.includes(query);
          section.hidden = !visible;
          const link = nav.querySelector(`a[data-target-id="${section.id}"]`);
          if (link) link.style.display = visible ? "" : "none";
        });
      });
    }

    nav.addEventListener("click", event => {
      const link = event.target.closest("a[data-target-id]");
      if (!link) return;

      event.preventDefault();
      const targetId = link.dataset.targetId;
      const target = document.getElementById(targetId);

      nav.querySelectorAll("a").forEach(a => a.classList.remove("active"));
      link.classList.add("active");

      if (mobileMenuBtn && nav.classList.contains("open")) {
        nav.classList.remove("open");
        mobileMenuBtn.setAttribute("aria-expanded", "false");
      }

      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", `#docs/${encodeURIComponent(targetId)}`);
      }
    });
  }

  async function fetchMarkdownFromLatestRelease(config) {
    const repo = config?.repos?.api || "duplex-lab/api";
    const filename = config?.apiDocs?.markdownFilename || "DOCUMENTATION.md";
    const fallbackBranch = config?.apiDocs?.fallbackBranch || "main";

    let tag = null;
    let releaseHtmlUrl = `https://github.com/${repo}/releases`;

    const releaseRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    });

    if (releaseRes.ok) {
      const release = await releaseRes.json();
      tag = release.tag_name || release.name;
      releaseHtmlUrl = release.html_url || releaseHtmlUrl;
    }

    // Fetch dynamically from raw.githubusercontent.com (CORS-enabled) using latest tag, then fallbackBranch
    const candidates = [];
    if (tag) {
      candidates.push({
        url: `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(tag)}/${filename}`,
        label: tag
      });
    }
    candidates.push({
      url: `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(fallbackBranch)}/${filename}`,
      label: tag || `${fallbackBranch} branch`
    });

    for (const candidate of candidates) {
      try {
        const res = await fetch(candidate.url, { cache: "no-store" });
        if (res.ok) {
          return {
            markdown: await res.text(),
            tag: candidate.label,
            releaseHtmlUrl
          };
        }
      } catch {
        // Try next candidate
      }
    }

    throw new Error(`No documentation found in release notes or raw files for ${repo} (${tag || fallbackBranch}).`);
  }

  function setupDocsView(onFirstOpen) {
    const landingView = document.getElementById("api-landing-view");
    const docsView = document.getElementById("docs-view");
    const closeBtn = document.getElementById("docs-close-btn");
    const backBrand = document.getElementById("docs-back-btn");
    const openTriggers = document.querySelectorAll("[data-open-docs]");
    if (!landingView || !docsView) return false;

    let loaded = false;

    function isDocsHash(hash) {
      return hash === "#docs" || hash.startsWith("#docs/");
    }

    function showDocs(pushHistory = false) {
      landingView.hidden = true;
      docsView.hidden = false;

      if (pushHistory && !isDocsHash(window.location.hash)) {
        history.pushState(null, "", "#docs");
      }

      if (!loaded) {
        loaded = true;
        onFirstOpen();
      }

      if (window.location.hash.startsWith("#docs/")) {
        const targetId = decodeURIComponent(window.location.hash.slice("#docs/".length));
        const target = document.getElementById(targetId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }

      window.scrollTo({ top: 0, behavior: "auto" });
    }

    function showLanding(pushHistory = false) {
      docsView.hidden = true;
      landingView.hidden = false;
      window.scrollTo({ top: 0, behavior: "auto" });

      if (pushHistory && isDocsHash(window.location.hash)) {
        history.pushState(null, "", window.location.pathname);
      }
    }

    openTriggers.forEach(trigger => {
      trigger.addEventListener("click", event => {
        event.preventDefault();
        showDocs(true);
      });
    });

    [closeBtn, backBrand].forEach(btn => {
      if (!btn) return;
      btn.addEventListener("click", event => {
        event.preventDefault();
        showLanding(true);
      });
    });

    function syncFromHash() {
      if (isDocsHash(window.location.hash)) {
        showDocs(false);
      } else {
        showLanding(false);
      }
    }

    window.addEventListener("popstate", syncFromHash);
    window.addEventListener("hashchange", syncFromHash);

    if (isDocsHash(window.location.hash)) {
      showDocs(false);
    }

    return true;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const root = document.getElementById("docs-dynamic-root");
    if (!root) return;

    const loadDocs = async () => {
      const config = await window.DuplexConfigPromise;
      const repo = config?.repos?.api || "duplex-lab/api";

      try {
        const result = await fetchMarkdownFromLatestRelease(config);
        renderDocumentation(result.markdown, result);
      } catch (err) {
        console.error("Failed to load API documentation:", err);
        root.innerHTML = `
          <div class="docs-status-box">
            <strong>Could not load ${config?.apiDocs?.markdownFilename || "DOCUMENTATION.md"} from GitHub.</strong>
            <p style="margin:10px 0 18px;color:#777;">
              Make sure <code>${repo}</code> is public and has a release or branch containing <code>DOCUMENTATION.md</code>.
            </p>
            <a class="button button-ghost" href="https://github.com/${repo}/releases" target="_blank" rel="noopener noreferrer">
              Open GitHub Releases ↗
            </a>
          </div>
        `;
      }
    };

    const hasDedicatedView = setupDocsView(loadDocs);
    if (!hasDedicatedView) {
      loadDocs();
    }
  });
})();
