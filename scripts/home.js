for (const [name, file] of [
  ["Hair Care", "hareCare"],
  ["Skin Care", "skinCare"],
  ["Makeup", "makeup-image"],
  ["Sun Care", "sunscreen-image"],
]) {
  const a = link(name + " →", C.groupLink(name), "tile"),
    image = node("img");
  image.alt = "";
  image.src = "assets/" + file + ".webp";
  image.loading = "lazy";
  a.prepend(image);
  $("#edits").append(a);
}
const slides = [...document.querySelectorAll(".hero-slide")];
const dots = [...document.querySelectorAll(".hero-dots button")];
let current = 0;
let bannerTimer;
let bannerPaused = false;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function showBanner(index) {
  current = (index + slides.length) % slides.length;
  $(".hero-slides").style.transform = `translate3d(-${current * 100}%, 0, 0)`;
  slides.forEach((slide, i) => {
    const active = i === current;
    slide.classList.toggle("is-active", active);
    slide.setAttribute("aria-hidden", String(!active));
    slide.tabIndex = active ? 0 : -1;
    if (active) slide.querySelector("img").loading = "eager";
    if (active) dots[i].setAttribute("aria-current", "true");
    else dots[i].removeAttribute("aria-current");
  });
}
function startBanner() {
  clearInterval(bannerTimer);
  if (!bannerPaused && !reduceMotion.matches && !document.hidden)
    bannerTimer = setInterval(() => showBanner(current + 1), 5000);
}
$(".hero-previous").onclick = () => { showBanner(current - 1); startBanner(); };
$(".hero-next").onclick = () => { showBanner(current + 1); startBanner(); };
dots.forEach((dot, i) => dot.onclick = () => { showBanner(i); startBanner(); });
const banner = $(".hero-showcase");
const pause = $(".hero-pause");
pause.onclick = () => {
  bannerPaused = !bannerPaused;
  pause.setAttribute("aria-pressed", String(bannerPaused));
  pause.setAttribute("aria-label", bannerPaused ? "Play banner rotation" : "Pause banner rotation");
  pause.innerHTML = bannerPaused
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  startBanner();
};
document.addEventListener("visibilitychange", () => document.hidden ? clearInterval(bannerTimer) : startBanner());
reduceMotion.addEventListener("change", startBanner);
startBanner();
const partnerTrack = $(".partners");
partnerTrack.append(...[...partnerTrack.children].map((item) => {
  const clone = item.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  clone.tabIndex = -1;
  return clone;
}));
function collection(host, select, url) {
  let active;
  const cache = new Map();
  const heading =
    host.id === "top" ? host.closest("section").querySelector("h2") : null;
  async function load() {
    const brand = select.value,
      params = new URLSearchParams();
    if (brand !== "all") params.set("brand", brand);
    active?.abort();
    const task = (active = new AbortController());
    if (heading) heading.textContent = "Top products by brand";
    if (cache.has(brand)) return C.render(host, cache.get(brand));
    C.status(host, "Loading products…", null, true);
    try {
      let list;
      if (host.id === "latest-products-list") {
        list = [];
        // The deployed barcode index is the source of truth for pictured products.
        // Avoid dozens of missing-image requests before the cards can render.
        for (let page = 1; page <= 3 && list.length < 5; page++) {
          const query = new URLSearchParams({ sort: "date_new_old", page: String(page), per_page: "50" });
          if (brand !== "all") query.set("brand", brand);
          const response = await C.request("/shop", { params: query, signal: task.signal });
          if (active !== task) return;
          for (const product of C.products(response.data)) {
            const photo = C.localPhotoUrl(product);
            if (photo) list.push({ ...product, image: photo });
            if (list.length === 5) break;
          }
          if (Number(response.pagination?.total_pages) <= page) break;
        }
      } else {
        const response = await C.request(url, { params, signal: task.signal });
        if (active !== task) return;
        list = C.products(response.data);
      }
      if (active !== task) return;
      if (heading && !list.length) throw new Error("No rankings");
      cache.set(brand, list);
      if (host.id === "latest-products-list" && !list.length)
        C.status(host, "No photographed products are available yet for this selection.");
      else C.render(host, list);
    } catch {
      if (active !== task) return;
      if (heading) {
        heading.textContent = "Browse this brand";
        params.set("per_page", "3");
        try {
          const response = await C.request("/shop", {
            params,
            signal: task.signal,
          });
          if (active !== task) return;
          const list = C.products(response.data)
            .filter((p) => key(p.brand) === key(brand))
            .slice(0, 3);
          return C.render(host, list);
        } catch {
          if (active !== task) return;
        }
      }
      C.status(host, "Could not load products.", load);
    }
  }
  select.onchange = load;
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); load(); }
  }, {rootMargin: '400px'});
  observer.observe(host);
}
const topBrandImages = {
  Disaar: "disaar-bg.webp",
  "Zero Frizz": "zero frizz.webp",
  "Hair Burst": "hair burst.webp",
  Karseell: "karseell-bg.webp",
  "REVOX JUST": "revox-bg.webp",
  Momento: "momento-bg.webp",
};
const topSelect = $("#topBrand");
for (const name of Object.keys(topBrandImages)) topSelect.add(new Option(name, name));
function updateTopCampaign() {
  const brand = topSelect.value;
  $("#topCampaign").href = shopLink("brand", brand);
  $("#topCampaignImage").src = "assets/" + encodeURIComponent(topBrandImages[brand]);
  $("#topCampaignImage").alt = brand + " campaign";
}
topSelect.addEventListener("change", updateTopCampaign);
$("#topPrev").onclick = () => { topSelect.selectedIndex = (topSelect.selectedIndex - 1 + topSelect.length) % topSelect.length; topSelect.dispatchEvent(new Event("change")); };
$("#topNext").onclick = () => { topSelect.selectedIndex = (topSelect.selectedIndex + 1) % topSelect.length; topSelect.dispatchEvent(new Event("change")); };
updateTopCampaign();
collection($("#latest-products-list"), $("#brandFilter"), "/products/latest");
collection($("#top"), topSelect, "/products/reports/top-sold/public");
let topTimer;
const topSection = $(".top-products");
function startTopRotation() {
  clearInterval(topTimer);
  if (!reduceMotion.matches && !document.hidden)
    topTimer = setInterval(() => $("#topNext").click(), 9000);
}
topSection.addEventListener("mouseenter", () => clearInterval(topTimer));
topSection.addEventListener("mouseleave", startTopRotation);
topSection.addEventListener("focusin", () => clearInterval(topTimer));
topSection.addEventListener("focusout", () => { if (!topSection.contains(document.activeElement)) startTopRotation(); });
document.addEventListener("visibilitychange", () => document.hidden ? clearInterval(topTimer) : startTopRotation());
reduceMotion.addEventListener("change", startTopRotation);
startTopRotation();
$("#browseBrands").onclick = openBrands;
