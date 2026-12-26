import { matrix, Painter, recolor, type Matrix } from './grid.ts';

const GLYPHS: Record<string, string> = {
  '0': '### #.# #.# #.# ###', '1': '.#. ##. .#. .#. ###', '2': '### ..# ### #.. ###', '3': '### ..# .## ..# ###',
  '4': '#.# #.# ### ..# ..#', '5': '### #.. ### ..# ###', '6': '### #.. ### #.# ###', '7': '### ..# .#. .#. .#.',
  '8': '### #.# ### #.# ###', '9': '### #.# ### ..# ###', '+': '... .#. ### .#. ...', '-': '... ... ### ... ...',
  '!': '.#. .#. .#. ... .#.', X: '#.# #.# .#. #.# #.#', P: '### #.# ### #.. #..', x: '... #.# .#. #.# ...',
};

function d20(turn: number): Matrix {
  const p = new Painter(21, 21);
  const at = (deg: number, r: number): [number, number] => [10 + r * Math.sin((deg * Math.PI) / 180), 10 - r * Math.cos((deg * Math.PI) / 180)];
  p.polygon([0, 60, 120, 180, 240, 300].map((a) => at(a + turn, 9.6)), 'R');
  p.polygon([0, 120, 240].map((a) => at(a + turn, 9.4)), 'r');
  return p.outline().done();
}

const sparkle = matrix(`
..y..
..y..
yywyy
..y..
..y..
`);

export const EFFECTS: Record<string, Matrix> = {
  ...Object.fromEntries(Object.entries(GLYPHS).map(([glyph, rows]) => {
    const p = new Painter(5, 7);
    p.stamp(rows.split(' ').map((row) => row.replaceAll('#', 'w')), 1, 1);
    return [`glyph.${glyph}`, p.outline().done()];
  })),
  'd20.0': d20(0),
  'd20.1': d20(30),
  'd20.2': d20(60),
  'd20.3': d20(90),
  sparkle,
  'sparkle.small': matrix(`
.y.
ywy
.y.
`),
  'spark.magic': recolor(sparkle, { y: 'c' }),
  heart: matrix(`
.oo.oo.
oiroiro
orrrrro
orrrrro
.orrro.
..oro..
...o...
`),
  z: matrix(`
wwww
..w.
.w..
wwww
`),
  'poof.0': matrix(`
....www....
..wwwwwww..
.wwwWwwwww.
.wwwwwwWww.
wwWwwwwwwww
wwwwwwwwwWw
.wwwwWwwww.
.wwwwwwwww.
..wwwwwww..
....www....
`),
  'poof.1': matrix(`
...w...w...
.www....ww.
.ww.......w
...........
w..........
ww........w
.w.......ww
...........
.ww....ww..
...w...w...
`),
  slash: matrix(`
........ww
......www.
....wwwc..
...wwwc...
..wwwc....
..wwc.....
.wwc......
.wc.......
wc........
`),
  fireball: matrix(`
..fff.....
.fyyyf.f..
fyywyyffr.
fywwyyffrr
fyywyyffr.
.fyyyf.r..
..fff.....
`),
  kibble: matrix(`
.aa.
aaaA
aaAA
.AA.
`),
};
