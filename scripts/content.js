function fields(data) {
  for (const el of document.querySelectorAll("[data-field]")) {
    const value = data[el.dataset.field];
    if (typeof value === "number" || clean(value))
      el.textContent = String(value).replace("1992,GEM", "1992, GEM");
  }
}
function renderEvents(rows) {
  const visible = rows.filter((x) => x?.visible !== false && clean(x?.title) && clean(x?.id));
  if (page === "events") {
    $("#eventsGrid").replaceChildren(
      ...visible.map((e) => {
        const a = link([e.title, e.year].join(" "), "event.html?id=" + encodeURIComponent(e.id), "tile");
        const img = node("img");
        img.src = GemMedia.source(e.cover_image) || "assets/events1.webp";
        img.alt = "";
        img.loading = "lazy";
        a.prepend(img);
        return a;
      }),
    );
    return;
  }
  const id = new URLSearchParams(location.search).get("id");
  let current = visible.find((e) => e.id === id);
  if (!id) {
    try {
      const last = JSON.parse(localStorage.getItem("selectedEvent"));
      current = visible.find((e) => String(e.year) === String(last?.year) && e.title === last.title);
    } catch {}
    current ??= visible[0];
  }
  $("#eventTitle").textContent = current ? [current.title, current.year].join(" ") : "Event unavailable";
  const images = Array.isArray(current?.images)
    ? current.images.map(GemMedia.source).filter(Boolean)
    : [];
  $("#gallery").replaceChildren(
    ...images.map((src, i) => {
      const a = link("", src),
        img = node("img");
      img.alt = current.title + " " + current.year + " — photo " + (i + 1);
      img.src = src;
      img.loading = i ? "lazy" : "eager";
      a.append(img);
      return a;
    }),
  );
}
function creators(rows) {
  const cards = [];
  for (const row of rows) {
    const url = GemMedia.external(row?.instagram_url, "instagram.com"),
      src = GemMedia.source(row?.image_path);
    if (!url || !src || !clean(row?.name) || row.visible === false) continue;
    const a = link("", url, "blogger-card"),
      img = node("img");
    a.rel = "noopener noreferrer";
    a.target = "_blank";
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    a.append(img, node("p", "blogger-name", row.name));
    cards.push(a);
  }
  if (cards.length) $("#bloggersGrid").replaceChildren(...cards);
}
async function content() {
  const route = {
    about: "about",
    blog: "bloggers",
    events: "events",
    event: "events",
    "contact-us": "contact",
  }[page];
  if (route === "contact") social($("#social"), socials);
  if (route === "events") renderEvents(eventArchive);
  try {
    const { data } = await C.request("/content/" + route);
    if (!data) return;
    if (route === "events" && Array.isArray(data) && data.length) renderEvents(data);
    if (route === "bloggers" && Array.isArray(data)) creators(data);
    if (route === "about" || route === "contact") fields(data);
    if (route === "about" && GemMedia.source(data.story_image))
      $("#story").src = GemMedia.source(data.story_image);
    if (route === "contact") {
      if (/^[^\s@?&#]+@[^\s@?&#]+\.[a-z]+$/i.test(data.email)) {
        $("#email").textContent = data.email;
        $("#email").href = "mailto:" + encodeURIComponent(data.email).replace("%40", "@");
      }
      social($("#social"), { ...socials, ...Object.fromEntries(Object.entries(data).filter(([, value]) => clean(value))) });
    }
  } catch {
    /* Keep the reviewed static content when the content service is unavailable. */
  }
}
document.addEventListener(
  "error",
  (event) => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  },
  true,
);
content();
