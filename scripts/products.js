/* Search and catalog page controller. No Webflow code or mock products. */
(function () {
  "use strict";
  const C = GemCatalog;
  const $ = (selector) => document.querySelector(selector);
  const SORT = { az: "alpha_asc", za: "alpha_desc", new: "date_new_old", old: "date_old_new" };
  const state = { q: "", brands: [], types: [], sort: "alpha_asc", page: 0, totalPages: 1, pageSize: 20, pending: [] };
  let pages = [], currentPage = 0;
  let container,
    more,
    active,
    seen = new Set(),
    loading = false;
  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.pageSize = [20,50,100].includes(Number(p.get("per_page"))) ? Number(p.get("per_page")) : 20;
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
    state.sort = Object.values(SORT).includes(p.get("sort")) ? p.get("sort") : "alpha_asc";
    state.page = 1;
  }
  function parameters() {
    const p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    state.brands.forEach((v) => p.append("brand", v));
    state.types.forEach((v) => p.append("type", v));
    if (state.sort !== "alpha_asc") p.set("sort", state.sort);
    p.set("per_page", String(state.pageSize));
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
    if ($("#pageSize")) $("#pageSize").value = String(state.pageSize);
    const sort = $(".sort-dropdown");
    if (sort) sort.value = Object.keys(SORT).find((k) => SORT[k] === state.sort) || "az";
  }
  function showPage(index) {
    currentPage = index;
    C.render(container, pages[index] || []);
    $("#result").textContent = (pages[index]?.length || 0) + " products · Page " + (index + 1);
    setMore(state.pending.length > 0 || state.page < state.totalPages);
  }
  function setMore(visible) {
    if (!more) return;
    more.hidden = false;
    more.disabled = loading || (!visible && currentPage >= pages.length - 1);
    more.textContent = "Next →";
    const prev = $("#previousProductsPage");
    if (prev) prev.disabled = loading || currentPage === 0;
    const numbers = $("#productPageNumbers");
    if (numbers) {
      numbers.replaceChildren();
      for (let i = Math.max(0,currentPage-2); i < Math.min(pages.length,currentPage+3); i++) {
        const button=C.node("button","gem-retry",String(i+1));button.type="button";
        button.disabled=loading;button.setAttribute("aria-label","Page "+(i+1));
        if(i===currentPage)button.setAttribute("aria-current","page");
        button.onclick=()=>{showPage(i);container.scrollIntoView({block:"start"});};
        numbers.append(button);
      }
    }
  }
  async function load(append = false) {
    if (!container || (append && (loading || state.page >= state.totalPages && !state.pending.length))) return;
    document.querySelector(".gem-append-error")?.remove();
    chips();
    active?.abort();
    const controller = new AbortController();
    active = controller;
    loading = true;
    const page = append ? state.page + 1 : 1;
    if (!append) {
      $("#result").textContent = "Loading products…";
      pages = []; currentPage = 0;
      seen = new Set();
      state.page = 0;
      state.pending = [];
      state.totalPages = 1;
      setMore(false);
      C.status(container, "Loading products…", null, true);
    } else {
      document.querySelector(".gem-append-error")?.remove();
      container.setAttribute("aria-busy", "true");
      setMore(true);
    }
    try {
      const list = [];
      while (list.length < state.pageSize) {
        while (state.pending.length && list.length < state.pageSize) {
          const item = state.pending.shift();
          if (!seen.has(item.id)) { seen.add(item.id); list.push(item); }
        }
        if (list.length >= state.pageSize || state.page >= state.totalPages) break;
        const p = parameters();
        p.set("sort", state.sort);
        p.set("page", String(state.page + 1));
        p.set("per_page", "100");
        const data = await C.request("/shop", {params:p, signal:controller.signal});
        if (active !== controller) return;
        const total = Number(data.pagination?.total_pages);
        state.totalPages = Number.isFinite(total) && total >= 1 ? Math.floor(total) : 1;
        state.page++;
        state.pending.push(...C.products(data.data));
      }
      if (append && list.length) container.querySelector(".gem-catalog-status")?.remove();
      if (list.length || !pages.length) pages.push(list);
      showPage(pages.length - 1);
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
        setMore(state.pending.length > 0 || state.page < state.totalPages);
      }
    }
  }
  async function awaitNextPage() {
    await load(true);
    container.scrollIntoView({block:"start"});
  }
  function filterGroup(label, name, values) {
    const group = C.node("details", "gem-filter-group");
    const summary = C.node("summary", "", label);
    group.append(summary);
    group.open = true;
    const body = C.node("div", "gem-filter-options");
    const field = C.node("input", "gem-filter-search");
    field.type = "search";
    field.placeholder = `Find ${label.toLowerCase()}`;
    field.setAttribute("aria-label", field.placeholder);
    body.append(field);
    const rows = [];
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
      rows.push(row);
    }
    let expanded = false;
    const more = C.node("button", "filter-more", "Show more");
    more.type = "button";
    function update() {
      const term = C.key(field.value);
      const matches = rows.filter((row) => C.key(row.textContent).includes(term));
      matches.forEach((row, index) => { row.hidden = !term && !expanded && index >= 7; });
      rows.filter((row) => !matches.includes(row)).forEach((row) => { row.hidden = true; });
      more.hidden = !!term || matches.length <= 7;
      more.textContent = expanded ? "Show less" : `Show all ${matches.length} ${label.toLowerCase()}s`;
    }
    more.onclick = () => { expanded = !expanded; update(); };
    field.addEventListener("input", update);
    body.append(more);
    update();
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
    if (more) {
      const nav=C.node("nav","catalog-pagination");nav.setAttribute("aria-label","Catalog pages");
      const prev=C.node("button","gem-retry","← Previous");prev.id="previousProductsPage";prev.type="button";
      prev.onclick=()=>{if(currentPage>0){showPage(currentPage-1);container.scrollIntoView({block:"start"});}};
      const numbers=C.node("span");numbers.id="productPageNumbers";
      more.before(nav);nav.append(prev,numbers,more);
      nav.style.cssText="display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap;margin:32px 0";
    }
    initSearch();
    if (!container) return;
    const sizeLabel = C.node("label", "", "Products per page ");
    const size = C.node("select"); size.id="pageSize";
    [20,50,100].forEach(n => {const option=C.node("option","",String(n));option.value=String(n);size.append(option);});
    sizeLabel.append(size); $(".sort-dropdown").parentElement.before(sizeLabel);
    size.onchange=()=>{state.pageSize=Number(size.value);syncUrl();load();};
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
    $("#view").onchange = (e) => (container.dataset.view = e.target.value);
    more?.addEventListener("click", (e) => {
      e.preventDefault();
      if (currentPage < pages.length - 1) showPage(currentPage + 1);
      else awaitNextPage();
    });
    const reset = C.node("button", "gem-retry gem-reset", "Clear filters");
    reset.type = "button";
    reset.addEventListener("click", () => {
      Object.assign(state, { q: "", brands: [], types: [], sort: "alpha_asc", page: 1 });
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
