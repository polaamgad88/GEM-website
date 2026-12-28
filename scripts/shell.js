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
  for (const name of ["Instagram", "Facebook", "TikTok"]) {
    const url = GemMedia.external(data[key(name) + "_url"], key(name) + ".com");
    if (url) host.append(link(name, url), " ");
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
   <div class="header-left"><div class="social-nav" id="headerSocial"></div><form role="search" action="shop.html"><input class="search-input" type="search" name="q" maxlength="200" placeholder="Search products" aria-label="Search products" autocomplete="off"><button class="search-btn" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></button></form></div>
   <a class="logo" href="index.html"><img width="144" height="82" src="assets/gem-logo.webp" alt="GEM Egypt home"></a>
   <div class="header-right"><a class="header-contact" href="contact-us.html">Contact us</a><a class="store-link" href="https://gihanbeauty.com/" rel="noopener noreferrer" aria-label="Shop online at GEM store"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-1 12H5L4 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg><span class="store-label">SHOP ONLINE</span><span class="store-mobile-label">SHOP</span></a><button id="menu" aria-expanded="false" aria-controls="nav">Menu</button></div></div>
   <nav id="nav" aria-label="Main">
     <a href="shop.html">Catalog</a>
     <details id="brandMenu"><summary>Brands</summary><div class="nav-panel" id="brandPanel"><a href="brands.html">Explore all brands →</a><div id="featuredBrands" class="nav-brand-links"></div></div></details>
     <details id="categoryMenu"><summary>Categories</summary><div class="nav-panel" id="mega"></div></details>
     <a href="about.html">About us</a><a href="blog.html">Creators</a><a href="events.html">Events</a>
     <a class="mobile-store-link" href="https://gihanbeauty.com/" rel="noopener noreferrer">Visit our store ↗</a>
   </nav>`;
  social($("#headerSocial"), socials);
  for (const brand of ["Zero Frizz", "Hair Burst", "Karseell", "REVOX JUST", "Momento", "Disaar"])
    $("#featuredBrands").append(link(brand, shopLink("brand", brand)));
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
  footer.innerHTML = `<div><section><h2>GEM Egypt</h2><a href="mailto:info@gemegypt.com">info@gemegypt.com</a><a href="tel:+201208760666">+20 120 876 0666</a><p>4 E Asmaa Fahmy, Ard El Golf, Heliopolis, Cairo, Egypt</p><div id="networks"></div></section><section id="departments"><h3>Categories</h3></section><section><h3>Explore</h3><a href="shop.html">Catalog</a><a href="brands.html">All brands</a><select id="footerBrandSelect" aria-label="Browse by brand"></select><a href="about.html">About GEM</a><a href="contact-us.html">Contact us</a></section></div>`;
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
