// The trip by date, on the map: drag along a faint line for the whole trip and the map shows the route up
// to that day. The camera frames everything she'd travelled by then, so early days are close up on Peru and
// it pulls back as the trip grows; a name shows only where it has room, most recent first. A ring marks
// where she was that day; on the last day the NOW stamp shows instead.
//
// tools/build_map.py draws the land once for the whole continent (.away-land, in WORLD units) and a static
// whole-route map for no-JS. This takes over the marks layer (.away-map): its units are 442 across and as
// tall as the box, so dots, names and the stamp stay the same size at any zoom. Days and places come from
// data/trip.config.json ("stops" and "visits").

const NS = 'http://www.w3.org/2000/svg';
const DAY = 86400000;
const INSET = 5; // the date marker's radius, so the first and last days sit on the line's ends

// Same numbers as tools/build_map.py
const W = 442, PAD_X = 112, TOP = 80;
const WORLD = 20, SQUEEZE = Math.cos((25 * Math.PI) / 180), ZOOM_MAX = 3.2;
const world = (lon, lat) => [(lon + 82) * SQUEEZE * WORLD, (13 - lat) * WORLD];
const OCEANS = [['Pacific Ocean', world(-81, -19)], ['Atlantic Ocean', world(-52, -40)]];
const LOCATOR_H = 106;
const PADS = ['blue', 'navy', 'violet'];

const at = (s) => new Date(s + 'T12:00:00');
const fmtDay = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

async function loadTrip() {
  try {
    const res = await fetch('data/trip.config.json');
    if (res.ok) return await res.json();
  } catch {}
  return null;
}

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

async function init() {
  const wrap = document.querySelector('.away-map-wrap');
  const land = wrap?.querySelector('.away-land');
  const svg = wrap?.querySelector('.away-map');
  const trip = await loadTrip();
  const visits = trip?.visits || [];
  if (!land || !svg || !visits.length) return;

  const stops = {};
  trip.stops.forEach((s, i) => { stops[s.name] = { ...s, i, w: world(s.lon, s.lat) }; });
  if (!visits.every((v) => stops[v.stop])) return;
  const used = trip.stops.filter((s) => visits.some((v) => v.stop === s.name)).map((s) => stops[s.name]);

  const days = [];
  visits.forEach((v, i) => {
    for (let t = at(v.from); t <= at(v.to); t = new Date(+t + DAY)) days.push({ date: t, visit: i });
  });
  const last = days.length - 1;
  const stepsTo = (i) => {
    const out = [];
    for (let k = 0; k <= days[i].visit; k++) if (out[out.length - 1] !== visits[k].stop) out.push(visits[k].stop);
    return out;
  };

  const marks = svg.querySelector('.map-marks');
  const loc = svg.querySelector('.map-locator-g');
  const frame = loc.querySelector('.map-frame');
  const [wx0, wy0, ww, wh] = loc.dataset.world.split(' ').map(Number);
  // A probe for the names' real size: phones set them larger
  const probe = document.createElementNS(NS, 'text');
  probe.setAttribute('class', 'map-stop');
  probe.textContent = 'M';
  svg.append(probe);

  // The box in marks units; refreshed when the box changes size
  let H = 470, padBottom = 142, midY = 0, nameScale = 1;
  const measure = () => {
    const box = wrap.getBoundingClientRect();
    if (!box.width) return;
    const u = W / box.width;
    H = box.height * u;
    padBottom = (strip.offsetHeight + 28) * u;
    midY = (TOP + H - padBottom) / 2;
    nameScale = parseFloat(getComputedStyle(probe).fontSize) / 13;
    svg.setAttribute('viewBox', `0 0 ${W} ${H.toFixed(1)}`);
    loc.setAttribute('transform', `translate(40 ${(H - padBottom - LOCATOR_H - 8).toFixed(1)}) scale(${LOCATOR_H / wh}) translate(${-wx0} ${-wy0})`);
  };

  // The route up to day i, framed
  const fit = (i) => {
    const pts = stepsTo(i).map((n) => stops[n].w);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const s = Math.min(
      (W - 2 * PAD_X) / Math.max(Math.max(...xs) - Math.min(...xs), 1),
      (H - TOP - padBottom) / Math.max(Math.max(...ys) - Math.min(...ys), 1),
      ZOOM_MAX,
    );
    return { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, s };
  };

  const ink = (i) => { const x = Math.sin(i * 99.7) * 43758.5; return (0.78 + (x - Math.floor(x)) * 0.17).toFixed(2); };
  const nameWidth = (name, bold) => (name.length * (bold ? 7.6 : 7.1) + 2) * nameScale;

  const draw = (cam, i) => {
    const st = stepsTo(i), seen = new Set(st), here = st[st.length - 1], today = i === last;
    const o = ([x, y]) => [W / 2 + (x - cam.x) * cam.s, midY + (y - cam.y) * cam.s];
    // Place every dot, then push any two that would touch apart (as the build does)
    const P = used.map((s) => ({ s, p: o(s.w), r: s.name === here && today ? 8.5 : 6.5 }));
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
        const A = P[a], B = P[b], gap = A.r + B.r + 4;
        const dx = B.p[0] - A.p[0], dy = B.p[1] - A.p[1], d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        const ux = d ? dx / d : 0, uy = d ? dy / d : 1, push = (gap - d) / 2;
        A.p = [A.p[0] - ux * push, A.p[1] - uy * push];
        B.p = [B.p[0] + ux * push, B.p[1] + uy * push];
        moved = true;
      }
      if (!moved) break;
    }
    const pos = Object.fromEntries(P.map((q) => [q.s.name, q.p]));

    // Where she is always gets its name: on the left if the right would run off the edge
    const sideOf = (q) => (q.s.name === here && q.p[0] + 8 + nameWidth(here, today) > W - 4 ? 'left' : q.s.side);

    // Names where they have room, most recent first; never under the header or off the edge
    const shown = new Set();
    const boxes = P.map((q) => [q.p[0] - 5, q.p[1] - 5, q.p[0] + 5, q.p[1] + 5]);
    const hit = (b) => boxes.some((c) => c[0] < b[2] && b[0] < c[2] && c[1] < b[3] && b[1] < c[3]);
    for (const n of new Set([here, ...[...st].reverse(), ...used.map((s) => s.name)])) {
      const q = P.find((p) => p.s.name === n), left = sideOf(q) === 'left', w = nameWidth(n, n === here && today);
      const x0 = left ? q.p[0] - 8 - w : q.p[0] + 6, box = [x0, q.p[1] - 8 * nameScale, x0 + w + 2, q.p[1] + 7 * nameScale];
      if (box[0] < 4 || box[2] > W - 4 || q.p[1] < TOP - 18) continue;
      const own = boxes[P.indexOf(q)];
      boxes[P.indexOf(q)] = [0, 0, 0, 0];
      if (!hit(box)) { shown.add(n); boxes.push(box); }
      boxes[P.indexOf(q)] = own;
    }

    // The NOW stamp sits above the name, or below it when a neighbor is in the way (phones draw it 1.25× from its foot)
    const [hx, hy] = pos[here], stampX = sideOf(P.find((q) => q.s.name === here)) === 'left' ? hx - 44.2 : hx + 10, grow = nameScale > 1 ? 1.25 : 1;
    const stampAt = (y) => [stampX - 1, y + 17.2 - 19 * grow, stampX + 36 * grow, y + 19];
    const above = hy - 30.6, below = hy + 19;
    const stampY = !hit(stampAt(above)) || hit(stampAt(below)) ? above : below;
    if (today) boxes.push(stampAt(stampY));

    let out = `<polyline class="map-route" points="${st.map((n) => pos[n].map((v) => v.toFixed(1)).join(',')).join(' ')}" filter="url(#map-ink)"/>`;
    for (const q of P) {
      const s = q.s, [x, y] = q.p, now = s.name === here && today, left = sideOf(q) === 'left';
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      const later = seen.has(s.name) ? '' : ' data-later';
      const lx = x + (left ? -1 : 1) * (now ? 11 : 7.5), anchor = left ? ' text-anchor="end"' : '';
      const tag = ` data-stop="${s.name}"`;
      if (now) {
        out += `<g class="map-pin map-pin--now"${tag} filter="url(#map-ink)"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2"/></g>`
          + `<g class="map-now-stamp" filter="url(#map-ink)"><g transform="translate(${stampX.toFixed(1)} ${stampY.toFixed(1)}) rotate(-7 17.1 8.6)">`
          + '<rect x="2.2" y="2.2" width="29.8" height="12.8" rx="1.2" class="map-now-stamp-inner"/><rect width="34.2" height="17.2" rx="2.5"/><text x="5" y="11.8">NOW</text></g></g>';
      } else {
        out += `<g class="map-pin map-pin--${PADS[s.i % PADS.length]}"${tag}${later} filter="url(#map-ink)" opacity="${ink(s.i)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4"/></g>`;
      }
      out += `<text x="${lx.toFixed(1)}" y="${(y + 4).toFixed(1)}" class="map-stop${now ? ' map-stop--now' : ''}"${tag}${anchor}${later}${shown.has(s.name) ? '' : ' data-hidden'}>${s.name}</text>`;
    }
    if (!today) {
      const [x, y] = pos[here];
      out += `<circle class="map-here" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12"/>`;
    }
    // An ocean's name, where it's on screen and clear of the small continent
    // which goes away once the map itself shows the whole continent
    const whole = H / cam.s > wh * 0.9;
    loc.toggleAttribute('data-hidden', whole);
    const locY = H - padBottom - LOCATOR_H - 8, locW = (LOCATOR_H * ww) / wh;
    for (const [name, w] of OCEANS) {
      const [x, y] = o(w), wide = name.length * 7 * nameScale;
      const clear = whole || x + wide < 30 || x > 46 + locW || y < locY - 4 || y - 16 > locY + LOCATOR_H;
      if (clear && !hit([x, y - 14 * nameScale, x + wide, y + 4]) && x > 10 && x + wide < W - 10 && y > TOP + 10 && y < H - padBottom) out += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="map-ocean">${name}</text>`;
    }
    marks.innerHTML = out;

    const vx = cam.x - W / 2 / cam.s, vy = cam.y - midY / cam.s;
    land.setAttribute('viewBox', `${vx.toFixed(2)} ${vy.toFixed(2)} ${(W / cam.s).toFixed(2)} ${(H / cam.s).toFixed(2)}`);
    frame.setAttribute('x', vx.toFixed(1));
    frame.setAttribute('y', vy.toFixed(1));
    frame.setAttribute('width', (W / cam.s).toFixed(1));
    frame.setAttribute('height', (H / cam.s).toFixed(1));
  };

  // The camera eases toward each new day while dragging; keys and reduced motion snap it
  let value = last, cam = null, target = null, raf = 0, prev = 0;
  const tick = (t) => {
    const dt = prev ? t - prev : 16;
    prev = t;
    const k = 1 - Math.exp(-dt / 110);
    const s = Math.exp(Math.log(cam.s) + (Math.log(target.s) - Math.log(cam.s)) * k);
    cam = { x: cam.x + (target.x - cam.x) * k, y: cam.y + (target.y - cam.y) * k, s };
    const settled = Math.abs(cam.x - target.x) < 0.05 && Math.abs(cam.y - target.y) < 0.05 && Math.abs(Math.log(cam.s / target.s)) < 0.001;
    if (settled) cam = target;
    draw(cam, value);
    raf = settled ? 0 : requestAnimationFrame(tick);
  };

  // The date line
  const strip = el('div', 'trip');
  const caption = el('div', 'trip-caption');
  caption.setAttribute('aria-hidden', 'true'); // the slider's value text says the same
  const track = el('div', 'track');
  track.tabIndex = 0;
  track.setAttribute('role', 'slider');
  track.setAttribute('aria-label', 'Day of the trip');
  track.setAttribute('aria-valuemin', 0);
  track.setAttribute('aria-valuemax', last);
  track.innerHTML = '<span class="track-rail"></span><span class="track-done"></span>';
  const done = track.querySelector('.track-done');
  const pos = (j) => `calc(${INSET}px + (100% - ${2 * INSET}px) * ${j / last})`;
  // A dot where each stay begins
  const firsts = days.flatMap((d, j) => (!j || d.visit !== days[j - 1].visit ? [j] : []));
  const dots = firsts.map((j) => {
    const dot = el('span', 'track-stop');
    dot.style.left = pos(j);
    track.append(dot);
    return { dot, day: j };
  });
  const mark = el('span', 'track-mark');
  track.append(mark);
  strip.append(caption, track);

  const go = (i, snap) => {
    value = Math.max(0, Math.min(last, i));
    target = fit(value);
    if (snap || reduced.matches || !cam) {
      cancelAnimationFrame(raf);
      raf = 0;
      cam = target;
      draw(cam, value);
    } else if (!raf) {
      prev = 0;
      raf = requestAnimationFrame(tick);
    }
    const day = days[value], visit = visits[day.visit];
    done.style.width = pos(value);
    mark.style.left = pos(value);
    dots.forEach(({ dot, day: j }) => dot.toggleAttribute('data-later', j > value));
    const when = value === last ? 'Today' : fmtDay(day.date);
    caption.innerHTML = `<span class="trip-day">${when}</span><span class="trip-place">${visit.place}${visit.area ? ` <small>· ${visit.area}</small>` : ''}</span>`;
    track.setAttribute('aria-valuenow', value);
    track.setAttribute('aria-valuetext', `${when}, ${visit.place}`);
  };

  const dayAt = (x) => {
    const r = track.getBoundingClientRect();
    return Math.round(((x - r.left - INSET) / (r.width - 2 * INSET)) * last);
  };
  track.addEventListener('pointerdown', (e) => {
    track.setPointerCapture(e.pointerId);
    go(dayAt(e.clientX));
    const move = (ev) => { const j = Math.max(0, Math.min(last, dayAt(ev.clientX))); if (j !== value) go(j); };
    const up = () => { track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', up);
  });
  track.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    let to = null;
    if (step) to = value + step;
    if (e.key === 'Home') to = 0;
    if (e.key === 'End') to = last;
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      // A stay at a time
      const v = days[value].visit + (e.key === 'PageUp' ? 1 : -1);
      const j = days.findIndex((d) => d.visit === v);
      if (j >= 0) to = j;
    }
    if (to !== null) { e.preventDefault(); go(to, true); }
  });

  // Shown until the line is first used, and not again on a later visit
  let usedLine = false;
  try { usedLine = localStorage.getItem('trip-hint') === '1'; } catch {}
  if (!usedLine) {
    const hint = el('p', 'trip-hint');
    hint.textContent = 'drag to see where I’ve been';
    strip.append(hint);
    const gone = () => {
      hint.dataset.gone = '';
      hint.setAttribute('aria-hidden', 'true');
      try { localStorage.setItem('trip-hint', '1'); } catch {}
    };
    track.addEventListener('pointerdown', gone, { once: true });
    track.addEventListener('keydown', gone, { once: true });
  }

  wrap.append(strip);
  measure();
  go(last, true);
  // A new box size changes how much fits: re-measure and re-frame, without easing
  let width = 0, height = 0;
  new ResizeObserver(([e]) => {
    const { width: w, height: h } = e.contentRect;
    if (Math.round(w) === width && Math.round(h) === height) return;
    width = Math.round(w);
    height = Math.round(h);
    measure();
    go(value, true);
  }).observe(wrap);
}

init();
