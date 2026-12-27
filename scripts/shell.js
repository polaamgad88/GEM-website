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
  head.innerHTML = `<div class="bar"><a class="logo" href="index.html"><img width="104" height="74" src="assets/gem-logo.webp" alt="GEM Egypt home"></a>
 <button id="menu" aria-expanded="false" aria-controls="nav">Menu</button>
 <nav id="nav" aria-label="Main"><a href="shop.html">Catalog</a><details><summary>Categories</summary><div id="mega"></div></details><a href="brands.html">Brands</a><a href="about.html">About</a><a href="blog.html">Creators</a><a href="events.html">Events</a><a href="contact-us.html">Contact</a></nav>
 <form role="search" action="shop.html"><input class="search-input" type="search" name="q" maxlength="200" placeholder="Search products" aria-label="Search products" autocomplete="off"><button class="search-btn" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></button></form></div>`;
  const nav = $("#nav"),
    menu = $("#menu"),
    details = $("#nav details");
  const toggle = (on) => {
    nav.classList.toggle("open", on);
    menu.setAttribute("aria-expanded", String(on));
    if (!on) details.open = false;
  };
  menu.onclick = () => toggle(!nav.classList.contains("open"));
  document.addEventListener("click", (e) => {
    if (!nav.contains(e.target) && e.target !== menu) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (details.open) {
        details.open = false;
        details.querySelector("summary").focus();
      } else if (nav.classList.contains("open")) {
        toggle(false);
        menu.focus();
      }
    }
  });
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
