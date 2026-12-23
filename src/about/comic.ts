import { wobblyPath, type Point } from '../scene/wobble.ts';

/** Ballpoint on notebook paper. All characters and jokes are original. */

const line = (...points: Point[]) => `<path d="${wobblyPath(points)}"/>`;
const circle = (x: number, y: number, r: number): string => {
  const points: Point[] = [];
  // Overshoots a little, the way a hand-drawn circle never quite closes.
  for (let i = 0; i <= 13; i++) {
    const a = -1.2 + (i / 12) * 2 * Math.PI;
    points.push([x + r * Math.cos(a) * (1 + i / 120), y + r * Math.sin(a)]);
  }
  return line(...points);
};
const dot = (x: number, y: number) => `<circle class="blob" cx="${x}" cy="${y}" r="1.7"/>`;
const words = (x: number, y: number, text: string, size = 15, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${text}</text>`;
const middle = 'text-anchor="middle"';

const beer = (x: number, y: number) =>
  line([x, y], [x + 1, y + 13], [x + 10, y + 13], [x + 11, y], [x, y]) +
  line([x + 11, y + 3], [x + 16, y + 4], [x + 15, y + 9], [x + 10, y + 10]) +
  line([x - 1, y], [x + 3, y - 4], [x + 6, y - 1], [x + 9, y - 4], [x + 12, y]);

type Who = 'tolerances' | 'spreadsheet' | 'depends' | 'intern' | 'neighbor';
type Mouth = 'happy' | 'sad' | 'flat' | 'yell';
type Arms = 'beer' | 'down' | 'shrug' | 'up' | 'point';

const mouthAt = (x: number, y: number, mouth: Mouth): string => {
  if (mouth === 'yell') return circle(x, y + 1, 4);
  const bend = { happy: 3, sad: -3, flat: 0 }[mouth];
  return `<path d="M${x - 5} ${y - bend / 2} Q${x} ${y + bend * 1.5} ${x + 5} ${y - bend / 2}"/>`;
};

const HEADGEAR: Readonly<Record<Who, (x: number, y: number) => string>> = {
  // A flat-top, level to within a thousandth.
  tolerances: (x, y) =>
    line([x - 12, y - 7], [x - 12, y - 19], [x + 12, y - 19], [x + 12, y - 7]) +
    line([x - 6, y - 19], [x - 6, y - 10]) +
    line([x + 5, y - 19], [x + 5, y - 10]),
  spreadsheet: (x, y) =>
    circle(x - 5, y - 2, 4.5) + circle(x + 6, y - 2, 4.5) + line([x - 1, y - 2], [x + 2, y - 2]),
  depends: (x, y) =>
    line(
      [x - 11, y + 4],
      [x - 7, y + 17],
      [x - 2, y + 12],
      [x + 2, y + 19],
      [x + 6, y + 12],
      [x + 11, y + 4],
    ),
  intern: (x, y) =>
    line([x - 13, y - 6], [x + 20, y - 7]) +
    line([x - 11, y - 7], [x - 6, y - 17], [x + 7, y - 17], [x + 11, y - 7]),
  // Hair rollers and fury.
  neighbor: (x, y) =>
    circle(x - 9, y - 13, 4) +
    circle(x, y - 16, 4) +
    circle(x + 9, y - 13, 4) +
    line([x - 9, y - 7], [x - 2, y - 4]) +
    line([x + 9, y - 7], [x + 2, y - 4]),
};

/** `y` is the floor. Everyone is about 78 units tall. */
function person(who: Who, x: number, y: number, mouth: Mouth, arms: Arms): string {
  const head = y - 64;
  const shoulder = y - 45;
  const armLines: Readonly<Record<Arms, string>> = {
    beer:
      line([x, shoulder], [x - 13, shoulder + 14]) +
      line([x, shoulder], [x + 10, shoulder + 9], [x + 17, shoulder]) +
      beer(x + 14, shoulder - 13),
    down: line([x, shoulder], [x - 9, shoulder + 19]) + line([x, shoulder], [x + 9, shoulder + 19]),
    shrug:
      line([x, shoulder], [x - 13, shoulder + 5], [x - 19, shoulder - 7]) +
      line([x, shoulder], [x + 13, shoulder + 5], [x + 19, shoulder - 7]),
    up: line([x - 18, shoulder - 20], [x, shoulder], [x + 18, shoulder - 20]),
    point:
      line([x, shoulder], [x - 10, shoulder + 17]) + line([x, shoulder], [x + 26, shoulder - 8]),
  };
  return (
    circle(x, head, 13) +
    dot(x - 5, head - 2) +
    dot(x + 6, head - 2) +
    mouthAt(x, head + 6, mouth) +
    HEADGEAR[who](x, head) +
    line([x, y - 51], [x, y - 20], [x - 9, y]) +
    line([x, y - 20], [x + 9, y]) +
    armLines[arms]
  );
}

const log = (x: number, y: number, turn: number) =>
  `<rect class="log-shape" x="${x - 15}" y="${y - 6}" width="30" height="12" rx="6" transform="rotate(${turn} ${x} ${y})"/>`;

const W = 320;
const H = 270;

function panel(caption: string, description: string, body: string): string {
  let rules = '';
  for (let y = 50; y < H; y += 20) rules += `<path class="rule" d="M0 ${y} H${W}"/>`;
  return `<li><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${caption} ${description}">
<rect class="sheet" width="${W}" height="${H}"/>${rules}<path class="margin" d="M22 0 V${H}"/>
<g class="pen">${body}</g>${words(30, 25, caption, 17)}</svg></li>`;
}

const PANELS: readonly string[] = [
  panel(
    'ONE NIGHT. SEVERAL ENGINEERS.',
    'Four stick figures hold beers. They are labeled Tolerances, Spreadsheet, It Depends and The Intern. One says: I like beer. Another says: Concur. Another says: Beer is within spec.',
    line([30, 226], [306, 226]) +
      person('tolerances', 62, 226, 'happy', 'beer') +
      person('spreadsheet', 130, 226, 'happy', 'beer') +
      person('depends', 198, 226, 'happy', 'beer') +
      person('intern', 264, 226, 'happy', 'beer') +
      words(40, 62, 'I LIKE BEER.') +
      line([66, 70], [64, 128]) +
      words(130, 88, 'CONCUR.') +
      line([148, 95], [138, 134]) +
      words(180, 118, 'BEER IS WITHIN SPEC.', 14) +
      line([214, 124], [206, 140]) +
      words(62, 246, 'TOLERANCES', 11, middle) +
      words(130, 246, 'SPREADSHEET', 11, middle) +
      words(198, 246, 'IT DEPENDS', 11, middle) +
      words(264, 246, 'THE INTERN', 11, middle),
  ),
  panel(
    'MEANWHILE, DOWNSTAIRS...',
    'A furious neighbor in hair rollers bangs on the ceiling with a broom and yells: I can hear you liking it! Red letters read: Complaint number 47.',
    line([22, 78], [320, 78]) +
      line([22, 83], [320, 83]) +
      line([30, 238], [306, 238]) +
      person('neighbor', 96, 238, 'yell', 'down') +
      line([96, 193], [120, 193], [131, 180]) +
      line([128, 214], [138, 96]) +
      line([124, 96], [152, 98], [150, 86], [126, 85], [124, 96]) +
      line([112, 92], [104, 86]) +
      line([164, 92], [173, 86]) +
      words(46, 66, 'thump', 13) +
      words(152, 64, 'THUMP', 18) +
      words(156, 126, 'I CAN HEAR YOU') +
      words(156, 145, 'LIKING IT!') +
      line([152, 146], [118, 166]) +
      `<g class="red" transform="rotate(-9 236 200)">${words(236, 197, 'COMPLAINT', 27, middle)}${words(236, 222, 'NO. 47', 24, middle)}</g>`,
  ),
  panel(
    'HEROES SAD.',
    'Three engineers droop under a small rain cloud beside a spilled beer. One says: My tolerance has been exceeded. Another says: I made a chart of how sad.',
    line([30, 238], [306, 238]) +
      person('tolerances', 72, 238, 'sad', 'down') +
      person('spreadsheet', 160, 238, 'sad', 'down') +
      person('depends', 242, 238, 'sad', 'down') +
      circle(229, 124, 11) +
      circle(244, 117, 14) +
      circle(260, 125, 10) +
      line([227, 139], [223, 148]) +
      line([244, 138], [240, 148]) +
      line([261, 139], [258, 148]) +
      `<g transform="rotate(92 284 226)">${beer(280, 220)}</g>` +
      line([270, 242], [282, 246], [300, 243]) +
      words(30, 60, 'MY TOLERANCE HAS') +
      words(30, 78, 'BEEN EXCEEDED.') +
      line([66, 86], [70, 146]) +
      words(188, 72, 'I MADE A CHART') +
      words(188, 90, 'OF HOW SAD.') +
      line([204, 97], [177, 163]),
  ),
  panel(
    'IT WAS A WINDY NIGHT.',
    'Two engineers stand at the balcony rail under the moon, looking down. One says: How much wind would be required? The other says: Required for what? A third says nothing at all.',
    line([22, 226], [214, 226], [214, 233], [22, 233]) +
      line([203, 226], [203, 184], [212, 184], [212, 226]) +
      person('depends', 58, 226, 'flat', 'down') +
      person('intern', 112, 226, 'flat', 'shrug') +
      person('tolerances', 172, 226, 'happy', 'point') +
      `<path d="M282 50 A17 17 0 1 0 296 78 A14 14 0 0 1 282 50"/>` +
      line([306, 128], [262, 128], [254, 121], [261, 115]) +
      line([312, 146], [240, 146], [232, 153], [239, 160]) +
      line([304, 170], [250, 170]) +
      line([272, 200], [262, 194], [260, 204], [272, 200]) +
      words(98, 62, 'HOW MUCH WIND') +
      words(98, 80, 'WOULD BE REQUIRED?') +
      line([178, 88], [174, 132]) +
      words(30, 116, 'REQUIRED') +
      words(30, 133, 'FOR WHAT?') +
      line([92, 132], [104, 142]) +
      words(224, 252, '(DOWN)', 13),
  ),
  panel(
    'SCIENCE HAPPENED.',
    'An engineer points at a whiteboard covered in math: x is at least G plus c, a falling curve, and 17.1 miles per hour circled in red. The caption reads: nobody slept. The intern says: Is this billable?',
    line([30, 238], [306, 238]) +
      '<g transform="translate(0 -9)">' +
      line([118, 46], [304, 48], [302, 158], [116, 156], [118, 46]) +
      words(130, 72, 'x(12n) &#8805; G + c', 17) +
      words(130, 94, 'c = LOG + RAIL', 14) +
      line([232, 60], [232, 104], [292, 104]) +
      `<path d="M236 64 Q240 92 288 100"/>` +
      words(132, 138, '17.1 MPH!!', 22, 'class="red-text"') +
      `<g class="red">${line([122, 118], [190, 110], [246, 116], [248, 142], [190, 149], [126, 145], [121, 122])}</g></g>` +
      person('spreadsheet', 86, 238, 'happy', 'point') +
      person('intern', 240, 238, 'flat', 'beer') +
      words(114, 178, 'IS THIS BILLABLE?', 14) +
      line([212, 177], [225, 180]) +
      words(110, 258, '(NOBODY SLEPT.)', 13),
  ),
  panel(
    'NOW THEY KNOW.',
    'A log sails off the balcony in a gust and hits the neighbor on the head. Giant red letters read: LOGGED! The neighbor says: HEY! A caption reads: And now, so does the world.',
    line([22, 112], [104, 112], [104, 118], [22, 118]) +
      line([94, 112], [94, 84], [102, 84], [102, 112]) +
      `<g transform="translate(22 43) scale(0.88)">${person('tolerances', 40, 78, 'happy', 'up')}</g>` +
      line([22, 238], [246, 238], [246, 244], [22, 244]) +
      line([236, 238], [236, 210], [244, 210], [244, 238]) +
      person('neighbor', 84, 238, 'yell', 'up') +
      `<path class="dash" d="M286 58 Q258 128 122 160"/>` +
      log(116, 163, -24) +
      line([106, 146], [101, 137]) +
      line([118, 146], [120, 135]) +
      line([128, 152], [137, 145]) +
      words(30, 150, 'HEY!', 18) +
      line([306, 84], [270, 84]) +
      line([312, 98], [262, 98]) +
      `<g class="red" transform="rotate(-8 200 204)">${words(204, 206, 'LOGGED!', 40, middle)}</g>` +
      words(116, 60, 'AND NOW, SO DOES') +
      words(116, 78, 'THE WORLD.'),
  ),
];

export const comic = (): string => PANELS.join('');
