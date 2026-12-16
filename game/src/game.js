// Browser shell for The Clockmaker's Second Look: canvas rendering,
// HUD, screens, input, particles and sound triggers. All rules live
// in logic.js; all pictures live in scenes.js. This file only shows
// the state and turns clicks and keys into guesses.

import { SCENES, DIFFICULTIES, PANEL_W, PANEL_H } from './data.js';
import {
  createCampaign, startLevel, guess, useHint, useBlink, blinkActive,
  tick, remaining, togglePause, setDifficulty, formatClock,
  serializeProgress, restoreProgress, campaignRank,
} from './logic.js';
import { drawScenePanel } from './scenes.js';
import { sfx, setMuted, isMuted, unlockAudio } from './audio.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const PANEL_X = [24, 656];
const PANEL_Y = 118;

const INK = '#f4ead8';
const MUTED = '#b8aec4';
const GOLD = '#e8b34b';
const PANEL_BG = 'rgba(28,22,44,0.88)';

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
function circ(c, x, y, r, color) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill();
}
function text(c, str, x, y, size, color, align = 'center', weight = '700',
  family = 'Georgia, "Times New Roman", serif') {
  c.fillStyle = color;
  c.font = weight + ' ' + size + 'px ' + family;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
function starShape(c, x, y, r, color) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fillStyle = color; c.fill();
}
function heart(c, x, y, s, color) {
  c.beginPath();
  c.moveTo(x, y + s * 0.85);
  c.bezierCurveTo(x - s * 1.25, y, x - s * 0.72, y - s * 0.95, x, y - s * 0.3);
  c.bezierCurveTo(x + s * 0.72, y - s * 0.95, x + s * 1.25, y, x, y + s * 0.85);
  c.fillStyle = color; c.fill();
}
function seededStars(c, n, seed) {
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    circ(c, rand() * VIEW_W, rand() * VIEW_H, 0.7 + rand() * 1.5,
      'rgba(244,234,216,' + (0.25 + rand() * 0.55).toFixed(2) + ')');
  }
}

export function createGame(canvas, opts = {}) {
  const c = canvas.getContext('2d');
  const campaign = createCampaign('normal');
  const shot = opts.shot || null;
  let buttons = [];
  let particles = [];
  let floaters = [];
  let animTime = 0;
  let lastTs = null;
  let lastWholeSecond = -1;
  let cursor = { panel: 0, x: 300, y: 235, visible: false };
  let hover = null;
  let lostPeek = false; // lost screen: card hidden, misses on show
  let lensOn = false; // 2.2x magnifier following pointer or crosshair
  let lensPos = null; // {panel, x, y} in panel coordinates
  let shakeUntil = 0; // animTime the wrong-click shake ends
  let shockwaves = []; // expanding rings on a find, both panels
  const panelCache = new Map(); // scene+alt -> offscreen panel canvas
  const SAVE_KEY = 'clockmakers-second-look-v1';
  // Stars, best scores, difficulty and mute survive a reload.
  // Screenshot presets never read or write the save, so the hand-in
  // pictures stay deterministic on any machine.
  function saveProgress() {
    if (shot) return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({
        ...serializeProgress(campaign), muted: isMuted(),
      }));
    } catch { /* private mode: the game simply forgets */ }
  }
  function loadProgress() {
    if (shot) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
      if (saved) {
        restoreProgress(campaign, saved);
        if (saved.muted) setMuted(true);
      }
    } catch { /* a corrupt save must never block the title screen */ }
  }
  loadProgress();
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
  const liveRegion = typeof document !== 'undefined'
    ? document.getElementById('live') : null;
  let lastAnnounced = '';

  // ----- deterministic screenshot presets (?shot=...) -----
  function applyShot() {
    if (!shot) return;
    animTime = 1.35;
    if (shot === 'title') {
      campaign.stars = [3, 2, 0, 0];
      campaign.bestScore = [2840, 1960, 0, 0];
      campaign.totalScore = 4800;
      campaign.unlocked = 3;
      return;
    }
    const plan = {
      play: { level: 0, found: ['moon', 'lamp', 'gear', 'cat'], score: 1150,
        streak: 3, secondsLeft: 128, hearts: 4, hintsLeft: 2,
        blinksLeft: 2, lens: { panel: 0, x: 206, y: 318 } },
      hint: { level: 1, found: ['lantern', 'sign', 'balloon'], score: 900,
        streak: 2, secondsLeft: 164, hearts: 5, hintsLeft: 2, hint: true },
      won: { level: 3, found: 'all', score: 0, streak: 8,
        secondsLeft: 96, hearts: 5, hintsLeft: 3 },
      platform: { level: 2, found: ['smoke', 'wheel', 'case'], score: 800,
        streak: 2, secondsLeft: 142, hearts: 5, hintsLeft: 3 },
    }[shot];
    if (!plan) return;
    startLevel(campaign, plan.level);
    const lv = campaign.level;
    const scene = SCENES[plan.level];
    const ids = plan.found === 'all' ? scene.diffs.map((d) => d.id) : plan.found;
    ids.forEach((id, i) => {
      lv.found.add(id);
      lv.foundAt[id] = i * 0.4;
    });
    lv.score = plan.score;
    lv.streak = plan.streak;
    lv.bestStreak = plan.streak;
    lv.secondsLeft = plan.secondsLeft;
    lv.elapsed = lv.secondsTotal - plan.secondsLeft;
    lv.hearts = plan.hearts;
    lv.hintsLeft = plan.hintsLeft;
    lv.hintsUsed = campaign.difficulty.hints - plan.hintsLeft;
    if (plan.blinksLeft !== undefined) {
      lv.blinksLeft = plan.blinksLeft;
      lv.blinksUsed = campaign.difficulty.blinks - plan.blinksLeft;
    }
    if (plan.lens) { lensOn = true; lensPos = plan.lens; }
    if (plan.hint) {
      const target = scene.diffs.find((d) => d.id === 'awning');
      lv.hintId = target.id;
      lv.hintUntil = lv.elapsed + 99;
      campaign.message = 'Hint: look for where something changed colour.';
      campaign.messageKind = 'info';
    } else if (shot === 'play') {
      campaign.message = 'Cat\'s collar changed  +350';
      campaign.messageKind = 'good';
    }
    if (shot === 'won') {
      // Re-run the last find through the real rules so the win screen
      // shows genuine stars and bonuses.
      const last = scene.diffs[scene.diffs.length - 1];
      lv.found.delete(last.id);
      lv.score = 2450;
      campaign.bestScore = [2840, 2610, 2130, 0];
      guess(campaign, last.x, last.y, 0);
      campaign.stars = [3, 3, 2, campaign.stars[3]];
    }
  }

  // ----- effects -----
  function burst(x, y, color) {
    if (reduceMotion) return;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 150;
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
        life: 0, ttl: 0.55 + Math.random() * 0.5,
        r: 2 + Math.random() * 3.4, color,
      });
    }
  }
  function onGuessResult(res, panel, gx = 300, gy = 235) {
    if (res.result === 'found') {
      sfx.found(campaign.level.streak);
      if (res.swift) sfx.swift();
      for (const p of [0, 1]) {
        burst(PANEL_X[p] + res.diff.x, PANEL_Y + res.diff.y, GOLD);
        if (!reduceMotion) {
          shockwaves.push({
            x: PANEL_X[p] + res.diff.x, y: PANEL_Y + res.diff.y,
            r0: res.diff.r * 0.82 + 6, life: 0,
          });
        }
      }
      floaters.push({
        x: PANEL_X[panel] + res.diff.x, y: PANEL_Y + res.diff.y - 34,
        str: '+' + res.points, life: 0, color: GOLD,
      });
      if (res.swift) {
        floaters.push({
          x: PANEL_X[panel] + res.diff.x, y: PANEL_Y + res.diff.y - 64,
          str: 'SWIFT +' + res.swift, life: 0, color: '#7ad3f0',
        });
      }
      if (campaign.screen === 'won' || campaign.screen === 'campaign') {
        sfx.win();
        saveProgress();
      }
    } else if (res.result === 'wrong') {
      if (res.warm) sfx.warm(); else sfx.wrong();
      if (!reduceMotion) shakeUntil = animTime + 0.28;
      floaters.push({
        x: PANEL_X[panel] + gx, y: PANEL_Y + gy - 30,
        str: '−5s', life: 0, color: '#ff7a59',
      });
      if (campaign.screen === 'lost') sfx.lose();
    } else if (res.result === 'already' || res.result === 'blink') {
      sfx.already();
    }
  }
  function doGuess(x, y, panel) {
    unlockAudio();
    onGuessResult(guess(campaign, x, y, panel), panel, x, y);
  }
  function doBlink() {
    unlockAudio();
    const res = useBlink(campaign);
    if (res.result === 'blink') sfx.blink();
    else if (res.result === 'none') sfx.wrong();
  }
  function toggleLens() {
    lensOn = !lensOn;
    unlockAudio();
    sfx.lens(lensOn);
    if (lensOn && !lensPos) {
      lensPos = { panel: cursor.panel, x: cursor.x, y: cursor.y };
    }
  }
  function doHint() {
    unlockAudio();
    const res = useHint(campaign);
    if (res.result === 'hint') sfx.hint();
    else if (res.result === 'active') sfx.already();
    else if (res.result === 'none') sfx.wrong();
  }
  function beginLevel(index) {
    unlockAudio();
    sfx.click();
    startLevel(campaign, index);
    lostPeek = false;
    particles = []; floaters = []; shockwaves = [];
    lensPos = null;
    cursor = { panel: 0, x: 300, y: 235, visible: false };
  }

  // ----- background -----
  function drawBackground() {
    const g = c.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#171233');
    g.addColorStop(0.55, '#221a44');
    g.addColorStop(1, '#2e1e3e');
    c.fillStyle = g;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    seededStars(c, 90, 20261215);
    const glow = c.createRadialGradient(640, 330, 60, 640, 330, 720);
    glow.addColorStop(0, 'rgba(232,179,75,0.10)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function button(x, y, w, h, label, action, style = {}) {
    const isHover = hover && hover.x >= x && hover.x <= x + w &&
      hover.y >= y && hover.y <= y + h;
    fillRr(c, x, y, w, h, style.r ?? 12,
      style.fill || (isHover ? '#4a3a72' : '#372a5c'));
    rr(c, x, y, w, h, style.r ?? 12);
    c.strokeStyle = style.stroke || 'rgba(232,179,75,0.55)';
    c.lineWidth = 1.8; c.stroke();
    text(c, label, x + w / 2, y + h / 2 + 1, style.size || 19,
      style.color || INK, 'center', '700',
      'Verdana, Geneva, sans-serif');
    buttons.push({ x, y, w, h, action });
  }

  // ----- in-level rendering -----
  function drawHud() {
    const scene = SCENES[campaign.levelIndex];
    const lv = campaign.level;
    fillRr(c, 16, 12, VIEW_W - 32, 94, 16, PANEL_BG);
    rr(c, 16, 12, VIEW_W - 32, 94, 16);
    c.strokeStyle = 'rgba(232,179,75,0.4)'; c.lineWidth = 1.6; c.stroke();

    text(c, 'THE CLOCKMAKER\'S SECOND LOOK', 36, 34, 15, GOLD, 'left', '700',
      'Verdana, Geneva, sans-serif');
    text(c, scene.name, 36, 64, 27, INK, 'left');
    text(c, scene.place + '  ·  Level ' + (campaign.levelIndex + 1) + ' of 4',
      36, 90, 15, MUTED, 'left', '400', 'Verdana, Geneva, sans-serif');

    // The counter: the one number a spot-the-difference player lives by.
    const left = remaining(campaign);
    const pulse = reduceMotion ? 1
      : 1 + Math.sin(animTime * (left === 1 ? 6.4 : 3.2)) *
        (left === 1 ? 0.045 : 0.02);
    // The last difference turns the counter gold and quickens its
    // pulse: the whole HUD leans in for the final find.
    fillRr(c, 508, 22, 264, 74, 16,
      left === 0 ? '#2e7d6b' : left === 1 ? GOLD : '#f4ead8');
    text(c, left + ' LEFT', 640, 52, Math.round(46 * pulse),
      left === 0 ? '#f4ead8' : '#2a1e44', 'center', '800',
      'Verdana, Geneva, sans-serif');
    text(c, left === 1
        ? 'one secret left in this room'
        : lv.found.size + ' of ' + scene.diffs.length + ' differences found',
      640, 84, 15, left === 0 ? '#d8f0e4' : '#6b5a8a', 'center', '700',
      'Verdana, Geneva, sans-serif');

    // Score, streak, timer, hearts on the right.
    text(c, 'SCORE', 812, 32, 13, MUTED, 'left', '700', 'Verdana, Geneva, sans-serif');
    text(c, lv.score.toLocaleString('en-US'), 812, 58, 30, INK, 'left', '800',
      'Verdana, Geneva, sans-serif');
    if (lv.streak >= 2) {
      text(c, 'STREAK ×' + lv.streak, 812, 88, 16, '#ff9a3c', 'left', '800',
        'Verdana, Geneva, sans-serif');
    } else {
      text(c, campaign.difficulty.label + ' · ×' + campaign.difficulty.scoreMul,
        812, 88, 15, MUTED, 'left', '400', 'Verdana, Geneva, sans-serif');
    }
    text(c, 'TIME', 958, 32, 13, MUTED, 'left', '700', 'Verdana, Geneva, sans-serif');
    const urgent = lv.secondsLeft <= 30 && campaign.screen === 'playing';
    text(c, formatClock(lv.secondsLeft), 958, 58, 30,
      urgent && (reduceMotion || Math.sin(animTime * 8) > 0)
        ? '#ff7a59' : INK, 'left', '800',
      'Verdana, Geneva, sans-serif');
    fillRr(c, 958, 80, 118, 9, 4, 'rgba(244,234,216,0.18)');
    const frac = Math.max(0, lv.secondsLeft / lv.secondsTotal);
    fillRr(c, 958, 80, 118 * frac, 9, 4, frac < 0.18 ? '#ff7a59' : GOLD);
    for (let i = 0; i < campaign.difficulty.hearts; i++) {
      heart(c, 1112 + i * 30, 46, 11,
        i < lv.hearts ? '#e4576e' : 'rgba(244,234,216,0.16)');
    }
    text(c, 'hearts', 1132, 82, 13, MUTED, 'center', '400',
      'Verdana, Geneva, sans-serif');
    button(1186, 68, 58, 28, isMuted() ? '✕♪' : '♪', () => {
      setMuted(!isMuted());
      saveProgress();
      if (!isMuted()) sfx.click();
    }, { size: 15, r: 8 });
  }

  function drawMarkers(panel) {
    const scene = SCENES[campaign.levelIndex];
    const lv = campaign.level;
    const ox = PANEL_X[panel];
    scene.diffs.forEach((diff, i) => {
      const x = ox + diff.x, y = PANEL_Y + diff.y;
      if (lv.found.has(diff.id)) {
        const age = Math.min(1, (lv.elapsed - (lv.foundAt[diff.id] ?? 0)) * 3);
        const pop = 1 + Math.sin(age * Math.PI) * 0.35;
        const r = (diff.r * 0.82 + 6) * pop;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(20,14,28,0.75)'; c.lineWidth = 7; c.stroke();
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
        c.strokeStyle = GOLD; c.lineWidth = 4.4; c.stroke();
        c.beginPath(); c.arc(x, y, r - 7, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(244,234,216,0.9)'; c.lineWidth = 1.8; c.stroke();
        const bx = x + r * 0.72, by = y - r * 0.72;
        circ(c, bx, by, 13, '#2e7d6b');
        c.beginPath(); c.arc(bx, by, 13, 0, Math.PI * 2);
        c.strokeStyle = '#f4ead8'; c.lineWidth = 2.4; c.stroke();
        text(c, String(i + 1), bx, by + 1, 15, '#f4ead8', 'center', '800',
          'Verdana, Geneva, sans-serif');
      } else if (campaign.screen === 'lost') {
        // Reveal what was missed, dashed and quiet.
        c.save();
        c.setLineDash([7, 6]);
        c.beginPath(); c.arc(x, y, diff.r * 0.82 + 6, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,122,89,0.95)'; c.lineWidth = 3.4; c.stroke();
        c.restore();
      }
    });
    if (lv.hintId && campaign.screen === 'playing') {
      const diff = scene.diffs.find((d) => d.id === lv.hintId);
      if (diff) {
        const x = ox + diff.x, y = PANEL_Y + diff.y;
        const r = reduceMotion ? 58 : 58 + Math.sin(animTime * 5.4) * 9;
        c.save();
        c.setLineDash([10, 8]);
        c.lineDashOffset = reduceMotion ? 0 : -animTime * 34;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
        c.strokeStyle = '#7ad3f0'; c.lineWidth = 4; c.stroke();
        c.restore();
        circ(c, x + r * 0.72, y - r * 0.72, 14, '#7ad3f0');
        text(c, '?', x + r * 0.72, y - r * 0.72 + 1, 19, '#17304a', 'center',
          '800', 'Verdana, Geneva, sans-serif');
      }
    }
    if (lv.wrongAt && lv.wrongAt.panel === panel &&
        lv.elapsed < lv.wrongAt.until) {
      const x = ox + lv.wrongAt.x, y = PANEL_Y + lv.wrongAt.y;
      const s = 17;
      c.strokeStyle = 'rgba(20,14,28,0.7)'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x - s, y - s); c.lineTo(x + s, y + s);
      c.moveTo(x + s, y - s); c.lineTo(x - s, y + s);
      c.stroke();
      c.strokeStyle = '#ff5a4e'; c.lineWidth = 5.4;
      c.beginPath();
      c.moveTo(x - s, y - s); c.lineTo(x + s, y + s);
      c.moveTo(x + s, y - s); c.lineTo(x - s, y + s);
      c.stroke();
    }
    if (cursor.visible && cursor.panel === panel &&
        campaign.screen === 'playing') {
      const x = ox + cursor.x, y = PANEL_Y + cursor.y;
      c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(122,211,240,0.95)'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = 'rgba(122,211,240,0.8)'; c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x - 38, y); c.lineTo(x - 14, y);
      c.moveTo(x + 14, y); c.lineTo(x + 38, y);
      c.moveTo(x, y - 38); c.lineTo(x, y - 14);
      c.moveTo(x, y + 14); c.lineTo(x, y + 38);
      c.stroke();
      circ(c, x, y, 3, '#7ad3f0');
    }
    // Panel label.
    fillRr(c, ox + 14, PANEL_Y + 12, 118, 30, 9, 'rgba(20,14,36,0.78)');
    text(c, panel === 0 ? 'ORIGINAL' : 'CHANGED?', ox + 73, PANEL_Y + 28, 15,
      panel === 0 ? MUTED : GOLD, 'center', '800', 'Verdana, Geneva, sans-serif');
  }

  function drawBottomBar() {
    const scene = SCENES[campaign.levelIndex];
    const lv = campaign.level;
    fillRr(c, 16, 600, VIEW_W - 32, 108, 16, PANEL_BG);
    rr(c, 16, 600, VIEW_W - 32, 108, 16);
    c.strokeStyle = 'rgba(232,179,75,0.4)'; c.lineWidth = 1.6; c.stroke();
    const msgColor = campaign.messageKind === 'good' ? '#7ad3a8'
      : campaign.messageKind === 'bad' ? '#ff9a8a' : '#a8d8f0';
    text(c, campaign.message || scene.blurb, 36, 624, 19,
      campaign.message ? msgColor : MUTED, 'left', '700',
      'Verdana, Geneva, sans-serif');
    // Checklist chips: a found difference shows its short name in
    // full; an unfound one shows only what KIND of change to hunt
    // (vanished, appeared, recoloured, moved, changed), so the strip
    // is a working clue board instead of nine identical secrets.
    const KIND_GLYPH = {
      vanished: '✕ GONE', appeared: '+ NEW', recolor: '◐ COLOUR',
      moved: '⇄ MOVED', changed: '◆ CHANGED',
    };
    scene.diffs.forEach((diff, i) => {
      const x = 36 + i * 96, y = 642, w = 88, h = 38;
      const found = lv.found.has(diff.id);
      fillRr(c, x, y, w, h, 9, found ? 'rgba(46,125,107,0.9)'
        : 'rgba(244,234,216,0.09)');
      if (found) {
        text(c, '✓ ' + (i + 1), x + w / 2, y + 12, 13, '#d8f0e4', 'center',
          '800', 'Verdana, Geneva, sans-serif');
        text(c, diff.chip, x + w / 2, y + 28, 11, '#eaf6ef', 'center', '700',
          'Verdana, Geneva, sans-serif');
      } else {
        text(c, '? ' + (i + 1), x + w / 2, y + 12, 13, MUTED, 'center',
          '800', 'Verdana, Geneva, sans-serif');
        text(c, KIND_GLYPH[diff.kind] || '◆ CHANGED', x + w / 2, y + 28, 10.5,
          'rgba(184,174,196,0.9)', 'center', '700',
          'Verdana, Geneva, sans-serif');
      }
    });
    // On the won/lost cards these sit outside the overlay; keep them
    // drawn for layout stability but inert, so a stray click there
    // cannot buzz or toggle anything behind the card.
    const inLevel = campaign.screen === 'playing' ||
      campaign.screen === 'paused';
    const playing = campaign.screen === 'playing';
    button(908, 640, 102, 44, 'HINT · ' + lv.hintsLeft,
      () => { if (playing) doHint(); },
      { fill: lv.hintsLeft ? '#20506e' : '#3a3450', size: 17 });
    button(1018, 640, 116, 44, 'LOOK · ' + lv.blinksLeft,
      () => { if (playing) doBlink(); },
      { fill: blinkActive(campaign) ? GOLD
          : lv.blinksLeft ? '#5b3a6e' : '#3a3450',
        color: blinkActive(campaign) ? '#2a1e44' : INK, size: 17 });
    button(1142, 640, 52, 44, '2.2×',
      () => { if (playing) toggleLens(); },
      { fill: lensOn ? GOLD : '#372a5c',
        color: lensOn ? '#2a1e44' : INK, size: 16 });
    button(1202, 640, 42, 44, campaign.screen === 'paused' ? '▶' : '❚❚',
      () => { if (inLevel) { sfx.click(); togglePause(campaign); } },
      { size: 15 });
    text(c, 'Click either picture · B second look · Z lens · H hint · P pause',
      36, 696, 14, 'rgba(184,174,196,0.85)', 'left', '400',
      'Verdana, Geneva, sans-serif');
    // Level progress dots.
    SCENES.forEach((s, i) => {
      const x = 1120 + i * 34;
      circ(c, x, 624, 11, i === campaign.levelIndex ? GOLD
        : campaign.stars[i] ? '#2e7d6b' : 'rgba(244,234,216,0.16)');
      text(c, String(i + 1), x, 625, 13,
        i === campaign.levelIndex ? '#2a1e44' : INK, 'center', '800',
        'Verdana, Geneva, sans-serif');
    });
  }

  // Offscreen copy of one panel, cached per scene and side, so the
  // magnifier can sample the exact pixels the player is looking at.
  function panelCanvas(sceneId, alt) {
    const key = sceneId + (alt ? ':alt' : ':orig');
    if (!panelCache.has(key)) {
      const off = document.createElement('canvas');
      off.width = PANEL_W; off.height = PANEL_H;
      drawScenePanel(off.getContext('2d'), sceneId, alt, 0, 0);
      panelCache.set(key, off);
    }
    return panelCache.get(key);
  }
  function drawLens() {
    if (!lensOn || campaign.screen !== 'playing' || !lensPos) return;
    const scene = SCENES[campaign.levelIndex];
    const blinking = blinkActive(campaign);
    const alt = lensPos.panel === 1 && !blinking;
    const cx = PANEL_X[lensPos.panel] + lensPos.x;
    const cy = PANEL_Y + lensPos.y;
    const R = 84, zoom = 2.2, srcR = R / zoom;
    c.save();
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
    c.drawImage(panelCanvas(scene.id, alt),
      lensPos.x - srcR, lensPos.y - srcR, srcR * 2, srcR * 2,
      cx - R, cy - R, R * 2, R * 2);
    c.restore();
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(20,14,28,0.8)'; c.lineWidth = 8; c.stroke();
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = GOLD; c.lineWidth = 4; c.stroke();
    circ(c, cx, cy, 3, GOLD);
    fillRr(c, cx - 34, cy + R - 14, 68, 26, 9, 'rgba(20,14,36,0.92)');
    text(c, 'LENS 2.2×', cx, cy + R - 0, 13, GOLD, 'center', '800',
      'Verdana, Geneva, sans-serif');
  }

  function drawLevel() {
    const scene = SCENES[campaign.levelIndex];
    const blinking = blinkActive(campaign);
    drawHud();
    drawScenePanel(c, scene.id, false, PANEL_X[0], PANEL_Y);
    // During a Second Look the right panel flips back to the
    // original picture; whatever flickers is a difference.
    drawScenePanel(c, scene.id, !blinking, PANEL_X[1], PANEL_Y);
    drawMarkers(0);
    drawMarkers(1);
    if (blinking) {
      fillRr(c, PANEL_X[1] + PANEL_W / 2 - 150, PANEL_Y + 12, 300, 34, 11,
        'rgba(20,14,36,0.92)');
      text(c, 'SECOND LOOK — ORIGINAL', PANEL_X[1] + PANEL_W / 2,
        PANEL_Y + 30, 16, GOLD, 'center', '800',
        'Verdana, Geneva, sans-serif');
    }
    drawLens();
    drawBottomBar();
  }

  // ----- title screen -----
  function drawTitle() {
    text(c, 'THE CLOCKMAKER\'S', 640, 52, 30, GOLD, 'center', '700');
    text(c, 'SECOND LOOK', 640, 104, 68, INK, 'center', '800');
    text(c, 'Four quiet rooms. Thirty-six small betrayals. Spot every difference.',
      640, 148, 20, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');

    // Live preview: Platform Seven at dawn, three differences
    // already circled. The dawn train is the one scene the hand-in
    // screenshots do not otherwise show, and its daylight palette
    // proves the four rooms are four different worlds.
    const scale = 0.56;
    const pw = PANEL_W * scale, ph = PANEL_H * scale;
    const y = 172;
    for (const panel of [0, 1]) {
      const x = panel === 0 ? 640 - pw - 46 : 640 + 46;
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      drawScenePanel(c, 'platform', panel === 1, 0, 0);
      c.restore();
      for (const diff of SCENES[2].diffs.slice(0, 3)) {
        const mx = x + diff.x * scale, my = y + diff.y * scale;
        c.beginPath(); c.arc(mx, my, 25, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(20,14,28,0.75)'; c.lineWidth = 6; c.stroke();
        c.beginPath(); c.arc(mx, my, 25, 0, Math.PI * 2);
        c.strokeStyle = GOLD; c.lineWidth = 3.6; c.stroke();
      }
    }
    circ(c, 640, y + ph / 2, 34, '#f4ead8');
    text(c, 'VS', 640, y + ph / 2 + 1, 24, '#2a1e44', 'center', '800',
      'Verdana, Geneva, sans-serif');
    fillRr(c, 472, y + ph + 12, 336, 36, 12, '#f4ead8');
    text(c, 'PLATFORM SEVEN · 6 LEFT TO FIND', 640, y + ph + 31, 17,
      '#2a1e44', 'center', '800', 'Verdana, Geneva, sans-serif');

    // Level cards.
    const cardY = 492, cardW = 292, cardH = 118;
    SCENES.forEach((scene, i) => {
      const x = 36 + i * (cardW + 14);
      const isHover = hover && hover.x >= x && hover.x <= x + cardW &&
        hover.y >= cardY && hover.y <= cardY + cardH;
      fillRr(c, x, cardY, cardW, cardH, 16, isHover ? '#43336e' : PANEL_BG);
      rr(c, x, cardY, cardW, cardH, 16);
      c.strokeStyle = scene.accent; c.lineWidth = isHover ? 3 : 1.8; c.stroke();
      circ(c, x + 34, cardY + 36, 21, scene.accent);
      text(c, String(i + 1), x + 34, cardY + 37, 22, '#2a1e44', 'center',
        '800', 'Verdana, Geneva, sans-serif');
      text(c, scene.short, x + 66, cardY + 30, 22, INK, 'left');
      text(c, scene.place, x + 66, cardY + 54, 13.5, MUTED, 'left', '400',
        'Verdana, Geneva, sans-serif');
      text(c, scene.diffs.length + ' differences', x + 24, cardY + 90, 16,
        GOLD, 'left', '700', 'Verdana, Geneva, sans-serif');
      const nextUp = SCENES.findIndex((s, j) => campaign.stars[j] === 0);
      if (i === nextUp) {
        fillRr(c, x + cardW - 104, cardY - 13, 88, 26, 9, GOLD);
        text(c, 'NEXT UP', x + cardW - 60, cardY, 13, '#2a1e44', 'center',
          '800', 'Verdana, Geneva, sans-serif');
      }
      for (let sIdx = 0; sIdx < 3; sIdx++) {
        starShape(c, x + cardW - 84 + sIdx * 34, cardY + 90, 13,
          sIdx < campaign.stars[i] ? GOLD : 'rgba(244,234,216,0.18)');
      }
      if (campaign.bestScore[i]) {
        // Own row: at the name line it collided with long scene
        // names ("Platform Seven" + "best 2,600") once a saved best
        // existed for that card.
        text(c, 'best ' + campaign.bestScore[i].toLocaleString('en-US'),
          x + 24, cardY + 71, 13.5, MUTED, 'left', '400',
          'Verdana, Geneva, sans-serif');
      }
      buttons.push({ x, y: cardY, w: cardW, h: cardH,
        action: () => beginLevel(i) });
    });

    // Difficulty selector and the rules in one line.
    text(c, 'DIFFICULTY', 36, 648, 14, MUTED, 'left', '700',
      'Verdana, Geneva, sans-serif');
    Object.values(DIFFICULTIES).forEach((d, i) => {
      const x = 150 + i * 128;
      const active = campaign.difficulty.id === d.id;
      button(x, 630, 116, 40, d.label, () => {
        setDifficulty(campaign, d.id); sfx.click(); saveProgress();
      }, { fill: active ? GOLD : '#372a5c',
           color: active ? '#2a1e44' : INK, size: 17 });
    });
    const d = campaign.difficulty;
    text(c, formatClock(d.seconds) + ' per scene · ' + d.hints + ' hints · ' +
      d.blinks + ' second looks · ' + d.hearts + ' hearts · score ×' +
      d.scoreMul,
      1244, 640, 16, MUTED, 'right', '400', 'Verdana, Geneva, sans-serif');
    text(c, 'Wrong clicks cost 5 seconds and a heart. Keys 1–4 start a scene.',
      1244, 664, 15, MUTED, 'right', '400', 'Verdana, Geneva, sans-serif');
    const rank = campaignRank(campaign);
    text(c, campaign.totalScore > 0
      ? 'Campaign score  ' + campaign.totalScore.toLocaleString('en-US') +
        '   ·   ' + rank.stars + ' / 12 stars   ·   ' + rank.title +
        (rank.nextTitle
          ? '   ·   ' + rank.starsToNext + ' star' +
            (rank.starsToNext === 1 ? '' : 's') + ' to ' + rank.nextTitle
          : '   ·   progress saved on this device')
      : 'Stars and best scores are saved on this device.',
      640, 692, 16.5, GOLD, 'center', '700', 'Verdana, Geneva, sans-serif');
  }

  // ----- overlays -----
  function dim(alpha = 0.62) {
    c.fillStyle = 'rgba(14,10,28,' + alpha + ')';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  function statBox(x, y, w, label, value) {
    fillRr(c, x, y, w, 66, 12, 'rgba(244,234,216,0.08)');
    text(c, label, x + w / 2, y + 20, 13, MUTED, 'center', '700',
      'Verdana, Geneva, sans-serif');
    text(c, value, x + w / 2, y + 46, 25, INK, 'center', '800',
      'Verdana, Geneva, sans-serif');
  }
  function drawWon(campaignDone) {
    dim(0.55);
    const lv = campaign.level;
    const scene = SCENES[campaign.levelIndex];
    fillRr(c, 340, 108, 600, 504, 24, '#241b44');
    rr(c, 340, 108, 600, 504, 24);
    c.strokeStyle = GOLD; c.lineWidth = 2.6; c.stroke();
    text(c, campaignDone ? 'EVERY ROOM SET RIGHT' : 'SCENE SOLVED',
      640, 158, 40, INK, 'center', '800');
    text(c, scene.name + ' — all ' + scene.diffs.length + ' differences found',
      640, 196, 19, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');
    for (let i = 0; i < 3; i++) {
      const filled = i < lv.stars;
      const bounce = filled && !reduceMotion
        ? Math.max(0, Math.sin(Math.min(1, animTime * 1.6 - i * 0.22) * Math.PI)) * 10
        : 0;
      starShape(c, 560 + i * 80, 262 - bounce, 34,
        filled ? GOLD : 'rgba(244,234,216,0.16)');
    }
    statBox(384, 316, 156, 'SCORE', lv.score.toLocaleString('en-US'));
    statBox(562, 316, 156, 'TIME LEFT', formatClock(lv.secondsLeft));
    statBox(740, 316, 156, 'BEST STREAK', '×' + lv.bestStreak);
    const clicks = scene.diffs.length + lv.mistakes;
    const accuracy = Math.round(scene.diffs.length / clicks * 100);
    text(c, 'Time bonus +' + (lv.timeBonus || 0) + '   ·   Hearts bonus +' +
      (lv.heartBonus || 0) + '   ·   Accuracy ' + accuracy + '%',
      640, 400, 16, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');
    text(c, 'Mistakes ' + lv.mistakes + '   ·   Hints ' + lv.hintsUsed +
      '   ·   Second looks ' + lv.blinksUsed +
      (lv.stars < 3
        ? '   ·   ' + (lv.stars + 1) + '★ needs ' +
          (lv.stars === 2 ? 'a flawless run, no help, time to spare'
            : '≤2 mistakes, ≤1 hint, ≤1 second look')
        : '   ·   a flawless second look'),
      640, 422, 15, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');
    if (campaignDone) {
      const rank = campaignRank(campaign);
      text(c, 'Campaign score ' +
        campaign.totalScore.toLocaleString('en-US') +
        '  ·  ' + rank.stars + ' / 12 stars',
        640, 444, 19, GOLD, 'center', '800', 'Verdana, Geneva, sans-serif');
      text(c, 'Rank: ' + rank.title +
        (rank.nextTitle
          ? '  ·  ' + rank.starsToNext + ' star' +
            (rank.starsToNext === 1 ? '' : 's') + ' to ' + rank.nextTitle
          : '  ·  every room, every secret'),
        640, 466, 15.5, GOLD, 'center', '700', 'Verdana, Geneva, sans-serif');
    }
    const nextIndex = campaign.levelIndex + 1;
    if (!campaignDone && nextIndex < SCENES.length) {
      button(452, 478, 376, 58, 'NEXT: ' + SCENES[nextIndex].short.toUpperCase(),
        () => beginLevel(nextIndex),
        { fill: GOLD, color: '#2a1e44', size: 21 });
    } else {
      button(452, 478, 376, 58, 'PLAY THE CAMPAIGN AGAIN',
        () => beginLevel(0), { fill: GOLD, color: '#2a1e44', size: 20 });
    }
    button(452, 548, 180, 46, 'Replay scene',
      () => beginLevel(campaign.levelIndex), { size: 17 });
    button(648, 548, 180, 46, 'All scenes',
      () => { sfx.click(); campaign.screen = 'title'; }, { size: 17 });
  }
  function drawLost() {
    const lv = campaign.level;
    const scene = SCENES[campaign.levelIndex];
    if (lostPeek) {
      // The whole point of the reveal: both panels unobstructed, the
      // missed differences dashed in red, one way back to the card.
      fillRr(c, 420, 124, 440, 42, 14, 'rgba(20,14,36,0.92)');
      text(c, 'The ones that got away — dashed in red.',
        640, 146, 17, INK, 'center', '700', 'Verdana, Geneva, sans-serif');
      button(452, 612, 376, 52, 'BACK TO RESULTS',
        () => { sfx.click(); lostPeek = false; },
        { fill: GOLD, color: '#2a1e44', size: 20 });
      return;
    }
    dim(0.5);
    fillRr(c, 380, 148, 520, 424, 24, '#241b44');
    rr(c, 380, 148, 520, 424, 24);
    c.strokeStyle = '#ff7a59'; c.lineWidth = 2.6; c.stroke();
    text(c, lv.loseReason === 'hearts' ? 'OUT OF HEARTS' : 'OUT OF TIME',
      640, 206, 40, INK, 'center', '800');
    text(c, remaining(campaign) + ' secrets kept. Look before retrying.',
      640, 248, 17, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');
    statBox(440, 280, 180, 'FOUND', lv.found.size + ' / ' + scene.diffs.length);
    statBox(660, 280, 180, 'SCORE', lv.score.toLocaleString('en-US'));
    button(452, 366, 376, 54, 'SEE THE MISSES  (V)',
      () => { sfx.click(); lostPeek = true; }, { size: 19 });
    button(452, 432, 376, 58, 'TRY THIS SCENE AGAIN',
      () => beginLevel(campaign.levelIndex),
      { fill: GOLD, color: '#2a1e44', size: 20 });
    button(452, 502, 376, 46, 'All scenes',
      () => { sfx.click(); campaign.screen = 'title'; }, { size: 17 });
  }
  function drawPaused() {
    // Cover both pictures outright. A dim alone left them readable,
    // so pausing doubled as free study time with the clock stopped.
    for (const panel of [0, 1]) {
      const x = PANEL_X[panel];
      fillRr(c, x, PANEL_Y, PANEL_W, PANEL_H, 18, '#1d1638');
      rr(c, x, PANEL_Y, PANEL_W, PANEL_H, 18);
      c.strokeStyle = 'rgba(232,179,75,0.45)'; c.lineWidth = 2; c.stroke();
      c.save();
      rr(c, x, PANEL_Y, PANEL_W, PANEL_H, 18);
      c.clip();
      for (let i = -6; i < 14; i++) {
        c.beginPath();
        c.moveTo(x + i * 64, PANEL_Y + PANEL_H);
        c.lineTo(x + i * 64 + 220, PANEL_Y);
        c.strokeStyle = 'rgba(244,234,216,0.05)'; c.lineWidth = 14;
        c.stroke();
      }
      c.restore();
      text(c, '❚❚', x + PANEL_W / 2, PANEL_Y + PANEL_H / 2 - 24, 54,
        'rgba(232,179,75,0.75)', 'center', '800',
        'Verdana, Geneva, sans-serif');
      text(c, panel === 0 ? 'ORIGINAL — COVERED' : 'CHANGED? — COVERED',
        x + PANEL_W / 2, PANEL_Y + PANEL_H / 2 + 30, 19, MUTED, 'center',
        '700', 'Verdana, Geneva, sans-serif');
    }
    dim(0.35);
    fillRr(c, 440, 218, 400, 284, 24, '#241b44');
    rr(c, 440, 218, 400, 284, 24);
    c.strokeStyle = GOLD; c.lineWidth = 2.4; c.stroke();
    text(c, 'PAUSED', 640, 278, 42, INK, 'center', '800');
    text(c, 'The pictures are covered. No peeking.',
      640, 318, 17, MUTED, 'center', '400', 'Verdana, Geneva, sans-serif');
    button(500, 348, 280, 54, 'RESUME',
      () => { sfx.click(); togglePause(campaign); },
      { fill: GOLD, color: '#2a1e44', size: 20 });
    button(500, 416, 280, 46, 'All scenes',
      () => { sfx.click(); campaign.screen = 'title'; }, { size: 17 });
  }

  // ----- frame -----
  function draw() {
    buttons = [];
    if (campaign.screen !== 'lost') lostPeek = false;
    // Screen-reader mirror of the one line that changes as you play.
    if (liveRegion && campaign.message &&
        campaign.message !== lastAnnounced) {
      lastAnnounced = campaign.message;
      liveRegion.textContent = campaign.message +
        (campaign.level ? ' ' + remaining(campaign) +
          ' differences left.' : '');
    }
    drawBackground();
    // Wrong-click shake: a few pixels for a quarter second, never in
    // screenshot mode (animTime is frozen there) or reduced motion.
    const shaking = !shot && !reduceMotion && animTime < shakeUntil;
    if (shaking) {
      const t = (shakeUntil - animTime) / 0.28;
      c.save();
      c.translate(Math.sin(animTime * 90) * 5 * t,
        Math.cos(animTime * 110) * 3 * t);
    }
    if (campaign.screen === 'title') {
      drawTitle();
    } else {
      drawLevel();
      if (campaign.screen === 'won') drawWon(false);
      else if (campaign.screen === 'campaign') drawWon(true);
      else if (campaign.screen === 'lost') drawLost();
      else if (campaign.screen === 'paused') drawPaused();
    }
    if (shaking) c.restore();
    for (const w of shockwaves) {
      const p = w.life / 0.55;
      c.globalAlpha = Math.max(0, 1 - p) * 0.8;
      c.beginPath(); c.arc(w.x, w.y, w.r0 + p * 46, 0, Math.PI * 2);
      c.strokeStyle = GOLD; c.lineWidth = 3.4 - p * 2.4; c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of particles) {
      c.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
      circ(c, p.x, p.y, p.r, p.color);
    }
    c.globalAlpha = 1;
    for (const f of floaters) {
      c.globalAlpha = Math.max(0, 1 - f.life / 1.1);
      text(c, f.str, f.x, f.y - f.life * 46, 26, f.color, 'center', '800',
        'Verdana, Geneva, sans-serif');
    }
    c.globalAlpha = 1;
  }

  function frame(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!shot) {
      animTime += dt;
      if (campaign.screen === 'playing') {
        tick(campaign, dt);
        const whole = Math.ceil(campaign.level.secondsLeft);
        if (whole !== lastWholeSecond) {
          lastWholeSecond = whole;
          if (whole <= 10 && whole > 0) sfx.tick();
          if (campaign.screen === 'lost') sfx.lose();
        }
      }
      shockwaves = shockwaves.filter((w) => (w.life += dt) < 0.55);
      particles = particles.filter((p) => (p.life += dt) < p.ttl);
      for (const p of particles) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      }
      floaters = floaters.filter((f) => (f.life += dt) < 1.1);
    }
    draw();
    requestAnimationFrame(frame);
  }

  // ----- input -----
  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * VIEW_W / rect.width,
      y: (event.clientY - rect.top) * VIEW_H / rect.height,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    hover = toView(event);
    for (const panel of [0, 1]) {
      const lx = hover.x - PANEL_X[panel];
      const ly = hover.y - PANEL_Y;
      if (lx >= 0 && lx <= PANEL_W && ly >= 0 && ly <= PANEL_H) {
        lensPos = { panel, x: lx, y: ly };
      }
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    const pos = toView(event);
    hover = pos;
    unlockAudio();
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (pos.x >= b.x && pos.x <= b.x + b.w &&
          pos.y >= b.y && pos.y <= b.y + b.h) {
        b.action();
        return;
      }
    }
    if (campaign.screen !== 'playing') return;
    for (const panel of [0, 1]) {
      const lx = pos.x - PANEL_X[panel];
      const ly = pos.y - PANEL_Y;
      if (lx >= 0 && lx <= PANEL_W && ly >= 0 && ly <= PANEL_H) {
        cursor = { panel, x: lx, y: ly, visible: cursor.visible };
        lensPos = { panel, x: lx, y: ly };
        doGuess(lx, ly, panel);
        return;
      }
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (campaign.screen === 'title') {
      const idx = ['1', '2', '3', '4'].indexOf(key);
      if (idx >= 0) beginLevel(idx);
      else if (key === 'enter') beginLevel(0);
      return;
    }
    if (key === 'p' || key === 'escape') {
      if (campaign.screen === 'playing' || campaign.screen === 'paused') {
        togglePause(campaign); sfx.click();
        return;
      }
      if (key === 'p') return;
      // Escape on the lost screen falls through to close the peek.
    }
    if (key === 'm') { setMuted(!isMuted()); saveProgress(); return; }
    if (campaign.screen === 'won' || campaign.screen === 'campaign' ||
        campaign.screen === 'lost') {
      if (campaign.screen === 'lost' && (key === 'v' || key === 'escape')) {
        lostPeek = key === 'v' ? !lostPeek : false;
        sfx.click();
      } else if (key === 'enter') {
        if (campaign.screen === 'lost') beginLevel(campaign.levelIndex);
        else if (campaign.levelIndex + 1 < SCENES.length) {
          beginLevel(campaign.levelIndex + 1);
        } else beginLevel(0);
      }
      return;
    }
    if (campaign.screen !== 'playing') return;
    const step = event.shiftKey ? 6 : 22;
    let moved = true;
    if (key === 'arrowleft') cursor.x -= step;
    else if (key === 'arrowright') cursor.x += step;
    else if (key === 'arrowup') cursor.y -= step;
    else if (key === 'arrowdown') cursor.y += step;
    else moved = false;
    if (moved) {
      event.preventDefault();
      cursor.visible = true;
      lensPos = null; // set below once the crosshair settles
      if (cursor.x < 0 && cursor.panel === 1) {
        cursor.panel = 0; cursor.x = PANEL_W + cursor.x;
      } else if (cursor.x > PANEL_W && cursor.panel === 0) {
        cursor.panel = 1; cursor.x = cursor.x - PANEL_W;
      }
      cursor.x = Math.max(4, Math.min(PANEL_W - 4, cursor.x));
      cursor.y = Math.max(4, Math.min(PANEL_H - 4, cursor.y));
      lensPos = { panel: cursor.panel, x: cursor.x, y: cursor.y };
      return;
    }
    if (key === 'enter' || key === ' ') {
      event.preventDefault();
      cursor.visible = true;
      lensPos = { panel: cursor.panel, x: cursor.x, y: cursor.y };
      doGuess(cursor.x, cursor.y, cursor.panel);
    } else if (key === 'h') {
      doHint();
    } else if (key === 'b') {
      doBlink();
    } else if (key === 'z') {
      toggleLens();
      lensPos = { panel: cursor.panel, x: cursor.x, y: cursor.y };
    } else if (key === 'tab') {
      event.preventDefault();
      cursor.visible = true;
      cursor.panel = 1 - cursor.panel;
    }
  });

  applyShot();
  draw();
  requestAnimationFrame(frame);
  return { campaign };
}
