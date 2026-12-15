// Pure game state for The Clockmaker's Second Look.
// No DOM, no canvas, no clock of its own: the browser shell feeds it
// clicks and elapsed time, and main.ts replays the same functions in
// its self-test, so what is tested is exactly what is played.

import { SCENES, DIFFICULTIES } from './data.js';

export function createCampaign(difficultyId = 'normal') {
  return {
    difficulty: DIFFICULTIES[difficultyId] || DIFFICULTIES.normal,
    screen: 'title', // title | playing | paused | won | lost | campaign
    levelIndex: 0,
    unlocked: 1,
    stars: SCENES.map(() => 0),
    bestScore: SCENES.map(() => 0),
    totalScore: 0,
    level: null,
    message: '',
    messageKind: '',
  };
}

export function startLevel(campaign, levelIndex) {
  const scene = SCENES[levelIndex];
  if (!scene) return campaign;
  const d = campaign.difficulty;
  campaign.levelIndex = levelIndex;
  campaign.screen = 'playing';
  campaign.message = '';
  campaign.messageKind = '';
  campaign.level = {
    sceneId: scene.id,
    found: new Set(),
    foundAt: {}, // diff id -> seconds elapsed when found (marker pop)
    mistakes: 0,
    hearts: d.hearts,
    hintsLeft: d.hints,
    hintsUsed: 0,
    hintId: null,
    hintUntil: 0,
    hintedIds: new Set(), // diffs a hint has already pointed at
    blinksLeft: d.blinks,
    blinksUsed: 0,
    blinkUntil: 0, // elapsed time the Second Look flip ends
    secondsLeft: d.seconds,
    secondsTotal: d.seconds,
    elapsed: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    wrongAt: null, // {x, y, panel, until} for the red X flash
    lastFoundId: null,
  };
  return campaign;
}

export function remaining(campaign) {
  if (!campaign.level) return 0;
  return SCENES[campaign.levelIndex].diffs.length - campaign.level.found.size;
}

// One guess in panel coordinates. `panel` is 0 (left) or 1 (right);
// the difference is the same either way, so both panels accept it.
export function guess(campaign, x, y, panel = 0) {
  const lv = campaign.level;
  if (!lv || campaign.screen !== 'playing') return { result: 'ignored' };
  if (lv.elapsed < lv.blinkUntil) {
    // A Second Look is for looking. Guessing while the right panel
    // shows the original would turn the flicker into a free claim.
    campaign.message = 'Second Look — eyes only until the picture flips back.';
    campaign.messageKind = 'info';
    return { result: 'blink' };
  }
  const scene = SCENES[campaign.levelIndex];
  const radius = campaign.difficulty.radius;
  // Acceptance zones can overlap (two centres 72px apart, radii up to
  // 46). A click inside two zones must claim the unfound difference,
  // not bounce off the one already circled just because it is nearer.
  let nearest = null;
  let nearestDist = Infinity;
  let nearestUnfound = null;
  let nearestUnfoundDist = Infinity;
  for (const diff of scene.diffs) {
    const dist = Math.hypot(diff.x - x, diff.y - y);
    if (dist < nearestDist) { nearestDist = dist; nearest = diff; }
    if (!lv.found.has(diff.id) && dist <= Math.max(radius, diff.r) &&
        dist < nearestUnfoundDist) {
      nearestUnfoundDist = dist; nearestUnfound = diff;
    }
  }
  if (nearestUnfound) { nearest = nearestUnfound; nearestDist = nearestUnfoundDist; }
  if (nearest && nearestDist <= Math.max(radius, nearest.r)) {
    if (lv.found.has(nearest.id)) {
      campaign.message = 'Already circled — ' + nearest.label.toLowerCase() + '.';
      campaign.messageKind = 'info';
      return { result: 'already', diff: nearest };
    }
    lv.found.add(nearest.id);
    lv.foundAt[nearest.id] = lv.elapsed;
    lv.lastFoundId = nearest.id;
    if (lv.hintId === nearest.id) lv.hintId = null;
    lv.streak += 1;
    lv.bestStreak = Math.max(lv.bestStreak, lv.streak);
    const streakBonus = Math.min(150, (lv.streak - 1) * 25);
    const points = (100 + streakBonus) * campaign.difficulty.scoreMul;
    lv.score += points;
    campaign.message = nearest.label + '  +' + points;
    campaign.messageKind = 'good';
    if (lv.found.size === scene.diffs.length) finishLevel(campaign, true);
    return { result: 'found', diff: nearest, points };
  }
  lv.mistakes += 1;
  lv.hearts -= 1;
  lv.streak = 0;
  lv.secondsLeft = Math.max(0, lv.secondsLeft - 5);
  lv.wrongAt = { x, y, panel, until: lv.elapsed + 0.7 };
  campaign.message = 'Nothing there. −5 seconds, one heart gone.';
  campaign.messageKind = 'bad';
  if (lv.hearts <= 0) finishLevel(campaign, false, 'hearts');
  else if (lv.secondsLeft <= 0) finishLevel(campaign, false, 'time');
  return { result: 'wrong', nearest, nearestDist };
}

export function useHint(campaign) {
  const lv = campaign.level;
  if (!lv || campaign.screen !== 'playing') return { result: 'ignored' };
  if (lv.hintsLeft <= 0) {
    campaign.message = 'No hints left in this scene.';
    campaign.messageKind = 'bad';
    return { result: 'none' };
  }
  if (lv.hintId) {
    // The ring is still on screen; a second press must not burn a
    // second hint before the player has used the first.
    campaign.message = 'The hint ring is still showing — look there first.';
    campaign.messageKind = 'info';
    return { result: 'active' };
  }
  const scene = SCENES[campaign.levelIndex];
  const unfound = scene.diffs.filter((d) => !lv.found.has(d.id));
  if (!unfound.length) return { result: 'none' };
  // Hint at the unfound difference nearest the middle of the panel:
  // helpful without simply handing over the hardest corner. Never
  // point at the same difference twice while an unhinted one remains,
  // or an expired ring quietly eats the next hint too.
  const fresh = unfound.filter((d) => !lv.hintedIds.has(d.id));
  const pool = fresh.length ? fresh : unfound;
  const diff = pool.slice().sort((a, b) =>
    Math.hypot(a.x - 300, a.y - 235) - Math.hypot(b.x - 300, b.y - 235))[0];
  lv.hintsLeft -= 1;
  lv.hintsUsed += 1;
  lv.hintedIds.add(diff.id);
  lv.hintId = diff.id;
  lv.hintUntil = lv.elapsed + 2.6;
  lv.score = Math.max(0, lv.score - 40);
  campaign.message = 'Hint: look for where something ' +
    ({ vanished: 'vanished', appeared: 'appeared', recolor: 'changed colour',
       moved: 'moved', changed: 'changed' }[diff.kind] || 'changed') + '.';
  campaign.messageKind = 'info';
  return { result: 'hint', diff };
}

// The title mechanic: flip the right panel back to the original for
// 1.2 seconds. The flicker makes changed spots jump, so each flip is
// rationed by difficulty and counted against the star rating.
export function useBlink(campaign) {
  const lv = campaign.level;
  if (!lv || campaign.screen !== 'playing') return { result: 'ignored' };
  if (lv.elapsed < lv.blinkUntil) return { result: 'active' };
  if (lv.blinksLeft <= 0) {
    campaign.message = 'No Second Looks left in this scene.';
    campaign.messageKind = 'bad';
    return { result: 'none' };
  }
  lv.blinksLeft -= 1;
  lv.blinksUsed += 1;
  lv.blinkUntil = lv.elapsed + 1.2;
  campaign.message = 'Second Look — watch what flickers.';
  campaign.messageKind = 'info';
  return { result: 'blink', blinksLeft: lv.blinksLeft };
}

export function blinkActive(campaign) {
  const lv = campaign.level;
  return !!lv && campaign.screen === 'playing' && lv.elapsed < lv.blinkUntil;
}

export function tick(campaign, dt) {
  const lv = campaign.level;
  if (!lv || campaign.screen !== 'playing') return campaign;
  lv.elapsed += dt;
  lv.secondsLeft -= dt;
  if (lv.hintId && lv.elapsed > lv.hintUntil) lv.hintId = null;
  if (lv.secondsLeft <= 0) {
    lv.secondsLeft = 0;
    finishLevel(campaign, false, 'time');
  }
  return campaign;
}

export function starsFor(campaign) {
  const lv = campaign.level;
  if (!lv) return 0;
  let stars = 1;
  if (lv.mistakes <= 2 && lv.hintsUsed <= 1 && lv.blinksUsed <= 1) stars = 2;
  if (lv.mistakes === 0 && lv.hintsUsed === 0 && lv.blinksUsed === 0 &&
      lv.secondsLeft > lv.secondsTotal * 0.25) stars = 3;
  return stars;
}

function finishLevel(campaign, won, reason = '') {
  const lv = campaign.level;
  if (won) {
    const timeBonus = Math.round(lv.secondsLeft) * 2 * campaign.difficulty.scoreMul;
    const heartBonus = lv.hearts * 50;
    lv.score += timeBonus + heartBonus;
    lv.timeBonus = timeBonus;
    lv.heartBonus = heartBonus;
    lv.stars = starsFor(campaign);
    const i = campaign.levelIndex;
    campaign.stars[i] = Math.max(campaign.stars[i], lv.stars);
    campaign.bestScore[i] = Math.max(campaign.bestScore[i], lv.score);
    campaign.totalScore = campaign.bestScore.reduce((a, b) => a + b, 0);
    campaign.unlocked = Math.max(campaign.unlocked,
      Math.min(SCENES.length, i + 2));
    campaign.screen = i === SCENES.length - 1 ? 'campaign' : 'won';
    campaign.message = 'Scene solved.';
    campaign.messageKind = 'good';
  } else {
    lv.stars = 0;
    lv.loseReason = reason;
    campaign.screen = 'lost';
    campaign.message = reason === 'hearts'
      ? 'Out of hearts.' : 'Out of time.';
    campaign.messageKind = 'bad';
  }
}

export function togglePause(campaign) {
  if (campaign.screen === 'playing') campaign.screen = 'paused';
  else if (campaign.screen === 'paused') campaign.screen = 'playing';
  return campaign.screen;
}

export function setDifficulty(campaign, difficultyId) {
  if (DIFFICULTIES[difficultyId]) campaign.difficulty = DIFFICULTIES[difficultyId];
  return campaign;
}

// Progress persistence, kept pure so the self-test can prove the
// round-trip: the browser shell stores this object, nothing else.
export function serializeProgress(campaign) {
  return {
    v: 1,
    stars: campaign.stars.slice(),
    bestScore: campaign.bestScore.slice(),
    unlocked: campaign.unlocked,
    difficultyId: campaign.difficulty.id,
  };
}

export function restoreProgress(campaign, saved) {
  if (!saved || typeof saved !== 'object') return campaign;
  const clean = (arr, max) => SCENES.map((_, i) => {
    const n = Array.isArray(arr) ? Number(arr[i]) : 0;
    return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0;
  });
  campaign.stars = clean(saved.stars, 3);
  campaign.bestScore = clean(saved.bestScore, 1000000);
  campaign.totalScore = campaign.bestScore.reduce((a, b) => a + b, 0);
  const unlocked = Number(saved.unlocked);
  campaign.unlocked = Number.isFinite(unlocked)
    ? Math.max(1, Math.min(SCENES.length, Math.round(unlocked))) : 1;
  if (DIFFICULTIES[saved.difficultyId]) {
    campaign.difficulty = DIFFICULTIES[saved.difficultyId];
  }
  return campaign;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
