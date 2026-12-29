// The Passport Press card on the homepage: type a name and the stamp takes it.

import { DEFAULT_STAMP, stampSVG } from './press-render.js';

const PRESS = 'https://annalogofdesign.github.io/passport-press/';
const FACE = { family: 'Inter Tight', weight: 700, scale: 1 };
const ctx = document.createElement('canvas').getContext('2d');
const measure = (t) => { ctx.font = '700 100px "Inter Tight", Helvetica, Arial, sans-serif'; return ctx.measureText(t).width / 100; };
const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const encode = (d) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const field = document.querySelector('[data-press-name]');
const slot = document.querySelector('[data-press-stamp]');
const link = document.querySelector('[data-press-link]');

// The card's stamp follows the field, and the card's link takes that stamp along
function draw() {
  const name = field.value.trim();
  const stamp = { ...DEFAULT_STAMP, date, ...(name && { word: name }) };
  slot.innerHTML = stampSVG(stamp, { uid: 'press', face: FACE, measure });
  link.href = name ? `${PRESS}#${encode(stamp)}` : PRESS;
}
field.addEventListener('input', draw);
await document.fonts.load('700 100px "Inter Tight"');
draw();
