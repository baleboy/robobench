// Hand-built cel portraits (SVG). Each returns markup for a 400x400 viewBox.
const INK = '#17121c';
const S = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, fill, w = 4, extra = '') => `<path d="${d}" fill="${fill}" ${w ? S(w) : 'stroke="none"'} ${extra}/>`;
const mir = (d) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (m, x, y) => `${400 - parseFloat(x)},${y}`);
const both = (d, fill, w = 4) => P(d, fill, w) + P(mir(d), fill, w);
const wrap = (inner, bg = '') => `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${bg}${inner}</svg>`;

// ------------------------------------------------------------------ KEN
const K = { skin: '#f6cba2', skinS: '#dd9c7c', hair: '#20203c', hel: '#f4f1e8', helS: '#b4bbd8', red: '#dc2b1c', redS: '#96182a', gold: '#f9c61c', goldS: '#c98510', suit: '#dc2b1c', white: '#f4f1e8' };

function kenEyes(kind) {
  if (kind === 'pain') {
    const l = `<path d="M142,212 L188,222 M146,232 L186,224" fill="none" ${S(6)}/>`;
    return l + `<path d="${mir('M142,212 L188,222 M146,232 L186,224')}" fill="none" ${S(6)}/>`;
  }
  const wide = kind === 'wide';
  const scl = wide ? 'M138,216 Q162,190 193,211 Q190,238 165,241 Q143,237 138,216 Z' : 'M141,215 Q164,198 191,212 Q187,232 165,235 Q146,232 141,215 Z';
  const lid = wide ? 'M134,216 Q162,186 196,210' : 'M137,215 Q164,194 194,211';
  const r = wide ? 10 : 12.5;
  const eye = (flip) => {
    const fx = (x) => (flip ? 400 - x : x);
    const cx = fx(flip ? 163 : 168), cy = wide ? 216 : 216;
    return P(flip ? mir(scl) : scl, '#fff', 3)
      + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#3b2a1e" ${S(2.5)}/>`
      + `<circle cx="${cx}" cy="${cy}" r="${r * 0.48}" fill="#0c0a10"/>`
      + `<circle cx="${cx - 4}" cy="${cy - 5}" r="${r * 0.34}" fill="#fff"/>`
      + `<path d="${flip ? mir(lid) : lid}" fill="none" ${S(8)}/>`;
  };
  return eye(false) + eye(true);
}
function kenBrows(kind) {
  const d = kind === 'angry' ? 'M132,176 L192,203 L194,217 L134,192 Z' : kind === 'pain' ? 'M136,200 L190,184 L192,197 L138,214 Z' : 'M136,186 L190,196 L192,208 L138,200 Z';
  return both(d, K.hair, 3);
}
function kenMouth(kind, jd) {
  switch (kind) {
    case 'shoutA': return P(`M160,268 Q200,256 240,268 L229,${308 + jd} Q200,${324 + jd} 171,${308 + jd} Z`, '#6e1020')
      + `<ellipse cx="200" cy="${300 + jd}" rx="19" ry="10" fill="#e8626e" ${S(2.5)}/>`
      + P('M166,270 Q200,259 234,270 L231,283 Q200,273 169,283 Z', '#fff', 3)
      + `<path d="M184,275 L185,264 M200,273 L200,262 M216,275 L215,264" fill="none" ${S(1.5)}/>`;
    case 'shoutB': return P(`M166,272 Q200,262 234,272 L226,${298 + jd} Q200,${310 + jd} 174,${298 + jd} Z`, '#6e1020')
      + `<ellipse cx="200" cy="${294 + jd}" rx="15" ry="7" fill="#e8626e" ${S(2.5)}/>`
      + P('M171,274 Q200,265 229,274 L227,285 Q200,277 173,285 Z', '#fff', 3);
    case 'open': return P('M176,278 Q200,272 224,278 Q217,300 200,300 Q183,300 176,278 Z', '#6e1020')
      + P('M181,279 Q200,274 219,279 L217,286 Q200,282 183,286 Z', '#fff', 2.5);
    case 'grit': return P('M170,274 L230,270 L229,294 L171,297 Z', '#fff', 4) + `<path d="M172,285 L229,282 M185,274 L185,296 M200,272 L200,296 M215,271 L215,295" fill="none" ${S(2.5)}/>`;
    case 'smile': return `<path d="M172,278 Q200,296 230,274" fill="none" ${S(5)}/><path d="M190,298 L210,296" fill="none" ${S(3)}/>`;
    default: return `<path d="M174,283 Q200,277 226,283" fill="none" ${S(5)}/><path d="M190,295 L210,295" fill="none" ${S(3)}/>`;
  }
}
export function ken(o = {}) {
  const { brows = 'normal', eyes = 'normal', mouth = 'closed', helmet = true } = o;
  const jd = mouth === 'shoutA' ? 18 : mouth === 'shoutB' ? 9 : 0;
  let s = '';
  // suit + neck
  s += P('M20,400 L58,342 Q120,316 165,324 L235,324 Q280,316 342,342 L380,400 Z', helmet ? K.suit : '#2e6fd0');
  s += P('M342,342 L380,400 L290,400 Q320,370 300,332 Z', helmet ? K.redS : '#1f4a9a', 0);
  s += P('M166,286 L166,338 Q200,352 234,338 L234,286 Z', K.skin);
  s += P('M166,300 Q200,340 234,300 L234,288 L166,288 Z', K.skinS, 0);
  s += P('M140,326 Q200,356 260,326 L268,350 Q200,384 132,350 Z', K.white);
  if (helmet) s += P('M186,360 L200,392 L214,360 Z', K.gold, 3);
  else s += P('M150,338 Q200,372 250,338 L262,352 Q200,396 138,352 Z', K.red) + P('M236,350 L262,352 L250,338 Z', K.redS, 0);
  // helmet shell (or the hero's unruly hair)
  if (!helmet) {
    s += P('M118,236 L98,200 L120,182 L90,152 L116,134 L92,100 L126,98 L114,60 L150,74 L154,32 L184,58 L204,20 L222,58 L252,32 L256,74 L290,60 L278,98 L310,102 L286,134 L312,152 L282,180 L302,202 L282,236 Z', K.hair);
    s += both('M128,214 Q108,206 110,232 Q114,254 130,254 Z', K.skin, 3.5);
    s += `<path d="M150,96 L176,72 L186,92 L210,60" fill="none" stroke="#5c5c9a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
  s += P('M86,215 C76,86 150,34 200,34 C250,34 324,86 314,215 L308,268 Q298,302 262,314 L252,280 L148,280 L138,314 Q102,302 92,268 Z', K.hel);
  s += P('M270,58 C320,110 322,180 314,215 L308,268 Q298,302 262,314 L258,300 Q288,282 292,250 C302,180 300,110 270,58 Z', K.helS, 0);
  }
  // face
  s += P(`M126,148 L126,228 Q132,262 158,${290 + jd * 0.5} L188,${312 + jd} Q200,${319 + jd} 212,${312 + jd} L242,${290 + jd * 0.5} Q268,262 274,228 L274,148 Z`, K.skin);
  s += P(`M274,148 L274,228 Q268,262 242,${290 + jd * 0.5} L226,${302 + jd * 0.8} Q250,262 254,220 L252,148 Z`, K.skinS, 0);
  s += P('M126,148 L274,148 L274,170 Q200,184 126,170 Z', K.skinS, 0);
  // hair: bangs + sideburns
  s += P('M126,140 L274,140 L274,160 L260,180 L252,160 L238,186 L228,160 L213,180 L200,158 L186,182 L175,160 L160,184 L152,160 L138,178 L126,160 Z', K.hair, 3);
  s += both('M126,186 L152,214 L140,220 L154,250 L126,240 Z', K.hair, 3);
  if (!helmet) s += P('M121,120 L279,120 L279,159 L121,159 Z', K.hair, 0);
  // features
  s += kenEyes(eyes) + kenBrows(brows);
  s += `<path d="M205,214 L196,250 L209,255" fill="none" ${S(4.5)}/>`;
  s += P('M196,250 L209,255 L206,244 Z', K.skinS, 0);
  s += kenMouth(mouth, jd);
  if (eyes === 'wide') s += `<path d="M146,250 L160,258 M152,244 L166,252 M254,250 L240,258 M248,244 L234,252" fill="none" ${S(2.5)}/>`;
  if (brows === 'pain') s += `<path d="M286,120 q10,16 0,28 q-10,-12 0,-28" fill="#bfe6ff" ${S(2.5)}/>`;
  if (!helmet) return wrap(s);
  // helmet front frame, cheek guards
  s += P('M100,218 L100,150 Q200,112 300,150 L300,218 L276,218 L276,160 Q200,134 124,160 L124,218 Z', K.hel);
  s += P('M300,150 L300,218 L286,218 L286,156 Q250,138 216,134 L216,122 Q262,128 300,150 Z', K.helS, 0);
  s += both('M100,218 L124,218 L131,262 Q139,288 152,302 L138,314 Q102,302 92,268 Z', K.hel);
  s += P(mir('M100,218 L112,218 L120,262 Q128,290 144,306 L138,314 Q102,302 92,268 Z'), K.helS, 0);
  // centre stripe, V emblem, ear discs
  s += P('M182,36 L218,36 L214,128 L186,128 Z', K.red);
  s += P('M203,36 L218,36 L214,128 L204,128 Z', K.redS, 0);
  s += P('M166,104 L200,150 L234,104 L220,100 L200,128 L180,100 Z', K.gold);
  s += `<circle cx="96" cy="232" r="23" fill="${K.red}" ${S(4)}/><circle cx="96" cy="232" r="9" fill="${K.gold}" ${S(3)}/>`;
  s += `<circle cx="304" cy="232" r="23" fill="${K.redS}" ${S(4)}/><circle cx="304" cy="232" r="9" fill="${K.goldS}" ${S(3)}/>`;
  // helmet highlight
  s += `<path d="M120,96 Q134,66 164,52" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`;
  return wrap(s);
}

// ------------------------------------------------------------------ PROFESSOR
const D = { skin: '#f0c59c', skinS: '#cf9878', hair: '#d2d6e2', hairS: '#959bb8', coat: '#f4f1e8', coatS: '#b4bbd8', shirt: '#9fc0e6', tie: '#2a3566', lens: '#e6f7ff' };
export function professor(o = {}) {
  const { mouth = 'closed', brows = 'normal' } = o;
  let s = '';
  s += P('M16,400 L54,340 Q120,312 165,322 L235,322 Q280,312 346,340 L384,400 Z', D.coat);
  s += P('M346,340 L384,400 L300,400 Q326,366 304,330 Z', D.coatS, 0);
  s += P('M168,322 L200,380 L232,322 Z', D.shirt);
  s += P('M191,330 L209,330 L214,400 L186,400 Z', D.tie);
  s += `<path d="M168,322 L150,400 M232,322 L250,400" fill="none" ${S(4)}/>`;
  s += P('M168,284 L168,330 Q200,344 232,330 L232,284 Z', D.skin);
  s += P('M168,298 Q200,332 232,298 L232,286 L168,286 Z', D.skinS, 0);
  // hair mass behind
  s += P('M104,226 C78,96 150,40 200,40 C250,40 322,96 296,226 L288,250 L272,180 L128,180 L112,250 Z', D.hair);
  s += P('M258,58 C312,104 306,176 296,226 L288,250 L276,190 C290,140 286,96 258,58 Z', D.hairS, 0);
  // ears
  s += both('M130,204 Q110,196 112,222 Q116,246 132,244 Z', D.skin, 3.5);
  // face
  s += P('M130,146 L130,236 Q136,270 162,294 L188,310 Q200,315 212,310 L238,294 Q264,270 270,236 L270,146 Q200,112 130,146 Z', D.skin);
  s += P('M270,146 L270,236 Q264,270 238,294 L224,303 Q248,268 250,226 L250,138 Z', D.skinS, 0);
  // swept-back hair front
  s += P('M124,170 Q128,84 200,80 Q272,84 276,170 Q262,124 226,116 Q214,140 200,116 Q160,112 144,128 Q130,140 124,170 Z', D.hair);
  s += P('M276,170 Q262,124 226,116 Q250,104 268,128 Z', D.hairS, 0);
  // brows
  const bd = brows === 'angry' ? 'M134,180 L190,196 L190,206 L136,194 Z' : 'M134,186 L188,186 L190,196 L136,198 Z';
  s += both(bd, D.hairS, 3);
  // glasses
  for (const x of [136, 208]) {
    s += `<rect x="${x}" y="200" width="56" height="38" rx="8" fill="${D.lens}" ${S(5)}/>`;
    s += `<path d="M${x + 8},232 L${x + 26},206 L${x + 38},206 L${x + 20},232 Z" fill="#fff"/>`;
    s += `<path d="M${x + 30},232 L${x + 44},212 L${x + 50},212 L${x + 36},232 Z" fill="#fff"/>`;
  }
  s += `<path d="M192,214 Q200,208 208,214 M136,212 L118,208 M264,212 L282,208" fill="none" ${S(5)}/>`;
  s += `<path d="M203,232 L196,256 L208,260" fill="none" ${S(4)}/>`;
  // mouth + mustache
  if (mouth === 'open') s += `<ellipse cx="200" cy="289" rx="14" ry="9" fill="#6e1020" ${S(3.5)}/>`;
  else s += `<path d="M186,288 L214,288" fill="none" ${S(4)}/>`;
  s += P('M162,268 Q182,252 200,262 Q218,252 238,268 Q232,284 200,275 Q168,284 162,268 Z', D.hair, 3.5);
  s += `<path d="M160,256 Q152,270 156,284 M240,256 Q248,270 244,284" fill="none" ${S(2.5)}/>`;
  return wrap(s);
}

// ------------------------------------------------------------------ GENERAL ZARKON
const Z = { skin: '#8fd0bb', skinS: '#5a9a96', hel: '#5a2a86', helS: '#35184f', gold: '#f2b01e', goldS: '#b87410', bone: '#ece2bd', boneS: '#b3a682', cape: '#a3215e', capeS: '#5c1240', dark: '#241630' };
export function zarkon(o = {}) {
  const { mouth = 'closed' } = o;
  let s = '';
  // high collar
  s += P('M30,400 L70,214 L150,326 L250,326 L330,214 L370,400 Z', Z.cape);
  s += P('M330,214 L370,400 L290,400 L262,326 Z', Z.capeS, 0);
  s += P('M110,400 L150,326 L250,326 L290,400 Z', Z.dark);
  s += P('M186,340 L200,372 L214,340 L200,330 Z', Z.gold, 3);
  s += P('M172,290 L172,334 Q200,346 228,334 L228,290 Z', Z.skin);
  s += P('M172,304 Q200,336 228,304 L228,292 L172,292 Z', Z.skinS, 0);
  // ears
  s += both('M140,196 L92,160 L136,238 Z', Z.skin, 3.5);
  // face
  s += P('M138,150 L137,226 Q143,264 170,298 L192,320 Q200,326 208,320 L230,298 Q257,264 263,226 L262,150 Z', Z.skin);
  s += P('M262,150 L263,226 Q257,264 230,298 L218,310 Q244,264 246,222 L244,150 Z', Z.skinS, 0);
  s += P('M138,150 L262,150 L262,176 Q200,190 138,176 Z', Z.skinS, 0);
  // cheekbones
  s += `<path d="M146,240 L168,262 M254,240 L232,262" fill="none" ${S(3)}/>`;
  // horns
  s += P('M126,116 Q60,96 46,22 Q88,70 146,84 Z', Z.bone);
  s += P(mir('M126,116 Q60,96 46,22 Q88,70 146,84 Z'), Z.boneS);
  // helmet
  s += P('M122,176 C106,70 160,36 200,36 C240,36 294,70 278,176 L262,162 Q200,136 138,162 Z', Z.hel);
  s += P('M256,56 C296,90 288,140 278,176 L262,162 L250,156 C262,120 268,90 256,56 Z', Z.helS, 0);
  s += P('M122,176 L138,162 Q200,136 262,162 L278,176 L276,160 Q200,122 124,160 Z', Z.gold, 3);
  s += P('M188,132 L212,132 L208,204 L200,216 L192,204 Z', Z.gold, 3.5);
  s += `<circle cx="200" cy="96" r="16" fill="#e2261c" ${S(4)}/><circle cx="195" cy="91" r="5" fill="#ffb0a0"/>`;
  // eyes + brows
  s += both('M144,202 L190,216 L186,230 L150,222 Z', '#ffe94a', 3.5);
  s += `<path d="M168,212 L170,224 M232,212 L230,224" fill="none" stroke="#c0161c" stroke-width="5" stroke-linecap="round"/>`;
  s += both('M136,184 L194,208 L194,216 L138,196 Z', Z.helS, 3);
  s += `<path d="M197,240 L192,256 L208,256 L203,240" fill="none" ${S(3)}/>`;
  // mouth
  if (mouth === 'open') {
    s += P('M158,268 Q200,274 242,268 Q232,312 200,314 Q168,312 158,268 Z', '#3a0c1c');
    s += P('M164,271 Q200,277 236,271 L232,281 L224,278 L218,294 L212,279 L188,279 L182,294 L176,278 L168,281 Z', '#fff', 3);
    s += `<ellipse cx="200" cy="303" rx="14" ry="6" fill="#b84a6a"/>`;
  } else {
    s += P('M158,270 Q200,296 242,270 Q200,284 158,270 Z', '#fff', 3.5);
    s += `<path d="M176,278 L180,290 L186,281 M224,278 L220,290 L214,281" fill="#fff" ${S(2.5)}/>`;
  }
  return wrap(s);
}

export const FACES = { ken, professor, zarkon };
