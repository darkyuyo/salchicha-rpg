import { matrix, Painter, type Matrix } from './grid.ts';

/** Head pieces rest on row 11; body pieces hang from row 1; weapons are held by their lower left corner. */
export const ITEM_ART: Record<string, Matrix> = {
  colander: matrix(`
.
.
.
.
.....oooooo...
...oommmmmmoo.
..ommommommommo
..ommmmmmmmmMo
oommommommoMMoo
ommmmmmmmmMMMMo
.ooooooooooooo
`.replace('ommommommommo', 'ommommommoMo')),
  beanie: matrix(`
.
.
.....oooo.....
....owwwwo....
....owwWWo....
...oorrrroo...
..orrrrrrrro..
..orrRrrRrrRo.
.orrRrrRrrRrro
.owwwwwwwwwwWo
.oWWWWWWWWWWWo
..ooooooooooo.
`),
  partyHat: matrix(`
.....yoy......
......yo......
.....ouuo.....
.....oyyo.....
....orrrro....
....oyyyyo....
...ouuuuuuo...
...oyyyyyyo...
..orrrrrrrro..
..oyyyyyyyyo..
.oiwiwiwiwiwo.
..oooooooooo..
`),
  pot: matrix(`
.
.
.
..ooooooooo...
.oMMMMMMMMMo..
.oEEEEEEEEEo..
.oEeEEEEEEDooo
ooEeEEEEEEDEEo
oEEeEEEEEEDooo
ooEEEEEEEEDo..
.oDDDDDDDDDo..
..ooooooooo...
`),
  headphones: matrix(`
.
.
.
....ooooooo...
...oEEEEEEEo..
..oEeoooooEEo.
..oEo.....oEo.
..oEo......oo.
.ooooo........
.occco........
.ocCco........
.occCo........
.ocCCo........
.ooooo........
`),
  crown: matrix(`
.
.
.
...o...o...o..
..oyo.oyo.oyo.
..oyo.oyo.oyo.
..oyyoywyoyyo.
..oyyyyyyyyyo.
..oyrYycyYryo.
..oYYYYYYYYYo.
..owWwwWwwWwo.
..ooooooooooo.
`),
  rebaseHelm: matrix(`
ooo...........
orroo.........
orrrroooo.....
.orrrrrrroo...
.oRrooooorro..
..oooyyyyoo...
...oyywyyyyo..
..oyywyyyyyYo.
..oyyyyyyyyYo.
..oyyyoooooYo.
..oYccccccccYo
..ooooooooooo.
`),
  sweater: matrix(`
.
ooooooooooooo.
orrwrrwrrwrrRo
orrrrrrrrrrrRo
owwrwwrwwrwwRo
orrrrrrrrrrrRo
orwrrwrrwrrwRo
orrrrrrrrrrrRo
oRRRRRRRRRRRRo
ooooooooooooo.
`),
  raincoat: matrix(`
...........ooo
.oooooooooyyyo
oyyyyyyyyyyyyo
oyyyyyyyyyyyYo
oyyyoyyyyoyyYo
oyyyyyyyyyyyYo
oyyyyyyyyyyyYo
oyyyyyyyyyyYYo
oyYyyYyyYyyYYo
oYYYYYYYYYYYYo
.oooooooooooo.
`),
  vest: matrix(`
.
...oooooooooo.
..offfffffffRo
..offfyyfffffo
..offfyyfffffo
..oyyyyyyyyyyo
..offfyyfffffo
..offfyyfffffo
..offfffffffo.
...ooooooooo..
`),
  cardboard: matrix(`
.
oooooooooooooo
oaaaaaaaaaaaao
oawwaaaaaakaao
oawwaaaaakkkao
oaaaaaaaaakaao
oyyyyyyyyyyyyo
oaaaaaaaaaaaAo
oaaaaaaaaaaaAo
oAAAAAAAAAAAAo
oooooooooooooo
`),
  fridayCape: matrix(`
oooo......oooo
ouuuooooouuuyo
ouuuuuuuuuuuuo
ouUuuuUuuuuuo.
ouUuuuUuuUuuo.
ouuUuuuUuuuo..
.ouUuuuUuuo...
.ouuUuuuuo....
..ouuUuuo.....
...ooooo......
`),
  bun: (() => {
    const p = new Painter(20, 14);
    p.ellipse(9, 4, 8.6, 3.2, 'f').ellipse(9, 3, 6.5, 1.4, 'y').ellipse(9, 10, 8.6, 2.6, 'f').ellipse(9, 11, 7, 1.4, 'Y');
    for (const x of [4, 8, 12]) p.dot(x, 3, 'w');
    p.outline();
    for (let x = 2; x < 17; x++) p.dot(x, 7 + (x % 4 < 2 ? 0 : 1), 'r');
    return p.done();
  })(),
  starMantle: matrix(`
......oooooooo
...oooPPPPPPyo
.ooPPPyPPPPPPo
oPPPPyyyPPPPPo
oPcPPPyPPPcPPo
oPPPPPPPPPPPPo
oPPyPPPcPPPPo.
oPPPPPPPPyPPo.
oyPPPcPPPPPo..
.oyyyPPPPyo...
..oooyyyyoo...
.....oooo.....
`),
  stick: matrix(`
.........oo.
........oao.
.....oooaao.
.....ooaao..
......oaao..
.....oaao...
.....oaaooo.
....oaaaaao.
....oaaooo..
...oaAo.....
..oaAo......
..oao.......
.oao........
.oo.........
`),
  slipper: matrix(`
.
.
.
........ooo.
......oouuuo
....oouuuuuo
..oouwuuuuo.
.ouuuuuooo..
ouuuuookko..
oUuuuukkko..
oUUuuuUUo...
.oooooooo...
`),
  duck: matrix(`
.
.
.
....oooo....
...oyyyyo...
...oykyyooo.
...oyyyyffo.
.oooyyyyoo..
oyyyyyyyo...
oyyYYyyyyo..
.oyyyyyyYo..
..oYYYYYo...
...ooooo....
`),
  broom: matrix(`
......ooooo.
.....oyyyyyo
.....oyYyYyo
.....oyYyYyo
.....oyYyYyo
.....orrrro.
......oaao..
.....oao....
.....oao....
....oao.....
...oao......
..oao.......
.oao........
.oo.........
`),
  keyboard: matrix(`
.
.
.........ooo..
.......ooEEEo.
.....ooEEwEEDo
...ooEwEEEwEDo
.ooEEEEwEEEDo.
oEwEEwEEEEDo..
oEEwEEEcEDo...
.oEEEwEEDo....
..oEEEEDo.....
...oDDDo......
....ooo.......
`),
  mergeBone: matrix(`
.........ooo..
........owwwo.
........owwwoo
.......oowwwwo
......owwwwwwo
.....owwwoowo.
....owwwo.oo..
...owwwo......
.oowwwo.......
owwwwo........
owwwwo........
.owwwo........
..owWo........
...oo.........
`),
  kernelSword: matrix(`
..........oooo
.........occwo
........occwco
.......occwco.
......occwco..
.....occwco...
.oo.occwco....
.oyoccwco.....
..oyywco......
..orryyo......
.oao.oyyo.....
oao...ooo.....
oo............
`),
  rope: matrix(`
oooooooo
aAaAaAao
AaAaAaAo
oooaAooo
...oao..
...oo...
`),
  bandana: matrix(`
oooooooo
rwrrwrro
rrrwrrRo
orwrrRo.
.orrRo..
..oRo...
...o....
`),
  bell: matrix(`
oooooooo
rrrrrrro
oooyyooo
..oyyyo.
..oykYo.
...ooo..
`),
  bowTie: matrix(`
oooooooo
rrrrrrro
oooooooo
.orrorro
.orroRRo
.oRoooRo
..o...o.
`),
  qaTag: matrix(`
oooooooo
uuuuuuuo
ooommooo
..owwwmo
..owgwmo
..owwmmo
...oooo.
`),
  kibbleChain: matrix(`
.oo.oo.oo
oaaoaaoaao
oaAoaAoaAo
.oooaaooo
...oaaAo.
...oaAAo.
....ooo..
`),
  coffeeAmulet: matrix(`
oooooooo
yyyyyyyo
oooyoooo
.owwwwoo
.oaAaowo
.owwwwoo
.oWwwWo.
..oooo..
`),
};
