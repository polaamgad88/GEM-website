(() => {
  const C = GemCatalog;
  const select = (id) => document.getElementById(id);
  const track = select("showroomShelfProducts");
  const gallery = select("showroomGallery");

  function catalog(brand = "", category = "") {
    let page = 1, last = 1;
    const pending = [], seen = new Set();
    return {
      get more() { return pending.length > 0 || page <= last; },
      async take(count, maxRequests = Infinity) {
        while (pending.length < count && page <= last && maxRequests-- > 0) {
          const params = new URLSearchParams({
            page: String(page), per_page: "50", sort: "alpha_asc",
          });
          if (brand) params.set("brand", brand);
          if (category) inventory.groups[category].forEach(type => params.append("type", type));
          const response = await C.request("/shop", { params });
          for (const product of C.products(response.data)) {
            if (!C.localPhotoUrl(product) && !product.image) continue;
            if (seen.has(product.id)) continue;
            seen.add(product.id);
            pending.push(product);
          }
          last = Number(response.pagination?.total_pages) || page;
          page++;
        }
        return pending.splice(0, count);
      },
    };
  }

  function productTile(product) {
    const tile = C.card(product);
    tile.classList.add("showroom-product");
    const image = tile.querySelector("img");
    function discardMissing() {
      if (image.classList.contains("gem-image-missing") || image.hidden) tile.remove();
    }
    image.addEventListener("load", discardMissing);
    image.addEventListener("error", discardMissing);
    image.addEventListener("gem-image-unavailable", () => tile.remove());
    return tile;
  }

  if (track) {
    const previous = select("showroomPrev");
    const next = select("showroomNext");
    const progress = select("showroomDots");
    function updateControls() {
      const end = track.scrollWidth - track.clientWidth;
      previous.disabled = track.scrollLeft < 2;
      next.disabled = track.scrollLeft >= end - 2;
      if (track.querySelector(".showroom-product"))
        progress.textContent = end > 2 ? "Swipe or use the arrows" : "";
    }
    function move(direction) {
      const tile = track.querySelector(".showroom-product");
      if (!tile) return;
      track.scrollBy({
        left: direction * (tile.getBoundingClientRect().width + 16),
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
    previous.onclick = () => move(-1);
    next.onclick = () => move(1);
    track.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);
    new MutationObserver(updateControls).observe(track, { childList: true });
    updateControls();
    async function fill() {
      C.status(track, "Loading the shelf…", null, true);
      try {
        const entries = await catalog().take(12, 6);
        // Shuffle the small sample without changing the full showroom order.
        for (let i = entries.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [entries[i], entries[j]] = [entries[j], entries[i]];
        }
        if (!entries.length) return C.status(track, "No photographed products are available.", fill);
        track.replaceChildren(...entries.map(productTile));
        track.setAttribute("role", "list");
        track.setAttribute("aria-busy", "false");
      } catch {
        C.status(track, "The shelf could not load.", fill);
      }
    }
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { observer.disconnect(); fill(); }
      }, { rootMargin: "300px" });
      observer.observe(track);
    } else fill();
  }

  if (gallery) {
    const brand = select("showroomBrand");
    const category = select("showroomCategory");
    const previous = select("showroomPagePrev");
    const next = select("showroomPageNext");
    const label = select("showroomPageNumbers");
    brand.append(...C.options(inventory.brands).map(name => new Option(name, name)));
    category.append(...Object.keys(inventory.groups).map(name => new Option(name, name)));
    let source, pages, current;
    function controls(busy = false) {
      previous.disabled = busy || current <= 0;
      next.disabled = busy || (current >= pages.length - 1 && !source.more);
      label.textContent = current >= 0 ? `Page ${current + 1}` : "";
    }
    function show(index) {
      current = index;
      gallery.replaceChildren();
      const entries = pages[index];
      for (let start = 0; start < entries.length; start += 4) {
        const tier = C.node("div", "showroom-tier");
        tier.setAttribute("role", "list");
        tier.append(...entries.slice(start, start + 4).map(productTile));
        gallery.append(tier);
      }
      gallery.setAttribute("aria-busy", "false");
      controls();
    }
    async function advance() {
      const request = source;
      controls(true);
      try {
        const entries = await request.take(20);
        if (request !== source) return;
        if (entries.length) {
          pages.push(entries);
          show(pages.length - 1);
          if (current > 0) gallery.scrollIntoView({ block: "start" });
        } else if (!pages.length) C.status(gallery, "No photographed products match these filters.");
        controls();
      } catch {
        if (request !== source) return;
        C.status(gallery, "The showroom could not load.", advance);
        controls();
      }
    }
    function reset() {
      source = catalog(brand.value, category.value);
      pages = [];
      current = -1;
      C.status(gallery, "Loading showroom shelves…", null, true);
      advance();
    }
    brand.onchange = category.onchange = reset;
    previous.onclick = () => show(current - 1);
    next.onclick = () => current + 1 < pages.length ? show(current + 1) : advance();
    reset();
  }
})();
