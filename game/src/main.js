// Bootstrap: size the canvas for the display's pixel ratio, then hand
// over to the game shell. `?shot=title|play|hint|won` renders a fixed
// deterministic state — that is how the entry's screenshots are taken.

import { createGame, VIEW_W, VIEW_H } from './game.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

// Render at up to 2x for crisp lines on retina displays; screenshot
// mode stays at exactly 1280x720 so the captures match the design.
const ratio = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
canvas.width = VIEW_W * ratio;
canvas.height = VIEW_H * ratio;
const ctx = canvas.getContext('2d');
ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

createGame(canvas, { shot });
