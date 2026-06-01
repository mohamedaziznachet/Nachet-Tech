/**
 * Chargement court : affiché seulement si la requête dépasse ~350 ms.
 */
const PageLoader = {
  DELAY_MS: 350,

  html(text) {
    return `<p class="page-loading" role="status">${text}</p>`;
  },

  show(container, text) {
    if (!container) return;
    container.innerHTML = this.html(text || "Chargement...");
    container.setAttribute("aria-busy", "true");
  },

  hide(container) {
    if (!container) return;
    container.removeAttribute("aria-busy");
  },

  async run(container, asyncFn, text) {
    if (!container) return asyncFn();

    let shown = false;
    const timer = setTimeout(() => {
      shown = true;
      this.show(container, text);
    }, this.DELAY_MS);

    try {
      return await asyncFn();
    } finally {
      clearTimeout(timer);
      if (shown) this.hide(container);
    }
  },
};
