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

  function enableDrag(element, move, release = () => {}) {
    let drag, cancelClick = false;
    element.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      cancelClick = false;
      drag = { id: event.pointerId, start: event.clientX, last: event.clientX };
    });
    element.addEventListener("pointermove", event => {
      if (event.pointerId !== drag?.id) return;
      if (!cancelClick && Math.abs(event.clientX - drag.start) < 7) return;
      if (!cancelClick) element.setPointerCapture(event.pointerId);
      cancelClick = true;
      element.classList.add("is-dragging");
      move(event.clientX - drag.last);
      drag.last = event.clientX;
    });
    function finish(event) {
      if (event.pointerId !== drag?.id) return;
      drag = null;
      element.classList.remove("is-dragging");
      if (cancelClick) release();
    }
    element.addEventListener("pointerup", finish);
    element.addEventListener("pointercancel", finish);
    element.addEventListener("lostpointercapture", finish);
    element.addEventListener("click", event => {
      if (cancelClick && event.detail) {
        event.preventDefault();
        event.stopPropagation();
        cancelClick = false;
      }
    }, true);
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
        progress.textContent = end > 2 ? "Drag to browse" : "";
      const center = track.getBoundingClientRect().left + track.clientWidth / 2;
      for (const tile of track.querySelectorAll(".showroom-product")) {
        const bounds = tile.getBoundingClientRect();
        const offset = Math.max(-2, Math.min(2, (bounds.left + bounds.width / 2 - center) / bounds.width));
        tile.style.setProperty("--turn", `${offset * -16}deg`);
        tile.style.setProperty("--recede", `${Math.abs(offset) * -38}px`);
      }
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
    enableDrag(track, distance => { track.scrollLeft -= distance; }, () => updateControls());
    track.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);
    new MutationObserver(updateControls).observe(track, { childList: true });
    updateControls();
    async function fill() {
      C.status(track, "Loading the shelf…", null, true);
      try {
        const brands = ["Karseell", "Carroten", "Schick", "Disaar", "Kiss", "Cristal Ravita"];
        const selections = await Promise.allSettled(brands.map(name => catalog(name).take(2, 2)));
        const groups = selections.map(result => result.status === "fulfilled" ? result.value : []);
        const entries = [...groups.flatMap(group => group.slice(0, 1)), ...groups.flatMap(group => group.slice(1))];
        if (entries.length < 5) {
          const ids = new Set(entries.map(product => product.id));
          entries.push(...(await catalog().take(10, 4)).filter(product => !ids.has(product.id)));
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
    let rotation = -12;
    function turn(degrees) {
      rotation = Math.max(-29, Math.min(29, rotation + degrees));
      gallery.style.setProperty("--room-turn", `${rotation}deg`);
    }
    enableDrag(gallery, distance => turn(distance / 6));
    gallery.addEventListener("keydown", event => {
      if (event.target !== gallery || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      turn(event.key === "ArrowLeft" ? -6 : 6);
    });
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
      const room = C.node("div", "showroom-room");
      room.append(C.node("div", "showroom-wall showroom-wall-left"),
        C.node("div", "showroom-wall showroom-wall-right"),
        C.node("div", "showroom-floor"));
      const cabinet = C.node("div", "showroom-cabinet");
      room.append(cabinet);
      for (let start = 0; start < entries.length; start += 4) {
        const tier = C.node("div", "showroom-tier");
        tier.setAttribute("role", "list");
        tier.append(...entries.slice(start, start + 4).map(productTile));
        cabinet.append(tier);
      }
      gallery.append(room);
      gallery.setAttribute("aria-busy", "false");
      controls();
    }
    async function advance() {
      const request = source;
      controls(true);
      try {
        const entries = await request.take(12);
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
