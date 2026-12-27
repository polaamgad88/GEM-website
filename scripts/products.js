/* Search and catalog page controller. No Webflow code or mock products. */
(function () {
  "use strict";
  const C = GemCatalog;
  const $ = (selector) => document.querySelector(selector);
  const SORT = { az: "alpha_asc", za: "alpha_desc", new: "date_new_old", old: "date_old_new" };
  const state = { q: "", brands: [], types: [], price: "", sort: "alpha_asc", page: 1, totalPages: 1 };
  let container,
    more,
    active,
    seen = new Set(),
    loading = false,
    priceTimer;
  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.q = C.clean(p.get("q")).slice(0, 200);
    state.brands = C.options(
      p
        .getAll("brand")
        .filter((x) => x.length <= 120)
        .slice(0, 200),
    );
    state.types = C.options(
      p
        .getAll("type")
        .filter((x) => x.length <= 120)
        .slice(0, 200)
        .flatMap((v) => {
          const group = Object.keys(inventory.groups).find(
            (k) =>
              C.key(k).replaceAll(" ", "") === C.key(v) &&
              !snapshot.type.some((t) => C.key(t) === C.key(v)),
          );
          return group ? inventory.groups[group] : [v];
        }),
    );
    const price = p.get("price");
    state.price = price !== null && /^\d+(\.\d+)?$/.test(price) && Number(price) <= 2000 ? price : "";
    state.sort = Object.values(SORT).includes(p.get("sort")) ? p.get("sort") : "alpha_asc";
    state.page = 1;
  }
  function parameters() {
    const p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    state.brands.forEach((v) => p.append("brand", v));
    state.types.forEach((v) => p.append("type", v));
    if (state.price !== "") p.set("price", state.price);
    if (state.sort !== "alpha_asc") p.set("sort", state.sort);
    return p;
  }
  function syncUrl() {
    const p = parameters();
    const url = location.pathname + (p.size ? "?" + p : "");
    if (url !== location.pathname + location.search) history.pushState({}, "", url);
  }
  function syncControls() {
    const search = $(".search-input");
    if (search) search.value = state.q;
    for (const [name, values] of [
      ["brand", state.brands],
      ["type", state.types],
    ])
      document
        .querySelectorAll(`input[name="${name}"]`)
        .forEach(
          (el) =>
            (el.checked = JSON.parse(el.dataset.values).every((x) =>
              values.some((v) => C.key(v) === C.key(x)),
            )),
        );
    const slider = $("#priceRange");
    if (slider) {
      slider.value = state.price || slider.max;
      const label = $("#priceValue");
      if (label)
        label.textContent =
          state.price === "" ? "Any price" : `LE ${Number(state.price).toLocaleString()}`;
    }
    const sort = $(".sort-dropdown");
    if (sort) sort.value = Object.keys(SORT).find((k) => SORT[k] === state.sort) || "az";
  }
  function setMore(visible) {
    if (!more) return;
    more.hidden = !visible;
    more.disabled = loading;
    more.setAttribute("aria-disabled", String(loading));
  }
  async function load(append = false) {
    if (!container || (append && (loading || state.page >= state.totalPages))) return;
    document.querySelector(".gem-append-error")?.remove();
    clearTimeout(priceTimer);
    chips();
    active?.abort();
    const controller = new AbortController();
    active = controller;
    loading = true;
    const page = append ? state.page + 1 : 1;
    if (!append) {
      $("#result").textContent = "Loading products…";
      seen = new Set();
      state.page = 1;
      state.totalPages = 1;
      setMore(false);
      C.status(container, "Loading products…", null, true);
    } else {
      document.querySelector(".gem-append-error")?.remove();
      container.setAttribute("aria-busy", "true");
      setMore(true);
    }
    try {
      const p = parameters();
      p.set("sort", state.sort);
      p.set("page", String(page));
      p.set("per_page", "25");
      const data = await C.request("/shop", { params: p, signal: controller.signal });
      if (active !== controller) return;
      const list = C.products(data.data).filter((item) => !seen.has(item.id));
      list.forEach((item) => seen.add(item.id));
      const total = Number(data.pagination?.total_pages);
      state.totalPages = Number.isFinite(total) && total >= 1 ? Math.floor(total) : 1;
      state.page = page;
      if (append && list.length) container.querySelector(".gem-catalog-status")?.remove();
      C.render(container, list, { append });
      $("#result").textContent = seen.size + " products shown";
    } catch (error) {
      if (active !== controller) return;
      if (append) {
        const old = document.querySelector(".gem-append-error");
        old?.remove();
        const message = C.node(
          "p",
          "gem-append-error",
          "Could not load more products. Please try again.",
        );
        message.setAttribute("role", "status");
        container.after(message);
      } else {
        $("#result").textContent = "";
        C.status(container, "Products are temporarily unavailable.", () => load());
      }
    } finally {
      if (active === controller) {
        loading = false;
        container.setAttribute("aria-busy", "false");
        setMore(state.page < state.totalPages);
      }
    }
  }
  function filterGroup(label, name, values) {
    const group = C.node("details", "gem-filter-group");
    const summary = C.node("summary", "", label);
    group.append(summary);
    const body = C.node("div", "gem-filter-options");
    const field = C.node("input", "gem-filter-search");
    field.type = "search";
    field.placeholder = `Find ${label.toLowerCase()}`;
    field.setAttribute("aria-label", field.placeholder);
    body.append(field);
    for (const [label, raw] of C.grouped(values)) {
      const value = raw[0];
      const row = C.node("label", "gem-filter-option");
      const check = C.node("input");
      check.type = "checkbox";
      check.name = name;
      check.value = value;
      check.dataset.values = JSON.stringify(raw);
      check.checked = raw.every((v) =>
        (name === "brand" ? state.brands : state.types).some((a) => C.key(a) === C.key(v)),
      );
      row.append(check, document.createTextNode(label));
      body.append(row);
    }
    field.addEventListener("input", () =>
      body
        .querySelectorAll("label")
        .forEach((el) => (el.hidden = !C.key(el.textContent).includes(C.key(field.value)))),
    );
    group.append(body);
    return group;
  }
  async function filters() {
    const host = $("#dynamicFiltersContainer");
    if (!host) return;
    const display = (brands, types) => {
      host.replaceChildren(
        filterGroup("Brand", "brand", C.options([...snapshot.brand, ...brands, ...state.brands])),
        filterGroup("Product type", "type", C.options([...snapshot.type, ...types, ...state.types])),
      );
    };
    if (!host.childElementCount) display([], []);
    else syncControls();
    try {
      const [brands, types] = await Promise.all(
        ["brand", "type"].map((k) => C.metadata(k).catch(() => [])),
      );
      if (
        !host.contains(document.activeElement) &&
        !host.querySelector("[open]") &&
        [...brands, ...types].some((t) => ![...snapshot.brand, ...snapshot.type].includes(t))
      )
        display(brands, types);
    } catch (_) {
      C.status(host, "Filters are temporarily unavailable.", filters);
    }
  }
  function changeFilter(event) {
    const el = event.target;
    if (el.name === "brand" || el.name === "type") {
      const field = el.name === "brand" ? "brands" : "types";
      const raw = JSON.parse(el.dataset.values);
      state[field] = C.options([
        ...state[field].filter((v) => !raw.some((x) => C.key(x) === C.key(v))),
        ...(el.checked ? raw : []),
      ]);
    } else return;
    state.page = 1;
    syncUrl();
    load();
  }
  function chips() {
    const host = $("#chips");
    host.replaceChildren();
    function add(text, remove) {
      const b = C.node("button", "chip", text + " ×");
      b.type = "button";
      b.onclick = () => {
        remove();
        syncControls();
        syncUrl();
        load();
      };
      host.append(b);
    }
    if (state.q) add("Search: " + state.q, () => (state.q = ""));
    if (state.price) add("Up to EGP " + state.price, () => (state.price = ""));
    for (const field of ["types", "brands"]) {
      const group =
        field === "types" &&
        Object.keys(inventory.groups).find(
          (g) =>
            inventory.groups[g].length === state.types.length &&
            inventory.groups[g].every((t) => state.types.some((v) => C.key(t) === C.key(v))),
        );
      if (group) add(group, () => (state.types = []));
      else
        for (const [name, raw] of C.grouped(state[field]))
          add(name, () => (state[field] = state[field].filter((x) => !raw.includes(x))));
    }
  }
  function search(query, type = "text") {
    query = C.clean(query).slice(0, 200);
    if (!query && !container) return;
    const field = type === "brand" ? "brand" : type === "category" ? "type" : "q";
    if (!container) {
      location.href = C.shopLink(field, query);
      return;
    }
    state.q = field === "q" ? query : "";
    if (field === "brand") state.brands = [query];
    if (field === "type") state.types = [query];
    state.page = 1;
    syncControls();
    syncUrl();
    load();
    filters();
  }
  function initSearch() {
    const input = $(".search-input");
    if (!input) return;
    const form = input.closest("form") || input.closest(".search-box") || input.parentElement;

    const box = C.node("ul", "search-suggestions gem-suggestions");
    box.hidden = true;
    form.append(box);
    let timer,
      controller,
      version = 0;
    const close = () => {
      clearTimeout(timer);
      controller?.abort();
      version++;
      box.hidden = true;
      box.replaceChildren();
    };
    const submit = () => {
      close();
      search(input.value);
    };
    window.addEventListener("popstate", close);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      submit();
    });
    $(".search-btn")?.addEventListener("click", (e) => {
      e.preventDefault();
      submit();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      }
      if (e.key === "Escape") close();
    });
    input.addEventListener("input", () => {
      close();
      const q = C.clean(input.value).slice(0, 200);
      if (q.length < 2) return;
      const current = version;
      timer = setTimeout(async () => {
        controller = new AbortController();
        try {
          const data = await C.request("/products/suggestions", {
            params: new URLSearchParams({ q }),
            signal: controller.signal,
          });
          if (current !== version) return;
          for (const item of (Array.isArray(data.data) ? data.data : []).slice(0, 12)) {
            const label = C.clean(item?.text);
            if (!label) continue;
            const type = ["brand", "category", "product"].includes(item.type) ? item.type : "text";
            const li = C.node("li");
            const btn = C.node("button", "", `${label}${type === "text" ? "" : ` (${type})`}`);
            btn.type = "button";
            btn.addEventListener("click", () => {
              close();
              search(label, type);
            });
            li.append(btn);
            box.append(li);
          }
          box.hidden = !box.childElementCount;
        } catch (_) {
          if (current === version) box.hidden = true;
        }
      }, 300);
    });
    document.addEventListener("click", (e) => {
      if (!form.contains(e.target)) close();
    });
  }
  document.addEventListener("DOMContentLoaded", () => {
    container = $("#productsContainer");
    more = $("#viewMoreProductsBtn");
    initSearch();
    if (!container) return;
    readUrl();
    syncControls();
    setMore(false);
    $("#dynamicFiltersContainer")?.addEventListener("change", changeFilter);
    $(".sort-dropdown")?.addEventListener("change", (e) => {
      state.sort = SORT[e.target.value] || "alpha_asc";
      state.page = 1;
      syncUrl();
      load();
    });
    const slider = $("#priceRange");
    slider?.addEventListener("input", () => {
      state.price = slider.value === slider.max ? "" : slider.value;
      const label = $("#priceValue");
      if (label)
        label.textContent =
          state.price === "" ? "Any price" : `LE ${Number(state.price).toLocaleString()}`;
      clearTimeout(priceTimer);
      priceTimer = setTimeout(() => {
        state.page = 1;
        syncUrl();
        load();
      }, 250);
    });
    $("#view").onchange = (e) => (container.dataset.view = e.target.value);
    more?.addEventListener("click", (e) => {
      e.preventDefault();
      load(true);
    });
    const reset = C.node("button", "gem-retry gem-reset", "Clear filters");
    reset.type = "button";
    reset.addEventListener("click", () => {
      Object.assign(state, { q: "", brands: [], types: [], price: "", sort: "alpha_asc", page: 1 });
      syncControls();
      syncUrl();
      load();
      filters();
    });
    $("aside .row").append(reset);
    window.addEventListener("popstate", () => {
      readUrl();
      syncControls();
      load();
      filters();
    });
    load();
    filters();
  });
})();
