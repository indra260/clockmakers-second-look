// Procedural scene painters. Each scene is one function that draws the
// whole picture; `alt` is false for the left panel and true for the
// right, and every difference is a small branch on that flag, so the
// two panels can never drift apart anywhere else. All art is canvas
// shapes — no images, no fonts beyond the system stack, no network.

import { PANEL_W, PANEL_H } from './data.js';

// ---------- small drawing helpers ----------

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function fillRr(c, x, y, w, h, r, color) { rr(c, x, y, w, h, r); c.fillStyle = color; c.fill(); }
function rect(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }
function circ(c, x, y, r, color) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill();
}
function ring(c, x, y, r, color, width) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function line(c, x1, y1, x2, y2, color, width) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
}
function poly(c, pts, color) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fillStyle = color; c.fill();
}
function ellipse(c, x, y, rx, ry, color, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = color; c.fill();
}
function text(c, str, x, y, size, color, align = 'center', weight = '700') {
  c.fillStyle = color;
  c.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
function grad(c, x, y, w, h, stops) {
  const g = c.createLinearGradient(x, y, x, y + h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
function star(c, x, y, r, color, rot = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fillStyle = color; c.fill();
}
// Deterministic pseudo-random from a seed, so both panels (and every
// screenshot) scatter their stars and bricks in exactly the same spots.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function starfield(c, x, y, w, h, seed, n, color = 'rgba(255,246,214,0.9)') {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const sx = x + rand() * w, sy = y + rand() * h, r = 0.8 + rand() * 1.7;
    circ(c, sx, sy, r, color);
  }
}
function gear(c, x, y, r, teeth, color, dark, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = color;
  for (let i = 0; i < teeth; i++) {
    c.save(); c.rotate(i * Math.PI * 2 / teeth);
    c.fillRect(-r * 0.13, -r * 1.14, r * 0.26, r * 0.34);
    c.restore();
  }
  circ(c, 0, 0, r, color);
  ring(c, 0, 0, r * 0.78, dark, Math.max(2, r * 0.07));
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    circ(c, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.17, dark);
  }
  circ(c, 0, 0, r * 0.24, dark);
  circ(c, 0, 0, r * 0.11, color);
  c.restore();
}
function clockFace(c, x, y, r, hourAngle, minuteAngle, rim, face = '#f6ead2') {
  circ(c, x, y, r + 5, rim);
  circ(c, x, y, r, face);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const big = i % 3 === 0;
    line(c, x + Math.sin(a) * r * 0.8, y - Math.cos(a) * r * 0.8,
      x + Math.sin(a) * r * (big ? 0.66 : 0.74),
      y - Math.cos(a) * r * (big ? 0.66 : 0.74), '#4a3826', big ? 3.4 : 1.8);
  }
  line(c, x, y, x + Math.sin(hourAngle) * r * 0.52,
    y - Math.cos(hourAngle) * r * 0.52, '#33241a', 5);
  line(c, x, y, x + Math.sin(minuteAngle) * r * 0.78,
    y - Math.cos(minuteAngle) * r * 0.78, '#33241a', 3.4);
  circ(c, x, y, 4.5, '#8a5a2b');
}
function cat(c, x, y, s, fur, collar, { eyesOpen = true, tailUp = true } = {}) {
  // Sitting cat, s = overall height in px. Feet at y.
  ellipse(c, x, y - s * 0.3, s * 0.34, s * 0.32, fur);           // body
  circ(c, x, y - s * 0.72, s * 0.27, fur);                        // head
  poly(c, [[x - s * 0.24, y - s * 0.88], [x - s * 0.2, y - s * 1.12],
           [x - s * 0.02, y - s * 0.94]], fur);                   // ear L
  poly(c, [[x + s * 0.24, y - s * 0.88], [x + s * 0.2, y - s * 1.12],
           [x + s * 0.02, y - s * 0.94]], fur);                   // ear R
  poly(c, [[x - s * 0.18, y - s * 0.92], [x - s * 0.16, y - s * 1.04],
           [x - s * 0.06, y - s * 0.94]], '#e8a2a2');
  poly(c, [[x + s * 0.18, y - s * 0.92], [x + s * 0.16, y - s * 1.04],
           [x + s * 0.06, y - s * 0.94]], '#e8a2a2');
  c.beginPath();                                                  // tail
  if (tailUp) {
    c.moveTo(x + s * 0.3, y - s * 0.12);
    c.quadraticCurveTo(x + s * 0.62, y - s * 0.3, x + s * 0.55, y - s * 0.72);
  } else {
    c.moveTo(x + s * 0.3, y - s * 0.08);
    c.quadraticCurveTo(x + s * 0.66, y - s * 0.02, x + s * 0.72, y - s * 0.2);
  }
  c.strokeStyle = fur; c.lineWidth = s * 0.13; c.lineCap = 'round'; c.stroke();
  ellipse(c, x - s * 0.16, y - s * 0.04, s * 0.14, s * 0.07, fur); // paws
  ellipse(c, x + s * 0.16, y - s * 0.04, s * 0.14, s * 0.07, fur);
  if (eyesOpen) {
    circ(c, x - s * 0.1, y - s * 0.74, s * 0.035, '#20242a');
    circ(c, x + s * 0.1, y - s * 0.74, s * 0.035, '#20242a');
  } else {
    line(c, x - s * 0.15, y - s * 0.74, x - s * 0.05, y - s * 0.74, '#20242a', 2.2);
    line(c, x + s * 0.05, y - s * 0.74, x + s * 0.15, y - s * 0.74, '#20242a', 2.2);
  }
  poly(c, [[x - 3, y - s * 0.66], [x + 3, y - s * 0.66], [x, y - s * 0.61]], '#c96f6f');
  if (collar) {
    c.beginPath(); c.arc(x, y - s * 0.52, s * 0.2, 0.25, Math.PI - 0.25);
    c.strokeStyle = collar; c.lineWidth = s * 0.09; c.stroke();
    circ(c, x, y - s * 0.34, s * 0.06, '#e8b34b');
  }
}
function jar(c, x, y, w, h, body, lid, fillLevel = 0.7) {
  fillRr(c, x - w / 2, y - h, w, h, 6, 'rgba(210,230,235,0.55)');
  const fh = h * fillLevel;
  fillRr(c, x - w / 2 + 3, y - fh, w - 6, fh - 2, 4, body);
  // Contents texture: little round sweets or preserves in the fill.
  const rand = rng(Math.round(x * 3 + y));
  for (let i = 0; i < 9; i++) {
    const dx = x - w / 2 + 7 + rand() * (w - 14);
    const dy = y - 6 - rand() * Math.max(4, fh - 12);
    circ(c, dx, dy, 3.2, 'rgba(255,255,255,0.4)');
  }
  fillRr(c, x - w / 2 - 2, y - h - 8, w + 4, 10, 3, lid);
  rect(c, x - w / 2 + 5, y - h + 6, 5, h - 14, 'rgba(255,255,255,0.35)');
}
function bookRow(c, x, y, heights, colors, w = 17) {
  let bx = x;
  heights.forEach((h, i) => {
    fillRr(c, bx, y - h, w - 2, h, 2, colors[i % colors.length]);
    rect(c, bx + 2, y - h + 7, w - 6, 3, 'rgba(246,234,210,0.75)');
    rect(c, bx + 2, y - 12, w - 6, 3, 'rgba(246,234,210,0.55)');
    bx += w;
  });
  return bx;
}
function plant(c, x, y, s, pot, leaf, flower = null) {
  poly(c, [[x - s * 0.32, y - s * 0.42], [x + s * 0.32, y - s * 0.42],
           [x + s * 0.22, y], [x - s * 0.22, y]], pot);
  rect(c, x - s * 0.36, y - s * 0.52, s * 0.72, s * 0.12, pot);
  const rand = rng(77);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 1.9;
    const len = s * (0.5 + rand() * 0.45);
    const ex = x + Math.cos(a) * len, ey = y - s * 0.5 + Math.sin(a) * len;
    line(c, x, y - s * 0.5, ex, ey, leaf, 3);
    ellipse(c, ex, ey, s * 0.14, s * 0.07, leaf, a);
  }
  if (flower) {
    for (let i = 0; i < 5; i++) {
      const fx = x + (i - 2) * s * 0.24, fy = y - s * (0.95 + (i % 2) * 0.22);
      for (let p = 0; p < 5; p++) {
        const a = p * Math.PI * 2 / 5;
        circ(c, fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 5.5, flower);
      }
      circ(c, fx, fy, 3.6, '#ffd166');
    }
  }
}
function hangingLamp(c, x, yTop, drop, lit, shade = '#2e5e4e') {
  line(c, x, yTop, x, yTop + drop, '#1d1a24', 3);
  poly(c, [[x - 30, yTop + drop + 26], [x + 30, yTop + drop + 26],
           [x + 11, yTop + drop], [x - 11, yTop + drop]], shade);
  if (lit) {
    glow(c, x, yTop + drop + 34, 74, 'rgba(255,205,110,0.4)');
    circ(c, x, yTop + drop + 30, 10, '#ffe3a3');
  } else {
    circ(c, x, yTop + drop + 30, 9, '#5a5f6e');
  }
}
function steam(c, x, y, s = 1, color = 'rgba(240,244,248,0.85)') {
  c.strokeStyle = color; c.lineWidth = 4 * s; c.lineCap = 'round';
  for (const dx of [-9, 7]) {
    c.beginPath();
    c.moveTo(x + dx * s, y);
    c.bezierCurveTo(x + (dx - 8) * s, y - 14 * s, x + (dx + 9) * s, y - 26 * s,
      x + dx * s, y - 40 * s);
    c.stroke();
  }
}
function bricks(c, x, y, w, h, base, mortar, seed = 5) {
  rect(c, x, y, w, h, base);
  const rand = rng(seed);
  const bh = 22, bw = 64;
  for (let row = 0; row * bh < h; row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let col = -1; col * bw < w + bw; col++) {
      const shade = 0.92 + rand() * 0.16;
      c.fillStyle = 'rgba(0,0,0,' + (1 - shade).toFixed(3) + ')';
      if (shade < 1) c.fillRect(x + off + col * bw + 2, y + row * bh + 2, bw - 4, bh - 4);
    }
  }
  c.strokeStyle = mortar; c.lineWidth = 2;
  for (let row = 0; row * bh <= h; row++) {
    line(c, x, y + row * bh, x + w, y + row * bh, mortar, 2);
  }
}
function floorBoards(c, y, h, tones) {
  for (let i = 0; i < 6; i++) {
    rect(c, 0, y + i * h / 6, PANEL_W, h / 6, tones[i % tones.length]);
    line(c, 0, y + i * h / 6, PANEL_W, y + i * h / 6, 'rgba(0,0,0,0.28)', 2);
  }
  const rand = rng(31);
  for (let i = 0; i < 26; i++) {
    const gx = rand() * PANEL_W, gy = y + rand() * h;
    line(c, gx, gy, gx + 30 + rand() * 60, gy, 'rgba(0,0,0,0.14)', 1.6);
  }
}

// ---------- Scene 1: The Gearloft at Midnight ----------

function drawGearloft(c, alt) {
  bricks(c, 0, 0, PANEL_W, 372, '#4b3550', 'rgba(24,16,34,0.55)', 7);
  grad(c, 0, 0, PANEL_W, 372, [[0, 'rgba(20,14,40,0.35)'], [1, 'rgba(0,0,0,0)']]);
  floorBoards(c, 372, PANEL_H - 372, ['#6b4a2f', '#755334', '#63452c']);

  // Arched window with the moon (difference: crescent vs full).
  fillRr(c, 44, 34, 148, 196, 70, '#241b38');
  c.save(); rr(c, 54, 44, 128, 176, 60); c.clip();
  grad(c, 54, 44, 128, 176, [[0, '#16224d'], [1, '#31457e']]);
  starfield(c, 58, 48, 120, 165, 1234, 34);
  glow(c, 118, 92, 58, 'rgba(246,234,190,0.35)');
  circ(c, 118, 92, 27, '#f6ead2');
  if (!alt) circ(c, 132, 84, 24, '#1c2a55'); // bite taken out: crescent
  circ(c, 108, 100, 4, 'rgba(190,170,140,0.7)');
  circ(c, 126, 78, 3, 'rgba(190,170,140,0.6)');
  poly(c, [[54, 220], [54, 196], [92, 178], [126, 196], [152, 184], [182, 200], [182, 220]],
    '#101736');
  c.restore();
  line(c, 118, 44, 118, 220, '#241b38', 7);
  line(c, 54, 138, 182, 138, '#241b38', 7);
  fillRr(c, 38, 226, 160, 12, 4, '#5d4230');
  plant(c, 168, 226, 44, '#a85b3f', '#4e8a5a');

  // Blueprint poster of a tower clock.
  fillRr(c, 216, 118, 92, 124, 4, '#d9c9a3');
  fillRr(c, 222, 124, 80, 112, 3, '#2c4a72');
  ring(c, 262, 162, 24, '#cfe0f2', 2.5);
  line(c, 262, 162, 262, 146, '#cfe0f2', 2.5);
  line(c, 262, 162, 274, 168, '#cfe0f2', 2.5);
  line(c, 238, 206, 286, 206, '#9db8d8', 2);
  line(c, 244, 216, 280, 216, '#9db8d8', 2);
  star(c, 292, 134, 7, '#ffd166');

  // Hanging lamp (difference: lit vs dark).
  hangingLamp(c, 302, 0, 40, !alt);

  // The great wall clock and its pendulum.
  fillRr(c, 384, 30, 108, 252, 14, '#5d3d24');
  fillRr(c, 392, 38, 92, 236, 10, '#6f4a2c');
  clockFace(c, 438, 104, 40,
    alt ? 2.6 : 5.85, alt ? 0.7 : 3.45, '#8a5a2b');
  fillRr(c, 410, 158, 56, 104, 26, 'rgba(30,22,40,0.55)');
  line(c, 438, 158, 438, 226, '#c9a35c', 4);
  if (alt) {
    poly(c, [[438, 212], [456, 238], [438, 264], [420, 238]], '#e8b34b');
    poly(c, [[438, 222], [448, 238], [438, 254], [428, 238]], '#c98f2e');
  } else {
    circ(c, 438, 238, 19, '#e8b34b');
    circ(c, 438, 238, 12, '#c98f2e');
  }

  // Wall gears (difference: the great gear's colour).
  gear(c, 528, 226, 40, 12, alt ? '#3f8f8a' : '#c9973f', '#3a2a18', 0.2);
  gear(c, 552, 140, 26, 10, '#a87c3a', '#3a2a18', 0.7);
  gear(c, 512, 322, 22, 9, '#8a6a44', '#3a2a18', 0.1);
  gear(c, 338, 292, 18, 9, '#a87c3a', '#3a2a18', 0.5);

  // Shelf of jars and books (differences: a jar, a book spine).
  rect(c, 40, 258, 196, 10, '#5d4230');
  line(c, 58, 268, 58, 286, '#4a3423', 6);
  line(c, 218, 268, 218, 286, '#4a3423', 6);
  jar(c, 66, 258, 30, 52, '#b5533c', '#8a5a2b', 0.65);
  if (!alt) jar(c, 92, 258, 26, 44, '#7a9e43', '#5d4230', 0.8);
  jar(c, 118, 258, 24, 58, '#d9a441', '#8a5a2b', 0.55);
  const spineColors = ['#7a3b4f', '#2e5e4e', alt ? '#d96f32' : '#31517d',
    '#8a5a2b', '#5b4a8a', '#a83e3e'];
  bookRow(c, 142, 258, [58, 66, 62, 54, 60, 50], spineColors, 16);
  rect(c, 40, 340, 196, 10, '#5d4230');
  bookRow(c, 52, 340, [52, 60, 48, 56], ['#31517d', '#a83e3e', '#2e5e4e', '#8a5a2b'], 16);
  jar(c, 150, 340, 28, 46, '#5b7fa6', '#5d4230', 0.6);
  // Small alarm clock on the lower shelf.
  circ(c, 206, 318, 17, '#c94f4f');
  circ(c, 206, 318, 13, '#f6ead2');
  line(c, 206, 318, 206, 309, '#33241a', 2.4);
  line(c, 206, 318, 212, 321, '#33241a', 2.4);
  circ(c, 194, 302, 6, '#e8b34b'); circ(c, 218, 302, 6, '#e8b34b');

  // Pocket watches hanging by the clock, waiting for new springs.
  for (const [wx, wy, wr] of [[340, 196, 21], [368, 238, 16]]) {
    c.beginPath(); c.moveTo(wx, 118);
    c.quadraticCurveTo(wx + 14, (118 + wy) / 2, wx, wy - wr);
    c.strokeStyle = '#c9a35c'; c.lineWidth = 2.4; c.stroke();
    circ(c, wx, wy, wr + 4, '#c9973f');
    circ(c, wx, wy, wr, '#f6ead2');
    line(c, wx, wy, wx, wy - wr * 0.62, '#33241a', 2.6);
    line(c, wx, wy, wx + wr * 0.5, wy + wr * 0.3, '#33241a', 2.2);
    circ(c, wx, wy - wr - 7, 5, '#c9973f');
  }
  // Workbench with tools, teapot and the mug (difference: its steam).
  fillRr(c, 238, 392, 196, 14, 4, '#96683c');
  rect(c, 238, 406, 196, 10, '#7a5636');
  rect(c, 250, 406, 12, 52, '#5d4230');
  rect(c, 410, 406, 12, 52, '#5d4230');
  rect(c, 250, 432, 172, 8, '#4a3423');
  gear(c, 322, 368, 20, 10, '#c9973f', '#3a2a18', 0.4);
  gear(c, 356, 378, 13, 8, '#8a6a44', '#3a2a18', 1.1);
  line(c, 252, 390, 292, 376, '#b9c2cc', 5);            // wrench
  circ(c, 294, 375, 7, '#b9c2cc'); circ(c, 294, 375, 3.4, '#6b4a2f');
  line(c, 386, 392, 404, 362, '#8a5a2b', 6);            // screwdriver
  line(c, 404, 362, 410, 350, '#b9c2cc', 3.4);
  fillRr(c, 252, 356, 34, 22, 4, '#31517d');            // toolbox
  rect(c, 252, 364, 34, 4, '#22395c');
  line(c, 260, 356, 260, 348, '#22395c', 3);
  line(c, 278, 356, 278, 348, '#22395c', 3);
  line(c, 260, 348, 278, 348, '#22395c', 3);
  // Mug of tea.
  fillRr(c, 254, 372, 28, 22, 4, '#c94f4f');
  c.beginPath(); c.arc(286, 383, 8, -1.2, 1.2);
  c.strokeStyle = '#c94f4f'; c.lineWidth = 5; c.stroke();
  ellipse(c, 268, 373, 13, 3.4, '#6b3a26');
  if (alt) steam(c, 268, 366, 0.85);
  // Desk lamp with a warm pool of light.
  line(c, 424, 392, 408, 340, '#2e3a4a', 6);
  line(c, 408, 340, 388, 322, '#2e3a4a', 6);
  poly(c, [[366, 336], [392, 310], [404, 322], [380, 348]], '#2e5e4e');
  glow(c, 378, 340, 62, 'rgba(255,205,110,0.32)');

  // Rug, sleeping cat (difference: collar colour), scattered cogs.
  ellipse(c, 452, 434, 128, 30, '#7a3b4f');
  ellipse(c, 452, 434, 104, 22, '#8f4a5f');
  ellipse(c, 452, 434, 78, 15, '#7a3b4f');
  cat(c, 478, 430, 86, '#3c3f4a', alt ? '#3f8f8a' : '#c94f4f', { tailUp: false });
  gear(c, 120, 428, 16, 9, '#a87c3a', '#3a2a18', 0.3);
  gear(c, 162, 442, 11, 8, '#8a6a44', '#3a2a18', 0.9);
  fillRr(c, 52, 404, 52, 34, 4, '#5d4230');             // crate of parts
  line(c, 52, 404, 104, 438, '#4a3423', 4);
  line(c, 104, 404, 52, 438, '#4a3423', 4);
  circ(c, 66, 400, 9, '#c9973f'); circ(c, 86, 398, 7, '#8a6a44');
}

// ---------- Scene 2: Lantern Row at Nine ----------

function paperLantern(c, x, y, r, color, rib) {
  glow(c, x, y, r * 2.6, 'rgba(255,180,90,0.28)');
  ellipse(c, x, y, r, r * 0.82, color);
  c.strokeStyle = rib; c.lineWidth = 1.8;
  for (const f of [-0.6, -0.3, 0, 0.3, 0.6]) {
    c.beginPath(); c.ellipse(x, y, r * Math.abs(f) + 2, r * 0.82, 0, 0, Math.PI * 2);
    c.stroke();
  }
  rect(c, x - 7, y - r * 0.82 - 6, 14, 7, '#8a5a2b');
  line(c, x, y + r * 0.82, x, y + r * 0.82 + 16, '#c94f4f', 3);
  circ(c, x, y + r * 0.82 + 19, 4, '#e8b34b');
}
function crateOf(c, x, y, w, fruit, n, seed) {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const fx = x + 14 + rand() * (w - 28);
    const fy = y - 10 - rand() * 26;
    circ(c, fx, fy, 12.5, fruit);
    circ(c, fx - 4, fy - 5, 3.8, 'rgba(255,255,255,0.5)');
    ellipse(c, fx + 5, fy - 12, 6.5, 3.2, '#4e8a5a', -0.6);
  }
  poly(c, [[x, y], [x + w, y], [x + w - 8, y + 46], [x + 8, y + 46]], '#a8703a');
  line(c, x + 4, y + 15, x + w - 4, y + 15, '#7a5636', 4.4);
  line(c, x + 6, y + 31, x + w - 6, y + 31, '#7a5636', 4.4);
  fillRr(c, x + w / 2 - 17, y + 17, 34, 13, 3, '#f2e3c6');
}
function awning(c, x, y, w, h, colors) {
  const stripe = w / 8;
  for (let i = 0; i < 8; i++) {
    poly(c, [[x + i * stripe, y], [x + (i + 1) * stripe, y],
             [x + (i + 1) * stripe + 14, y + h], [x + i * stripe + 14, y + h]],
      colors[i % colors.length]);
  }
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.arc(x + 14 + i * stripe + stripe / 2, y + h, stripe / 2, 0, Math.PI);
    c.fillStyle = colors[i % colors.length]; c.fill();
  }
}

function drawLanternRow(c, alt) {
  grad(c, 0, 0, PANEL_W, 470, [[0, '#1b2148'], [0.55, '#3a2c5e'], [1, '#5e3a52']]);
  starfield(c, 0, 0, PANEL_W, 170, 4242, 46);
  circ(c, 66, 52, 20, '#f6ead2');
  circ(c, 76, 46, 17, '#232a56');
  // Rooftop silhouettes behind the stalls.
  poly(c, [[0, 210], [0, 150], [70, 118], [140, 150], [140, 210]], '#241d42');
  poly(c, [[430, 210], [430, 140], [510, 108], [600, 146], [600, 210]], '#241d42');
  fillRr(c, 492, 148, 20, 26, 3, '#ffd98a');
  fillRr(c, 36, 164, 18, 24, 3, '#ffd98a');
  line(c, 0, 210, PANEL_W, 210, 'rgba(0,0,0,0.3)', 3);
  // Cobblestone street.
  grad(c, 0, 372, PANEL_W, 98, [[0, '#4a3a56'], [1, '#372a44']]);
  const rand = rng(99);
  for (let i = 0; i < 60; i++) {
    ellipse(c, rand() * PANEL_W, 384 + rand() * 78, 16 + rand() * 16, 6 + rand() * 4,
      'rgba(255,220,180,' + (0.04 + rand() * 0.06).toFixed(3) + ')');
  }

  // String lights across the top (difference: one bulb died).
  for (const [y0, sag] of [[26, 44], [8, 34]]) {
    c.beginPath(); c.moveTo(-6, y0);
    c.quadraticCurveTo(300, y0 + sag * 2, 606, y0 - 4);
    c.strokeStyle = 'rgba(16,12,28,0.9)'; c.lineWidth = 2.4; c.stroke();
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const bx = -6 + t * 612;
      const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) +
        t * t * (y0 - 4);
      const dead = alt && y0 === 26 && i === 9; // bulb near x=453
      const cols = ['#ffd166', '#ff7a59', '#7ad3a8', '#6fc3df'];
      if (!dead) glow(c, bx, by + 9, 17, 'rgba(255,200,110,0.35)');
      circ(c, bx, by + 9, 5, dead ? '#4c4c5e' : cols[i % 4]);
    }
  }
  // Paper lanterns (difference: one repainted).
  line(c, 150, 30, 150, 48, '#14101f', 2.4);
  paperLantern(c, 150, 74, 27, alt ? '#3f8f8a' : '#e4572e', 'rgba(120,40,20,0.55)');
  line(c, 330, 22, 330, 40, '#14101f', 2.4);
  paperLantern(c, 330, 62, 21, '#e8b34b', 'rgba(140,90,20,0.55)');
  line(c, 548, 96, 548, 60, '#14101f', 2); // balloon string, drawn under balloon

  // Left stall: fruit. Right stall: sweets (difference: awning colours).
  rect(c, 36, 196, 10, 196, '#5d4230');
  rect(c, 262, 196, 10, 196, '#5d4230');
  awning(c, 18, 158, 262, 42, ['#c94f4f', '#f2e3c6']);
  rect(c, 330, 196, 10, 196, '#5d4230');
  rect(c, 556, 196, 10, 196, '#5d4230');
  awning(c, 312, 158, 262, 42,
    alt ? ['#31517d', '#f2e3c6'] : ['#2e7d6b', '#f2e3c6']);
  // Stall counters.
  fillRr(c, 30, 330, 248, 16, 4, '#7a5636');
  rect(c, 38, 346, 232, 46, '#6b4a2f');
  fillRr(c, 324, 330, 248, 16, 4, '#7a5636');
  rect(c, 332, 346, 232, 46, '#6b4a2f');
  // Hanging sign between the stalls (difference: its star).
  line(c, 296, 150, 296, 162, '#14101f', 3);
  line(c, 328, 150, 328, 162, '#14101f', 3);
  fillRr(c, 278, 162, 68, 34, 6, '#8a5a2b');
  fillRr(c, 283, 167, 58, 24, 4, '#a8703a');
  if (!alt) star(c, 312, 179, 11, '#ffd166');
  else text(c, '· · ·', 312, 179, 17, '#f2e3c6');

  // Fruit crates (difference: the oranges are gone).
  if (!alt) crateOf(c, 96, 322, 104, '#f08c2e', 14, 12);
  else {
    poly(c, [[96, 322], [200, 322], [192, 368], [104, 368]], '#a8703a');
    line(c, 100, 337, 196, 337, '#7a5636', 4.4);
    line(c, 102, 353, 194, 353, '#7a5636', 4.4);
    fillRr(c, 131, 339, 34, 13, 3, '#f2e3c6');
  }
  crateOf(c, 208, 322, 66, '#c94f4f', 9, 21);   // apples
  // Melons at the left end of the fruit counter.
  ellipse(c, 62, 316, 23, 16, '#4e8a5a');
  ellipse(c, 62, 296, 19, 13, '#5d9e6a');
  line(c, 62, 284, 62, 330, 'rgba(30,70,40,0.6)', 3);

  // Sweet jars; the pink one (difference: its level) is drawn after
  // the vendor below so her arm never hides the fill line.
  jar(c, 352, 330, 32, 54, '#7ad3a8', '#8a5a2b', 0.75);
  // Lollipop stand.
  rect(c, 496, 288, 8, 42, '#8a5a2b');
  const popCols = ['#e4572e', '#ffd166', '#7ad3a8', '#e87aa1', '#6fc3df'];
  popCols.forEach((col, i) => {
    const px = 468 + i * 16, py = 262 + (i % 2) * 14;
    line(c, px, py + 12, 500, 292, '#f2e3c6', 2.6);
    circ(c, px, py, 13, col);
    c.beginPath(); c.arc(px, py, 7.5, 0.4, 4.6);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; c.stroke();
  });
  // Wrapped sweets pile and paper bags.
  const rand2 = rng(55);
  for (let i = 0; i < 14; i++) {
    circ(c, 520 + rand2() * 44, 318 + rand2() * 10, 6, popCols[i % 5]);
  }
  poly(c, [[540, 330], [545, 304], [565, 304], [570, 330]], '#d9c9a3');

  // The vendor behind the sweet stall (difference: her hat).
  circ(c, 398, 282, 17, '#e8b48f');
  poly(c, [[372, 330], [378, 300], [418, 300], [424, 330]], '#7a3b4f');
  fillRr(c, 388, 302, 20, 28, 4, '#f2e3c6'); // apron
  ellipse(c, 398, 268, 26, 7, alt ? '#31517d' : '#e8b34b');
  fillRr(c, 382, 244, 32, 26, 8, alt ? '#31517d' : '#e8b34b');
  circ(c, 392, 282, 2.4, '#33241a'); circ(c, 404, 282, 2.4, '#33241a');
  c.beginPath(); c.arc(398, 288, 6, 0.3, Math.PI - 0.3);
  c.strokeStyle = '#a85b3f'; c.lineWidth = 2.2; c.stroke();
  line(c, 380, 308, 356, 324, '#e8b48f', 8);
  line(c, 416, 308, 440, 320, '#e8b48f', 8);
  // The pink candy jar, in front of everything on the sweet counter.
  jar(c, 452, 330, 38, 64, '#e87aa1', '#8a5a2b', alt ? 0.26 : 0.84);
  // A shopper with a basket on the left.
  circ(c, 96, 268, 15, '#c98d64');
  poly(c, [[76, 330], [82, 286], [110, 286], [116, 330]], '#31517d');
  ellipse(c, 96, 256, 20, 6, '#2e5e4e');
  fillRr(c, 82, 238, 28, 20, 7, '#2e5e4e');
  line(c, 110, 296, 134, 314, '#c98d64', 7);
  poly(c, [[124, 314], [156, 314], [150, 340], [130, 340]], '#a8703a');
  circ(c, 134, 312, 8, '#f08c2e'); circ(c, 148, 312, 8, '#c94f4f');

  // Balloon bunch at the right stall (difference: one balloon gone).
  const balloons = alt
    ? [[528, 128, '#ffd166'], [562, 138, '#7ad3a8']]
    : [[528, 128, '#ffd166'], [548, 96, '#e4572e'], [562, 138, '#7ad3a8']];
  for (const [bx, by, col] of balloons) {
    line(c, bx, by + 26, 548, 210, 'rgba(240,230,210,0.7)', 1.8);
    ellipse(c, bx, by, 21, 26, col);
    ellipse(c, bx - 7, by - 9, 6, 9, 'rgba(255,255,255,0.5)', -0.4);
    poly(c, [[bx - 4, by + 25], [bx + 4, by + 25], [bx, by + 32]], col);
  }
  // Cats by the crates (difference: a second cat).
  cat(c, 452, 448, 62, '#e8e2d4', '#c94f4f', { eyesOpen: false, tailUp: false });
  if (alt) cat(c, 520, 448, 58, '#3c3f4a', '#ffd166', { tailUp: true });
  else {
    fillRr(c, 492, 416, 56, 32, 4, '#6b4a2f');
    line(c, 492, 416, 548, 448, '#553a22', 4);
    line(c, 548, 416, 492, 448, '#553a22', 4);
  }
  // Chalkboard menu and a potted herb by the left stall.
  fillRr(c, 24, 396, 62, 56, 4, '#2e3a3a');
  fillRr(c, 20, 392, 70, 8, 3, '#8a5a2b');
  text(c, 'SWEETS', 55, 410, 13, '#f2e3c6');
  line(c, 34, 424, 76, 424, 'rgba(242,227,198,0.7)', 2.4);
  line(c, 34, 436, 66, 436, 'rgba(242,227,198,0.7)', 2.4);
  plant(c, 150, 452, 56, '#a85b3f', '#4e8a5a');
  // Warm pools under the stalls.
  glow(c, 150, 352, 130, 'rgba(255,170,90,0.14)');
  glow(c, 450, 352, 130, 'rgba(255,170,90,0.14)');
}

// ---------- Scene 3: Platform Seven at Dawn ----------

function pigeon(c, x, y, s, body = '#8a93a6') {
  ellipse(c, x, y, s * 0.55, s * 0.4, body, -0.25);
  circ(c, x + s * 0.48, y - s * 0.34, s * 0.3, body);
  poly(c, [[x + s * 0.72, y - s * 0.36], [x + s * 0.95, y - s * 0.28],
           [x + s * 0.7, y - s * 0.2]], '#e8a34b');
  circ(c, x + s * 0.52, y - s * 0.4, s * 0.07, '#20242a');
  poly(c, [[x - s * 0.45, y - s * 0.1], [x - s * 0.95, y + s * 0.18],
           [x - s * 0.4, y + s * 0.28]], '#6e7688');
  ellipse(c, x - s * 0.05, y - s * 0.08, s * 0.34, s * 0.2, '#788196', -0.3);
  line(c, x - s * 0.1, y + s * 0.38, x - s * 0.1, y + s * 0.58, '#c96f4f', 2.4);
  line(c, x + s * 0.16, y + s * 0.38, x + s * 0.16, y + s * 0.58, '#c96f4f', 2.4);
}
function suitcase(c, x, y, w, h, color, strap) {
  fillRr(c, x, y, w, h, 8, color);
  rect(c, x + w * 0.22, y, 8, h, strap);
  rect(c, x + w * 0.68, y, 8, h, strap);
  c.beginPath(); c.arc(x + w / 2, y - 2, w * 0.18, Math.PI, 0);
  c.strokeStyle = strap; c.lineWidth = 5; c.stroke();
  fillRr(c, x + w * 0.4, y + h * 0.36, w * 0.2, h * 0.26, 3, '#f2e3c6');
}
function carriageWindow(c, x, y, w, h, lit, passenger) {
  fillRr(c, x, y, w, h, 8, lit ? '#ffd98a' : '#9fc6d8');
  fillRr(c, x + 4, y + 4, w - 8, h - 8, 6, lit ? '#ffe9b8' : '#b8d8e8');
  if (passenger) {
    circ(c, x + w / 2, y + h * 0.52, w * 0.2, '#8a5a44');
    poly(c, [[x + w * 0.22, y + h], [x + w * 0.34, y + h * 0.72],
             [x + w * 0.66, y + h * 0.72], [x + w * 0.78, y + h]], '#5b4a8a');
    ellipse(c, x + w / 2, y + h * 0.34, w * 0.3, 5, '#c94f4f');
    fillRr(c, x + w * 0.32, y + h * 0.18, w * 0.36, h * 0.2, 6, '#c94f4f');
  }
  line(c, x + 8, y + h - 8, x + w - 14, y + 8, 'rgba(255,255,255,0.4)', 5);
}

function drawPlatform(c, alt) {
  grad(c, 0, 0, PANEL_W, 300, [[0, '#7fb2d9'], [0.6, '#c9d9e8'], [1, '#f2d8ae']]);
  glow(c, 90, 268, 150, 'rgba(255,190,110,0.5)');
  circ(c, 90, 268, 30, '#ffd98a');
  // Distant hills, signal gantry and telegraph poles.
  poly(c, [[0, 300], [0, 252], [120, 222], [260, 252], [400, 230], [600, 258], [600, 300]],
    '#8aa8a0');
  for (const px of [470, 548]) {
    line(c, px, 300, px, 190, '#4a4238', 5);
    line(c, px - 22, 204, px + 22, 204, '#4a4238', 4);
  }
  c.beginPath(); c.moveTo(448, 204); c.quadraticCurveTo(509, 226, 570, 204);
  c.strokeStyle = 'rgba(40,36,32,0.7)'; c.lineWidth = 1.8; c.stroke();
  // Clouds.
  for (const [cx, cy, s] of [[180, 56, 1], [420, 40, 0.8], [540, 78, 0.65]]) {
    ellipse(c, cx, cy, 44 * s, 15 * s, 'rgba(255,250,240,0.92)');
    ellipse(c, cx - 26 * s, cy + 5 * s, 30 * s, 12 * s, 'rgba(255,250,240,0.92)');
    ellipse(c, cx + 28 * s, cy + 5 * s, 32 * s, 12 * s, 'rgba(255,250,240,0.92)');
  }
  // Birds on the wire.
  for (const bx of [486, 502, 520]) {
    circ(c, bx, 212, 4, '#333a44');
    line(c, bx, 216, bx - 5, 222, '#333a44', 2);
  }

  // Station building edge with the clock (difference: its time).
  fillRr(c, 492, 118, 108, 182, 6, '#a86a4a');
  poly(c, [[484, 122], [546, 82], [608, 122]], '#5d4230');
  clockFace(c, 528, 92, 26, alt ? 3.4 : 6.0, alt ? 5.2 : 0.15, '#4a3423', '#fdf6e3');
  fillRr(c, 512, 160, 34, 52, 14, '#31457e');
  line(c, 529, 160, 529, 212, '#22395c', 4);
  fillRr(c, 556, 168, 30, 40, 4, '#ffd98a');
  // Timetable board (difference: a missing line).
  fillRr(c, 500, 222, 56, 62, 4, '#2e3a4a');
  fillRr(c, 505, 227, 46, 52, 3, '#f2e3c6');
  text(c, 'TRAINS', 528, 236, 10, '#2e3a4a');
  const rows = alt ? 3 : 4;
  for (let i = 0; i < rows; i++) {
    line(c, 511, 248 + i * 9, 545, 248 + i * 9, '#7a8a9a', 2.6);
  }

  // Hanging platform sign (difference: arrow direction).
  line(c, 252, 84, 252, 100, '#333a44', 4);
  line(c, 348, 84, 348, 100, '#333a44', 4);
  fillRr(c, 226, 100, 148, 34, 6, '#20404f');
  text(c, 'PLATFORM 7', 282, 117, 17, '#f2e3c6');
  const ax = 348;
  const dir = alt ? -1 : 1;
  line(c, ax - dir * 8, 117, ax + dir * 8, 117, '#ffd166', 4);
  poly(c, [[ax + dir * 14, 117], [ax + dir * 4, 110], [ax + dir * 4, 124]], '#ffd166');

  // Platform lamp (difference: lit vs out).
  line(c, 64, 300, 64, 196, '#2e3a4a', 6);
  poly(c, [[44, 196], [84, 196], [74, 178], [54, 178]], '#2e3a4a');
  if (!alt) glow(c, 64, 210, 52, 'rgba(255,205,110,0.5)');
  circ(c, 64, 210, 11, alt ? '#7a8494' : '#ffe3a3');

  // The train: locomotive left, carriage right.
  // Smoke (difference: rings vs one cloud).
  if (alt) {
    for (const [sx, sy, r] of [[112, 92, 22], [138, 74, 28], [170, 62, 24], [128, 58, 18]]) {
      circ(c, sx, sy, r, 'rgba(240,242,246,0.92)');
    }
  } else {
    for (const [sx, sy, r] of [[128, 96, 13], [122, 72, 17], [128, 46, 21]]) {
      ring(c, sx, sy, r, 'rgba(240,242,246,0.95)', 7);
    }
  }
  // Locomotive body.
  fillRr(c, 84, 216, 196, 74, 12, '#2e5e4e');
  rect(c, 84, 262, 196, 10, '#c9973f');
  fillRr(c, 104, 150, 26, 72, 6, '#2e3a4a');       // chimney
  poly(c, [[98, 152], [136, 152], [128, 136], [106, 136]], '#2e3a4a');
  circ(c, 176, 206, 22, '#c9973f');                 // dome
  rect(c, 154, 206, 44, 16, '#2e5e4e');
  fillRr(c, 226, 158, 62, 132, 8, '#27503f');       // cab
  fillRr(c, 218, 146, 78, 16, 6, '#2e3a4a');
  fillRr(c, 238, 172, 38, 42, 6, '#ffd98a');
  circ(c, 257, 192, 10, '#c98d64');                 // driver
  ellipse(c, 257, 182, 13, 5, '#2e3a4a');
  poly(c, [[84, 290], [52, 330], [84, 330]], '#8a4a3a'); // cowcatcher
  circ(c, 92, 238, 10, '#ffe3a3');                  // headlamp
  glow(c, 92, 238, 40, 'rgba(255,220,150,0.45)');
  text(c, '7', 196, 244, 26, '#f2e3c6');
  // Wheels (difference: the big wheel's colour).
  const wheelCol = alt ? '#b23a3a' : '#2e3a4a';
  circ(c, 150, 322, 34, wheelCol);
  ring(c, 150, 322, 34, '#1d242e', 5);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    line(c, 150, 322, 150 + Math.cos(a) * 30, 322 + Math.sin(a) * 30, '#f2e3c6', 4);
  }
  circ(c, 150, 322, 8, '#c9973f');
  for (const wx of [96, 232, 268]) {
    circ(c, wx, 334, 20, '#2e3a4a');
    ring(c, wx, 334, 20, '#1d242e', 4);
    circ(c, wx, 334, 6, '#c9973f');
  }
  line(c, 150, 322, 268, 334, '#8a8f9a', 6);        // coupling rod

  // Carriage with windows (difference: the passenger).
  fillRr(c, 296, 168, 196, 122, 10, '#7a3b4f');
  fillRr(c, 288, 152, 212, 20, 9, '#4a3423');
  rect(c, 296, 262, 196, 10, '#c9973f');
  carriageWindow(c, 312, 186, 44, 54, true, false);
  carriageWindow(c, 370, 186, 44, 54, true, !alt);
  carriageWindow(c, 428, 186, 44, 54, false, false);
  text(c, 'DAWN LINE', 394, 254, 13, '#f2e3c6');
  for (const wx of [330, 458]) {
    circ(c, wx, 334, 20, '#2e3a4a');
    ring(c, wx, 334, 20, '#1d242e', 4);
    circ(c, wx, 334, 6, '#c9973f');
  }
  // Tracks and platform.
  rect(c, 0, 352, PANEL_W, 12, '#5a5148');
  for (let x = 6; x < PANEL_W; x += 34) rect(c, x, 350, 20, 16, '#6b4a2f');
  line(c, 0, 354, PANEL_W, 354, '#b9c2cc', 4);
  grad(c, 0, 364, PANEL_W, 106, [[0, '#9a8a76'], [1, '#7a6a56']]);
  line(c, 0, 378, PANEL_W, 378, '#f2e3c6', 5);
  const rand = rng(17);
  for (let i = 0; i < 40; i++) {
    ellipse(c, rand() * PANEL_W, 392 + rand() * 70, 14 + rand() * 14, 4 + rand() * 3,
      'rgba(60,48,36,0.18)');
  }
  // Bench, luggage (difference: suitcase colour), porter.
  fillRr(c, 352, 404, 118, 10, 4, '#6b4a2f');
  fillRr(c, 352, 382, 118, 8, 4, '#7a5636');
  rect(c, 360, 414, 9, 30, '#4a3423');
  rect(c, 452, 414, 9, 30, '#4a3423');
  suitcase(c, 168, 404, 58, 42, alt ? '#3f7d4e' : '#a83e3e', '#5d4230');
  suitcase(c, 238, 416, 46, 32, '#31517d', '#22395c');
  fillRr(c, 120, 424, 40, 26, 8, '#c9973f');        // hatbox
  line(c, 120, 437, 160, 437, '#a87c3a', 4);
  // Porter with a trolley.
  circ(c, 516, 372, 14, '#8a5a44');
  ellipse(c, 516, 360, 17, 5, '#20404f');
  fillRr(c, 504, 340, 24, 20, 6, '#20404f');
  poly(c, [[500, 440], [504, 388], [528, 388], [532, 440]], '#20404f');
  line(c, 504, 396, 478, 420, '#8a5a44', 8);
  line(c, 478, 420, 452, 444, '#8a8f9a', 5);
  suitcase(c, 420, 404, 44, 32, '#8a5a2b', '#5d4230');
  // Pigeons (difference: one of the flock).
  pigeon(c, 92, 420, 30);
  pigeon(c, 128, 440, 26, '#7a8296');
  if (!alt) pigeon(c, 470, 356 - 0, 28);
  pigeon(c, 512, 452, 24, '#98a0b2');
  // Crumbs and a newspaper on the bench.
  for (const [cx, cy] of [[452, 372], [462, 378], [444, 380]]) circ(c, cx, cy, 3, '#d9c9a3');
  poly(c, [[386, 404], [392, 388], [420, 390], [416, 404]], '#f2e3c6');
  line(c, 394, 396, 414, 397, '#9aa4ae', 2.4);
}

// ---------- Scene 4: The Keeper's Kitchen ----------

function plate(c, x, y, r, rim) {
  circ(c, x, y, r, '#f2e9d8');
  ring(c, x, y, r - 2, rim, 3);
  ring(c, x, y, r * 0.55, 'rgba(160,140,110,0.5)', 2);
}
function teapot(c, x, y, s, body) {
  ellipse(c, x, y, s * 0.52, s * 0.42, body);
  poly(c, [[x + s * 0.42, y - s * 0.1], [x + s * 0.78, y - s * 0.34],
           [x + s * 0.8, y - s * 0.14], [x + s * 0.46, y + s * 0.12]], body);
  c.beginPath(); c.arc(x - s * 0.52, y - s * 0.05, s * 0.24, 1.2, 5.1);
  c.strokeStyle = body; c.lineWidth = s * 0.11; c.stroke();
  ellipse(c, x, y - s * 0.42, s * 0.3, s * 0.1, body);
  circ(c, x, y - s * 0.52, s * 0.09, '#33241a');
  ellipse(c, x - s * 0.16, y - s * 0.14, s * 0.16, s * 0.24, 'rgba(255,255,255,0.35)', 0.4);
}

function drawKeeper(c, alt) {
  grad(c, 0, 0, PANEL_W, 360, [[0, '#e8dcc4'], [1, '#dcc7a4']]);
  // Wallpaper sprigs.
  const rand = rng(23);
  for (let i = 0; i < 70; i++) {
    const wx = rand() * PANEL_W, wy = rand() * 350;
    circ(c, wx, wy, 2.2, 'rgba(168,120,90,0.35)');
    circ(c, wx + 6, wy + 4, 1.6, 'rgba(120,150,110,0.4)');
  }
  floorBoards(c, 360, PANEL_H - 360, ['#8a6238', '#7a5636', '#946c40']);

  // Window: storm sea and the lighthouse (difference: beam direction).
  fillRr(c, 40, 36, 220, 196, 10, '#6b4a2f');
  c.save(); rr(c, 50, 46, 200, 176, 6); c.clip();
  grad(c, 50, 46, 200, 176, [[0, '#1c2a4a'], [0.62, '#2c4468'], [1, '#3a5a72']]);
  starfield(c, 54, 50, 192, 90, 777, 22);
  // Rain streaks.
  const rain = rng(41);
  for (let i = 0; i < 34; i++) {
    const rx = 54 + rain() * 192, ry = 50 + rain() * 160;
    line(c, rx, ry, rx - 5, ry + 13, 'rgba(190,215,235,0.5)', 1.8);
  }
  // Sea with whitecaps.
  rect(c, 50, 168, 200, 54, '#24455e');
  for (let i = 0; i < 9; i++) {
    const wy = 176 + i * 5.4;
    c.beginPath();
    for (let wx = 50; wx <= 250; wx += 10) {
      const yy = wy + Math.sin(wx * 0.14 + i * 1.7) * 2.2;
      if (wx === 50) c.moveTo(wx, yy); else c.lineTo(wx, yy);
    }
    c.strokeStyle = 'rgba(220,238,248,0.55)'; c.lineWidth = 1.8; c.stroke();
  }
  // Lighthouse on its rock, beam swinging with the difference.
  poly(c, [[196, 222], [206, 178], [238, 178], [250, 222]], '#3a3f4a');
  poly(c, [[210, 180], [214, 116], [230, 116], [234, 180]], '#f2e9d8');
  poly(c, [[212, 158], [232, 158], [231, 140], [213, 140]], '#c94f4f');
  poly(c, [[214, 124], [230, 124], [230, 116], [214, 116]], '#c94f4f');
  fillRr(c, 212, 100, 20, 17, 3, '#ffe3a3');
  poly(c, [[208, 102], [222, 88], [236, 102]], '#2e3a4a');
  glow(c, 222, 108, 30, 'rgba(255,227,163,0.65)');
  c.fillStyle = 'rgba(255,227,163,0.3)';
  c.beginPath();
  if (alt) { // beam swung down-left across the water
    c.moveTo(222, 108); c.lineTo(58, 196); c.lineTo(74, 222);
  } else {   // beam level, out to sea
    c.moveTo(222, 108); c.lineTo(52, 78); c.lineTo(52, 122);
  }
  c.closePath(); c.fill();
  c.restore();
  line(c, 150, 46, 150, 222, '#6b4a2f', 8);
  line(c, 50, 134, 250, 134, '#6b4a2f', 8);
  fillRr(c, 34, 228, 232, 12, 4, '#7a5636');
  // Curtains.
  poly(c, [[40, 36], [78, 36], [66, 150], [44, 196]], '#b5533c');
  poly(c, [[260, 36], [222, 36], [234, 150], [256, 196]], '#b5533c');
  line(c, 36, 32, 264, 32, '#8a5a2b', 6);
  circ(c, 34, 32, 6, '#8a5a2b'); circ(c, 266, 32, 6, '#8a5a2b');
  // Window plant (difference: it flowers).
  plant(c, 66, 372 - 42, 58, '#a85b3f', '#4e8a5a', alt ? '#e87aa1' : null);

  // Hanging herbs and garlic (difference: herbs dried brown).
  line(c, 292, 0, 292, 44, '#6b4a2f', 3);
  line(c, 330, 0, 330, 38, '#6b4a2f', 3);
  line(c, 368, 0, 368, 48, '#6b4a2f', 3);
  const herbCol = alt ? '#a87c44' : '#5d9e6a';
  for (const hx of [292, 330, 368]) {
    for (let i = -2; i <= 2; i++) {
      line(c, hx, 44, hx + i * 9, 96 + Math.abs(i) * -6, herbCol, 4);
      ellipse(c, hx + i * 9, 98 - Math.abs(i) * 6, 6, 11, herbCol, i * 0.3);
    }
    rect(c, hx - 7, 40, 14, 8, '#c94f4f');
  }
  for (let i = 0; i < 4; i++) {
    ellipse(c, 404, 52 + i * 20, 10, 13, '#f2e9d8');
    line(c, 404, 40 + i * 20, 404, 52 + i * 20, '#c9b48c', 2.4);
  }

  // Shelf of plates and jars (difference: a plate).
  rect(c, 28, 262, 150, 10, '#7a5636');
  line(c, 44, 272, 44, 290, '#6b4a2f', 6);
  line(c, 162, 272, 162, 290, '#6b4a2f', 6);
  plate(c, 56, 238, 23, '#31517d');
  if (!alt) plate(c, 92, 240, 21, '#c94f4f');
  else {
    line(c, 92, 220, 92, 262, 'rgba(120,90,60,0.45)', 3);
    circ(c, 92, 218, 4, '#8a5a2b');
  }
  plate(c, 126, 238, 23, '#2e7d6b');
  jar(c, 162, 262, 26, 42, '#d9a441', '#8a5a2b', 0.7);
  // Mugs on hooks under the shelf.
  for (const [mx, col] of [[52, '#c94f4f'], [92, '#31517d'], [132, '#2e7d6b']]) {
    fillRr(c, mx - 12, 282, 24, 20, 4, col);
    c.beginPath(); c.arc(mx + 15, 292, 7, -1.2, 1.2);
    c.strokeStyle = col; c.lineWidth = 4.4; c.stroke();
  }

  // Framed photo (difference: the boat in it).
  fillRr(c, 496, 108, 72, 84, 4, '#6b4a2f');
  fillRr(c, 503, 115, 58, 70, 3, '#b8d8e8');
  circ(c, 546, 130, 8, '#ffd98a');
  rect(c, 503, 158, 58, 27, '#3a6a8a');
  if (!alt) {
    poly(c, [[516, 162], [548, 162], [542, 172], [522, 172]], '#8a4a3a');
    line(c, 532, 162, 532, 134, '#5d4230', 3);
    poly(c, [[532, 136], [532, 158], [546, 158]], '#f2e9d8');
    poly(c, [[530, 140], [530, 158], [519, 158]], '#e8dcc4');
  }
  // Small clock and a tide chart.
  clockFace(c, 452, 92, 27, 5.6, 2.4, '#6b4a2f');
  fillRr(c, 424, 140, 56, 70, 4, '#f2e9d8');
  text(c, 'TIDES', 452, 152, 11, '#31517d');
  c.beginPath();
  for (let i = 0; i <= 20; i++) {
    const tx = 430 + i * 2.2, ty = 178 + Math.sin(i * 0.55) * 12;
    if (i === 0) c.moveTo(tx, ty); else c.lineTo(tx, ty);
  }
  c.strokeStyle = '#3a6a8a'; c.lineWidth = 2.6; c.stroke();
  line(c, 430, 196, 474, 196, '#9aa4ae', 2);

  // The range stove with kettle (difference: its steam).
  fillRr(c, 404, 286, 128, 96, 8, '#333a44');
  fillRr(c, 404, 276, 128, 16, 6, '#454f5c');
  circ(c, 436, 284, 13, '#20242a');
  circ(c, 500, 284, 13, '#20242a');
  fillRr(c, 420, 306, 62, 52, 6, '#20242a');
  glow(c, 451, 332, 34, 'rgba(255,140,60,0.55)');
  poly(c, [[430, 348], [442, 318], [452, 340], [462, 314], [472, 348]], '#f08c2e');
  poly(c, [[440, 348], [450, 328], [460, 348]], '#ffd166');
  line(c, 420, 300, 482, 300, '#8a8f9a', 5);
  rect(c, 492, 306, 28, 10, '#454f5c');
  rect(c, 492, 326, 28, 10, '#454f5c');
  // Kettle on the right ring.
  ellipse(c, 452 + 48, 262, 27, 21, '#8a93a6');
  poly(c, [[522, 256], [544, 240], [548, 252], [528, 268]], '#8a93a6');
  c.beginPath(); c.arc(500, 252, 17, Math.PI * 1.05, Math.PI * 1.95);
  c.strokeStyle = '#5a6272'; c.lineWidth = 5; c.stroke();
  circ(c, 500, 240, 5, '#33241a');
  if (alt) steam(c, 544, 234, 0.95);
  // Saucepan on the left ring.
  fillRr(c, 414, 252, 44, 24, 5, '#b5533c');
  line(c, 458, 258, 484, 250, '#8a5a2b', 6);
  ellipse(c, 436, 252, 22, 5, '#d97a5c');

  // Table with tea things and bread (difference: a slice moved).
  fillRr(c, 150, 384, 232, 14, 5, '#7a5636');
  rect(c, 164, 398, 12, 56, '#6b4a2f');
  rect(c, 356, 398, 12, 56, '#6b4a2f');
  // Checked cloth.
  fillRr(c, 168, 366, 196, 20, 4, '#f2e9d8');
  for (let i = 0; i < 8; i++) rect(c, 176 + i * 24, 366, 12, 20, 'rgba(201,79,79,0.55)');
  teapot(c, 322, 348, 52, '#31517d');
  steam(c, 352, 318, 0.7);
  for (const [cx, col] of [[252, '#c94f4f'], [286, '#2e7d6b']]) {
    fillRr(c, cx - 13, 352, 26, 20, 4, col);
    ellipse(c, cx, 376, 18, 4.4, '#e8dcc4');
  }
  // Bread board and loaf.
  fillRr(c, 178, 366, 76, 10, 5, '#a8703a');
  ellipse(c, 206, 356, 30, 17, '#d9a441');
  for (const dx of [-14, 0, 14]) {
    line(c, 206 + dx - 5, 346, 206 + dx + 5, 354, '#b57e2e', 3);
  }
  const sliceX = alt ? 262 : 238;
  fillRr(c, sliceX - 11, 344, 22, 28, 9, '#e8c078');
  fillRr(c, sliceX - 8, 348, 16, 20, 7, '#f2d8a0');
  // Jam jar and butter dish.
  jar(c, 356, 366, 24, 34, '#a83e5e', '#c94f4f', 0.8);
  fillRr(c, 196, 330, 34, 12, 4, '#f2d8a0');
  ellipse(c, 213, 344, 24, 5, '#e8dcc4');
  // Chair backs.
  fillRr(c, 128, 356, 12, 96, 5, '#6b4a2f');
  fillRr(c, 392, 356, 12, 96, 5, '#6b4a2f');
  line(c, 128, 380, 140, 380, '#6b4a2f', 8);
  line(c, 392, 380, 404, 380, '#6b4a2f', 8);

  // Rug (difference: its stripe) and the cat (difference: its eyes).
  ellipse(c, 330, 440, 190, 28, '#8a4a5e');
  ellipse(c, 330, 440, 160, 21, alt ? '#31517d' : '#c9973f');
  ellipse(c, 330, 440, 128, 15, '#8a4a5e');
  cat(c, 520, 448, 78, '#e8a34b', '#31517d',
    { eyesOpen: alt, tailUp: false });
  // Log basket and boots by the stove.
  poly(c, [[404, 428], [452, 428], [444, 458], [412, 458]], '#8a6238');
  for (const [lx, ly] of [[418, 424], [434, 420], [446, 426]]) {
    circ(c, lx, ly, 9, '#a8703a'); circ(c, lx, ly, 5, '#d9b078');
  }
  fillRr(c, 540, 416, 20, 36, 5, '#333a44');
  fillRr(c, 540, 444, 32, 12, 5, '#333a44');
  fillRr(c, 566, 416, 20, 36, 5, '#454f5c');
  fillRr(c, 566, 444, 32, 12, 5, '#454f5c');
  // Oil lamp on the table's far end, warm against the storm.
  glow(c, 176, 330, 54, 'rgba(255,205,110,0.4)');
  poly(c, [[164, 352], [188, 352], [182, 318], [170, 318]], 'rgba(255,227,163,0.85)');
  ellipse(c, 176, 336, 6, 12, '#ff9a3c');
  fillRr(c, 162, 352, 28, 10, 4, '#8a5a2b');
}

const PAINTERS = {
  gearloft: drawGearloft,
  'lantern-row': drawLanternRow,
  platform: drawPlatform,
  keeper: drawKeeper,
};

// Draw one panel of a scene at (ox, oy). The panel is clipped to its
// rounded frame and given a soft inner shadow so it reads as a picture.
export function drawScenePanel(c, sceneId, alt, ox, oy) {
  c.save();
  c.translate(ox, oy);
  rr(c, 0, 0, PANEL_W, PANEL_H, 14);
  c.clip();
  (PAINTERS[sceneId] || drawGearloft)(c, alt);
  const shade = c.createLinearGradient(0, 0, 0, PANEL_H);
  shade.addColorStop(0, 'rgba(255,255,255,0.07)');
  shade.addColorStop(0.12, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.14)');
  c.fillStyle = shade;
  c.fillRect(0, 0, PANEL_W, PANEL_H);
  c.restore();
  rr(c, ox, oy, PANEL_W, PANEL_H, 14);
  c.strokeStyle = 'rgba(20,14,28,0.85)';
  c.lineWidth = 3;
  c.stroke();
}
