/* Existing creator links and dashboard content power the homepage reel shelf. */
(async () => {
  const host = document.querySelector('#reelTrack');
  if (!host) return;
  const C = GemCatalog;
  const entry = (name, image, url) => {
    const safeUrl = GemMedia.external(url, 'instagram.com');
    const safeImage = GemMedia.source(image);
    const path = safeUrl && new URL(safeUrl).pathname.match(/^\/(?:reels?|p)\/([\w-]+)\/?/);
    return name && safeImage && path ? {name: C.clean(name), image: safeImage, url: safeUrl,
      embed: `https://www.instagram.com/${new URL(safeUrl).pathname.startsWith('/p/') ? 'p' : 'reel'}/${path[1]}/embed/`} : null;
  };
  let rows = [];
  try {
    const response = await fetch('blog.html');
    if (response.ok) {
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      rows = [...doc.querySelectorAll('.blogger-card')].map((a) => entry(a.querySelector('.blogger-name')?.textContent, a.querySelector('img')?.getAttribute('src'), a.href)).filter(Boolean);
    }
  } catch {}
  try {
    const response = await C.request('/content/bloggers');
    if (Array.isArray(response.data)) {
      const managed = response.data.filter((x) => x.visible !== false)
        .map((x) => entry(x.name, x.image_path, x.instagram_url)).filter(Boolean);
      if (managed.length) rows = managed;
    }
  } catch {}
  rows.forEach((reel, i) => {
    const card = C.node('article', 'reel-card');
    const frame = C.node('div', 'reel-frame');
    const img = C.node('img');
    img.src = reel.image; img.alt = ''; img.loading = i < 2 ? 'eager' : 'lazy';
    const play = C.node('button', 'reel-play', '▶');
    play.type = 'button'; play.setAttribute('aria-label', `Play ${reel.name}'s reel`);
    play.onclick = () => {
      host.querySelectorAll('iframe').forEach((old) => {
        const parent = old.parentElement;
        old.remove(); parent.querySelector('img').hidden = false; parent.querySelector('button').hidden = false;
      });
      const iframe = C.node('iframe');
      iframe.src = reel.embed; iframe.title = `${reel.name} on Instagram`;
      iframe.loading = 'lazy'; iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
      img.hidden = true; play.hidden = true; frame.append(iframe);
    };
    frame.append(img, play);
    const caption = C.node('div', 'reel-caption');
    caption.append(C.node('strong', '', reel.name));
    const link = C.node('a', '', 'Open on Instagram ↗');
    link.href = reel.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    caption.append(link); card.append(frame, caption); host.append(card);
  });
  if (!rows.length) document.querySelector('#reels').hidden = true;
  document.querySelector('#reelPrev').onclick = () => host.scrollBy({left: -host.clientWidth * .75, behavior: 'smooth'});
  document.querySelector('#reelNext').onclick = () => host.scrollBy({left: host.clientWidth * .75, behavior: 'smooth'});
})();
