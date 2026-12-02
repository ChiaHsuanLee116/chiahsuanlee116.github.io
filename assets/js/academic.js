(() => {
  const zh = document.documentElement.lang === "zh-CN";
  const page = document.body;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  // Floating back-to-top button
  const backToTop = document.querySelector("[data-back-to-top]");
  if (backToTop) {
    const syncTopBtn = () => {
      backToTop.classList.toggle("is-visible", window.scrollY > 320);
    };
    window.addEventListener("scroll", syncTopBtn, { passive: true });
    syncTopBtn();
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
    });
  }

  // Shared toast & clipboard helper (with execCommand fallback for file://)
  const toast = document.createElement("div");
  toast.className = "copy-toast";
  toast.setAttribute("role", "status");
  page.append(toast);
  let toastTimer;

  const showToast = (msg) => {
    clearTimeout(toastTimer);
    toast.textContent = msg;
    toastTimer = setTimeout(() => {
      toast.textContent = "";
    }, 2200);
  };

  const copyText = async (text) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (!ok) throw new Error("Copy failed");
  };

  // Copy email button
  for (const copyEmail of document.querySelectorAll("[data-copy-email]")) {
    copyEmail.hidden = false;
    const labelSpan = copyEmail.querySelector("span");
    const defaultLabel = labelSpan ? labelSpan.textContent : copyEmail.textContent;
    let resetTimer;
    copyEmail.addEventListener("click", async () => {
      clearTimeout(resetTimer);
      try {
        await copyText(copyEmail.dataset.copyEmail);
        if (labelSpan) labelSpan.textContent = zh ? "已复制" : "Copied";
        showToast(zh ? "邮箱已复制到剪贴板" : "Email copied to clipboard");
      } catch {
        showToast(zh ? "无法自动复制，请手动复制邮箱。" : "Please copy the email address manually.");
      }
      resetTimer = setTimeout(() => {
        if (labelSpan) labelSpan.textContent = defaultLabel;
      }, 2200);
    });
  }

  // Copy BibTeX buttons
  for (const btn of document.querySelectorAll("[data-copy-bibtex]")) {
    btn.hidden = false;
    const labelSpan = btn.querySelector("span");
    let resetTimer;
    btn.addEventListener("click", async () => {
      clearTimeout(resetTimer);
      try {
        await copyText(btn.dataset.copyBibtex);
        if (labelSpan) labelSpan.textContent = zh ? "已复制" : "Copied";
        showToast(zh ? "BibTeX 引用已复制" : "BibTeX citation copied");
      } catch {
        showToast(zh ? "复制失败，请检查浏览器权限。" : "Unable to copy BibTeX.");
      }
      resetTimer = setTimeout(() => {
        if (labelSpan) labelSpan.textContent = "BibTeX";
      }, 2200);
    });
  }

  // Lightbox figure preview with prev/next navigation & captions
  const research = document.querySelector(".research-grid");
  if (research && "HTMLDialogElement" in window) {
    const viewer = document.createElement("dialog");
    viewer.className = "figure-viewer";
    viewer.setAttribute("aria-label", zh ? "研究图片预览" : "Research figure preview");

    const toolbar = document.createElement("header");
    const navGroup = document.createElement("div");
    navGroup.className = "viewer-nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.textContent = "‹";
    prevBtn.setAttribute("aria-label", zh ? "上一张图" : "Previous figure");
    const counter = document.createElement("span");
    counter.className = "viewer-counter";
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.textContent = "›";
    nextBtn.setAttribute("aria-label", zh ? "下一张图" : "Next figure");
    navGroup.append(prevBtn, counter, nextBtn);

    const actions = document.createElement("div");
    actions.className = "viewer-actions";
    const original = document.createElement("a");
    original.textContent = zh ? "打开原图" : "Open original";
    original.target = "_blank";
    original.rel = "noopener";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = zh ? "关闭" : "Close";
    actions.append(original, close);
    toolbar.append(navGroup, actions);

    const stage = document.createElement("div");
    stage.className = "viewer-stage";
    const image = document.createElement("img");
    stage.append(image);

    const captionEl = document.createElement("p");
    captionEl.className = "viewer-caption";
    viewer.append(toolbar, stage, captionEl);
    document.body.append(viewer);

    let activeItems = [];
    let activeIndex = 0;

    const showItem = (idx) => {
      if (!activeItems.length) return;
      activeIndex = (idx + activeItems.length) % activeItems.length;
      const link = activeItems[activeIndex];
      const img = link.querySelector("img");
      original.href = link.href;
      image.src = link.href;
      image.alt = img ? img.alt : "";
      captionEl.textContent = link.dataset.caption || image.alt;
      const multi = activeItems.length > 1;
      navGroup.hidden = !multi;
      counter.textContent = `${activeIndex + 1} / ${activeItems.length}`;
    };

    prevBtn.addEventListener("click", () => showItem(activeIndex - 1));
    nextBtn.addEventListener("click", () => showItem(activeIndex + 1));
    close.addEventListener("click", () => viewer.close());
    viewer.addEventListener("click", (event) => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener("keydown", (event) => {
      if (activeItems.length > 1 && event.key === "ArrowLeft") {
        event.preventDefault();
        showItem(activeIndex - 1);
      } else if (activeItems.length > 1 && event.key === "ArrowRight") {
        event.preventDefault();
        showItem(activeIndex + 1);
      }
    });
    viewer.addEventListener("close", () => image.removeAttribute("src"));

    research.addEventListener("click", (event) => {
      const link = event.target.closest(".research-figures a");
      if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const strip = link.closest(".research-figures");
      activeItems = [...strip.querySelectorAll("li:not([data-copy]) a")];
      const index = Math.max(0, activeItems.indexOf(link));
      showItem(index);
      viewer.showModal();
      close.focus();
    });
  }

  // Interactive horizontal galleries (smooth scroll + optional continuous play that yields to user control)
  for (const strip of document.querySelectorAll(".research-figures[data-gallery]")) {
    if (strip.children.length < 2) continue;

    const shell = document.createElement("div");
    shell.className = "gallery-shell";
    strip.before(shell);
    shell.append(strip);

    // Duplicate items once so manual/auto horizontal scrolling loops seamlessly when desired
    const originals = [...strip.children];
    for (const figure of originals) {
      const copy = figure.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      const a = copy.querySelector("a");
      if (a) a.tabIndex = -1;
      const img = copy.querySelector("img");
      if (img) img.loading = "eager";
      copy.dataset.copy = "";
      strip.append(copy);
    }

    const toolbar = document.createElement("div");
    toolbar.className = "gallery-toolbar";
    const hint = document.createElement("span");
    hint.className = "gallery-hint";
    hint.textContent = zh ? "点击图片放大 · 可左右滑动浏览" : "Click to enlarge · Scroll or use arrows";

    const controls = document.createElement("div");
    controls.className = "gallery-controls";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.textContent = "‹";
    prevBtn.setAttribute("aria-label", zh ? "上一张图" : "Previous figure");

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.textContent = "›";
    nextBtn.setAttribute("aria-label", zh ? "下一张图" : "Next figure");

    controls.append(prevBtn, toggleBtn, nextBtn);
    toolbar.append(hint, controls);
    shell.after(toolbar);

    let paused = false;
    let hovering = false;
    let focusing = false;
    let visible = false;
    let lastTs = 0;
    let carry = 0;
    let period = 0;
    const measure = () => {
      period = strip.children[originals.length].offsetLeft - originals[0].offsetLeft;
    };
    new ResizeObserver(measure).observe(strip);
    measure();

    const updateToggle = () => {
      toggleBtn.hidden = reducedMotion.matches;
      toggleBtn.textContent = paused
        ? (zh ? "自动播放" : "Play")
        : (zh ? "暂停" : "Pause");
    };
    updateToggle();
    reducedMotion.addEventListener("change", updateToggle);

    toggleBtn.addEventListener("click", () => {
      paused = !paused;
      updateToggle();
    });

    const scrollStep = (dir) => {
      paused = true;
      updateToggle();
      if (!period) return;
      const firstOffset = originals[0].offsetLeft;
      const offset = strip.scrollLeft % period;
      const stops = originals.map(figure => figure.offsetLeft - firstOffset);
      const target = dir > 0
        ? (stops.find(stop => stop > offset + 3) ?? 0)
        : (stops.findLast(stop => stop < offset - 3) ?? stops.at(-1));
      const wraps = dir > 0 ? target <= offset : target >= offset;
      if (dir > 0 && wraps) strip.scrollTo({ left: 0 });
      else if (dir < 0 && wraps) strip.scrollTo({ left: target });
      else {
        strip.scrollLeft = offset;
        strip.scrollTo({ left: target, behavior: reducedMotion.matches ? "auto" : "smooth" });
      }
    };

    prevBtn.addEventListener("click", () => scrollStep(-1));
    nextBtn.addEventListener("click", () => scrollStep(1));

    shell.addEventListener("pointerenter", () => { hovering = true; });
    shell.addEventListener("pointerleave", () => { hovering = false; lastTs = 0; });
    shell.addEventListener("focusin", () => { focusing = true; });
    shell.addEventListener("focusout", () => { focusing = false; lastTs = 0; });
    strip.addEventListener("touchstart", () => { paused = true; updateToggle(); }, { passive: true });
    strip.addEventListener("wheel", () => { lastTs = 0; }, { passive: true });

    const syncScrollEdge = () => {
      shell.classList.toggle("is-scrolled", strip.scrollLeft > 4);
    };
    strip.addEventListener("scroll", syncScrollEdge, { passive: true });
    syncScrollEdge();

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) lastTs = 0;
    }).observe(shell);

    const tick = (ts) => {
      if (visible && !paused && !hovering && !focusing && !reducedMotion.matches) {
        if (lastTs) {
          const dt = Math.min(48, ts - lastTs);
          carry += dt * 0.035;
          const pixels = Math.floor(carry);
          carry -= pixels;
          if (pixels && period > 0) {
            strip.scrollLeft = (strip.scrollLeft + pixels) % period;
            syncScrollEdge();
          }
        }
        lastTs = ts;
      } else {
        lastTs = 0;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Global top reading progress bar (and scrollspy when on publications archive or home research section)
  const progress = document.createElement("div");
  progress.className = "reading-progress";
  progress.setAttribute("aria-hidden", "true");
  page.append(progress);

  const archive = document.querySelector("[data-publications]");
  const chapters = archive
    ? [...archive.querySelectorAll(".year-nav a")].map((link) => ({
        link,
        section: document.getElementById(link.hash.slice(1)),
      }))
    : [];
  const researchSection = !archive ? document.getElementById("research") : null;
  const researchNavLink = !archive ? document.querySelector('.site-nav a[href$="#research"]') : null;
  const homeNavLink = !archive ? document.querySelector('.site-nav a[aria-current="page"]') : null;

  let progressFrame;
  const updateReading = () => {
    cancelAnimationFrame(progressFrame);
    progressFrame = requestAnimationFrame(() => {
      const available = document.documentElement.scrollHeight - innerHeight;
      progress.style.setProperty(
        "--reading-progress",
        available > 0 ? Math.min(1, Math.max(0, scrollY / available)) : 0
      );
      if (researchSection && researchNavLink && homeNavLink) {
        const rect = researchSection.getBoundingClientRect();
        const inResearch = rect.top <= 160 && rect.bottom > 120;
        if (inResearch) {
          researchNavLink.setAttribute("aria-current", "location");
          homeNavLink.removeAttribute("aria-current");
        } else {
          researchNavLink.removeAttribute("aria-current");
          homeNavLink.setAttribute("aria-current", "page");
        }
      }
      if (!chapters.length) return;
      const visibleChapters = chapters.filter(({ section }) => section && !section.hidden);
      const current =
        available > 0 && scrollY >= available - 2
          ? visibleChapters.at(-1)
          : visibleChapters.findLast(({ section }) => section.getBoundingClientRect().top <= 140) ??
            visibleChapters[0];
      for (const chapter of chapters) {
        if (chapter === current) chapter.link.setAttribute("aria-current", "location");
        else chapter.link.removeAttribute("aria-current");
      }
    });
  };
  window.addEventListener("scroll", updateReading, { passive: true });
  new ResizeObserver(updateReading).observe(document.documentElement);
  updateReading();

  if (!archive) return;

  const search = archive.querySelector("#paper-search");
  const pillButtons = [...archive.querySelectorAll("[data-journal-filter]")];
  const empty = archive.querySelector("[data-empty]");
  const count = archive.querySelector("[data-paper-count]");
  const toggleAllBtn = archive.querySelector("[data-toggle-abstracts]");
  const yearLinks = [...archive.querySelectorAll(".year-nav a")];
  const normalise = (value) =>
    value.normalize("NFKC").toLowerCase().replace(/[‐‑‒–—−]/g, "-").replace(/\s+/g, " ");

  const groups = [...archive.querySelectorAll("[data-year]")].map((section) => ({
    section,
    isThesis: section.dataset.year === "thesis",
    link: yearLinks.find((link) => link.hash === `#${section.id}`),
    papers: [...section.querySelectorAll("[data-paper]")].map((article) => ({
      article,
      text: normalise(article.textContent),
      journal: article.dataset.journal,
    })),
  }));
  const totalPapers = groups.reduce((sum, group) => sum + group.papers.length, 0);

  const visibleAbstractDetails = () =>
    [...archive.querySelectorAll("details.paper-abstract")].filter(
      (details) => !details.closest("[data-paper]")?.hidden
    );

  const syncAbstractToggle = () => {
    if (!toggleAllBtn) return;
    const list = visibleAbstractDetails();
    if (!list.length) {
      toggleAllBtn.hidden = true;
      return;
    }
    toggleAllBtn.hidden = false;
    const allOpen = list.every((details) => details.open);
    toggleAllBtn.textContent = allOpen
      ? (zh ? "收起全部摘要" : "Collapse all abstracts")
      : (zh ? "展开全部摘要" : "Expand all abstracts");
  };

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener("click", () => {
      const list = visibleAbstractDetails();
      const shouldOpen = list.some((details) => !details.open);
      for (const details of list) details.open = shouldOpen;
      syncAbstractToggle();
      updateReading();
    });
    archive.addEventListener(
      "toggle",
      (event) => {
        if (event.target instanceof HTMLDetailsElement && event.target.classList.contains("paper-abstract")) {
          syncAbstractToggle();
        }
      },
      true
    );
  }

  let selectedJournal = "";

  const filter = () => {
    const words = normalise(search.value).trim().split(" ").filter(Boolean);
    let visible = 0;

    for (const group of groups) {
      let groupCount = 0;
      for (const paper of group.papers) {
        const journalMatches =
          !selectedJournal || (paper.journal !== "__thesis__" && paper.journal === selectedJournal);
        const textMatches = words.every((word) => paper.text.includes(word));
        const matches = journalMatches && textMatches;
        paper.article.hidden = !matches;
        if (matches) groupCount += 1;
      }
      group.section.hidden = groupCount === 0;
      if (group.link) group.link.hidden = groupCount === 0;
      visible += groupCount;
    }

    empty.hidden = visible > 0;
    syncAbstractToggle();
    updateReading();
    if (visible < totalPapers) {
      count.textContent = zh
        ? `当前显示 ${visible} / ${totalPapers} 项`
        : `Showing ${visible} / ${totalPapers}`;
    } else {
      count.textContent = zh
        ? `共 ${totalPapers} 项成果`
        : `${totalPapers} ${totalPapers === 1 ? "publication" : "publications"}`;
    }
  };

  for (const pill of pillButtons) {
    pill.addEventListener("click", () => {
      selectedJournal = pill.dataset.journalFilter;
      for (const btn of pillButtons) {
        btn.setAttribute("aria-pressed", String(btn === pill));
      }
      filter();
    });
  }

  archive.querySelector("[data-filters]").hidden = false;
  search.addEventListener("input", filter);
  filter();
})();
