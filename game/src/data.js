// The Clockmaker's Second Look — level catalogue.
// Every scene is drawn twice from the same painter; the right-hand
// panel flips exactly the differences listed here. Coordinates live
// in panel space: 600 wide, 470 tall, origin at the panel's corner.
// `kind` names how the change reads to the player: a thing vanished,
// changed colour, moved, or appeared where nothing was before.
// `label` is the full sentence the message line announces; `chip` is
// the short name (at most eleven characters) that fits the checklist
// chip under the panels without truncation. `blinks` is how many
// Second Looks a difficulty grants: brief flips of the right panel
// back to the original picture.

export const PANEL_W = 600;
export const PANEL_H = 470;

export const DIFFICULTIES = {
  easy:   { id: 'easy',   label: 'Easy',   seconds: 300, hints: 5, hearts: 6, radius: 46, scoreMul: 1, blinks: 4 },
  normal: { id: 'normal', label: 'Normal', seconds: 210, hints: 3, hearts: 5, radius: 40, scoreMul: 2, blinks: 3 },
  hard:   { id: 'hard',   label: 'Hard',   seconds: 150, hints: 2, hearts: 4, radius: 34, scoreMul: 3, blinks: 2 },
};

export const SCENES = [
  {
    id: 'gearloft',
    name: 'The Gearloft at Midnight',
    short: 'Gearloft',
    place: 'Clocktower workshop, top floor',
    accent: '#e8b34b',
    blurb: 'Nine things in the old clockmaker\'s loft are not as she left them.',
    diffs: [
      { id: 'moon',    x: 118, y: 92,  r: 40, kind: 'changed', label: 'The moon filled in', chip: 'MOON' },
      { id: 'hands',   x: 438, y: 104, r: 44, kind: 'moved',   label: 'Clock hands jumped', chip: 'CLOCK HANDS' },
      { id: 'gear',    x: 528, y: 226, r: 42, kind: 'recolor', label: 'Great gear turned teal', chip: 'GREAT GEAR' },
      { id: 'jar',     x: 92,  y: 232, r: 36, kind: 'vanished', label: 'A shelf jar vanished', chip: 'SHELF JAR' },
      { id: 'lamp',    x: 302, y: 66,  r: 38, kind: 'changed', label: 'Hanging lamp went dark', chip: 'LAMP' },
      { id: 'cat',     x: 478, y: 392, r: 40, kind: 'recolor', label: 'Cat\'s collar changed', chip: 'CAT COLLAR' },
      { id: 'book',    x: 182, y: 228, r: 36, kind: 'recolor', label: 'One book spine repainted', chip: 'BOOK SPINE' },
      { id: 'bob',     x: 438, y: 238, r: 38, kind: 'changed', label: 'Pendulum bob reshaped', chip: 'PENDULUM' },
      { id: 'mug',     x: 268, y: 378, r: 36, kind: 'appeared', label: 'Steam over the mug', chip: 'MUG STEAM' },
    ],
  },
  {
    id: 'lantern-row',
    name: 'Lantern Row at Nine',
    short: 'Lantern Row',
    place: 'Night market, the sweet stalls',
    accent: '#ff7a59',
    blurb: 'The market is closing. Someone has been rearranging the stalls.',
    diffs: [
      { id: 'lantern', x: 150, y: 74,  r: 38, kind: 'recolor',  label: 'Paper lantern repainted', chip: 'LANTERN' },
      { id: 'awning',  x: 430, y: 178, r: 44, kind: 'recolor',  label: 'Awning stripes swapped', chip: 'AWNING' },
      { id: 'oranges', x: 148, y: 338, r: 42, kind: 'vanished', label: 'Oranges left the crate', chip: 'ORANGES' },
      { id: 'sign',    x: 312, y: 178, r: 38, kind: 'changed',  label: 'Stall sign lost its star', chip: 'STALL SIGN' },
      { id: 'balloon', x: 548, y: 96,  r: 40, kind: 'vanished', label: 'A balloon slipped away', chip: 'BALLOON' },
      { id: 'hat',     x: 398, y: 258, r: 38, kind: 'recolor',  label: 'Vendor\'s hat changed', chip: 'VENDOR HAT' },
      { id: 'candy',   x: 452, y: 305, r: 36, kind: 'moved',    label: 'Candy jar drained lower', chip: 'CANDY JAR' },
      { id: 'bulb',    x: 453, y: 57,  r: 34, kind: 'changed',  label: 'One string bulb died', chip: 'STRING BULB' },
      { id: 'cat2',    x: 520, y: 404, r: 38, kind: 'appeared', label: 'A second cat arrived', chip: 'SECOND CAT' },
    ],
  },
  {
    id: 'platform',
    name: 'Platform Seven at Dawn',
    short: 'Platform Seven',
    place: 'Steam station, first train out',
    accent: '#6fc3df',
    blurb: 'The 6:10 is boarding and the platform is quietly wrong.',
    diffs: [
      { id: 'smoke',   x: 128, y: 78,  r: 42, kind: 'changed',  label: 'Smoke rings became a cloud', chip: 'SMOKE' },
      { id: 'window',  x: 392, y: 212, r: 38, kind: 'vanished', label: 'A passenger left her window', chip: 'PASSENGER' },
      { id: 'tclock',  x: 528, y: 92,  r: 40, kind: 'moved',    label: 'Station clock hurried', chip: 'TOWER CLOCK' },
      { id: 'arrow',   x: 348, y: 117, r: 38, kind: 'moved',    label: 'Way-out arrow flipped', chip: 'ARROW' },
      { id: 'case',    x: 197, y: 422, r: 40, kind: 'recolor',  label: 'Suitcase repainted green', chip: 'SUITCASE' },
      { id: 'pigeon',  x: 470, y: 356, r: 36, kind: 'vanished', label: 'One pigeon flew off', chip: 'PIGEON' },
      { id: 'tlamp',   x: 64,  y: 210, r: 36, kind: 'changed',  label: 'Platform lamp went out', chip: 'LAMP' },
      { id: 'wheel',   x: 150, y: 322, r: 42, kind: 'recolor',  label: 'Driving wheel turned red', chip: 'BIG WHEEL' },
      { id: 'board',   x: 528, y: 252, r: 38, kind: 'changed',  label: 'Timetable lost a line', chip: 'TIMETABLE' },
    ],
  },
  {
    id: 'keeper',
    name: 'The Keeper\'s Kitchen',
    short: 'Keeper\'s Kitchen',
    place: 'Lighthouse cottage, storm night',
    accent: '#ffd166',
    blurb: 'Tea is poured, the storm is up, and the kitchen has shifted.',
    diffs: [
      { id: 'beam',    x: 150, y: 110, r: 44, kind: 'moved',    label: 'Lighthouse beam swung', chip: 'BEAM' },
      { id: 'kettle',  x: 522, y: 258, r: 38, kind: 'changed',  label: 'Kettle started steaming', chip: 'KETTLE' },
      { id: 'plate',   x: 92,  y: 238, r: 36, kind: 'vanished', label: 'A shelf plate vanished', chip: 'PLATE' },
      { id: 'herbs',   x: 330, y: 84,  r: 38, kind: 'recolor',  label: 'Hanging herbs dried brown', chip: 'HERBS' },
      { id: 'photo',   x: 528, y: 150, r: 38, kind: 'changed',  label: 'Framed photo lost its boat', chip: 'PHOTO BOAT' },
      { id: 'bread',   x: 250, y: 358, r: 40, kind: 'moved',    label: 'A bread slice slid away', chip: 'BREAD SLICE' },
      { id: 'rug',     x: 400, y: 428, r: 42, kind: 'recolor',  label: 'Rug stripe turned blue', chip: 'RUG STRIPE' },
      { id: 'plant',   x: 66,  y: 330, r: 38, kind: 'appeared', label: 'Window plant flowered', chip: 'PLANT' },
      { id: 'kcat',    x: 520, y: 396, r: 38, kind: 'changed',  label: 'Cat opened its eyes', chip: 'CAT EYES' },
    ],
  },
];

export const TOTAL_DIFFS = SCENES.reduce((n, s) => n + s.diffs.length, 0);

export function sceneById(id) {
  return SCENES.find((s) => s.id === id) || SCENES[0];
}
