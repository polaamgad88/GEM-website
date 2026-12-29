/* Shared catalog utilities. Public API configuration is loaded by catalog-config.js. */
(function (root) {
  "use strict";
  const HIDE_PRODUCTS_WITHOUT_IMAGES = true;
  function visibleProduct(p) { return !HIDE_PRODUCTS_WITHOUT_IMAGES || Boolean(localPhotoUrl(p) || p.image); }
  const clean = (value) =>
    typeof value === "string" &&
    !/^(?:nan|none|null|undefined|n\/a)$/i.test(value.trim())
      ? value.trim().replace(/\s+/g, " ")
      : "";
  const key = (value) => clean(value).toLocaleLowerCase("en");
  const validId = (value) =>
    (typeof value === "string" ||
      (typeof value === "number" && Number.isSafeInteger(value))) &&
    /^(?:[1-9]\d*)$/.test(String(value)) &&
    Number.isSafeInteger(Number(value));
  function barcode(value) {
    if (
      !["string", "number"].includes(typeof value) ||
      (typeof value === "number" && (!Number.isSafeInteger(value) || value < 0))
    )
      return "";
    const text = String(value ?? "").trim();
    return /^[A-Za-z0-9][A-Za-z0-9._ -]{0,99}$/.test(text) ? text : "";
  }
  function normalizeProduct(raw) {
    if (
      !raw ||
      typeof raw !== "object" ||
      !validId(raw.product_id) ||
      !clean(raw.product_name)
    )
      return null;
    return {
      id: String(raw.product_id),
      name: clean(raw.product_name),
      barcode: barcode(raw.bar_code),
      brand: clean(raw.brand_name) || clean(raw.brand),
      category:
        clean(raw.category_name) ||
        clean(raw.category) ||
        clean(raw.product_type),
      type:
        clean(raw.product_type) ||
        clean(raw.category) ||
        clean(raw.category_name),
      description: clean(raw.description),
      features: Array.isArray(raw.features)
        ? raw.features.map(clean).filter(Boolean)
        : [],
      image: clean(raw.image_url) || clean(raw.photo_url) || clean(raw.image),
    };
  }
  function products(rows) {
    if (!Array.isArray(rows)) throw new Error("Invalid catalog response");
    const seen = new Set();
    return rows
      .map(normalizeProduct)
      .filter((p) => p && visibleProduct(p) && !seen.has(p.id) && seen.add(p.id));
  }
  function options(rows) {
    if (!Array.isArray(rows)) throw new Error("Invalid filter response");
    const values = new Map();
    for (const row of rows) {
      const label = clean(typeof row === "string" ? row : row?.name);
      if (label && !values.has(key(label))) values.set(key(label), label);
    }
    return [...values.values()].sort((a, b) =>
      a.localeCompare(b, "en", { sensitivity: "base" }),
    );
  }

  function localPhotoUrl(p) {
    const code = barcode(p?.barcode);
    const extension = /^\d{8,14}$/.test(code)
      ? globalThis.GemProductPhotos?.get(code)
      : null;
    return extension
      ? new URL(
          `./assets/products/${code}.${extension}`,
          globalThis.location?.href || "https://gemegypt.com/",
        ).href
      : "";
  }
  function imageCandidates(p, base) {
    const root = new URL(base.replace(/\/$/, "") + "/");
    const urls = new Set();
    if (p.image) {
      try {
        const url = new URL(p.image, root);
        if (
          url.origin === root.origin &&
          url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          /\.(?:jpe?g|webp|png|avif)$/i.test(url.pathname)
        )
          urls.add(url.href);
      } catch {}
    }
    const code = barcode(p.barcode);
    const local = localPhotoUrl(p);
    if (local) urls.add(local);
    if (code)
      urls.add(
        new URL("images/" + encodeURIComponent(code) + ".jpg", root).href,
      );
    return [...urls];
  }
  function label(s) {
    return Object.hasOwn(inventory.labels, key(s))
      ? inventory.labels[key(s)]
      : s;
  }
  function groupOf(type) {
    return Object.keys(inventory.groups).find((g) =>
      inventory.groups[g].some((t) => key(t) === key(type)),
    );
  }
  function groupLink(group) {
    return shopLink("type", inventory.groups[group] || []);
  }
  function grouped(values) {
    const map = new Map();
    for (const v of options(values)) {
      const name = label(v);
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(v);
    }
    return [...map].sort(([a], [b]) => a.localeCompare(b));
  }
  function shopLink(param, values) {
    const query = new URLSearchParams();
    for (const value of Array.isArray(values) ? values : [values])
      if (clean(value)) query.append(param, clean(value));
    return `./shop.html${query.size ? "?" + query : ""}`;
  }
  async function request(path, { signal, params, body } = {}) {
    if (!/^\/[a-zA-Z0-9_/-]+$/.test(path)) throw new Error("Invalid API route");
    const url = new URL(API_BASE_URL.replace(/\/$/, "") + path);
    if (params) url.search = params.toString();
    const cacheKey = 'gem-public-v9:' + url.href;
    if (!body && !path.startsWith('/content/')) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey));
        if (cached && Date.now() - cached.at < 300000) return cached.data;
      } catch {}
    }
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (signal?.aborted) cancel();
    else signal?.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(
      cancel,
      path.includes("/reports/") ? 10000 : 22000,
    );
    try {
      const response = await fetch(url, {
        method: body ? "POST" : "GET",
        body,
        redirect: "error",
        credentials: "omit",
        headers: path.startsWith("/content/") ? {} : { "X-API-Key": API_KEY },
        signal: controller.signal,
      });
      if (!response.ok) {
        const error = new Error(`Catalog request failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      if (body) {
        const result =
          response.headers.get("content-type")?.includes("json") &&
          response.status !== 204
            ? await response.json()
            : {};
        if (result?.success === false || result?.error)
          throw Error("Submission rejected");
        return result;
      }
      const data = await response.json();
      if (!path.startsWith('/content/')) {
        try { sessionStorage.setItem(cacheKey, JSON.stringify({at: Date.now(), data})); } catch {}
      }
      return data;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
    }
  }
  const cache = new Map();
  function metadata(kind) {
    if (!cache.has(kind) || Date.now() > cache.get(kind).expires) {
      const endpoint =
        kind === "brand"
          ? "/products/unique_brands"
          : "/products/unique_categories";
      const field = kind === "brand" ? "brands" : "productTypes";
      const promise = request(endpoint)
        .then((data) => options(data?.[field]))
        .catch((error) => {
          cache.delete(kind);
          throw error;
        });
      cache.set(kind, { promise, expires: Date.now() + 300000 });
    }
    return cache.get(kind).promise;
  }
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function setImage(img, p, eager = false) {
    const urls = imageCandidates(p, API_BASE_URL);
    const placeholder = "./assets/product-placeholder.svg";
    let index = 0;
    img.alt = p.name;
    img.referrerPolicy = "no-referrer";
    img.classList.remove("gem-image-missing");
    img.loading = eager ? "eager" : "lazy";
    img.decoding = "async";
    img.onerror = () => {
      if (index < urls.length) img.src = urls[index++];
      else {
        if (HIDE_PRODUCTS_WITHOUT_IMAGES) {
          img.hidden = true;
          img.closest('.gem-product-card')?.remove();
          img.dispatchEvent(new Event('gem-image-unavailable'));
          return;
        }
        img.loading = "eager";
        img.onerror = () => {
          img.onerror = null;
          img.hidden = true;
        };
        img.src = placeholder;
        img.alt = `Image unavailable for ${p.name}`;
        img.classList.add("gem-image-missing");
      }
    };
    // Skip confirmed misses briefly on lists only. Details always retry the original.
    if (
      !eager &&
      !p.image &&
      !localPhotoUrl(p) &&
      typeof photoMisses !== "undefined" &&
      Date.now() < photoMisses.until &&
      photoMisses.codes.has(p.barcode)
    )
      index = urls.length;
    img.onerror();
  }
  function card(p, top = false) {
    const item = node(
      "div",
      top
        ? "tp-item w-dyn-item gem-product-card"
        : "product-item w-dyn-item gem-product-card",
    );
    item.setAttribute("role", "listitem");
    const link = node(
      "a",
      top
        ? "tp-block w-inline-block gem-card-link"
        : "product-block w-inline-block gem-card-link",
    );
    link.href = `./product.html?id=${encodeURIComponent(p.id)}`;
    const media = node("div", "gem-card-media");
    const image = node("img", "gem-card-image");
    if (HIDE_PRODUCTS_WITHOUT_IMAGES) {
      item.style.visibility = 'hidden';
      image.onload = () => { item.style.visibility = ''; };
    }
    setImage(image, p);
    media.append(image);
    const info = node("div", "gem-card-info");
    if (p.brand) info.append(node("span", "gem-card-brand", p.brand));
    info.append(node("h3", "gem-card-name", p.name));
    if (p.type) info.append(node("span", "gem-card-category", label(p.type)));
    info.append(node("span", "gem-card-cta", "View product →"));
    link.append(media, info);
    item.append(link);
    return item;
  }
  function status(container, message, retry, loading = false) {
    const box = node("div", "gem-catalog-status");
    box.setAttribute("role", "status");
    if (loading) box.classList.add("skeleton");
    box.append(node("p", "", message));
    if (retry) {
      const button = node("button", "gem-retry", "Try again");
      button.type = "button";
      button.addEventListener("click", retry);
      box.append(button);
    }
    container.removeAttribute("role");
    container.replaceChildren(box);
    container.setAttribute("aria-busy", String(loading));
  }
  function render(container, list, { append = false, top = false } = {}) {
    list = list.filter(visibleProduct);
    if (!append) container.replaceChildren();
    if (!list.length && !append)
      return status(
        container,
        "No products found. Try another brand or category.",
      );
    container.setAttribute("role", "list");
    const frag = document.createDocumentFragment();
    list.forEach((p) => frag.append(card(p, top)));
    container.append(frag);
    container.setAttribute("aria-busy", "false");
  }
  const api = {
    visibleProduct,
    groupOf,
    label,
    grouped,
    groupLink,
    clean,
    key,
    validId,
    barcode,
    normalizeProduct,
    products,
    options,
    imageCandidates,
    localPhotoUrl,
    shopLink,
    request,
    metadata,
    node,
    setImage,
    card,
    status,
    render,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GemCatalog = api;
})(globalThis);
