import { matrix, Painter, type Matrix } from './grid.ts';

const slime = matrix(`
......oooooo......
....oogggggoo.....
...ogvvgggggggo...
..ogvwvggggggggo..
.oggvvgggggggggGo.
.ogggokkgggokkgGo.
oggggokwgggokwggGo
oggggokkgggokkggGo
ogggggggkkkgggggGo
oGggggggkrkggggGGo
oGGgggggggggggGGGo
.oGGGGGGGGGGGGGGo.
..oooooooooooooo..
`);
const slimeFlat = matrix(`
....................
......oooooooo......
...ooogggggggooo....
..ogvvggggggggggoo..
.ogvwvgggggggggggGo.
.oggvokkgggokkgggGo.
ogggggokwgggokwgggGo
ogggggokkgggokkgggGo
oGgggggggkkkgggggGGo
oGGgggggggggggggGGGo
.oGGGGGGGGGGGGGGGGo.
..oooooooooooooooo..
`);

const goblin = matrix(`
.....ooooooo......
....oMMmmmMMo.....
...oMmmmmmmmMo....
oo.ooooooooooo.oo.
ogoogggggggggoogo.
oggogyyggggyygoggo
.oGgykyggggykygGo.
..ogyyygGGgyyygo..
..oGggggGGggggGo..
...ogwoooooowgo...
...oGgwoooowgGo...
....ooggggggoo....
...oaaAaaaaAaao...
..ogoaaAaaAaaogo..
..ogoaaaAAaaaogo..
.oGo.oyyyyyyo.oGo.
.oo..oAAooAAo..oo.
....oggo..oggo....
....oooo..oooo....
`);
const goblinClub = (raised: boolean): Matrix => {
  const p = new Painter(26, 21);
  p.stamp(goblin, 8, raised ? 1 : 2);
  const club = matrix(`
.ooo...
oaaao..
oawaao.
oaaaao.
.oaaaao
..ooaao
....oao
`);
  p.stamp(club, raised ? 3 : 2, raised ? 6 : 10);
  return p.done();
};

const imp = (up: boolean): Matrix => {
  const p = new Painter(18, 17);
  p.stamp(matrix(`
oo......oo..
oro....oro..
oriooooiro..
orRrrrrRro..
.orrrrrrro..
.orywrrywo..
.orkkrrkko..
.orrrrrrrkk.
..orrwowroo.
...orrrro...
...oRrrrro..
..orrrrrro..
..oroorooro.
..oo.oo.oo..
`), 5, 2);
  p.stamp(up ? matrix(`
oo...
oRoo.
oRRRo
.oRRo
..oo.
`) : matrix(`
.ooo.
oRRRo
oRRo.
oRo..
oo...
`), 1, up ? 6 : 9);
  return p.done();
};

/** Dependency Hydra: three necks that come out of a badly packed box. */
function hydra(frame: number): Matrix {
  const p = new Painter(48, 42);
  const sway = frame ? 1 : -1;
  p.limb([[38, 34], [44, 30], [44, 24]], 3, 1, 'G');
  p.ellipse(27, 33, 13, 7, 'g').ellipse(27, 36, 10, 4, 'v');
  const necks: [number, number][] = [[8, 17 + sway], [20 + sway, 8], [35, 11 - sway]];
  necks.forEach(([x, y], i) => p.limb([[20 + i * 6, 30], [x + 7, y + 12], [x + 4, y + 3]], 4, 2.6, i === 1 ? 'g' : 'G'));
  p.outline();
  for (const [x, y] of necks) {
    const h = new Painter(15, 12);
    h.ellipse(8, 5, 4.5, 3.8, 'g').ellipse(4, 7, 3.5, 2.4, 'g').rect(1, 8, 6, 1, 'R').dot(2, 9, 'w').dot(5, 9, 'w');
    h.dot(9, 1, 'y').dot(11, 2, 'y').dot(12, 4, 'y').rect(6, 3, 2, 2, 'y').dot(6, 4, 'k').dot(1, 6, 'G');
    p.stamp(h.outline().done(), x - 4, y - 3);
  }
  p.rect(14, 33, 26, 8, 'a').rect(14, 33, 26, 1, 'y').rect(14, 40, 26, 1, 'A').rect(25, 33, 4, 8, 'A');
  p.rect(17, 36, 5, 3, 'w').rect(18, 37, 3, 1, 'R');
  for (let y = 32; y < 42; y++) p.dot(13, y, 'o').dot(40, y, 'o');
  p.rect(13, 41, 28, 1, 'o');
  return p.done();
}

/** Legacy Dragon: old, bearded, full of patches and with reading glasses. */
function dragon(frame: number): Matrix {
  const p = new Painter(48, 42);
  const wing = frame ? 3 : 0;
  p.limb([[36, 33], [44, 36], [46, 29]], 3, 1, 'R');
  p.polygon([[25, 22], [28, 2 + wing], [34, 9 + wing], [40, 4 + wing], [41, 13 + wing], [47, 14 + wing], [36, 28]], 'R');
  p.limb([[26, 22], [29, 4 + wing]], 1, 0.6, 'f').limb([[29, 22], [40, 6 + wing]], 1, 0.6, 'f');
  p.ellipse(28, 30, 11, 9, 'r').ellipse(24, 32, 6, 7, 'y');
  for (const y of [28, 31, 34]) p.rect(19, y, 10, 1, 'Y');
  p.limb([[22, 26], [17, 18], [14, 13]], 4.5, 3.6, 'r');
  p.ellipse(13, 11, 6, 5, 'r').ellipse(6, 14, 5, 3, 'r');
  p.limb([[16, 7], [22, 2]], 1.4, 0.5, 'W').limb([[12, 6], [14, 1]], 1.4, 0.5, 'W');
  p.rect(18, 37, 7, 4, 'r').rect(31, 37, 7, 4, 'r');
  p.polygon([[3, 16], [11, 16], [9, 26], [6, 22]], 'w');
  p.outline();
  p.rect(2, 16, 8, 1, 'k').dot(2, 13, 'k');
  for (const x of [8, 13]) p.rect(x, 8, 4, 4, 'y').rect(x + 1, 9, 2, 2, 'w').dot(x + 1, 10, 'k');
  p.rect(12, 9, 1, 1, 'y');
  p.rect(31, 29, 5, 5, 'u').dot(31, 28, 'w').dot(36, 34, 'w').dot(30, 33, 'w').dot(36, 29, 'w');
  for (const x of [18, 21, 31, 34]) p.dot(x, 41, 'w');
  return p.done();
}

/** Null Lich: a crowned skull whose robe has nothing inside. */
function lich(frame: number): Matrix {
  const p = new Painter(48, 42);
  const y = frame;
  p.polygon([[22, 15 + y], [33, 15 + y], [42, 38], [37, 35], [34, 41], [29, 36], [24, 41], [20, 36], [13, 40]], 'P');
  p.polygon([[25, 19 + y], [30, 19 + y], [32, 34], [23, 34]], 'D');
  p.limb([[21, 20 + y], [14, 25 + y], [9, 22 + y]], 3, 2.4, 'p').limb([[34, 20 + y], [40, 25 + y], [40, 18 + y]], 3, 2.4, 'p');
  p.ellipse(27, 10 + y, 7, 6, 'w').rect(23, 14 + y, 8, 4, 'w');
  p.polygon([[19, 6 + y], [19, 0 + y], [23, 3 + y], [27, -2 + y], [31, 3 + y], [35, 0 + y], [35, 6 + y]], 'y');
  p.rect(8, 19 + y, 3, 3, 'w').rect(39, 15 + y, 3, 3, 'w');
  p.outline();
  p.rect(22, 9 + y, 4, 4, 'k').rect(28, 9 + y, 4, 4, 'k').dot(24, 10 + y, 'c').dot(23, 11 + y, 'c').dot(30, 10 + y, 'c').dot(29, 11 + y, 'c');
  p.dot(27, 14 + y, 'k');
  for (const x of [24, 26, 28, 30]) p.rect(x, 16 + y, 1, 2, 'k');
  p.dot(22, 4 + y, 'r').dot(27, 3 + y, 'c').dot(32, 4 + y, 'r');
  p.rect(9, 8 + y, 2, 32 - y, 'A').rect(8, 8 + y, 1, 32 - y, 'o').rect(11, 8 + y, 1, 32 - y, 'o');
  // The staff ends in an empty set.
  const orb = new Painter(13, 13);
  orb.ellipse(6, 6, 5, 5, 'c').ellipse(6, 6, 3, 3, 'D').limb([[2, 10], [10, 2]], 0.6, 0.6, 'c').outline();
  p.stamp(orb.done(), 3, y);
  return p.done();
}

export const CREATURES: Record<string, Matrix> = {
  'slime.0': slime,
  'slime.1': slimeFlat,
  'goblin.0': goblinClub(false),
  'goblin.1': goblinClub(true),
  'imp.0': imp(false),
  'imp.1': imp(true),
  'hydra.0': hydra(0),
  'hydra.1': hydra(1),
  'dragon.0': dragon(0),
  'dragon.1': dragon(1),
  'lich.0': lich(0),
  'lich.1': lich(1),
};
