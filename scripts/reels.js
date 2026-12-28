/* Existing creator links and dashboard content power the homepage reel player. */
(async () => {
  const host = document.querySelector('#reelTrack');
  if (!host) return;
  const C = GemCatalog;
  const entry = (name, image, url) => {
    const safeUrl = GemMedia.external(url, 'instagram.com');
    const safeImage = GemMedia.source(image);
    const path = safeUrl && new URL(safeUrl).pathname.match(/^\/(?:reels?|p)\/([\w-]+)\/?/);
    return name && safeImage && path ? {
      name: C.clean(name), image: safeImage, url: safeUrl,
      embed: `https://www.instagram.com/${new URL(safeUrl).pathname.startsWith('/p/') ? 'p' : 'reel'}/${path[1]}/embed/`,
    } : null;
  };
  let rows = [];
  try {
    const response = await fetch('blog.html');
    if (response.ok) {
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      rows = [...doc.querySelectorAll('.blogger-card')]
        .map((a) => entry(a.querySelector('.blogger-name')?.textContent, a.querySelector('img')?.getAttribute('src'), a.href))
        .filter(Boolean);
    }
  } catch {}
  try {
    const response = await C.request('/content/bloggers');
    if (Array.isArray(response.data) && response.data.length) {
      const hidden = new Set(response.data.filter((x) => x.visible === false).map((x) => GemMedia.external(x.instagram_url, 'instagram.com')));
      const managed = response.data.filter((x) => x.visible !== false)
        .map((x) => entry(x.name, x.image_path, x.instagram_url)).filter(Boolean);
      const seen = new Set(managed.map((x) => x.url));
      rows = [...managed, ...rows.filter((x) => !hidden.has(x.url) && !seen.has(x.url))];
    }
  } catch {}
  if (!rows.length) {
    document.querySelector('#reels').hidden = true;
    return;
  }

  const prev = document.querySelector('#reelPrev');
  const next = document.querySelector('#reelNext');
  const count = document.querySelector('#reelCount');
  const progress = document.querySelector('#reelProgress');
  const cards = [];
  let activeIndex = -1;
  let playingFrame = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function stopPlaying() {
    if (!playingFrame) return;
    const frame = playingFrame;
    frame.querySelector('iframe')?.remove();
    frame.querySelector('img').hidden = false;
    frame.querySelector('button').hidden = false;
    playingFrame = null;
  }
  function select(index) {
    if (index === activeIndex) return;
    stopPlaying();
    activeIndex = index;
    cards.forEach((card, i) => {
      card.classList.toggle('is-active', i === index);
      if (i === index) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    progress.style.width = `${((index + 1) / cards.length) * 100}%`;
    prev.disabled = index === 0;
    next.disabled = index === cards.length - 1;
  }
  function go(index) {
    const target = Math.max(0, Math.min(cards.length - 1, index));
    select(target);
    cards[target].scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', inline: 'center', block: 'nearest' });
  }

  rows.forEach((reel, i) => {
    const card = C.node('article', 'reel-card');
    const frame = C.node('div', 'reel-frame');
    const img = C.node('img');
    img.src = reel.image;
    img.alt = '';
    img.loading = i < 2 ? 'eager' : 'lazy';
    const play = C.node('button', 'reel-play');
    play.type = 'button';
    play.setAttribute('aria-label', `Play ${reel.name}'s reel`);
    play.onclick = () => {
      if (i !== activeIndex) { go(i); return; }
      stopPlaying();
      const iframe = C.node('iframe');
      iframe.src = reel.embed;
      iframe.title = `${reel.name} on Instagram`;
      iframe.loading = 'eager';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-forms');
      img.hidden = true;
      play.hidden = true;
      frame.append(iframe);
      playingFrame = frame;
    };
    frame.append(img, play);
    const caption = C.node('div', 'reel-caption');
    caption.append(C.node('strong', '', reel.name));
    const link = C.node('a', '', 'Open on Instagram ↗');
    link.href = reel.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    caption.append(link);
    card.append(frame, caption);
    card.addEventListener('click', (event) => {
      if (i !== activeIndex && !event.target.closest('a, button')) go(i);
    });
    cards.push(card);
    host.append(card);
  });
  select(0);
  let framePending = false;
  host.addEventListener('scroll', () => {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      const middle = host.getBoundingClientRect().left + host.clientWidth / 2;
      let nearest = 0;
      let distance = Infinity;
      cards.forEach((card, i) => {
        const box = card.getBoundingClientRect();
        const delta = Math.abs(box.left + box.width / 2 - middle);
        if (delta < distance) { nearest = i; distance = delta; }
      });
      select(nearest);
    });
  }, { passive: true });
  host.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      go(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  prev.onclick = () => go(activeIndex - 1);
  next.onclick = () => go(activeIndex + 1);
})();
