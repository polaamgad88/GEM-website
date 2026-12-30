const C = GemCatalog;
const $ = (selector) => document.querySelector(selector);
const { node, clean, key, shopLink } = C;
const page = document.body.dataset.page;
function link(title, href, cls = "") {
  const el = node("a", cls, title);
  el.href = href;
  return el;
}
function social(host, data) {
  host.replaceChildren();
  const icons = {
    Instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
    Facebook: '<path d="M14 21v-8h3l.5-4H14V7c0-1.2.4-2 2-2h2V2.3A21 21 0 0 0 15 2c-3 0-5 1.8-5 5v2H7v4h3v8"/>',
    TikTok: '<path d="M14 3v11.5a4.5 4.5 0 1 1-4-4.5v3a1.5 1.5 0 1 0 1 1.5V3h3c.5 2.5 2.4 4.3 5 4.5v3c-2.2-.1-3.9-.9-5-2.1"/>',
  };
  for (const name of ["Instagram", "Facebook", "TikTok"]) {
    const url = GemMedia.external(data[key(name) + "_url"], key(name) + ".com");
    if (url) {
      const a = link("", url);
      a.setAttribute("aria-label", name);
      a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
      host.append(a);
    }
  }
}
const socials = {
  instagram_url: "https://www.instagram.com/gem_egypt/",
  facebook_url: "https://www.facebook.com/gem.egypt.company/",
  tiktok_url: "https://www.tiktok.com/@gem_egy",
};
function navigation() {
  const head = $("header");
  // Constant markup only. All remote data is inserted via DOM properties.
  head.innerHTML = `<div class="header-main">
   <div class="header-left"><div class="social-nav" id="headerSocial"></div><a class="header-contact" href="contact-us.html">Contact us</a></div>
   <a class="logo" href="index.html"><img width="144" height="82" src="assets/gem-logo.webp" alt="GEM Egypt home"></a>
   <div class="header-right"><form role="search" action="shop.html"><input class="search-input" type="search" name="q" maxlength="200" placeholder="Search products" aria-label="Search products" autocomplete="off"><button class="search-btn" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></button></form><a class="store-link" href="https://gihanbeauty.com/" rel="noopener noreferrer" aria-label="Shop online at GEM store"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-1 12H5L4 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg><span class="store-label">SHOP ONLINE</span><span class="store-mobile-label">SHOP</span></a><button id="menu" aria-expanded="false" aria-controls="nav">Menu</button></div></div>
   <nav id="nav" aria-label="Main">
     <a href="shop.html">Catalog</a>
     <details id="brandMenu"><summary>Brands</summary><div class="nav-panel" id="brandPanel"><label for="brandSearch">Find a brand</label><input id="brandSearch" type="search" placeholder="Search 100+ brands" autocomplete="off"><div id="featuredBrands" class="nav-brand-links"></div><p id="brandEmpty" hidden>No brands found.</p></div></details>
     <details id="categoryMenu"><summary>Categories</summary><div class="nav-panel" id="mega"></div></details>
     <a href="about.html">About us</a><a href="showroom.html">Showroom</a><a href="index.html#reels">Reels</a><a href="events.html">Events</a>
     <a class="mobile-store-link" href="https://gihanbeauty.com/" rel="noopener noreferrer">Visit our store ↗</a>
   </nav>`;
  social($("#headerSocial"), socials);
  const brandSearch = $("#brandSearch");
  function showNavBrands(values) {
    const term = key(brandSearch.value);
    $("#featuredBrands").replaceChildren(...values.filter((v) => key(v).includes(term)).map((v) => link(v, shopLink("brand", v))));
    $("#brandEmpty").hidden = !!$("#featuredBrands").childElementCount;
  }
  let navBrands = C.options(inventory.brands);
  brandSearch.oninput = () => showNavBrands(navBrands);
  showNavBrands(navBrands);
  C.metadata("brand").then((values) => { navBrands = C.options([...navBrands, ...values]); showNavBrands(navBrands); }).catch(() => {});
  const nav = $("#nav"),
    menu = $("#menu"),
    details = [...document.querySelectorAll("#nav details")];
  const toggle = (on) => {
    nav.classList.toggle("open", on);
    menu.setAttribute("aria-expanded", String(on));
    if (!on) details.forEach((detail) => (detail.open = false));
  };
  menu.onclick = () => toggle(!nav.classList.contains("open"));
  document.addEventListener("click", (e) => {
    if (!nav.contains(e.target) && e.target !== menu) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const opened = details.find((detail) => detail.open);
      if (opened) {
        opened.open = false;
        opened.querySelector("summary").focus();
      } else if (nav.classList.contains("open")) {
        toggle(false);
        menu.focus();
      }
    }
  });
  details.forEach((detail) => detail.addEventListener("toggle", () => { if (detail.open) details.filter((other) => other !== detail).forEach((other) => (other.open = false)); }));
  for (const a of nav.querySelectorAll("a"))
    if (a.getAttribute("href") === page + ".html") a.setAttribute("aria-current", "page");
  const footer = $("footer");
  footer.innerHTML = `<div><section><h2>GEM Egypt</h2><a href="mailto:info@gemegypt.com">info@gemegypt.com</a><a href="tel:+201208760666">+20 120 876 0666</a><p>4 E Asmaa Fahmy, Ard El Golf, Heliopolis, Cairo, Egypt</p><div id="networks"></div></section><section id="departments"><h3>Categories</h3></section><section><h3>Explore</h3><a href="shop.html">Catalog</a><button type="button" class="footer-link" id="footerBrands">All brands</button><select id="footerBrandSelect" aria-label="Browse by brand"></select><a href="about.html">About GEM</a><a href="contact-us.html">Contact us</a></section></div>`;
  social($("#networks"), socials);
  for (const name of Object.keys(inventory.groups)) {
    for (const id of ["#mega", "#departments"]) $(id).append(link(name, C.groupLink(name)));
  }
  $("#mega").append(link("See all product types →", "categories.html"));
  $("#footerBrandSelect").onchange = (e) => {
    if (e.target.value) location.href = shopLink("brand", e.target.value);
  };
}
navigation();
function openBrands(event) {
  event?.stopPropagation();
  const menu = $("#menu");
  if (getComputedStyle(menu).display !== "none") {
    $("#nav").classList.add("open");
    menu.setAttribute("aria-expanded", "true");
  }
  const brands = $("#brandMenu");
  brands.open = true;
  brands.scrollIntoView({ block: "start", behavior: "smooth" });
  $("#brandSearch").focus();
}
$("#footerBrands").onclick = openBrands;
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
  }), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("main section").forEach((section) => {
    if (section.classList.contains("hero-showcase")) return;
    section.classList.add("reveal-on-scroll"); observer.observe(section);
  });
}
const snapshot = {
  brand: inventory.brands,
  type: [...Object.values(inventory.groups).flat(), ...inventory.unmapped],
};
function directory(kind, values) {
  const host = $("#directory"),
    input = $("#find");
  function show() {
    const term = key(input.value);
    host.replaceChildren();
    const blocks = new Map();
    for (const [label, raw] of C.grouped(values)) {
      const name =
        kind === "brand" ? label[0].toUpperCase() : C.groupOf(raw[0]) || "Other product types";
      if (!key([name, label, ...raw].join(" ")).includes(term)) continue;
      if (!blocks.has(name)) {
        const block = node("section");
        block.append(node("h2", "", name));
        if (kind === "type" && inventory.groups[name])
          block.append(link("Browse all →", C.groupLink(name)));
        blocks.set(name, block);
      }
      blocks.get(name).append(link(label, shopLink(kind, raw)));
    }
    for (const name of [...blocks.keys()].sort()) host.append(blocks.get(name));
    if (!host.childElementCount) C.status(host, "No matches. Try a different spelling.");
  }
  input.oninput = show;
  show();
}
function updateBrands(values) {
  for (const [id, title, initial] of [
    ["#footerBrandSelect", "Select brand", ""],
    ["#brandFilter", "All brands", "all"],
  ]) {
    const select = $(id);
    if (!select) continue;
    const old = select.value;
    select.replaceChildren(new Option(title, initial), ...values.map((v) => new Option(v, v)));
    if (values.includes(old)) select.value = old;
  }
  if (page === "brands") directory("brand", values);
}
updateBrands(C.options(snapshot.brand));
if (["brands", "index"].includes(page))
  C.metadata("brand")
    .then((values) => updateBrands(C.options([...snapshot.brand, ...values])))
    .catch(() => {});
if (page === "categories") {
  directory("type", snapshot.type);
  C.metadata("type")
    .then((values) => directory("type", [...snapshot.type, ...values]))
    .catch(() => {});
}
