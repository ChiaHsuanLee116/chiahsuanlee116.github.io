(() => {
  const storageKey = "jia-xuan-theme";
  const systemDark = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const zh = root.lang === "zh-CN";
  const order = ["system", "light", "dark"];
  const labels = zh
    ? { system: "系统", light: "浅色", dark: "深色" }
    : { system: "System", light: "Light", dark: "Dark" };

  let preference = "system";
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "dark" || saved === "light") preference = saved;
  } catch {
    // Storage may be unavailable in restricted contexts.
  }

  const resolveTheme = (pref) =>
    pref === "system" ? (systemDark.matches ? "dark" : "light") : pref;

  const applyTheme = () => {
    const theme = resolveTheme(preference);
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#11171c" : "#fbfcfd";
  };

  applyTheme();
  systemDark.addEventListener("change", applyTheme);

  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.querySelector("[data-theme-toggle]");
    if (!toggle) return;
    const labelEl = toggle.querySelector("[data-theme-label]");
    const syncUi = () => {
      if (labelEl) labelEl.textContent = labels[preference];
      toggle.dataset.mode = preference;
    };
    syncUi();
    toggle.hidden = false;

    toggle.addEventListener("click", (event) => {
      const oldTheme = root.dataset.theme;
      preference = order[(order.indexOf(preference) + 1) % order.length];
      const nextTheme = resolveTheme(preference);
      syncUi();

      if (
        oldTheme !== nextTheme &&
        document.startViewTransition &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const bounds = toggle.getBoundingClientRect();
        const x = event.clientX || bounds.x + bounds.width / 2;
        const y = event.clientY || bounds.y + bounds.height / 2;
        root.style.setProperty("--theme-origin", `${x}px ${y}px`);
        root.style.setProperty(
          "--theme-radius",
          `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`
        );
        document.startViewTransition(applyTheme);
      } else {
        applyTheme();
      }

      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // Theme still works on the current page without storage.
      }
    });
  });
})();
