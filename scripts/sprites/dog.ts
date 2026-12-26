import { matrix, type Matrix } from './grid.ts';

const head = matrix(`
....ooooo.........
...obhhhbo........
..obhbbbbbo.......
..obbbbbbbbo......
..obbbbbwkbbooo...
..obbbbbkkbbbbbonn
..obbbbbbbbhhhbbnn
..obbbbbbttttttttо
..obbbbbttttooooo.
..obbbbbsooo......
..obbbbbo.........
..obbbbbbo........
..obbbbbbo........
..obbbbbb.........
`.replace(/о/g, 'o'));

const withRows = (source: Matrix, rows: Record<number, string>): Matrix => source.map((row, y) => rows[y] ?? row);

/** Layers of the dog. The "middle" column is repeated to make it as long as needed. */
export const DOG_PARTS: Record<string, Matrix> = {
  rear: matrix(`
...oooooo
.oobbbbbb
obbhhhhhh
obbbbbbbb
obbbbbbbb
obbbbbbbb
obbssssss
.osssssss
..ooooooo
`),
  middle: matrix(`
o
b
h
b
b
b
s
s
o
`),
  front: matrix(`
oooooo...
bbbbbboo.
hhhhbbbbo
bbbbbbbbo
bbbbbbtto
bbbbbttto
sssssttto
ssssssto.
oooooo...
`),
  leg: matrix(`
bbbb.
obbo.
obbo.
obtto
ooooo
`),
  farLeg: matrix(`
ssss.
osso.
osso.
ossso
ooooo
`),
  'tail.0': matrix(`
oo....
obo...
obbo..
.obbo.
..obbo
...obb
`),
  'tail.1': matrix(`
......
.oo...
obbo..
obbbo.
.oobbo
...obb
`),
  'tail.2': matrix(`
......
......
......
ooooo.
obbbbo
.ooobb
`),
  head,
  'head.closed': withRows(head, { 4: '..obbbbbbbbbooo...', 5: '..obbbbbooobbbbonn' }),
  'head.hurt': withRows(head, { 3: '..obbbbobobo......', 4: '..obbbbbobbbooo...', 5: '..obbbbobobbbbbonn' }),
  'head.bark': withRows(head, { 7: '..obbbbbbtttttttto', 8: '..obbbbbttRRrrroo.', 9: '..obbbbbttiiioo...', 10: '..obbbbbottttto...', 11: '..obbbbbboooo.....' }),
  ear: matrix(`
.oddo.
oddddo
oddddo
oddddo
oddddo
oddddo
oddddo
.oddo.
..oo..
`),
  'ear.back': matrix(`
.ooo.....
oddddooo.
odddddddo
.oodddddo
...ooooo.
`),
};

/** What each class wears when nothing is equipped, keyed as class.slot. */
export const OUTFITS: Record<string, Matrix> = {
  'warrior.head': matrix(`
oo..........oo
owo........owo
owwo......owwo
.owwooooooowo.
..oommmmmmoo..
...ommmmmmMo..
..ommmmmmmMMo.
..oyyyyyyyyyo.
..ooooooooooo.
`),
  'warrior.body': matrix(`
..ooooooo..
.ommmmmmmo.
ommmwmmmmMo
ommmmmmmmMo
oyyyyyyyyyo
ommmmmmmmMo
.ommmmmmMo.
.oMMMMMMMo.
..ooooooo..
`),
  'warrior.weapon': matrix(`
.........ooo
........omwo
.......ommwo
......ommwo.
.....ommwo..
.oo.ommwo...
.oyommwo....
..oyywo.....
.oaoyyo.....
oao..oo.....
oo..........
`),
  'mage.head': matrix(`
..ooo.........
.ouuuoo.......
.oouuuuo......
...ouuuuo.....
...ouuyuuo....
..ouuuuuuo....
..ouyuuuuuo...
..oyyyyyyyo...
ooUuuuuuuuUoo.
oUUUUUUUUUUUUo
.ooooooooooooo
`),
  'mage.body': matrix(`
......oooooooo
...ooouuuuuuyo
.oouuuuuuuuuuo
ouuuyuuuuuuuuo
ouuuuuuuuyuuUo
ouuuuuuuuuuUo.
oUuuuyuuuuUo..
oUUuuuuuUUo...
.oUUUUUUoo....
..oooooo......
`),
  'mage.weapon': matrix(`
......ooo.
.....occco
....occwco
....occcco
.....occo.
.....oao..
.....oao..
....oao...
....oao...
...oao....
...oao....
..oao.....
..oao.....
.oao......
.oo.......
`),
  'warlock.head': matrix(`
.oo.......oo..
oRo.......oRo.
oRRo.....oRRo.
.oRRooooooRo..
..oRPPPPPPo...
..oPppppppPo..
.oPppppppppPo.
.oPpppoooooo..
.oPppo........
.oPppo........
.oPpppo.......
.oPppppo......
..oPpppo......
`),
  'warlock.body': matrix(`
....oooooooooo
.ooopppppppppo
oPppppppppppPo
oPpppgppppppPo
oPppgggpppppPo
oPpppgppppppPo
oPppppppppppPo
oPPpppPPpppPPo
oPPoPPPoPPPoPo
oPo.oPo.oPo.oo
oo...o...o....
`),
  'warlock.weapon': matrix(`
...oooo...
..ogvvgo..
.ogvwwvgo.
.ogvwwvgo.
..ogvvgo..
...oggo...
....oo....
..........
.oooo.....
owwwwo....
owowoo....
.owwo.....
..oo......
`),
  'rogue.head': matrix(`
....ooooo.....
...oEEEEEoo...
..oEEEEEEEEo..
..oEEEEEEEEEo.
..oEEEEEoooo..
ooDDDDDwkDDo..
rrDDDDDkkDDo..
Rroooooooooo..
`),
  'rogue.body': matrix(`
............ooo.
oooo.....ooorrro
orrrooooorrrrrro
oRrrrrrrrrrrrRRo
.ooRRrrrrRRRoo..
...ooooooooEEo..
......oEEEEEEo..
......oyyyyyyo..
......oEEEEEEo..
......oEEEEEo...
.......ooooo....
`),
  'rogue.weapon': matrix(`
.oo........
oyo.oooooo.
oyoommmmmwo
oyoomwwwwo.
oyo.ooooo..
.oo........
`),
  'cleric.head': matrix(`
..oyyyyyyo....
.oyoooooyyo...
..oyyyyyyo....
......o.......
.....owo......
....owwwo.....
...owwywwo....
...owyyywo....
..owwwywwwo...
..owwwwwwwo...
..oyyyyyyyo...
...ooooooo....
`),
  'cleric.body': matrix(`
.ooooooooooo.
owwwwwwwwwwWo
owwwwyywwwwWo
owwyyyyyywwWo
owwyyyyyywwWo
owwwwyywwwwWo
owwwwyywwwwWo
owwwwwwwwwwWo
oyyyyyyyyyyyo
.oWWWWWWWWWo.
.oyoyoyoyoyo.
..o.o.o.o.o..
`),
  'cleric.weapon': matrix(`
.....oooo..
....oyyyyo.
...oywyyyYo
...oyyyyyYo
...oyyyyyYo
..oyyyyyyYYo
...oooAAooo
...oao.oo..
..oao......
.oao.......
.oo........
`),
};
