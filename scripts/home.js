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
const campaigns = [
  ["Schick", "intuition.jpeg", "intuition mobile.jpeg"],
  ["Karseell", "karseell-banner.jpeg", "karseell mobile.jpeg"],
  ["Cristal Ravita", "ravita-banner.jpeg", "ravita mobile.jpg.jpeg"],
];
let current = 0;
function slide(delta) {
  current = (current + delta + campaigns.length) % campaigns.length;
  const [brand, desktop, mobile] = campaigns[current];
  $(".campaign").href = shopLink("brand", brand);
  $(".campaign source").srcset = "assets/" + encodeURIComponent(mobile);
  $(".campaign img").src = "assets/" + desktop;
  $(".campaign img").alt = "Browse " + brand;
}
slide(0);
$("#prev").onclick = () => slide(-1);
$("#next").onclick = () => slide(1);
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
      const response = await C.request(url, { params, signal: task.signal });
      if (active !== task) return;
      const list = C.products(response.data);
      if (heading && !list.length) throw new Error("No rankings");
      cache.set(brand, list);
      C.render(host, list);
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
  load();
}
for (const name of [
  "Hair Burst",
  "Zero Frizz",
  "Karseell",
  "REVOX JUST",
  "Momento",
  "Disaar",
])
  $("#topBrand").add(new Option(name, name));
collection($("#latest-products-list"), $("#brandFilter"), "/products/latest");
collection($("#top"), $("#topBrand"), "/products/reports/top-sold/public");
