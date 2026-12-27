// Cel drawings of the cast. Everything is authored in a 1000 x 1000 space.
import { canvas } from './paint.js';

const INK = '#1c0d22';
const P = d => new Path2D(d);

function fill(x, d, color) { x.fillStyle = color; x.fill(P(d)); }
function ink(x, d, w = 7, color = INK) {
  x.strokeStyle = color; x.lineWidth = w; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(P(d));
}
/** flat colour, hard shadow shapes clipped inside, ink outline */
function cel(x, d, base, shadows = [], line = 8) {
  const path = P(d);
  x.fillStyle = base; x.fill(path);
  if (shadows.length) {
    x.save(); x.clip(path);
    for (const [sd, col] of shadows) fill(x, sd, col);
    x.restore();
  }
  if (line) { x.strokeStyle = INK; x.lineWidth = line; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(path); }
}
const mirrorX = (x, cx, fn) => { x.save(); x.translate(cx * 2, 0); x.scale(-1, 1); fn(); x.restore(); };

// ---------------------------------------------------------------- REN
const SKIN = '#f9c9a0', SKIN2 = '#dc8c76', SKIN3 = '#b4606a';
const HAIR = '#2b1f3c', HAIRHI = '#5a62b0';

function renEye(x, s, st) {
  // drawn for the viewer's left eye, mirrored for the right
  if (st.eyes === 'closed') {
    fill(x, 'M330 490 C370 520 430 522 472 494 L470 508 C430 540 368 536 330 490 Z', INK);
    return;
  }
  const narrow = st.eyes === 'narrow' ? 1 : 0;
  const wide = st.eyes === 'wide' ? 1 : 0;
  const top = 462 + narrow * 20 - wide * 14;
  const white = `M340 494 C366 ${top} 436 ${top - 2} 468 496 C462 532 442 552 404 553 C366 552 348 528 340 494 Z`;
  x.save();
  x.clip(P(white));
  x.fillStyle = '#fdf6f0'; x.fillRect(320, 420, 180, 150);
  x.fillStyle = '#c4bcdc'; x.fillRect(320, 420, 180, top - 420 + 34);
  const ix = 412, iy = wide ? 505 : 508, rx = wide ? 26 : 35, ry = wide ? 32 : 46;
  x.fillStyle = '#4a2a72'; x.beginPath(); x.ellipse(ix, iy, rx, ry, 0, 0, 7); x.fill();
  x.fillStyle = '#1a0c2c'; x.beginPath(); x.ellipse(ix, iy - 6, rx * .62, ry * .66, 0, 0, 7); x.fill();
  x.fillStyle = '#b0683c'; x.beginPath(); x.ellipse(ix, iy + ry * .5, rx * .66, ry * .28, 0, 0, 7); x.fill();
  x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.ellipse(ix, iy, rx, ry, 0, 0, 7); x.stroke();
  x.fillStyle = '#fff';
  x.beginPath(); x.ellipse(ix - 14, iy - 18, 13, 16, -.4, 0, 7); x.fill();
  x.beginPath(); x.arc(ix + 14, iy + 18, 6, 0, 7); x.fill();
  x.restore();
  // heavy upper lid with lashes
  fill(x, `M322 ${496 - wide * 6} C350 ${top - 24} 436 ${top - 30} 478 ${488} L480 ${506} C438 ${top + 4} 372 ${top - 4} 340 ${502} L330 522 Z`, INK);
  ink(x, 'M370 552 C392 562 424 562 448 548', 6);
  ink(x, `M356 ${top - 26} C390 ${top - 40} 432 ${top - 36} 458 ${top - 14}`, 4, '#a85c58');
}

function renMouth(x, m) {
  if (m >= 2) {
    const d = m === 2
      ? 'M430 660 C468 648 546 646 592 656 C590 720 560 780 512 784 C466 780 436 726 430 660 Z'
      : 'M444 668 C478 658 540 656 578 665 C574 710 548 746 512 748 C478 746 452 712 444 668 Z';
    x.fillStyle = '#741a34'; x.fill(P(d));
    x.save(); x.clip(P(d));
    fill(x, 'M420 640 L600 640 L596 678 C546 670 474 672 428 686 Z', '#fffaf2');
    fill(x, 'M450 772 C466 718 552 714 576 756 L560 800 L470 800 Z', '#e8686c');
    ink(x, 'M512 732 L513 764', 4, '#a8323e');
    if (m === 2) fill(x, 'M440 768 C490 752 540 752 580 764 L580 800 L440 800 Z', '#fffaf2');
    x.restore();
    ink(x, d, 8);
    ink(x, 'M486 808 C502 814 522 814 536 806', 5, SKIN3);
  } else if (m === 1) {
    const d = 'M462 690 C490 682 528 680 552 688 C546 714 530 730 508 730 C484 728 470 712 462 690 Z';
    x.fillStyle = '#741a34'; x.fill(P(d));
    x.save(); x.clip(P(d)); fill(x, 'M450 670 L570 670 L570 696 C530 692 490 694 450 700 Z', '#fffaf2'); x.restore();
    ink(x, d, 6);
  } else if (m === -1) { // gritted teeth
    const d = 'M444 682 C480 668 540 668 578 680 L566 726 C540 718 484 718 458 728 Z';
    x.fillStyle = '#fffaf2'; x.fill(P(d));
    ink(x, 'M450 704 C480 694 540 694 572 702', 5);
    ink(x, 'M480 674 L482 722 M512 670 L512 720 M544 674 L540 720', 3.5);
    ink(x, d, 8);
  } else {
    ink(x, 'M466 704 C492 694 528 694 552 700', 8);
    ink(x, 'M494 732 C506 736 518 736 528 731', 4, SKIN3);
  }
}

function renScarfTail(x, f) {
  const a = f % 2 ? 24 : -14;
  cel(x, `M640 830 C740 ${790 + a} 850 ${850 - a} 1010 ${740 + a} C960 ${800 + a} 965 850 1020 ${880 - a} C900 ${850 + a} 800 ${930 - a} 650 882 Z`,
    '#e8332a', [[`M640 862 C760 ${850 + a} 860 ${890 - a} 1010 ${830} L1020 960 L640 960 Z`, '#9a1a3a']]);
}

export function drawRen(x, st = {}) {
  const f = st.frame || 0;
  const helmet = st.helmet !== false;
  const sway = f % 2 ? 6 : -4;
  if (helmet) renScarfTail(x, f);
  else {
    // big hair behind the head
    cel(x, `M300 640 C230 600 250 560 190 ${560 + sway} C250 520 230 470 170 ${430 - sway} C250 430 240 340 200 ${270 + sway} C290 300 290 210 300 ${140 - sway} C360 200 400 130 470 ${70 + sway} C490 140 560 110 660 ${90 - sway} C640 160 720 160 800 ${190 + sway} C740 240 790 300 870 ${350 - sway} C790 360 790 440 850 ${520 + sway} C780 500 780 580 800 ${650 - sway} C730 610 720 650 700 680 L330 690 Z`,
      HAIR, [['M560 90 L880 300 L860 700 L640 700 C760 520 740 300 560 90 Z', '#170f26']]);
  }
  // neck
  cel(x, 'M424 700 L418 870 L505 920 L598 866 L590 700 Z', SKIN, [['M400 690 L620 690 L620 800 C560 850 480 850 400 780 Z', SKIN2]]);
  // shoulders
  if (helmet) {
    cel(x, 'M110 1010 C140 900 260 846 404 812 L505 880 L608 812 C750 846 872 900 900 1010 Z', '#eef0fa',
      [['M660 830 C780 870 850 930 870 1010 L920 1010 L920 830 Z', '#9aa0d0'], ['M110 1010 C160 950 230 920 300 900 L330 1010 Z', '#9aa0d0']]);
    cel(x, 'M370 818 L505 912 L640 818 L700 832 L505 1000 L310 832 Z', '#e8332a', [['M505 912 L700 832 L505 1010 Z', '#a81c38']]);
    cel(x, 'M388 786 C440 850 570 850 622 786 L660 836 C586 912 424 912 350 836 Z', '#e8332a', [['M350 860 C440 900 570 900 660 850 L660 930 L350 930 Z', '#9a1a3a']]);
  } else {
    cel(x, 'M110 1010 C140 900 260 846 404 800 L505 880 L608 800 C750 846 872 900 900 1010 Z', '#3478cc',
      [['M660 830 C780 870 850 930 870 1010 L920 1010 L920 830 Z', '#22408c']]);
    cel(x, 'M404 800 L505 890 L608 800 L620 850 L505 990 L390 850 Z', '#f6c42c', [['M505 890 L620 830 L505 1000 Z', '#c87a24']]);
    cel(x, 'M404 800 L330 830 L420 960 L470 868 Z', '#3478cc');
    cel(x, 'M608 800 L682 830 L590 960 L540 868 Z', '#22408c');
  }
  // face
  cel(x, 'M292 330 C284 450 294 560 328 640 C364 716 438 792 496 824 C512 832 524 830 538 820 C602 776 668 708 697 628 C724 554 730 450 720 330 C640 250 380 250 292 330 Z', SKIN, [
    ['M270 260 L740 260 L740 420 C690 396 650 392 606 418 C590 392 560 378 540 380 C520 420 490 450 462 462 C456 430 456 408 462 392 C430 400 400 430 380 466 C376 420 340 390 270 420 Z', SKIN2],
    ['M730 400 C716 560 668 694 534 826 C640 800 740 660 750 420 Z', SKIN2],
    ['M700 440 C690 540 668 620 640 660 C690 640 730 540 730 440 Z', SKIN2],
  ]);
  // blush hatch when fired up
  if (st.blush) for (let i = 0; i < 4; i++) { ink(x, `M${338 + i * 20} 604 L${326 + i * 20} 632`, 5, '#e0605c'); ink(x, `M${626 + i * 20} 604 L${614 + i * 20} 632`, 5, '#e0605c'); }
  renEye(x, 1, st);
  mirrorX(x, 505, () => renEye(x, -1, st));
  // brows
  const bd = st.brows === 'raised' ? -14 : 0, bi = st.brows === 'calm' ? -22 : (st.eyes === 'wide' ? -26 : 0);
  const brow = `M308 ${410 + bd} C366 ${394 + bd} 432 ${414 + bi / 2} 484 ${456 + bi} L474 ${480 + bi} C424 ${448 + bi} 370 ${430 + bd} 318 ${438 + bd} Z`;
  fill(x, brow, INK);
  mirrorX(x, 505, () => fill(x, brow, INK));
  // nose
  fill(x, 'M522 556 L552 620 L524 622 Z', SKIN2);
  ink(x, 'M524 566 L536 612 L514 624', 6);
  renMouth(x, st.mouth || 0);

  if (helmet) {
    // forelocks under the brim
    cel(x, `M316 300 C356 324 ${384 + sway} 386 ${372 + sway} 458 C400 396 436 372 466 364 C448 396 450 424 ${466 + sway / 2} 448 C478 386 526 340 574 330 C562 372 582 398 ${616 + sway} 410 C600 372 606 326 650 300 C560 250 410 250 316 300 Z`,
      HAIR, [['M360 300 C420 320 520 300 640 290 L640 330 C520 330 440 350 380 390 Z', HAIRHI]], 7);
    cel(x, `M292 410 C284 500 298 ${560 + sway} 336 ${612 + sway} C322 540 330 496 350 462 C330 450 310 430 292 410 Z`, HAIR, [], 6);
    cel(x, `M720 410 C728 500 714 ${556 - sway} 676 ${606 - sway} C690 540 682 496 662 462 C682 450 702 430 720 410 Z`, HAIR, [], 6);
    // helmet shell
    cel(x, 'M236 430 C204 200 338 62 505 58 C684 62 806 200 774 430 L726 440 C722 370 710 334 700 320 C640 280 560 266 505 268 C440 266 370 282 310 320 C298 344 286 376 282 440 Z', '#eef0fa', [
      ['M660 90 C760 180 790 300 760 440 L820 440 L820 80 Z', '#9aa0d0'],
      ['M282 440 C286 376 298 344 310 320 C370 282 440 266 505 268 C560 266 640 280 700 320 C710 334 722 370 726 440 L700 350 C600 296 420 290 300 352 Z', '#b0b4de'],
      ['M300 180 C340 120 400 90 460 82 C400 110 350 160 325 220 Z', '#ffffff'],
    ], 10);
    cel(x, 'M462 60 L548 60 L532 268 L478 268 Z', '#e8332a', [['M516 60 L548 60 L532 268 L508 268 Z', '#a81c38']], 7);
    cel(x, 'M420 150 L458 148 L505 214 L552 148 L590 150 L505 266 Z', '#f8c62e', [['M505 214 L590 150 L505 270 Z', '#c87a24']], 7);
    // raised visor
    cel(x, 'M294 322 C372 244 640 244 718 322 L702 350 C622 290 388 290 310 350 Z', '#62dcea', [['M330 320 L400 280 L430 282 L360 330 Z', '#e8ffff'], ['M580 268 L720 330 L700 356 L560 280 Z', '#2c8cba']], 7);
    const ear = () => {
      cel(x, 'M236 360 C196 380 186 500 214 556 C240 590 292 592 310 560 C290 500 280 420 290 372 C274 354 254 352 236 360 Z', '#e8332a', [['M180 500 C220 560 270 570 320 540 L320 600 L180 600 Z', '#9a1a3a'], ['M222 390 C214 420 212 450 218 470 L232 468 C230 440 234 410 240 392 Z', '#ff9a80']]);
      cel(x, 'M250 410 C200 350 140 280 92 190 C170 240 220 270 280 340 L296 420 Z', '#f8c62e', [['M92 190 L296 420 L250 410 Z', '#c87a24']], 7);
      cel(x, 'M244 440 a34 40 0 1 0 1 0 Z', '#f8c62e', [['M244 480 a30 30 0 0 0 34 -20 L290 530 L220 530 Z', '#c87a24']], 6);
    };
    ear();
    mirrorX(x, 505, ear);
    // chin strap
    ink(x, 'M296 560 C320 660 396 752 466 800', 9, '#8c90c0');
    ink(x, 'M716 560 C694 660 620 752 546 800', 9, '#8c90c0');
  } else {
    cel(x, `M286 450 C270 300 330 180 505 170 C690 180 740 300 724 450 C720 400 700 360 670 340 C674 390 660 420 ${650 + sway} 436 C640 370 610 320 570 300 C574 360 ${540 + sway} 410 ${500 + sway} 440 C506 380 490 340 462 320 C452 370 ${420 + sway} 420 ${372 + sway} 470 C378 400 380 370 390 350 C350 370 330 420 ${326 + sway} 500 C310 470 296 460 286 450 Z`,
      HAIR, [['M340 268 L372 238 L380 262 L420 222 L428 248 L476 214 L478 238 L520 212 L514 236 L440 252 L400 282 L392 262 Z', HAIRHI], ['M560 214 L640 232 L690 278 L652 262 L646 284 L614 246 L588 252 Z', HAIRHI]], 8);
    cel(x, `M505 180 C540 90 620 70 ${700 + sway} 90 C650 110 640 140 636 170 C690 150 740 170 ${770 + sway} 200 C700 190 660 220 640 260 C600 200 560 180 505 180 Z`, HAIR, [], 7);
  }
  if (st.sweat) cel(x, 'M712 430 C730 470 752 500 742 524 C726 548 694 532 696 506 C698 482 710 456 712 430 Z', '#d8f4ff', [['M730 490 L750 520 L724 540 Z', '#8cc4ea']], 6);
}

// ---------------------------------------------------------------- Professor Mikage
export function drawMikage(x, st = {}) {
  const f = st.frame || 0;
  // coat
  cel(x, 'M100 1010 C130 880 280 820 400 790 L505 860 L610 790 C730 820 880 880 910 1010 Z', '#eef0fa', [['M670 820 C790 860 860 930 880 1010 L930 1010 L930 820 Z', '#a0a6d4']]);
  cel(x, 'M400 790 L505 870 L610 790 L570 1010 L440 1010 Z', '#3458a8', [['M505 870 L610 790 L570 1010 L520 1010 Z', '#223a80']]);
  cel(x, 'M400 790 L330 850 L400 880 L370 920 L450 1010 L470 880 Z', '#eef0fa');
  cel(x, 'M610 790 L680 850 L610 880 L640 920 L560 1010 L540 880 Z', '#c4c8ea');
  // side hair
  const tuft = () => cel(x, `M300 330 C220 300 180 ${250 + (f % 2) * 5} 120 270 C170 300 160 340 100 360 C170 380 160 420 110 ${470 - (f % 2) * 5} C180 460 180 500 150 560 C220 530 260 550 300 600 L340 420 Z`, '#e8e8f4', [['M100 440 L340 420 L340 620 L100 600 Z', '#a8a8d0']]);
  tuft(); mirrorX(x, 505, tuft);
  // head
  cel(x, 'M290 400 C290 210 380 130 505 128 C630 130 720 210 720 400 C726 520 700 640 640 720 L505 790 L370 720 C310 640 284 520 290 400 Z', '#f2bc94', [
    ['M640 160 C720 260 730 500 640 730 L760 700 L760 160 Z', '#d08870'],
    ['M380 180 C420 150 470 140 510 142 C460 160 420 190 400 230 Z', '#ffe0c0'],
  ]);
  ink(x, 'M400 270 C460 250 550 250 610 270', 5, '#b4706a');
  ink(x, 'M420 310 C470 296 540 296 590 310', 5, '#b4706a');
  // eyes behind round glasses
  const glass = (cx) => {
    x.save(); x.beginPath(); x.arc(cx, 470, 76, 0, 7); x.clip();
    x.fillStyle = '#cfe8f8'; x.fillRect(cx - 80, 390, 160, 160);
    x.fillStyle = INK; x.beginPath(); x.ellipse(cx, 478, 14, st.eyes === 'narrow' ? 7 : 19, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - 5, 472, 5, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)';
    x.beginPath(); x.moveTo(cx - 60, 440); x.lineTo(cx - 10, 392); x.lineTo(cx + 16, 396); x.lineTo(cx - 70, 480); x.fill();
    x.restore();
    x.strokeStyle = INK; x.lineWidth = 14; x.beginPath(); x.arc(cx, 470, 76, 0, 7); x.stroke();
    x.strokeStyle = '#b8862c'; x.lineWidth = 6; x.stroke();
  };
  glass(410); glass(600);
  ink(x, 'M482 462 C496 448 514 448 528 462', 9);
  // bushy brows
  const brow = () => cel(x, 'M300 400 C330 360 420 350 480 404 L470 424 C440 406 420 410 400 396 C390 414 360 400 340 420 C340 400 320 404 300 400 Z', '#f4f4fc', [], 6);
  brow(); mirrorX(x, 505, brow);
  // nose
  cel(x, 'M488 480 C484 540 440 590 462 614 C490 636 530 630 550 612 C570 590 530 540 522 480', '#f2bc94', [['M520 500 L580 620 L505 640 C540 600 530 560 520 500 Z', '#d08870']], 0);
  ink(x, 'M488 500 C484 550 444 592 462 614 C486 634 524 630 548 612', 7);
  // mouth, beard, moustache
  const open = st.mouth ? (st.mouth > 1 ? 56 : 34) : 8;
  cel(x, `M452 668 C484 660 526 660 558 668 C546 ${676 + open} 524 ${686 + open} 505 ${686 + open} C486 ${686 + open} 464 ${676 + open} 452 668 Z`, '#74283a', [], 6);
  cel(x, `M306 610 C300 760 390 880 505 930 C620 880 710 760 704 610 C670 660 630 690 570 ${690 + open * .5} C560 ${700 + open} 530 ${712 + open} 505 ${712 + open} C480 ${712 + open} 450 ${700 + open} 440 ${690 + open * .5} C380 690 340 660 306 610 Z`,
    '#eeeef8', [['M600 640 C660 720 640 830 505 940 L720 940 L720 600 Z', '#aaaad2']], 7);
  ink(x, 'M420 770 C440 820 470 850 500 870 M590 768 C572 814 552 838 530 854', 5, '#8a8ab4');
  cel(x, 'M505 628 C450 596 360 610 300 690 C356 680 372 700 420 690 C440 696 480 684 505 660 C530 684 570 696 590 690 C638 700 654 680 710 690 C650 610 560 596 505 628 Z', '#fbfbff', [['M300 690 C356 660 450 672 505 650 C560 672 650 660 710 690 L710 720 L300 720 Z', '#bcbce0']], 7);
}

// ---------------------------------------------------------------- Commander Zagrus
export function drawZagrus(x, st = {}) {
  const f = st.frame || 0;
  // collar and cloak
  cel(x, 'M130 1010 C110 780 190 520 250 390 C300 560 360 690 505 760 C650 690 710 560 760 390 C820 520 900 780 880 1010 Z', '#2a1838', [
    ['M180 1010 C170 800 220 580 262 450 C300 620 380 740 505 800 C630 740 710 620 748 450 C790 580 840 800 830 1010 Z', '#8e1c34'],
    ['M505 800 C630 740 710 620 748 450 C790 580 840 800 830 1010 L505 1010 Z', '#62102c'],
  ], 9);
  cel(x, 'M300 1010 L360 800 L505 860 L650 800 L710 1010 Z', '#4c3a6c', [['M505 860 L650 800 L710 1010 L505 1010 Z', '#30224c']]);
  cel(x, 'M470 870 L505 840 L540 870 L505 940 Z', '#f8c62e', [['M505 840 L540 870 L505 940 Z', '#b87024']], 6);
  // face
  const skin = '#a8c49a', sh = '#66886e';
  cel(x, 'M318 340 C312 460 330 560 372 660 C410 740 460 830 505 872 C550 830 600 740 638 660 C680 560 698 460 692 340 C600 280 410 280 318 340 Z', skin, [
    ['M300 300 L710 300 L710 420 C640 390 570 420 505 470 C440 420 370 390 300 420 Z', sh],
    ['M700 390 C680 580 600 760 505 875 C640 830 740 620 730 390 Z', sh],
    ['M372 560 L440 640 L420 670 Z', sh], ['M638 560 L570 640 L590 670 Z', sh],
  ]);
  // eyes
  cel(x, 'M352 462 C392 450 440 468 476 500 C440 520 388 512 352 462 Z', '#ffe45a', [], 7);
  x.fillStyle = INK; x.beginPath(); x.ellipse(424, 490, 8, 22, 0, 0, 7); x.fill();
  cel(x, 'M596 440 a58 58 0 1 0 1 0 Z', '#4c3a6c', [], 9);
  const lens = x.createRadialGradient(580, 482, 4, 596, 498, 44);
  lens.addColorStop(0, '#fff2d8'); lens.addColorStop(.3, '#ff4a2a'); lens.addColorStop(1, '#6a0a1c');
  x.fillStyle = lens; x.beginPath(); x.arc(596, 498, 40, 0, 7); x.fill(); ink(x, 'M596 458 a40 40 0 1 0 1 0 Z', 6);
  ink(x, 'M636 470 L700 420', 10);
  fill(x, 'M318 414 C380 404 446 434 490 478 L482 492 C430 456 376 436 318 414 Z', INK);
  fill(x, 'M692 396 C640 396 570 420 530 462 L538 478 C580 440 640 420 692 396 Z', INK);
  ink(x, 'M505 500 L530 620 L496 634', 7);
  // mouth
  const m = st.mouth || 0;
  if (m) {
    const d = m > 1 ? 'M408 678 C460 704 560 696 622 650 C606 740 560 790 505 790 C450 786 420 740 408 678 Z' : 'M420 682 C470 700 556 696 610 662 C590 716 552 744 508 744 C466 742 436 720 420 682 Z';
    x.fillStyle = '#4a0c24'; x.fill(P(d));
    x.save(); x.clip(P(d));
    fill(x, 'M400 660 L640 640 L640 668 C560 704 470 708 400 694 Z', '#f4f4e8');
    fill(x, 'M440 692 L458 736 L476 700 Z M554 698 L568 736 L590 682 Z', '#f4f4e8');
    x.restore();
    ink(x, d, 8);
  } else {
    ink(x, 'M416 694 C470 716 560 708 612 668', 9);
    cel(x, 'M452 704 L466 736 L480 710 Z', '#f4f4e8', [], 4);
    cel(x, 'M548 704 L562 732 L574 694 Z', '#f4f4e8', [], 4);
  }
  // helmet with horns
  const horn = () => cel(x, `M330 260 C230 230 130 150 ${110 + (f % 2) * 3} 30 C190 110 290 140 392 170 Z`, '#e8dcb0', [['M110 30 C170 150 260 210 340 260 L300 300 L90 120 Z', '#a07c64']], 9);
  horn(); mirrorX(x, 505, horn);
  cel(x, 'M278 420 C250 230 360 120 505 116 C650 120 760 230 732 420 L690 344 C620 322 560 340 505 410 C450 340 390 322 320 344 Z', '#5c3a86', [
    ['M640 140 C740 230 750 340 732 420 L800 420 L800 120 Z', '#38205c'], ['M360 190 C400 150 450 136 490 134 C440 160 400 190 380 240 Z', '#a886d8'],
  ], 10);
  cel(x, 'M505 150 L566 260 L505 382 L444 260 Z', '#f8c62e', [['M505 150 L566 260 L505 382 Z', '#b87024']], 7);
  cel(x, 'M505 214 a40 44 0 1 0 1 0 Z', '#d8203c', [['M520 220 L560 300 L480 300 Z', '#7a0c28']], 6);
}

export const PORTRAITS = { ren: drawRen, mikage: drawMikage, zagrus: drawZagrus };

/** render a portrait once into a canvas, for reuse */
export function portraitCanvas(who, size, st) {
  const [c, x] = canvas(size, size);
  x.scale(size / 1000, size / 1000);
  PORTRAITS[who](x, st);
  return c;
}
