// Pointing at a case study link, or touching it, fetches the page and its cover ahead of the click,
// so it opens from the browser's cache. Each page is fetched once, and never on a data-saving connection.

const seen = new Set([location.pathname]);

async function warm(url) {
  if (seen.has(url.pathname) || navigator.connection?.saveData) return;
  seen.add(url.pathname);
  try {
    const page = new DOMParser().parseFromString(await (await fetch(url.pathname)).text(), 'text/html');
    const cover = page.querySelector('source[type="image/avif"]');
    if (!cover) return;
    const img = new Image();
    img.sizes = cover.sizes;
    // Paths in the page are relative to its folder, not to this one
    img.srcset = cover.getAttribute('srcset').split(',').map((part) => {
      const [path, width] = part.trim().split(/\s+/);
      return `${new URL(path, url).href} ${width}`;
    }).join(', ');
  } catch {
    seen.delete(url.pathname); // offline or interrupted: the click still works, and the next hover tries again
  }
}

for (const link of document.querySelectorAll('a[href$=".html"]')) {
  const url = new URL(link.href);
  if (url.origin !== location.origin) continue;
  const area = link.closest('.case') ?? link; // the whole card opens the case study
  area.addEventListener('pointerenter', () => warm(url), { passive: true });
  link.addEventListener('focus', () => warm(url));
}
