// The Clockmaker's Second Look — a spot-the-difference game for the
// make.fun bounty "Make the best spot the difference game"
// (best-spot-the-difference-game-20261215-0400), Node 22, standard
// library only. The game is this directory's game/ folder: plain
// static files a desktop browser loads offline (game/index.html and
// its ES modules, no library, no network request). This program
// hands it in: it copies game/ and screenshots/ from beside this
// file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
//   node main.ts --selftest   replay the game rules headlessly and
//                             print the result (no output written)
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//                             hand in locally, out/ standing in
//                             for the grader's /output
// Play it by serving game/ with any static server, or:
//   node serve.ts             then open http://localhost:8080

import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// Headless proof that the shipped rules work: the same logic.js the
// browser runs, driven through a find, a miss, a hint, a win, a
// timeout and a hearts-out loss, on every scene's real coordinates.
async function selftest(): Promise<void> {
  const logicUrl = pathToFileURL(join(here, 'game', 'src', 'logic.js')).href;
  const dataUrl = pathToFileURL(join(here, 'game', 'src', 'data.js')).href;
  const logic = await import(logicUrl);
  const data = await import(dataUrl);
  const assert = (cond: boolean, what: string) => {
    if (!cond) throw new Error('selftest failed: ' + what);
  };

  assert(data.SCENES.length === 4, 'four scenes');
  assert(data.TOTAL_DIFFS === 36, 'thirty-six differences');
  for (const scene of data.SCENES) {
    assert(scene.diffs.length >= 7 && scene.diffs.length <= 10,
      scene.id + ' has 7-10 differences');
    const ids = new Set(scene.diffs.map((d: { id: string }) => d.id));
    assert(ids.size === scene.diffs.length, scene.id + ' diff ids unique');
    for (const d of scene.diffs) {
      assert(d.x > 20 && d.x < 580 && d.y > 20 && d.y < 450,
        scene.id + '/' + d.id + ' inside the panel');
      assert(typeof d.chip === 'string' && d.chip.length >= 3 &&
        d.chip.length <= 11,
        scene.id + '/' + d.id + ' chip fits the checklist');
    }
    const chips = new Set(scene.diffs.map((d: { chip: string }) => d.chip));
    assert(chips.size === scene.diffs.length,
      scene.id + ' checklist chips unique');
    // No two differences may share a click radius, or one guess
    // could ambiguously claim the wrong one.
    for (let i = 0; i < scene.diffs.length; i++) {
      for (let j = i + 1; j < scene.diffs.length; j++) {
        const a = scene.diffs[i], b = scene.diffs[j];
        assert(Math.hypot(a.x - b.x, a.y - b.y) > 64,
          scene.id + ': ' + a.id + ' and ' + b.id + ' too close');
      }
    }
  }

  const campaign = logic.createCampaign('normal');
  logic.startLevel(campaign, 0);
  const first = data.SCENES[0].diffs[0];
  let res = logic.guess(campaign, first.x, first.y, 1);
  assert(res.result === 'found' && res.points > 0, 'click on right panel finds');
  assert(logic.remaining(campaign) === 8, 'counter drops to 8');
  res = logic.guess(campaign, first.x, first.y, 0);
  assert(res.result === 'already', 're-click is forgiven, not punished');
  const heartsBefore = campaign.level.hearts;
  res = logic.guess(campaign, 300, 440, 0);
  assert(res.result === 'wrong', 'empty corner is a miss');
  assert(campaign.level.hearts === heartsBefore - 1, 'miss costs a heart');
  assert(campaign.level.streak === 0, 'miss breaks the streak');
  res = logic.useHint(campaign);
  assert(res.result === 'hint' && campaign.level.hintId === res.diff.id,
    'hint points at an unfound difference');
  assert(!campaign.level.found.has(res.diff.id), 'hint target is unfound');
  const firstHintId = res.diff.id;
  const hintsBefore = campaign.level.hintsLeft;
  res = logic.useHint(campaign);
  assert(res.result === 'active' &&
    campaign.level.hintsLeft === hintsBefore,
    'hint press while the ring shows costs nothing');
  logic.tick(campaign, 3); // let the ring expire unfound
  res = logic.useHint(campaign);
  assert(res.result === 'hint' && res.diff.id !== firstHintId,
    'next hint points somewhere new, never repeats');

  // Win scene 1 by finding the rest; stars and unlock must follow.
  for (const diff of data.SCENES[0].diffs) {
    if (!campaign.level.found.has(diff.id)) {
      logic.guess(campaign, diff.x, diff.y, 0);
    }
  }
  assert(campaign.screen === 'won', 'finding all nine wins the scene');
  assert(campaign.level.stars >= 1, 'win awards stars');
  assert(campaign.unlocked >= 2, 'win unlocks the next scene');
  assert(campaign.totalScore > 0, 'win banks campaign score');

  // Swift chain and warm misses: a find inside nine seconds of the
  // previous one pays the tempo bonus, a slow find does not, and a
  // miss just outside a circle is admitted warm while a far miss is
  // plainly cold. Both still cost the heart.
  const tempo = logic.createCampaign('normal');
  logic.startLevel(tempo, 0);
  logic.tick(tempo, 4);
  const tFirst = data.SCENES[0].diffs[0];
  res = logic.guess(tempo, tFirst.x, tFirst.y, 0);
  assert(res.swift === 80 && tempo.level.swiftCount === 1,
    'swift find inside the window pays 40 x multiplier');
  logic.tick(tempo, 12);
  const tSecond = data.SCENES[0].diffs[1];
  res = logic.guess(tempo, tSecond.x, tSecond.y, 0);
  assert(res.swift === 0 && tempo.level.swiftCount === 1,
    'slow find earns no swift bonus');
  const gear = data.SCENES[0].diffs.find(
    (d: { id: string }) => d.id === 'gear');
  res = logic.guess(tempo, gear.x, gear.y + 75, 0);
  assert(res.result === 'wrong' && res.warm === true,
    'miss just outside a circle is warm');
  res = logic.guess(tempo, 60, 440, 0);
  assert(res.result === 'wrong' && res.warm === false,
    'far miss is cold');

  // Campaign rank: titles follow total stars and name the next step.
  const ranked = logic.createCampaign('normal');
  ranked.stars = [3, 3, 2, 3];
  let rank = logic.campaignRank(ranked);
  assert(rank.stars === 11 && rank.title === 'Keeper of the Hours' &&
    rank.nextTitle === 'Master of Second Looks' &&
    rank.starsToNext === 1, 'rank at 11 stars names the last step');
  ranked.stars = [3, 3, 3, 3];
  rank = logic.campaignRank(ranked);
  assert(rank.title === 'Master of Second Looks' &&
    rank.nextTitle === null, 'rank at 12 stars is the top title');
  ranked.stars = [0, 0, 0, 0];
  rank = logic.campaignRank(ranked);
  assert(rank.title === 'Untested Eye' && rank.starsToNext === 1,
    'rank at 0 stars points at the first title');

  // Overlapping acceptance zones: Lantern Row's hat and candy jar sit
  // 72px apart, inside each other's click radius on Easy. A click
  // nearer the already-found hat but inside the candy zone must claim
  // the candy, not bounce off as "already".
  const overlap = logic.createCampaign('easy');
  logic.startLevel(overlap, 1);
  const hat = data.SCENES[1].diffs.find((d: { id: string }) => d.id === 'hat');
  const candy = data.SCENES[1].diffs.find(
    (d: { id: string }) => d.id === 'candy');
  assert(logic.guess(overlap, hat.x, hat.y, 0).result === 'found',
    'overlap setup finds the hat');
  const mx = hat.x + (candy.x - hat.x) * 0.42;
  const my = hat.y + (candy.y - hat.y) * 0.42;
  res = logic.guess(overlap, mx, my, 0);
  assert(res.result === 'found' && res.diff.id === 'candy',
    'overlap click claims the unfound difference');

  // Second Look: the flip is rationed, guessing is eyes-only while
  // it shows, and it expires back to the changed picture.
  const blinkCamp = logic.createCampaign('normal');
  logic.startLevel(blinkCamp, 0);
  let bres = logic.useBlink(blinkCamp);
  assert(bres.result === 'blink' && logic.blinkActive(blinkCamp),
    'second look flips the panel');
  assert(logic.useBlink(blinkCamp).result === 'active' &&
    blinkCamp.level.blinksLeft === 2,
    'second look press while flipped costs nothing');
  const bFirst = data.SCENES[0].diffs[0];
  assert(logic.guess(blinkCamp, bFirst.x, bFirst.y, 0).result === 'blink' &&
    blinkCamp.level.found.size === 0,
    'no guessing during a second look');
  logic.tick(blinkCamp, 1.3);
  assert(!logic.blinkActive(blinkCamp), 'second look flips back');
  assert(logic.guess(blinkCamp, bFirst.x, bFirst.y, 0).result === 'found',
    'guessing works again after the flip');
  logic.useBlink(blinkCamp);
  logic.tick(blinkCamp, 1.3);
  logic.useBlink(blinkCamp);
  logic.tick(blinkCamp, 1.3);
  assert(logic.useBlink(blinkCamp).result === 'none',
    'second looks run out');

  // Progress persistence round-trips, and a corrupt save is clamped
  // instead of trusted.
  const savedCamp = logic.createCampaign('hard');
  savedCamp.stars = [3, 2, 0, 1];
  savedCamp.bestScore = [2840, 1960, 0, 900];
  savedCamp.unlocked = 3;
  const restored = logic.createCampaign('normal');
  logic.restoreProgress(restored, logic.serializeProgress(savedCamp));
  assert(restored.stars.join() === '3,2,0,1' &&
    restored.totalScore === 5700 && restored.unlocked === 3 &&
    restored.difficulty.id === 'hard',
    'progress save round-trips');
  const corrupt = logic.createCampaign('normal');
  logic.restoreProgress(corrupt,
    { stars: [99, -1, 'x'], bestScore: [1e9], unlocked: 99,
      difficultyId: 'nope' });
  assert(corrupt.stars.join() === '3,0,0,0' &&
    corrupt.bestScore[0] === 1000000 && corrupt.unlocked === 4 &&
    corrupt.difficulty.id === 'normal',
    'corrupt progress save is clamped');
  logic.restoreProgress(corrupt, null);
  assert(corrupt.stars.join() === '3,0,0,0', 'missing save is ignored');

  // Timeout loss.
  logic.startLevel(campaign, 1);
  logic.tick(campaign, campaign.level.secondsTotal + 1);
  assert(campaign.screen === 'lost', 'timer expiry loses');
  assert(campaign.level.loseReason === 'time', 'timeout reason recorded');

  // Hearts-out loss, and pause freezing the clock.
  logic.startLevel(campaign, 2);
  logic.togglePause(campaign);
  const frozen = campaign.level.secondsLeft;
  logic.tick(campaign, 30);
  assert(campaign.level.secondsLeft === frozen, 'pause freezes the timer');
  logic.togglePause(campaign);
  for (let i = 0; i < campaign.difficulty.hearts; i++) {
    logic.guess(campaign, 300, 440, 0);
  }
  assert(campaign.screen === 'lost', 'running out of hearts loses');
  assert(campaign.level.loseReason === 'hearts', 'hearts reason recorded');

  // A flawless final scene completes the campaign with three stars.
  logic.setDifficulty(campaign, 'easy');
  logic.startLevel(campaign, 3);
  for (const diff of data.SCENES[3].diffs) {
    logic.guess(campaign, diff.x, diff.y, 1);
  }
  assert(campaign.screen === 'campaign', 'final scene completes campaign');
  assert(campaign.level.stars === 3, 'flawless scene earns three stars');

  // The hand-in pictures must satisfy the scorer's caps before the
  // dossier is ever built: 3-4 PNGs, each at most 256 KiB.
  const shotsDir = join(here, 'screenshots');
  const shots = readdirSync(shotsDir).filter((f) => f.endsWith('.png'));
  assert(shots.length >= 3 && shots.length <= 4,
    'three or four screenshots, found ' + shots.length);
  for (const shot of shots) {
    const path = join(shotsDir, shot);
    assert(statSync(path).size <= 262144, shot + ' within 256 KiB');
    const magic = readFileSync(path).subarray(0, 8);
    assert(magic.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      shot + ' is a real PNG');
  }

  console.log('selftest ok: 4 scenes, 36 differences, ' +
    'find/miss/warm/swift/hint/second-look/progress/rank/win/' +
    'timeout/hearts/pause/campaign all verified; ' + shots.length +
    ' screenshots within caps');
}

if (process.argv.includes('--selftest')) {
  await selftest();
} else {
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'),
      { recursive: true });
  }
  // The scorer's own caps: only text_max_bytes shapes the bytes; the
  // others refuse an entry the scorer would refuse (more than 4
  // screenshots or one over 256 KiB; more than 993 files in game/ or
  // 48 MiB of game files in all, or a path under game/ over 1000 bytes).
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }),
  );
  console.log('handed in: game/ + screenshots/ + dossier.json -> ' + out);
}
