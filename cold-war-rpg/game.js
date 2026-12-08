/* 냉전 외교관 — 게임 본체 (Phaser 3.80.1)
   그림은 모두 코드로 그린 픽셀아트, 지도는 Natural Earth(공개 자료) 지형을 픽셀로 바꾼 것. */
(function () {
'use strict';
var D = window.CW;
var $ = function (id) { return document.getElementById(id); };
var VW = 480, VH = 270;
var RW0 = 176, RW1 = 436;               // 비행장 활주로 범위                 // 화면 해상도(픽셀아트 기준)
// 휴대폰·태블릿(손가락 입력)이면 키보드 안내 대신 손가락 안내를 보여 주고, 지도에 이동판을 띄운다.
var TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
function TT(kb, tc) { return TOUCH ? tc : kb; }
function setTouch() { TOUCH = true; document.body.classList.add('touch'); }
if (TOUCH) document.addEventListener('DOMContentLoaded', setTouch);
window.addEventListener('touchstart', function () { if (!document.body.classList.contains('touch')) setTouch(); }, { passive: true });
var K = 4, LON0 = -180, LAT0 = 64;      // 1도 = 4픽셀
var MW = 1440, MH = 408;                // 세계 지도 크기(경도 360도 전체 → 왼쪽 끝과 오른쪽 끝이 이어진다)
function wrapX(x) { return ((x % MW) + MW) % MW; }
function nearX(x, ref) { return x + MW * Math.round((ref - x) / MW); }   // ref에 가장 가까운 x의 복사본
function P(lon, lat) { return { x: (lon - LON0) * K, y: (LAT0 - lat) * K }; }
var SAVE_KEY = 'cw-rpg-v2';
var SHEET_API_URL = 'https://script.google.com/macros/s/AKfycbyfpqz_5eEpNHCmJyu6QdyYyYAaOfNnMo9S0Yd94ZBvp32PFutglQ2HU2_71Z4shqvmHw/exec';
var PLAY_SEC = 35 * 60;
var NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
var NQ = D.quests.length;

/* ---------------- 작은 도구 ---------------- */
function rnd(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
function hash(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s) {
  var gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
  var per = MW % s === 0 ? MW / s : 0, g0 = per ? ((gx % per) + per) % per : gx, g1 = per ? (g0 + 1) % per : gx + 1;   // 지도 이음매에서 무늬가 끊기지 않게
  var a = hash(g0, gy), b = hash(g1, gy), c = hash(g0, gy + 1), d = hash(g1, gy + 1);
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function hex(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
function shade(c, f) { var a = hex(c); return 'rgb(' + a.map(function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); }).join(',') + ')'; }
function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// 채워진 픽셀 둘레에 1픽셀 외곽선을 두른다
function outline(cv, col) {
  var ctx = cv.getContext('2d'), w = cv.width, h = cv.height, im = ctx.getImageData(0, 0, w, h), d = im.data, out = [];
  var rgb = hex(col || '#1b1626');
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 0) continue;
    var n = false;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) { var X = x + o[0], Y = y + o[1]; if (X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 200) n = true; });
    if (n) out.push(y * w + x);
  }
  out.forEach(function (i) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255; });
  ctx.putImageData(im, 0, 0); return cv;
}
function R(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(x, y, w || 1, h || 1); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

/* ---------------- 소리(직접 합성, 파일 없음) ---------------- */
var AC = null, soundOn = true;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, dur, type, vol, when) {
  if (!soundOn) return; var a = audio(); if (!a) return;
  var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
var SFX = {
  tick: function () { tone(520 + Math.random() * 80, 0.03, 'square', 0.018); },
  ok: function () { [660, 880, 1320].forEach(function (f, i) { tone(f, 0.12, 'square', 0.04, i * 0.08); }); },
  bad: function () { tone(160, 0.18, 'sawtooth', 0.05); tone(120, 0.22, 'sawtooth', 0.04, 0.08); },
  card: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.14, 'triangle', 0.06, i * 0.07); }); },
  step: function () { tone(90 + Math.random() * 30, 0.03, 'triangle', 0.02); },
  drop: function () { tone(300, 0.08, 'square', 0.03); tone(220, 0.1, 'square', 0.03, 0.05); },
  land: function () { [784, 988].forEach(function (f, i) { tone(f, 0.09, 'square', 0.04, i * 0.06); }); },
  stamp: function () { tone(70, 0.12, 'square', 0.08); },
  fanfare: function () { [523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, 'square', 0.045, i * 0.12); }); }
};

/* ---------------- 배경 음악(16비트 풍, 직접 작곡·합성 — 음원 파일 없음) ----------------
   사각파 멜로디 + 삼각파 베이스 + 얇은 펄스 아르페지오 + 잡음 드럼, 메아리(SNES 느낌의 에코)를 얹는다. */
var MUS = (function () {
  var on = true, cur = null, timer = null, nextT = 0, step = 0, out = null, pulse = null, nb = null, ev = null;
  var CH = { C: [0, 'M'], Dm: [2, 'm'], E: [4, 'M'], F: [5, 'M'], Gm: [7, 'm'], G: [7, 'M'], A: [9, 'M'], Am: [9, 'm'], Bb: [10, 'M'] };
  var SONGS = {
    // 1·2장: 긴장된 첩보 분위기(라단조)
    map1: { bpm: 96, lead: 0.05, drum: 1, swing: 0, chords: 'Dm Dm Bb C Dm Dm Gm A Bb C Am Dm Gm C F A',
      mel: 'D5:6 A4:2 D5:4 E5:4 | F5:6 E5:2 D5:4 C5:4 | D5:6 C5:2 Bb4:8 | C5:4 E5:4 G5:4 E5:4 | D5:6 A4:2 D5:4 F5:4 | A5:8 G5:4 F5:4 | G5:6 F5:2 E5:4 D5:4 | C#5:8 E5:4 A4:4 | F5:4 D5:4 Bb4:4 D5:4 | E5:4 C5:4 G4:4 C5:4 | E5:6 D5:2 C5:4 E5:4 | D5:12 .:4 | Bb5:4 A5:4 G5:4 D5:4 | E5:4 G5:4 E5:4 C5:4 | F5:6 E5:2 F5:4 A5:4 | E5:8 C#5:4 .:4' },
    // 3장: 새로 독립한 나라들, 희망(바장조)
    map3: { bpm: 104, lead: 0.05, drum: 1, chords: 'F C Dm Bb F C Bb C Am Dm Bb F Gm C F F',
      mel: 'A4:4 C5:4 F5:6 E5:2 | E5:4 D5:4 C5:8 | D5:4 F5:4 A5:6 G5:2 | F5:12 .:4 | A5:4 G5:4 F5:4 C5:4 | E5:6 F5:2 G5:8 | F5:4 D5:4 Bb4:4 D5:4 | C5:12 .:4 | E5:4 A5:4 G5:4 E5:4 | F5:6 E5:2 D5:8 | D5:4 F5:4 Bb5:4 A5:4 | A5:8 F5:4 C5:4 | Bb4:4 D5:4 G5:6 F5:2 | E5:4 G5:4 C5:4 E5:4 | F5:16 | .:16' },
    // 미니게임: 빠르고 힘차게
    mini: { bpm: 144, lead: 0.045, drum: 2, chords: 'Am Am F G Am Am F E',
      mel: 'A4:2 A4:2 C5:2 E5:2 A5:4 G5:4 | E5:2 D5:2 C5:2 D5:2 E5:8 | F5:2 F5:2 E5:2 D5:2 C5:4 A4:4 | B4:4 D5:4 G5:4 F5:4 | E5:2 E5:2 A5:2 E5:2 C6:4 B5:4 | A5:4 E5:4 C5:4 A4:4 | F5:4 A5:4 G5:4 F5:4 | E5:4 G#5:4 B5:4 .:4' },
    // 보고서: 차분하게
    report: { bpm: 76, lead: 0.035, drum: 0, soft: 1, chords: 'C G Am F C G F G',
      mel: 'E5:8 G5:8 | D5:8 B4:8 | C5:8 E5:8 | A5:12 G5:4 | E5:8 C5:8 | D5:8 G5:8 | F5:8 A5:4 G5:4 | D5:16' }
  };
  function midi(n) { var m = /^([A-G])(#|b)?(\d)$/.exec(n); var b = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return 12 * (+m[3] + 1) + b; }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function parse(sg) {
    if (sg._ev) return sg; var evs = [], pos = 0;
    sg.mel.replace(/\|/g, ' ').trim().split(/\s+/).forEach(function (tok) { var a = tok.split(':'), len = +a[1]; if (a[0] !== '.') evs.push({ s: pos, n: midi(a[0]), l: len }); pos += len; });
    sg._ev = evs; sg._len = pos; sg._ch = sg.chords.split(' '); return sg;
  }
  function bus() {
    var a = audio(); if (!a) return null; if (out) return out;
    out = a.createGain(); out.gain.value = on ? 0.55 : 0;
    var dl = a.createDelay(1), fb = a.createGain(), lp = a.createBiquadFilter();
    dl.delayTime.value = 0.21; fb.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2400;
    out.connect(a.destination); out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(a.destination);
    var re = new Float32Array(32), im = new Float32Array(32); for (var k = 1; k < 32; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * 0.125);   // 12.5% 펄스
    pulse = a.createPeriodicWave(re, im);
    nb = a.createBuffer(1, a.sampleRate * 0.4, a.sampleRate); var ch = nb.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    return out;
  }
  function note(type, f, t, dur, vol, vib) {
    var a = audio(), o = a.createOscillator(), g = a.createGain();
    if (type === 'pulse') o.setPeriodicWave(pulse); else o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (vib && dur > 0.25) { var l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 5.5; lg.gain.value = f * 0.006; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.18); l.stop(t + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol * 0.8, t + Math.min(0.08, dur * 0.4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03);
  }
  function hit(t, kind) {
    var a = audio();
    if (kind === 'k') { var o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.18); return; }
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g2 = a.createGain(); s.buffer = nb;
    f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1800 : 7000;
    var d = kind === 's' ? 0.14 : 0.035, v = kind === 's' ? 0.12 : 0.04;
    g2.gain.setValueAtTime(v, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g2); g2.connect(out); s.start(t); s.stop(t + d + 0.02);
  }
  function sched() {
    var a = audio(); if (!a || !cur) return;
    if (nextT < a.currentTime - 0.25) nextT = a.currentTime + 0.05;   // 탭이 쉬었다 돌아오면 밀린 음을 한꺼번에 내지 않는다
    var sg = cur, sd = 60 / sg.bpm / 4;
    while (nextT < a.currentTime + 0.12) {
      var s = step % sg._len, bar = Math.floor(s / 16), b = s % 16, chd = CH[sg._ch[bar % sg._ch.length]], root = chd[0], tri = chd[1] === 'm' ? [0, 3, 7] : [0, 4, 7];
      sg._ev.forEach(function (e) { if (e.s === s) note('square', hz(e.n), nextT, e.l * sd * 0.92, sg.lead, true); });
      if (b % 2 === 0) { var pat = sg.soft ? [0, 7, 12, 7] : [0, 0, 12, 0, 7, 0, 12, 0], iv = pat[(b / 2) % pat.length]; if (!sg.soft || b % 4 === 0) note('triangle', hz(36 + root + iv), nextT, sd * (sg.soft ? 3.6 : 1.7), 0.16); }
      if (!sg.soft || b % 2 === 0) note('pulse', hz(60 + root + tri[(b >> (sg.soft ? 1 : 0)) % 3] + (b % 8 > 3 ? 12 : 0)), nextT, sd * 0.85, sg.soft ? 0.03 : 0.022);
      if (sg.drum) {
        if (b === 0 || b === 8 || (sg.drum > 1 && b === 10)) hit(nextT, 'k');
        if (b === 4 || b === 12) hit(nextT, 's');
        if (b % 2 === 0 || (sg.drum > 1)) hit(nextT, 'h');
      }
      nextT += sd; step++;
    }
  }
  return {
    play: function (name) {
      var a = audio(); if (!a || !bus()) return;
      var sg = SONGS[name]; if (!sg || cur === sg) return; parse(sg);
      cur = sg; step = 0; nextT = a.currentTime + 0.15;
      if (!timer) timer = setInterval(sched, 25);
    },
    toggle: function () { on = !on; if (out) { var a = audio(); out.gain.cancelScheduledValues(a.currentTime); out.gain.setTargetAtTime(on ? 0.55 : 0, a.currentTime, 0.08); } return on; },
    chapter: function () { var ch = D.quests[Math.min(S.idx, NQ - 1)].ch; MUS.play(ch >= 3 ? 'map3' : 'map1'); },
    isOn: function () { return on; }
  };
})();

/* ---------------- 픽셀 그림: 외교관 · 배 · 초상 ---------------- */
var SKIN = ['#f1c8a0', '#f1c8a0', '#e6b088', '#d9a273', '#b27a4e', '#6e4529'];
// 외교관 12x16, 방향(d/u/s) × 걸음(0,1,2)
function dipFrame(dir, f) {
  var c = mk(14, 18), x = c.getContext('2d'), o = 1;
  var sk = '#f1c29a', coat = '#2f3550', coatL = '#46507a', pants = '#22263a';
  var la = f === 1 ? 1 : 0, lb = f === 2 ? 1 : 0;
  // 다리
  R(x, pants, o + 3, 12, 2, 3 + la); R(x, pants, o + 7, 12, 2, 3 + lb);
  R(x, '#111', o + 3, 15 + la, 2, 1); R(x, '#111', o + 7, 15 + lb, 2, 1);
  // 몸
  R(x, coat, o + 2, 7, 8, 5); R(x, coatL, o + 2, 7, 1, 5); R(x, coatL, o + 9, 7, 1, 4);
  if (dir === 'd') { R(x, '#f4eedd', o + 5, 7, 2, 2); R(x, '#d23c3c', o + 5, 8, 2, 3); R(x, sk, o + 1, 10 + lb, 1, 2); R(x, sk, o + 10, 10 + la, 1, 2); }
  if (dir === 'u') { R(x, '#262b44', o + 3, 8, 6, 3); R(x, sk, o + 1, 10 + lb, 1, 2); R(x, sk, o + 10, 10 + la, 1, 2); }
  if (dir === 's') { R(x, '#f4eedd', o + 8, 7, 1, 2); R(x, sk, o + 6, 10, 2, 1); R(x, '#8a5a2b', o + 5, 11, 4, 3); R(x, '#5c3a1a', o + 5, 11, 4, 1); }
  else { R(x, '#8a5a2b', o + 10, 11 + la, 3, 3); R(x, '#5c3a1a', o + 10, 11 + la, 3, 1); }
  // 머리
  R(x, sk, o + 3, 3, 6, 4); R(x, '#d49a74', o + 3, 6, 6, 1);
  if (dir === 'd') { R(x, '#1b1626', o + 4, 4); R(x, '#1b1626', o + 7, 4); R(x, '#e88a7a', o + 5, 6, 2, 1); }
  if (dir === 'u') { R(x, '#3a2a1d', o + 3, 3, 6, 3); }
  if (dir === 's') { R(x, '#1b1626', o + 7, 4); R(x, '#3a2a1d', o + 3, 3, 2, 3); }
  // 모자
  R(x, '#2b2b3a', o + 1, 2, 10, 1); R(x, '#2b2b3a', o + 3, 0, 6, 2); R(x, '#d23c3c', o + 3, 1, 6, 1);
  return outline(c);
}
function boatFrame(f) {
  var c = mk(22, 14), x = c.getContext('2d');
  R(x, '#f4eedd', 6, 4, 8, 4); R(x, '#3d6fd6', 7, 5, 2, 1); R(x, '#3d6fd6', 11, 5, 2, 1);
  R(x, '#ffd34a', 9, 1, 3, 3); R(x, '#1b1626', 9, 1, 3, 1);
  R(x, '#2b2b3a', 2, 8, 18, 2); R(x, '#d23c3c', 3, 10, 16, 2); R(x, '#8e2020', 5, 12, 12, 1);
  R(x, '#f1c29a', 15, 6, 2, 2); R(x, '#2b2b3a', 15, 5, 2, 1);
  if (f) R(x, '#ffffff', 1, 11 + f % 2, 2, 1);
  return outline(c);
}
// 초상 32x32 (HTML 캔버스에 그림)
function drawFace(cv, key) {
  var x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 32, 32);
  if (key === 'note') {
    R(x, '#e9dbb6', 0, 0, 32, 32);
    for (var i = 0; i < 32; i += 2) R(x, '#dccb9e', i, (i * 7) % 32, 1, 1);
    var n = mk(32, 32), q = n.getContext('2d');
    R(q, '#8e2020', 7, 5, 18, 23); R(q, '#d23c3c', 8, 5, 17, 22); R(q, '#f6ecd2', 11, 8, 11, 16);
    for (var l = 0; l < 5; l++) R(q, '#9aa7c8', 12, 10 + l * 3, 9, 1);
    R(q, '#ffd34a', 22, 3, 3, 8); R(q, '#1b1626', 22, 11, 3, 1);
    x.drawImage(outline(n), 0, 0); return;
  }
  var p = D.npcs[key]; if (!p) return;
  R(x, p.bg, 0, 0, 32, 32);
  for (var yy = 0; yy < 32; yy++) for (var xx = 0; xx < 32; xx++) if ((xx + yy) % 2 === 0 && xx + yy > 40) R(x, shade(p.bg, 0.82), xx, yy);
  for (var s = 0; s < 6; s++) R(x, shade(p.bg, 1.18), 3 + s * 5, 3 + (s % 2) * 2, 1, 1);
  var f = mk(32, 32), c = f.getContext('2d'), sk = SKIN[p.skin] || SKIN[1], skd = shade(sk, 0.82);
  // 어깨·옷
  R(c, p.coat, 4, 25, 24, 7); R(c, p.coat, 6, 24, 20, 1); R(c, shade(p.coat, 0.8), 4, 29, 24, 3);
  if (p.pattern) for (var k = 0; k < 24; k += 4) { R(c, '#2f8a3a', 4 + k, 26, 2, 2); R(c, '#c8302a', 6 + k, 28, 2, 2); }
  R(c, '#f4eedd', 13, 24, 6, 3); R(c, p.coat, 15, 25, 2, 2);
  // 목·얼굴
  R(c, skd, 13, 21, 6, 4);
  R(c, sk, 10, 9, 12, 13); R(c, sk, 9, 11, 14, 9); R(c, skd, 10, 20, 12, 2); R(c, sk, 11, 22, 10, 1);
  R(c, sk, 8, 14, 1, 3); R(c, sk, 23, 14, 1, 3);
  // 머리카락
  var hc = p.hc;
  if (p.hair === 1) { R(c, hc, 9, 7, 14, 4); R(c, hc, 9, 11, 1, 3); R(c, hc, 22, 11, 1, 3); R(c, shade(hc, 1.4), 12, 8, 4, 1); }
  if (p.hair === 2) { R(c, hc, 9, 7, 14, 4); R(c, hc, 10, 6, 2, 1); R(c, hc, 14, 5, 2, 2); R(c, hc, 19, 6, 2, 1); R(c, hc, 9, 11, 1, 2); R(c, hc, 22, 11, 1, 2); }
  if (p.hair === 3) { R(c, hc, 9, 6, 14, 5); R(c, hc, 8, 10, 2, 13); R(c, hc, 22, 10, 2, 13); R(c, shade(hc, 1.5), 12, 7, 5, 1); }
  if (p.hair === 4) { R(c, hc, 9, 7, 14, 4); R(c, hc, 8, 9, 2, 5); R(c, hc, 22, 9, 2, 5); R(c, shade(hc, 1.2), 11, 8, 2, 1); R(c, shade(hc, 1.2), 16, 8, 3, 1); }
  if (p.hair === 5) { R(c, hc, 9, 11, 2, 5); R(c, hc, 21, 11, 2, 5); R(c, sk, 11, 8, 10, 2); R(c, shade(sk, 1.1), 13, 9, 3, 1); R(c, hc, 13, 19, 6, 1); }
  // 눈·눈썹·코·입
  R(c, shade(hc, 0.9), 11, 13, 3, 1); R(c, shade(hc, 0.9), 18, 13, 3, 1);
  R(c, '#1b1626', 12, 15, 2, 2); R(c, '#1b1626', 18, 15, 2, 2); R(c, '#ffffff', 12, 15); R(c, '#ffffff', 18, 15);
  R(c, skd, 15, 17, 2, 2);
  R(c, '#a0383a', 14, 20, 4, 1);
  R(c, 'rgba(230,110,110,.45)', 10, 18, 2, 1); R(c, 'rgba(230,110,110,.45)', 20, 18, 2, 1);
  if (p.glasses) { R(c, '#1b1626', 11, 14, 4, 1); R(c, '#1b1626', 17, 14, 4, 1); R(c, '#1b1626', 11, 17, 4, 1); R(c, '#1b1626', 17, 17, 4, 1); R(c, '#1b1626', 11, 14, 1, 4); R(c, '#1b1626', 14, 14, 1, 4); R(c, '#1b1626', 17, 14, 1, 4); R(c, '#1b1626', 20, 14, 1, 4); R(c, '#1b1626', 15, 15, 2, 1); }
  // 모자
  var hat = p.hatc || '#333';
  if (p.hat === 1) { R(c, hat, 6, 8, 20, 2); R(c, hat, 9, 3, 14, 5); R(c, '#1b1626', 9, 6, 14, 1); R(c, shade(hat, 1.3), 10, 4, 4, 1); }
  if (p.hat === 2) { R(c, hat, 9, 5, 14, 4); R(c, hat, 18, 9, 9, 1); R(c, shade(hat, 1.3), 11, 6, 3, 1); }
  if (p.hat === 3) { R(c, hat, 8, 5, 16, 6); R(c, hat, 7, 9, 3, 14); R(c, hat, 22, 9, 3, 14); for (var z = 0; z < 16; z += 3) R(c, '#f4eedd', 8 + z, 6, 1, 1); }
  if (p.hat === 4) { for (var r = 0; r < 8; r++) R(c, (r % 2 ? shade(hat, 0.9) : hat), 15 - r * 2, 1 + r, 2 + r * 4, 1); R(c, shade(hat, 0.75), 2, 9, 28, 1); }
  if (p.hat === 5) { R(c, hat, 11, 3, 10, 6); R(c, shade(hat, 1.3), 12, 4, 2, 4); R(c, '#1b1626', 20, 4, 2, 1); R(c, '#1b1626', 21, 5, 1, 4); }
  if (p.hat === 6) { R(c, hat, 10, 4, 12, 5); R(c, '#3a3a3a', 11, 5, 3, 1); }
  x.drawImage(outline(f), 0, 0);
}

/* ---------------- 상태 저장 ---------------- */
var S = load();
function fresh() { return { cls: '', num: '', name: '', idx: 0, res: {}, clues: [], mini: {}, startedAt: 0, report: '', sent: false }; }
function load() { try { var s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && typeof s === 'object' ? Object.assign(fresh(), s) : fresh(); } catch (e) { return fresh(); } }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }

/* ---------------- 지도 그림 만들기 ---------------- */
// 사막·초원은 타원 영역, 경계는 노이즈로 흔들어 자연스럽게
var DESERTS = [[12, 23, 30, 9], [46, 24, 11, 8], [71, 27, 5, 4], [104, 42, 15, 5], [83, 39, 9, 3.5], [-110, 32, 7, 5], [132, -25, 15, 7], [58, 42, 9, 4]];
var STEPPE = [[68, 48, 22, 5], [-100, 42, 8, 7], [20, 13, 30, 4], [25, -18, 10, 6]];
function inEll(lon, lat, L) { var dx = (lon - L[0]) / L[2], dy = (lat - L[1]) / L[3]; return dx * dx + dy * dy < 1; }
function biome(lon, lat) {
  var wl = (vnoise(lon * 4, lat * 4, 22) - 0.5) * 7, wt = (vnoise(lon * 4 + 500, lat * 4, 22) - 0.5) * 5;
  lon += wl; lat += wt;
  if (lat > 59) return 'tundra';
  if (DESERTS.some(function (L) { return inEll(lon, lat, L); })) return 'desert';
  if (STEPPE.some(function (L) { return inEll(lon, lat, L); })) return 'savanna';
  if (Math.abs(lat) < 7.5) return 'jungle';
  if ((lat >= 7.5 && lat < 15) || (lat <= -7.5 && lat > -20)) return 'savanna';
  if (lat >= 51) return 'boreal';
  if (lat > 33 && lat < 45 && lon > -10 && lon < 42) return 'med';
  return 'grass';
}
var BIO = {
  tundra: ['#e4e6d8', '#cfd3c0', '#b6bca6'], boreal: ['#5b8a52', '#46704a', '#355a3e'], grass: ['#8cbc5a', '#73a64c', '#5c8c40'],
  med: ['#b9c46a', '#a0ae58', '#879548'], desert: ['#f0d58c', '#e3c072', '#cfa65a'], savanna: ['#c9c262', '#b0aa50', '#958f42'], jungle: ['#3f8f47', '#2f7a3a', '#22612e']
};
function buildWorld() {
  var cv = mk(MW, MH), ctx = cv.getContext('2d');
  // 땅 모양
  var m = mk(MW, MH), mx = m.getContext('2d');
  mx.fillStyle = '#fff'; mx.beginPath();
  window.LAND.forEach(function (ring) { for (var i = 0; i < ring.length; i += 2) { var p = P(ring[i], ring[i + 1]); if (i === 0) mx.moveTo(p.x, p.y); else mx.lineTo(p.x, p.y); } mx.closePath(); });
  mx.fill('evenodd');
  var md = mx.getImageData(0, 0, MW, MH).data, land = new Uint8Array(MW * MH);
  for (var i = 0; i < MW * MH; i++) land[i] = md[i * 4 + 3] > 110 ? 1 : 0;
  // 해안까지 거리(바다·땅 각각)
  // 해안까지 거리: 3-4 챔퍼 거리(거의 실제 거리, 마름모 계단이 생기지 않음)
  function dist(target) {
    var BIG = 60000, dd = new Float32Array(MW * MH), x0, y0, k;
    for (k = 0; k < MW * MH; k++) dd[k] = land[k] !== target ? 0 : BIG;
    for (y0 = 0; y0 < MH; y0++) for (x0 = 0; x0 < MW; x0++) { k = y0 * MW + x0; var v = dd[k]; if (!v) continue;
      if (x0 > 0) v = Math.min(v, dd[k - 1] + 3); if (y0 > 0) { v = Math.min(v, dd[k - MW] + 3); if (x0 > 0) v = Math.min(v, dd[k - MW - 1] + 4); if (x0 < MW - 1) v = Math.min(v, dd[k - MW + 1] + 4); } dd[k] = v; }
    for (y0 = MH - 1; y0 >= 0; y0--) for (x0 = MW - 1; x0 >= 0; x0--) { k = y0 * MW + x0; var w = dd[k]; if (!w) continue;
      if (x0 < MW - 1) w = Math.min(w, dd[k + 1] + 3); if (y0 < MH - 1) { w = Math.min(w, dd[k + MW] + 3); if (x0 < MW - 1) w = Math.min(w, dd[k + MW + 1] + 4); if (x0 > 0) w = Math.min(w, dd[k + MW - 1] + 4); } dd[k] = w; }
    for (k = 0; k < MW * MH; k++) dd[k] = dd[k] / 3;
    return dd;
  }
  var sea = dist(0), inl = dist(1);
  var im = ctx.createImageData(MW, MH), d = im.data;
  var OC = [hex('#c6eef2'), hex('#6cc3d8'), hex('#4aa6cc'), hex('#3a8bbd'), hex('#2f72a8'), hex('#285e93')];
  for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
    var idx = y * MW + x, c, lon = x / K + LON0, lat = LAT0 - y / K, chk = (x + y) & 1;
    if (!land[idx]) {
      var s = sea[idx] + (vnoise(x, y, 9) - 0.5) * 3.2, lv = sea[idx] <= 1.01 ? 0 : s <= 3 ? 1 : s <= 6.5 ? 2 : s <= 11 ? 3 : s <= 17 ? 4 : 5;
      var fr = s - Math.floor(s); if (lv > 0 && lv < 5 && fr > 0.7 && chk && [3, 6.5, 11, 17].some(function (b) { return Math.abs(s - b) < 0.6; })) lv = Math.min(5, lv + 1);
      var nz = vnoise(x, y, 24);
      if (lv === 5 && nz > 0.64 && chk) lv = 4;
      c = OC[lv].slice();
      if ((Math.round(lon) % 15 === 0 && Math.abs(lon - Math.round(lon)) < 0.13 && y % 3 === 0) || (Math.round(lat) % 15 === 0 && Math.abs(lat - Math.round(lat)) < 0.13 && x % 3 === 0)) c = c.map(function (v) { return Math.min(255, v + 22); });
    } else {
      var b = BIO[biome(lon, lat)], n = vnoise(x, y, 10) * 0.65 + vnoise(x, y, 3) * 0.35, t = n > 0.62 ? 0 : n > 0.4 ? 1 : 2;
      if (n > 0.6 && n < 0.64 && chk) t = 1; if (n > 0.38 && n < 0.42 && chk) t = 2;
      c = hex(b[t]);
      var e = inl[idx];
      if (e <= 1.01 && Math.abs(lat) < 38) c = hex(chk ? '#f2e2a8' : '#e8d28e');
      var nw = (x > 0 && y > 0) ? land[idx - MW - 1] : 1, se = (x < MW - 1 && y < MH - 1) ? land[idx + MW + 1] : 1;
      if (!nw && e <= 2) c = c.map(function (v) { return Math.min(255, v + 34); });
      if (e > 6 && e < 9 && vnoise(x, y, 5) > 0.7 && chk) c = c.map(function (v) { return Math.round(v * 0.93); });
      if (!se) c = c.map(function (v) { return Math.round(v * 0.62); });
    }
    d[idx * 4] = c[0]; d[idx * 4 + 1] = c[1]; d[idx * 4 + 2] = c[2]; d[idx * 4 + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  // 장식: 나무·모래 언덕·산
  var rr = rnd(1947);
  for (var t2 = 0; t2 < 3600; t2++) {
    var tx = (rr() * MW) | 0, ty = (rr() * MH) | 0, ii = ty * MW + tx; if (!land[ii] || inl[ii] < 3) continue;
    var bm = biome(tx / K + LON0, LAT0 - ty / K);
    if (bm === 'boreal' || bm === 'jungle' || (bm === 'grass' && rr() < 0.45)) {
      var dark = bm === 'jungle' ? '#185228' : bm === 'boreal' ? '#244a30' : '#3e6e30';
      R(ctx, 'rgba(0,0,0,.25)', tx + 1, ty + 3, 3, 1); R(ctx, dark, tx, ty, 3, 2); R(ctx, shade(dark, 1.5), tx + 1, ty - 1, 1, 1); R(ctx, '#5a3a1d', tx + 1, ty + 2, 1, 1);
    } else if (bm === 'desert' && rr() < 0.5) { R(ctx, '#fbe7ad', tx, ty, 3, 1); R(ctx, '#c49a50', tx + 1, ty + 1, 3, 1); }
  }
  var MTN = [[6, 45.6, 15, 47.2], [-6, 31.5, 2, 33], [40, 43, 48, 42], [59.5, 52, 60, 64], [76, 34, 96, 29], [48, 34, 54, 29.5], [37, 13, 40, 8], [-110, 50, -106, 36], [-76, -8, -70, -30], [70, 42, 80, 41.5], [100, 30, 104, 26]];
  MTN.forEach(function (L) {
    var a = P(L[0], L[1]), b = P(L[2], L[3]), len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(len / 6));
    for (var k = 0; k <= n; k++) { var px = Math.round(a.x + (b.x - a.x) * k / n), py = Math.round(a.y + (b.y - a.y) * k / n) + ((k % 2) ? 2 : 0);
      if (!land[py * MW + px]) continue;
      R(ctx, 'rgba(0,0,0,.2)', px - 2, py + 3, 8, 1);
      R(ctx, '#b49a7a', px - 3, py + 1, 7, 2); R(ctx, '#b49a7a', px - 2, py - 1, 5, 2); R(ctx, '#b49a7a', px - 1, py - 2, 3, 1);
      R(ctx, '#8a7258', px + 1, py - 1, 2, 4); R(ctx, '#8a7258', px + 3, py + 1, 1, 2); R(ctx, '#d6c4a4', px - 2, py, 1, 1);
      R(ctx, '#ffffff', px - 1, py - 2, 2, 1); R(ctx, '#ffffff', px, py - 3, 1, 1); R(ctx, '#e4ecf4', px + 1, py - 2, 1, 1); }
  });
  return { canvas: cv, land: land };
}
function cloudCanvas(seed) {
  var c = mk(64, 30), x = c.getContext('2d'), r = rnd(seed), blobs = [];
  for (var i = 0; i < 6; i++) blobs.push([10 + r() * 44, 12 + r() * 8, 7 + r() * 8]);
  for (var y = 0; y < 30; y++) for (var xx = 0; xx < 64; xx++) {
    var f = 0; blobs.forEach(function (b) { var dx = (xx - b[0]) / b[2], dy = (y - b[1]) / (b[2] * 0.75); f += Math.max(0, 1 - (dx * dx + dy * dy)); });
    if (f > 0.55) R(x, y > 18 && f < 1 ? '#dfe6f0' : '#ffffff', xx, y); else if (f > 0.38 && (xx + y) % 2 === 0) R(x, '#eef2f7', xx, y);
  }
  return c;
}

/* ---------------- 지도 장면 ---------------- */
var MAP = null;
class MapScene extends Phaser.Scene {
  constructor() { super('map'); }
  create() {
    MAP = this; var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    var W = buildWorld(); this.land = W.land;
    this.textures.addCanvas('world', W.canvas);
    [-MW, 0, MW].forEach(function (ox) { self.add.image(ox, 0, 'world').setOrigin(0).setDepth(0); });   // 양옆 복사본으로 지도가 이어져 보인다
    // 텍스처
    var tex = this.textures.addCanvas('dip', (function () { var c = mk(14 * 9, 18), x = c.getContext('2d'); ['d', 'u', 's'].forEach(function (dr, i) { for (var f = 0; f < 3; f++) x.drawImage(dipFrame(dr, f), (i * 3 + f) * 14, 0); }); return c; })());
    ['d', 'u', 's'].forEach(function (dr, i) { for (var f = 0; f < 3; f++) tex.add(dr + f, 0, (i * 3 + f) * 14, 0, 14, 18); });
    var bt = this.textures.addCanvas('boat', (function () { var c = mk(44, 14), x = c.getContext('2d'); x.drawImage(boatFrame(0), 0, 0); x.drawImage(boatFrame(1), 22, 0); return c; })());
    bt.add('b0', 0, 0, 0, 22, 14); bt.add('b1', 0, 22, 0, 22, 14);
    ['d', 'u', 's'].forEach(function (dr) { self.anims.create({ key: 'walk-' + dr, frames: [{ key: 'dip', frame: dr + '1' }, { key: 'dip', frame: dr + '0' }, { key: 'dip', frame: dr + '2' }, { key: 'dip', frame: dr + '0' }], frameRate: 8, repeat: -1 }); });
    this.anims.create({ key: 'sail', frames: [{ key: 'boat', frame: 'b0' }, { key: 'boat', frame: 'b1' }], frameRate: 3, repeat: -1 });
    for (var ci = 0; ci < 3; ci++) this.textures.addCanvas('cloud' + ci, cloudCanvas(31 + ci * 17));
    this.textures.addCanvas('dot', (function () { var c = mk(2, 2); R(c.getContext('2d'), '#fff', 0, 0, 2, 2); return c; })());
    this.textures.addCanvas('spark', (function () { var c = mk(5, 5), x = c.getContext('2d'); R(x, '#fff', 2, 0, 1, 5); R(x, '#fff', 0, 2, 5, 1); R(x, '#fffbe0', 1, 1, 3, 3); return c; })());
    this.textures.addCanvas('beacon', (function () { var c = mk(13, 13), x = c.getContext('2d'); R(x, '#ffd34a', 4, 1, 5, 11); R(x, '#ffd34a', 1, 4, 11, 5); R(x, '#ffd34a', 2, 2, 9, 9); R(x, '#fff6c8', 4, 3, 3, 3); R(x, '#d23c3c', 5, 5, 3, 3); return outline(c); })());
    this.textures.addCanvas('lock', (function () { var c = mk(9, 9), x = c.getContext('2d'); R(x, '#8a8aa0', 1, 1, 7, 7); R(x, '#b8b8cc', 2, 2, 3, 3); return outline(c); })());
    this.textures.addCanvas('done', (function () { var c = mk(13, 13), x = c.getContext('2d'); R(x, '#3f9a5a', 1, 1, 11, 11); R(x, '#fff', 3, 6, 2, 2); R(x, '#fff', 5, 8, 2, 2); R(x, '#fff', 7, 6, 2, 2); R(x, '#fff', 9, 4, 2, 2); return outline(c); })());
    this.textures.addCanvas('arrow', (function () { var c = mk(11, 11), x = c.getContext('2d'); for (var i = 0; i < 6; i++) R(x, '#ffd34a', i + 2, 5 - i, 1, i * 2 + 1); return outline(c); })());
    // 구름 그림자와 구름
    var r = rnd(7); this.clouds = [];
    for (var k = 0; k < 9; k++) {
      var key = 'cloud' + (k % 3), cx = r() * MW, cy = 20 + r() * (MH - 60), sc = 1 + r() * 0.8;
      var cps = [-MW, 0, MW].map(function (ox) { return { ox: ox, sh: self.add.image(cx + ox + 14, cy + 22, key).setScale(sc).setTint(0x0a1830).setAlpha(0.16).setDepth(4), cl: self.add.image(cx + ox, cy, key).setScale(sc).setAlpha(0.72).setDepth(30) }; });
      this.clouds.push({ x: cx, cps: cps, v: 4 + r() * 5 });
    }
    // 철의 장막(2번 퀘스트 뒤에 나타남)
    this.curtain = this.add.graphics().setDepth(32).setAlpha(0);
    // 동서 진영 경계(뤼베크 → 동서독 경계 → 체코·오스트리아 국경 → 트리에스테), 대략적인 선
    var CUR = [[10.9, 54.0], [10.6, 52.4], [10.0, 51.0], [11.9, 50.3], [13.8, 48.8], [16.9, 48.6], [16.4, 46.6], [13.8, 45.7]].map(function (c) { return P(c[0], c[1]); });
    for (var ci2 = 0; ci2 < CUR.length - 1; ci2++) { var a = CUR[ci2], b = CUR[ci2 + 1], seg = Math.hypot(b.x - a.x, b.y - a.y);
      for (var t = 0; t < seg; t += 4) { var u = t / seg, v = Math.min(1, (t + 2.5) / seg); this.curtain.lineStyle(2, 0xff4a4a, 1).lineBetween(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v); } }
    var cl0 = P(8.6, 47.6);
    this.curtainLbl = this.add.text(cl0.x, cl0.y, '철의 장막', { fontFamily: 'Galmuri11', fontSize: '11px', color: '#ffd0d0', stroke: '#2a0a0a', strokeThickness: 3 }).setOrigin(1, 0.5).setDepth(33).setAlpha(0);
    if (webgl) this.curtain.postFX.addGlow(0xff4040, 3, 0, false, 0.1, 8);
    // 도시
    this.cities = D.quests.map(function (q, i) {
      var p = P(q.lon, q.lat);
      var L = { '서유럽': [-6, -6, 1, 1], '동유럽': [6, -6, 0, 1], '베를린': [5, 7, 0, 0], '베이징': [-6, -6, 1, 1], '서울': [6, -6, 0, 1] }[q.city] || [0, -9, 0.5, 1];
      var rings = [], icons = [], lbls = [];
      [-MW, 0, MW].forEach(function (ox) {   // 지도 복사본마다 같은 표시를 둔다
        rings.push(self.add.circle(p.x + ox, p.y, 6).setStrokeStyle(1, 0xffd34a, 1).setDepth(7).setAlpha(0));
        icons.push(self.add.image(p.x + ox, p.y, 'lock').setDepth(8));
        lbls.push(self.add.text(p.x + ox + L[0], p.y + L[1], NUMS[i] + ' ' + q.city, { fontFamily: 'Galmuri11', fontSize: '11px', color: '#c9c9d6', stroke: '#141222', strokeThickness: 3 }).setOrigin(L[2], L[3]).setDepth(31));
      });
      return { q: q, x: p.x, y: p.y, rings: rings, icons: icons, lbls: lbls, glows: [] };
    });
    // 플레이어
    var st = P(-32, 38);
    this.shadow = this.add.ellipse(st.x, st.y + 7, 10, 3, 0x000000, 0.35).setDepth(9);
    this.player = this.add.sprite(st.x, st.y, 'dip', 'd0').setDepth(10);
    if (S.px) { this.player.setPosition(S.px, S.py); }
    this.dir = 'd'; this.target = null; this.lastStep = 0; this.lastFx = 0; this.onWater = null;
    var cam = this.cameras.main; cam.setBounds(-MW, 0, MW * 3, MH); cam.setRoundPixels(true); cam.startFollow(this.player, true, 0.12, 0.12);
    if (webgl) cam.postFX.addVignette(0.5, 0.5, 0.92, 0.32);
    this.light = this.add.rectangle(0, 0, VW, VH, 0xcfe0ff).setOrigin(0).setScrollFactor(0).setDepth(50).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // 화면 밖 목표 안내 화살표
    this.arrow = this.add.image(0, 0, 'arrow').setScrollFactor(0).setDepth(60).setVisible(false);
    this.arrowLbl = this.add.text(0, 0, '', { fontFamily: 'Galmuri11', fontSize: '11px', color: '#ffd34a', stroke: '#141222', strokeThickness: 3 }).setScrollFactor(0).setDepth(60).setOrigin(0.5).setVisible(false);
    // 반짝이는 바다
    this.sparks = [];
    this.time.addEvent({ delay: 90, loop: true, callback: function () { self.twinkle(); } });
    // 입력
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D', false);
    this.input.on('pointerdown', function (p) { if (UI.busy || !UI.playing) return; self.target = { x: p.worldX, y: p.worldY }; });
    this.frozen = true;
    this.refresh(false);
    this.setChapter(D.quests[Math.min(S.idx, NQ - 1)].ch, false);
    if (S.res[2]) { this.curtain.setAlpha(1); this.curtainLbl.setAlpha(1); }
    UI.mapReady();
  }
  twinkle() {
    var cam = this.cameras.main, v = cam.worldView;
    for (var tries = 0; tries < 4; tries++) {
      var x = (v.x + Math.random() * v.width) | 0, y = (v.y + Math.random() * v.height) | 0;
      if (y < 0 || y >= MH || this.land[y * MW + wrapX(x)]) continue;
      var s = this.add.image(x, y, 'spark').setDepth(3).setAlpha(0).setScale(0.6);
      this.tweens.add({ targets: s, alpha: { from: 0, to: 0.85 }, scale: 1, duration: 260, yoyo: true, ease: 'Stepped', easeParams: [3], onComplete: function () { s.destroy(); } });
      return;
    }
  }
  isLand(x, y) { x = wrapX(x | 0); y |= 0; if (y < 0 || y >= MH) return false; return !!this.land[y * MW + x]; }
  refresh(focus) {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    this.cities.forEach(function (c, i) {
      var st = S.res[c.q.id] ? 'done' : i === S.idx ? 'active' : 'lock';
      if (c.state === st) return; c.state = st;
      c.icons.forEach(function (ic) { ic.setTexture(st === 'done' ? 'done' : st === 'active' ? 'beacon' : 'lock'); });
      c.lbls.forEach(function (lb) { lb.setColor(st === 'lock' ? '#9a9aae' : st === 'done' ? '#c8f0d0' : '#ffd34a').setFontStyle(st === 'active' ? 'bold' : ''); });
      self.tweens.killTweensOf(c.icons.concat(c.rings));
      c.icons.forEach(function (ic) { ic.setScale(1).setY(c.y); }); c.rings.forEach(function (rg) { rg.setAlpha(0); });
      c.glows.forEach(function (g, k) { c.icons[k].postFX.remove(g); }); c.glows = [];
      if (st === 'active') {
        if (webgl) c.glows = c.icons.map(function (ic) { return ic.postFX.addGlow(0xffd34a, 4, 0, false, 0.1, 10); });
        self.tweens.add({ targets: c.icons, y: c.y - 2, duration: 500, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] });
        self.tweens.add({ targets: c.rings, scale: { from: 0.6, to: 2.6 }, alpha: { from: 0.9, to: 0 }, duration: 1300, repeat: -1 });
      }
    });
    if (focus && S.idx < NQ) this.focusCity(S.idx);
  }
  focusCity(i) {
    var c0 = this.cities[i], cam = this.cameras.main, self = this;
    var c = { x: nearX(c0.x, this.player.x), y: c0.y };   // 더 가까운 쪽(지도 복사본)으로 카메라를 돌린다
    this.frozen = true; cam.stopFollow();
    cam.pan(c.x, c.y, 1200, 'Sine.easeInOut');
    this.time.delayedCall(1250, function () {
      var burst = self.add.particles(c.x, c.y, 'spark', { speed: { min: 20, max: 60 }, lifespan: 600, quantity: 14, scale: { start: 1, end: 0 }, emitting: false }).setDepth(40);
      burst.explode(16); SFX.card();
      self.time.delayedCall(700, function () { burst.destroy(); cam.pan(self.player.x, self.player.y, 900, 'Sine.easeInOut'); });
      self.time.delayedCall(1650, function () { cam.startFollow(self.player, true, 0.12, 0.12); self.frozen = false; });
    });
  }
  setChapter(ch, anim) {
    var col = D.chapters[ch - 1].light;
    if (!anim) { this.light.fillColor = col; return; }
    var from = Phaser.Display.Color.ValueToColor(this.light.fillColor), to = Phaser.Display.Color.ValueToColor(col), self = this;
    this.tweens.addCounter({ from: 0, to: 100, duration: 1500, onUpdate: function (tw) { var c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, tw.getValue()); self.light.fillColor = Phaser.Display.Color.GetColor(c.r, c.g, c.b); } });
  }
  showCurtain() {
    this.tweens.add({ targets: [this.curtain, this.curtainLbl], alpha: 1, duration: 900, ease: 'Stepped', easeParams: [6] });
  }
  update(time, dt) {
    var self = this, s = dt / 1000, jv = !this.frozen && UI.playing && !UI.busy, jb = $('joy');
    if (jb && jv === jb.classList.contains('off')) { jb.classList.toggle('off', !jv); if (!jv && UI.joy) UI.joy.reset(); }
    this.clouds.forEach(function (c) { c.x = wrapX(c.x + c.v * s); c.cps.forEach(function (k) { k.cl.x = c.x + k.ox; k.sh.x = c.x + k.ox + 14; }); });
    var pl = this.player, vx = 0, vy = 0, k = this.keys, moving = false;
    if (!this.frozen && UI.playing && !UI.busy) {
      if (k.LEFT.isDown || k.A.isDown) vx = -1; else if (k.RIGHT.isDown || k.D.isDown) vx = 1;
      if (k.UP.isDown || k.W.isDown) vy = -1; else if (k.DOWN.isDown || k.S.isDown) vy = 1;
      if (!vx && !vy && UI.joy && (UI.joy.x || UI.joy.y)) { vx = UI.joy.x; vy = UI.joy.y; }
      if (vx || vy) this.target = null;
      else if (this.target) { var dx = this.target.x - pl.x, dy = this.target.y - pl.y, dd = Math.hypot(dx, dy); if (dd < 2) this.target = null; else { vx = dx / dd; vy = dy / dd; } }
      if (vx || vy) {
        var len = Math.hypot(vx, vy), sp = 96 * s; moving = true;
        pl.x += vx / len * sp; pl.y = Phaser.Math.Clamp(pl.y + vy / len * sp, 10, MH - 8);
        if (pl.x < 0 || pl.x >= MW) {   // 지도 끝을 넘으면 반대쪽으로 이어진다(카메라도 같이 옮겨서 끊김 없이)
          var sh = pl.x < 0 ? MW : -MW; pl.x += sh; this.cameras.main.scrollX += sh; if (this.target) this.target.x += sh;
        }
        this.dir = Math.abs(vx) > Math.abs(vy) ? 's' : vy < 0 ? 'u' : 'd';
      }
    }
    var water = !this.isLand(pl.x, pl.y + 6);
    if (water !== this.onWater) { this.onWater = water; if (water) { pl.setTexture('boat', 'b0'); pl.play('sail'); } else { pl.setTexture('dip', this.dir + '0'); } this.shadow.setVisible(!water); }
    if (water) { pl.setFlipX(vx < 0 || (vx === 0 && pl.flipX)); }
    else if (moving) { pl.play('walk-' + this.dir, true); pl.setFlipX(this.dir === 's' && vx < 0); }
    else { pl.stop(); pl.setFrame(this.dir + '0'); }
    this.shadow.setPosition(pl.x, pl.y + 8);
    if (moving && time - this.lastFx > (water ? 90 : 200)) {
      this.lastFx = time;
      var fx = this.add.image(pl.x - (water ? (pl.flipX ? -10 : 10) : 0) + (Math.random() * 4 - 2), pl.y + (water ? 5 : 8), 'dot').setDepth(water ? 8 : 9).setTint(water ? 0xffffff : 0xcab98a).setAlpha(0.9);
      this.tweens.add({ targets: fx, alpha: 0, scale: water ? 2.4 : 1.6, y: fx.y + (water ? 2 : -3), duration: water ? 700 : 380, onComplete: function () { fx.destroy(); } });
      if (!water && time - this.lastStep > 260) { this.lastStep = time; SFX.step(); }
    }
    if (UI.playing && !UI.busy && !this.frozen && S.idx < NQ) {
      var c0 = this.cities[S.idx], c = { q: c0.q, x: nearX(c0.x, pl.x), y: c0.y };
      if (Math.hypot(c.x - pl.x, c.y - pl.y) < 9) { this.target = null; pl.stop(); S.px = pl.x; S.py = pl.y; save(); UI.arrive(S.idx); }
      var v = this.cameras.main.worldView;
      if (!v.contains(c.x, c.y)) {
        var cx = VW / 2, cy = VH / 2, ang = Math.atan2(c.y - (v.y + VH / 2), c.x - (v.x + VW / 2));
        var ex = cx + Math.cos(ang) * (VW / 2 - 18), ey = cy + Math.sin(ang) * (VH / 2 - 18);
        ex = Phaser.Math.Clamp(ex, 16, VW - 16); ey = Phaser.Math.Clamp(ey, 40, VH - 16);
        this.arrow.setVisible(true).setPosition(ex, ey).setRotation(ang + Math.PI / 2);
        this.arrowLbl.setVisible(true).setText(c.q.city).setPosition(Phaser.Math.Clamp(ex - Math.cos(ang) * 16, 30, VW - 30), Phaser.Math.Clamp(ey - Math.sin(ang) * 14, 44, VH - 12));
      } else { this.arrow.setVisible(false); this.arrowLbl.setVisible(false); }
    } else { this.arrow.setVisible(false); this.arrowLbl.setVisible(false); }
    if (!UI.playing && this.frozen && !UI.busy) { var cam = this.cameras.main; cam.stopFollow(); cam.scrollX = (Math.sin(time / 9000) * 0.5 + 0.5) * (MW - VW); cam.scrollY = 60; }
  }
}

/* ---------------- 미니게임 공통 ---------------- */
function txt(scene, x, y, s, size, col, o) { return scene.add.text(x, y, s, Object.assign({ fontFamily: 'Galmuri11', fontSize: (size || 11) + 'px', color: col || '#ffffff', stroke: '#141222', strokeThickness: 3 }, o || {})); }
function endMini(scene, title, sub, result) {
  var bg = scene.add.rectangle(VW / 2, VH / 2, 300, 74, 0x141222, 0.92).setStrokeStyle(3, 0xffd34a).setDepth(100).setScale(0.2);
  var t1 = txt(scene, VW / 2, VH / 2 - 12, title, 22, '#ffd34a').setOrigin(0.5).setDepth(101).setAlpha(0);
  var t2 = txt(scene, VW / 2, VH / 2 + 16, sub, 11, '#f4eedd').setOrigin(0.5).setDepth(101).setAlpha(0);
  scene.tweens.add({ targets: bg, scale: 1, duration: 220, ease: 'Back.Out' });
  scene.tweens.add({ targets: [t1, t2], alpha: 1, delay: 160, duration: 200 });
  SFX.fanfare();
  scene.time.delayedCall(2300, function () { $('miniTip').classList.add('hidden'); scene.scene.stop(); UI.miniDone(result); });
}
function ctrl(scene) {
  var k = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D,SPACE', false);
  var st = { k: k, px: null, down: 0, sx: 0 };
  scene.input.on('pointerdown', function (p) { st.down = scene.time.now; st.sx = p.x; st.px = p.x; });
  scene.input.on('pointermove', function (p) { if (p.isDown) st.px = p.x; });
  scene.input.on('pointerup', function (p) { if (scene.time.now - st.down < 220 && Math.abs(p.x - st.sx) < 8) st.tap = true; st.px = null; });
  return st;
}
function steerX(st, obj, speed, dt, minX, maxX) {
  var v = 0;
  if (st.k.LEFT.isDown || st.k.A.isDown) v = -1; else if (st.k.RIGHT.isDown || st.k.D.isDown) v = 1;
  if (v) obj.x += v * speed * dt;
  else if (st.px !== null) { var d = st.px - obj.x; obj.x += Phaser.Math.Clamp(d, -speed * dt, speed * dt); v = Math.sign(d); }
  obj.x = Phaser.Math.Clamp(obj.x, minX, maxX); return v;
}

/* ---------------- 미니게임 ① 베를린 보급품 수송 ---------------- */
class Airlift extends Phaser.Scene {
  constructor() { super('airlift'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    this.goal = 8; this.limit = 90; this.t = 0; this.landed = 0; this.drops = 0; this.over = false; this.cool = 0;
    // 하늘(디더링 그라데이션)
    var sky = mk(VW, VH), x = sky.getContext('2d'), cols = ['#2e4a86', '#3d5f9a', '#56789f', '#7a90a8', '#a8a4a0', '#d0b08e', '#e8c08a'];
    for (var y = 0; y < VH; y++) { var f = y / (VH - 40) * (cols.length - 1), i = Math.min(cols.length - 1, Math.floor(f)), fr = f - i; for (var xx = 0; xx < VW; xx++) R(x, (fr > 0.5 && (xx + y) % 2 === 0) || fr > 0.75 ? cols[Math.min(cols.length - 1, i + 1)] : cols[i], xx, y); }
    var rr = rnd(1948);
    for (var s2 = 0; s2 < 30; s2++) R(x, 'rgba(255,255,255,.6)', (rr() * VW) | 0, (rr() * 70) | 0, 1, 1);
    // 먼 도시 실루엣 두 겹(특정 건물이 아닌 일반적인 도시)
    function skyline(col, base, hmin, hmax, win) { var xx2 = 0; while (xx2 < VW) { var w = 10 + (rr() * 22) | 0, h = hmin + (rr() * (hmax - hmin)) | 0; R(x, col, xx2, base - h, w, h + 40); if (rr() < 0.25) R(x, col, xx2 + (w / 2 | 0) - 1, base - h - 8, 3, 8); if (win) for (var wy = base - h + 4; wy < base - 2; wy += 5) for (var wx = xx2 + 2; wx < xx2 + w - 2; wx += 4) if (rr() < 0.3) R(x, '#ffd98a', wx, wy, 2, 2); xx2 += w + 1; } }
    skyline('#6a7896', 232, 10, 34, false); skyline('#3c465e', 240, 6, 26, true);
    // 땅과 비행장
    R(x, '#4f5f3a', 0, 238, VW, 32); for (var g = 0; g < VW; g += 2) R(x, '#5e7044', g, 238 + (g % 4 === 0 ? 0 : 1), 1, 1);
    R(x, '#5a5a5e', RW0 - 2, 240, RW1 - RW0 + 4, 10); R(x, '#45454a', RW0 - 2, 249, RW1 - RW0 + 4, 2); for (var dsh = RW0 + 4; dsh < RW1 - 4; dsh += 12) R(x, '#e8e4d0', dsh, 244, 6, 1);
    R(x, '#e8e4d0', RW0, 241, 2, 8); R(x, '#e8e4d0', RW1 - 2, 241, 2, 8);
    R(x, '#7a6a5a', 444, 220, 34, 20); R(x, '#5a4a3a', 442, 218, 38, 3); R(x, '#ffd98a', 450, 226, 4, 4); R(x, '#ffd98a', 462, 226, 4, 4);
    // 기다리는 시민들(활주로 밖 왼쪽)
    var pr = rnd(48); for (var pp = 0; pp < 16; pp++) { var px0 = 34 + pp * 7 + ((pr() * 3) | 0), cc = ['#3a3f55', '#5a4632', '#6a3a3a', '#4a5a3a'][pp % 4]; R(x, cc, px0, 230, 4, 8); R(x, '#e6b088', px0 + 1, 226, 2, 3); if (pp % 3 === 0) R(x, '#e6b088', px0 + 3, 222, 1, 4); }
    this.textures.addCanvas('skyA', sky); this.add.image(0, 0, 'skyA').setOrigin(0);
    var sun = this.add.circle(410, 70, 16, 0xfff1c0).setAlpha(0.9); if (webgl) sun.postFX.addGlow(0xffe0a0, 6, 0, false, 0.1, 12);
    txt(this, (RW0 + RW1) / 2, 256, '서베를린 비행장 활주로', 11, '#ffd34a').setOrigin(0.5); txt(this, 90, 256, '기다리는 시민들', 10, '#f4eedd').setOrigin(0.5).setAlpha(0.85);
    txt(this, VW / 2, 10, '1948 베를린 봉쇄 · 하늘길 보급', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(50).setAlpha(0.9);
    // 활주로 불빛
    for (var l = 0; l < 10; l++) { var lt = this.add.rectangle(RW0 + 4 + l * (RW1 - RW0 - 8) / 9, 239, 2, 2, 0xff5050); this.tweens.add({ targets: lt, alpha: 0.2, duration: 400, yoyo: true, repeat: -1, delay: l * 120, ease: 'Stepped' }); if (webgl) lt.postFX.addGlow(0xff4040, 3, 0, false, 0.1, 6); }
    // 비행기·상자·낙하산 그림
    this.textures.addCanvas('plane', (function () { var c = mk(40, 16), q = c.getContext('2d');
      R(q, '#c8ccd6', 4, 6, 30, 5); R(q, '#e8ecf2', 6, 6, 26, 1); R(q, '#9aa0ac', 4, 10, 30, 1); R(q, '#c8ccd6', 33, 7, 4, 3); R(q, '#1b1626', 36, 8, 2, 1);
      R(q, '#3a4660', 28, 7, 2, 1); R(q, '#3a4660', 24, 7, 2, 1); R(q, '#3a4660', 20, 7, 2, 1); R(q, '#3a4660', 16, 7, 2, 1);
      R(q, '#b0b6c2', 14, 4, 12, 2); R(q, '#b0b6c2', 14, 11, 12, 2); R(q, '#d23c3c', 18, 4, 2, 2);
      R(q, '#c8ccd6', 2, 2, 4, 5); R(q, '#b0b6c2', 0, 7, 6, 2); R(q, '#888', 26, 3, 1, 3); R(q, '#888', 26, 11, 1, 3);
      return outline(c); })());
    this.textures.addCanvas('crate', (function () { var c = mk(8, 8), q = c.getContext('2d'); R(q, '#b07a3a', 1, 1, 6, 6); R(q, '#d8a060', 1, 1, 6, 1); R(q, '#7a5020', 1, 4, 6, 1); R(q, '#7a5020', 4, 1, 1, 6); return outline(c); })());
    this.textures.addCanvas('chute', (function () { var c = mk(16, 10), q = c.getContext('2d'); R(q, '#f4eedd', 2, 1, 12, 3); R(q, '#d23c3c', 5, 1, 3, 3); R(q, '#f4eedd', 1, 3, 14, 1); R(q, '#c8bca0', 3, 4, 1, 6); R(q, '#c8bca0', 12, 4, 1, 6); return outline(c); })());
    this.textures.addCanvas('dot2', (function () { var c = mk(2, 2); R(c.getContext('2d'), '#fff', 0, 0, 2, 2); return c; })());
    this.plane = this.add.image(80, 50, 'plane').setDepth(20);
    this.tweens.add({ targets: this.plane, y: 54, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.prop = this.add.rectangle(0, 0, 1, 5, 0x333333).setDepth(21);
    this.clouds = [];
    var cr = rnd(5);
    for (var c3 = 0; c3 < 2; c3++) { var cl = this.add.image(c3 ? 60 : 380, 112 + c3 * 34, 'cloud' + (c3 % 3)).setScale(1.1).setDepth(15).setAlpha(0.95); this.clouds.push({ o: cl, v: (c3 % 2 ? -1 : 1) * (8 + cr() * 6) }); }
    // 떨어질 곳 미리 보기 표시
    this.aim = this.add.triangle(0, 236, 0, 0, 10, 0, 5, -7, 0x5dff8a).setDepth(19).setAlpha(0.9);
    this.aimLine = this.add.rectangle(0, 238, 14, 2, 0x5dff8a).setDepth(19);
    this.crates = [];
    // 안내판
    this.hud = txt(this, 10, 8, '', 13, '#ffd34a').setDepth(50);
    this.bar = this.add.rectangle(10, 30, 140, 5, 0xffd34a).setOrigin(0).setDepth(50);
    this.add.rectangle(10, 30, 140, 5).setOrigin(0).setStrokeStyle(1, 0x141222).setDepth(50);
    this.wind = txt(this, VW - 10, 8, '', 11, '#f4eedd').setOrigin(1, 0).setDepth(50);
    this.st = ctrl(this);
    $('miniTip').innerHTML = TT('← → 수송기 이동 · <b>Space</b>/화면 톡 = 떨어뜨리기 · <b>초록 표시</b>가 활주로 안에 있을 때!', '화면을 <b>좌우로 끌어</b> 수송기 이동 · 화면 <b>톡</b> = 떨어뜨리기 · <b>초록 표시</b>가 활주로 안에 있을 때!');
    $('miniTip').classList.remove('hidden'); clearTimeout(UI._tipT); UI._tipT = setTimeout(function () { $('miniTip').classList.add('hidden'); }, 6000);
    if (webgl) this.cameras.main.postFX.addVignette(0.5, 0.5, 0.95, 0.25);
  }
  windAt(t) { return Math.sin(t * 0.16) * 7; }   // 바람은 천천히 바뀐다(한 바퀴 약 40초)
  predict() { // 지금 떨어뜨리면 닿을 곳(현재 바람 기준)
    var x = this.plane.x - 4, y = this.plane.y + 8, vy = 0, t = 0, w = this.windAt(this.t), h = 1 / 30;
    while (y < 236 && t < 12) { t += h; vy = Math.min(t > 0.35 ? 30 : 90, vy + 120 * h); y += vy * h; x += w * h * (t > 0.35 ? 1 : 0.3); }
    return x;
  }
  drop() {
    if (this.cool > 0 || this.crates.length >= 3 || this.over) return;
    this.cool = 0.45; this.drops++; SFX.drop();
    var c = this.add.image(this.plane.x - 4, this.plane.y + 8, 'crate').setDepth(18);
    var ch = this.add.image(c.x, c.y - 8, 'chute').setDepth(18).setVisible(false);
    this.crates.push({ c: c, ch: ch, vy: 0, t: 0 });
  }
  puff(x, y, col) { var e = this.add.particles(x, y, 'dot2', { speed: { min: 10, max: 40 }, lifespan: 500, quantity: 8, tint: col, alpha: { start: 1, end: 0 }, emitting: false }).setDepth(40); e.explode(10); this.time.delayedCall(600, function () { e.destroy(); }); }
  float(x, y, s, col) { var t = txt(this, x, y, s, 11, col).setOrigin(0.5).setDepth(45); this.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 900, onComplete: function () { t.destroy(); } }); }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, self = this; this.t += dt; this.cool -= dt;
    var wind = this.windAt(this.t);
    this.wind.setText('바람 ' + (wind > 1.5 ? '→' : wind < -1.5 ? '←' : '·') + ' ' + Math.abs(wind).toFixed(0));
    steerX(this.st, this.plane, 130, dt, 24, VW - 24);
    this.prop.setPosition(this.plane.x + 19, this.plane.y + 0).setVisible((time / 40 | 0) % 2 === 0);
    if (Phaser.Input.Keyboard.JustDown(this.st.k.SPACE) || this.st.tap) { this.st.tap = false; this.drop(); }
    var lx = this.predict(), okx = lx > RW0 && lx < RW1, col = okx ? 0x5dff8a : 0xff8a6a;
    this.aim.setPosition(lx - 5, 236).setFillStyle(col); this.aimLine.setPosition(lx, 239).setFillStyle(col);
    this.clouds.forEach(function (c) { c.o.x += c.v * dt; if (c.o.x > VW + 50) c.o.x = -50; if (c.o.x < -50) c.o.x = VW + 50; });
    this.crates = this.crates.filter(function (k) {
      k.t += dt; k.vy = Math.min(k.t > 0.35 ? 30 : 90, k.vy + 120 * dt);
      if (k.t > 0.35) k.ch.setVisible(true);
      k.c.y += k.vy * dt; k.c.x += wind * dt * (k.t > 0.35 ? 1 : 0.3);
      k.ch.setPosition(k.c.x, k.c.y - 8);
      var hit = self.clouds.some(function (c) { return Math.abs(c.o.x - k.c.x) < 24 && Math.abs(c.o.y - k.c.y) < 8; });
      if (hit) { self.puff(k.c.x, k.c.y, 0xffffff); self.float(k.c.x, k.c.y - 6, '구름 속으로 사라짐', '#dfe6f0'); k.c.destroy(); k.ch.destroy(); return false; }
      if (k.c.y >= 236) {
        if (k.c.x > RW0 && k.c.x < RW1) { self.landed++; SFX.land(); self.puff(k.c.x, 236, 0xffd34a); self.float(k.c.x, 226, '+1', '#ffd34a'); var st = self.add.image(k.c.x, 236, 'crate').setDepth(17); self.tweens.add({ targets: st, alpha: 0, delay: 600, duration: 400, onComplete: function () { st.destroy(); } }); }
        else { self.puff(k.c.x, 236, 0x8a7a5a); self.float(k.c.x, 226, '빗나감', '#f4eedd'); tone(110, 0.08, 'triangle', 0.04); }
        k.c.destroy(); k.ch.destroy(); return false;
      }
      return true;
    });
    this.hud.setText('보급품 ' + this.landed + ' / ' + this.goal);
    this.bar.width = 140 * Math.max(0, 1 - this.t / this.limit);
    if (this.landed >= this.goal || this.t >= this.limit) {
      this.over = true; S.mini.airlift = { landed: this.landed, drops: this.drops }; save();
      endMini(this, this.landed >= this.goal ? '보급 완료!' : '시간 끝!', '보급품 ' + this.landed + '개를 비행장에 전달했어요', S.mini.airlift);
    }
  }
}

/* ---------------- 미니게임 ② 쿠바 전보 받기 ---------------- */
class Telegram extends Phaser.Scene {
  constructor() { super('telegram'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    this.goal = 6; this.limit = 60; this.t = 0; this.got = []; this.bad = 0; this.over = false; this.spawn = 0.4; this.slips = [];
    var bg = mk(VW, VH), x = bg.getContext('2d');
    for (var px = 0; px < VW; px += 16) { R(x, px % 32 ? '#4a3226' : '#553a2b', px, 0, 16, VH); R(x, '#2e1e16', px, 0, 1, VH); for (var k = 0; k < 6; k++) R(x, '#3e2a20', px + 4 + (k * 5) % 9, 20 + k * 40 + (px % 3) * 7, 3, 1); }
    // 창문: 밤바다
    R(x, '#2a1a12', 300, 26, 150, 92); R(x, '#14223e', 306, 32, 138, 80);
    for (var sy = 0; sy < 30; sy++) R(x, 'rgba(255,255,255,.7)', 306 + ((sy * 53) % 138), 34 + ((sy * 29) % 40), 1, 1);
    for (var my = -6; my <= 6; my++) for (var mx2 = -6; mx2 <= 6; mx2++) { var r1 = mx2 * mx2 + my * my, r2 = (mx2 - 3) * (mx2 - 3) + (my + 1) * (my + 1); if (r1 <= 36 && r2 > 28) R(x, my < 0 ? '#fff6d8' : '#efe4b8', 414 + mx2, 48 + my); }
    var mg = x.createRadialGradient(414, 48, 4, 414, 48, 22); mg.addColorStop(0, 'rgba(255,246,216,.25)'); mg.addColorStop(1, 'rgba(255,246,216,0)'); x.fillStyle = mg; x.fillRect(392, 32, 44, 40);
    R(x, '#1d3a5e', 306, 84, 138, 28); for (var wv = 0; wv < 40; wv++) R(x, '#3a6a9a', 306 + ((wv * 37) % 134), 86 + ((wv * 13) % 24), 4, 1);
    R(x, '#2a1a12', 374, 32, 2, 80); R(x, '#2a1a12', 306, 70, 138, 2);
    // 벽 지도
    R(x, '#e9dbb6', 34, 36, 96, 58); R(x, '#b9d6c4', 38, 40, 88, 50); R(x, '#8cbc5a', 46, 48, 18, 14); R(x, '#8cbc5a', 74, 44, 30, 22); R(x, '#8cbc5a', 92, 66, 16, 16); R(x, '#d23c3c', 58, 60, 3, 3);
    // 책상
    R(x, '#7a5434', 0, 224, VW, 46); R(x, '#94683f', 0, 224, VW, 3); R(x, '#5a3c22', 0, 262, VW, 8);
    R(x, '#b08a3a', 30, 212, 34, 12); R(x, '#d8b860', 30, 212, 34, 2); R(x, '#333', 44, 204, 4, 8); R(x, '#1b1626', 40, 202, 14, 3);
    R(x, '#2a1a12', 86, 0, 2, 14); R(x, '#b08a3a', 78, 14, 18, 6); R(x, '#fff2c0', 82, 20, 10, 2);
    this.textures.addCanvas('office', bg); this.add.image(0, 0, 'office').setOrigin(0);
    if (!this.textures.exists('lampglow')) this.textures.addCanvas('lampglow', (function () { var c = mk(256, 256), q = c.getContext('2d'), g = q.createRadialGradient(128, 128, 6, 128, 128, 128); g.addColorStop(0, 'rgba(255,214,140,.55)'); g.addColorStop(0.45, 'rgba(255,200,120,.18)'); g.addColorStop(1, 'rgba(255,200,120,0)'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); return c; })());
    var lamp = this.add.image(87, 22, 'lampglow').setScale(1.3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
    this.tweens.add({ targets: lamp, alpha: 0.6, duration: 90, yoyo: true, repeat: -1, repeatDelay: 2300, ease: 'Stepped' });
    this.textures.addCanvas('tbox', (function () { var c = mk(56, 16), q = c.getContext('2d'); R(q, '#b08a3a', 1, 3, 54, 12); R(q, '#e0c070', 1, 3, 54, 2); R(q, '#6a4a1a', 6, 5, 44, 3); R(q, '#3a2a10', 1, 14, 54, 1); R(q, '#d23c3c', 24, 9, 8, 3); return outline(c); })());
    this.textures.addCanvas('dot3', (function () { var c = mk(2, 2); R(c.getContext('2d'), '#fff', 0, 0, 2, 2); return c; })());
    this.box = this.add.image(VW / 2 - 60, 218, 'tbox').setDepth(30);
    txt(this, 0, 0, '전보함', 11, '#ffd34a').setDepth(31).setName('blbl');
    // 오른쪽 전보 용지
    this.paper = this.add.rectangle(VW - 8, 128, 118, 92, 0xf6ecd2).setOrigin(1, 0).setStrokeStyle(2, 0x1b1626).setDepth(40);
    txt(this, VW - 67, 132, '본부행 전보', 11, '#d23c3c', { stroke: '#f6ecd2', strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(41);
    this.plist = txt(this, VW - 120, 148, '', 11, '#1b1626', { stroke: '#f6ecd2', strokeThickness: 0, lineSpacing: 1 }).setDepth(41);
    this.hud = txt(this, 10, 8, '', 13, '#ffd34a').setDepth(50);
    this.bar = this.add.rectangle(10, 30, 140, 5, 0xffd34a).setOrigin(0).setDepth(50);
    this.warn = txt(this, VW / 2 - 60, 120, '', 13, '#ff8080').setOrigin(0.5).setDepth(60);
    txt(this, 8, VH - 14, '결과는 바뀌지 않아요. 외교관은 확인된 사실만 본부에 알립니다.', 11, '#f4eedd').setDepth(50).setAlpha(0.85);
    this.st = ctrl(this);
    $('miniTip').innerHTML = TT('← → 또는 마우스로 전보함을 움직여 <b>사실인 낱말</b>만 받으세요 · 6개를 모으면 전보 완성!', '화면을 <b>좌우로 끌어</b> 전보함을 움직여 <b>사실인 낱말</b>만 받으세요 · 6개를 모으면 전보 완성!');
    $('miniTip').classList.remove('hidden'); clearTimeout(UI._tipT); UI._tipT = setTimeout(function () { $('miniTip').classList.add('hidden'); }, 6000);
    if (webgl) this.cameras.main.postFX.addVignette(0.5, 0.5, 0.9, 0.35);
  }
  newSlip() {
    var good = D.telegram.good.filter(function (w) { return this.got.indexOf(w) < 0; }, this), isGood = Math.random() < 0.6 && good.length, w = isGood ? good[(Math.random() * good.length) | 0] : D.telegram.bad[(Math.random() * D.telegram.bad.length) | 0];
    var t = txt(this, 0, 0, w, 11, '#1b1626', { stroke: '#f6ecd2', strokeThickness: 0 }).setOrigin(0.5);
    var wdt = t.width + 12, bg = this.add.rectangle(0, 0, wdt, 18, 0xf6ecd2).setStrokeStyle(2, 0x1b1626), stripe = this.add.rectangle(0, -8, wdt - 2, 2, 0xd23c3c);
    var maxX = VW - 140 - wdt / 2, c = this.add.container(Phaser.Math.Between(wdt / 2 + 6, Math.max(wdt / 2 + 8, maxX)), -12, [bg, stripe, t]).setDepth(20);
    this.slips.push({ c: c, w: w, good: !!isGood, vy: 30 + Math.random() * 14 + this.t * 0.35, wdt: wdt });
  }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, self = this; this.t += dt; this.spawn -= dt;
    if (this.spawn <= 0) { this.spawn = 1.05 - Math.min(0.35, this.t * 0.006); this.newSlip(); }
    steerX(this.st, this.box, 170, dt, 30, VW - 160);
    this.children.getByName('blbl').setPosition(this.box.x - 14, this.box.y + 9);
    this.slips = this.slips.filter(function (s) {
      s.c.y += s.vy * dt; s.c.x += Math.sin(time / 300 + s.wdt) * 0.15;
      if (s.c.y > 204 && s.c.y < 222 && Math.abs(s.c.x - self.box.x) < 26 + s.wdt / 2 - 8) {
        if (s.good) {
          if (self.got.indexOf(s.w) < 0) self.got.push(s.w); SFX.ok();
          var e = self.add.particles(s.c.x, 210, 'dot3', { speed: { min: 20, max: 50 }, lifespan: 450, tint: 0xffd34a, quantity: 10, emitting: false }).setDepth(45); e.explode(12); self.time.delayedCall(500, function () { e.destroy(); });
          self.tweens.add({ targets: s.c, x: VW - 66, y: 150 + self.got.length * 12, scale: 0.3, alpha: 0, duration: 380, onComplete: function () { s.c.destroy(); } });
        } else {
          self.bad++; SFX.bad(); self.cameras.main.shake(140, 0.008); self.cameras.main.flash(120, 210, 60, 60);
          self.warn.setText('확인되지 않은 정보! "' + s.w + '"').setAlpha(1); self.tweens.add({ targets: self.warn, alpha: 0, delay: 900, duration: 300 });
          s.c.destroy();
        }
        return false;
      }
      if (s.c.y > VH + 20) { s.c.destroy(); return false; }
      return true;
    });
    this.plist.setText(this.got.map(function (w) { return '· ' + w; }).join('\n'));
    this.hud.setText('확인된 사실 ' + this.got.length + ' / ' + this.goal + (this.bad ? '   잘못 받음 ' + this.bad : ''));
    this.bar.width = 140 * Math.max(0, 1 - this.t / this.limit);
    if (this.got.length >= this.goal || this.t >= this.limit) {
      this.over = true; S.mini.telegram = { good: this.got.length, bad: this.bad }; save();
      endMini(this, this.got.length >= this.goal ? '전보 완성!' : '시간 끝!', '사실 ' + this.got.length + '개 · 잘못 받은 정보 ' + this.bad + '개', S.mini.telegram);
    }
  }
}

/* ---------------- 미니게임 ③ 베이징 사진 기자(1949) ---------------- */
// 성루·사람·광장은 특정 인물을 그리지 않은 일반적인 픽셀 그림이다. 찍은 뒤 교과서 사진과 같은 순간임을 알려 준다.
class Photo extends Phaser.Scene {
  constructor() { super('photo'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    this.limit = 75; this.t = 0; this.over = false; this.k = 0; this.focus = 0; this.miss = 0; this.shots = [];
    var bg = mk(VW, VH), x = bg.getContext('2d'), rr = rnd(1001);
    // 가을 하늘
    var sk = ['#8fa6c0', '#9fb3c8', '#aebfd0', '#bccad6', '#c9d4dc'];
    for (var y = 0; y < 124; y++) { var i = Math.min(4, (y / 25) | 0), f = (y % 25) / 25; for (var xx = 0; xx < VW; xx++) R(x, (f > 0.7 && (xx + y) % 2) ? sk[Math.min(4, i + 1)] : sk[i], xx, y); }
    for (var cl = 0; cl < 5; cl++) { var cx = (rr() * VW) | 0, cy = 8 + (rr() * 30) | 0; R(x, '#e4e9ee', cx, cy, 30 + (rr() * 30) | 0, 3); R(x, '#d6dde4', cx + 6, cy + 3, 22, 2); }
    // 성벽과 문(뒤쪽 돌바닥·나무)
    R(x, '#8c8474', 0, 118, VW, 94); for (var sy2 = 120; sy2 < 212; sy2 += 6) R(x, '#968e7e', 0, sy2, VW, 1);
    [6, 14, 458, 468].forEach(function (tx2) { R(x, '#3a5a3a', tx2 - 6, 96, 14, 24); R(x, '#2e4a30', tx2 - 4, 104, 10, 16); R(x, '#4a3a2a', tx2, 118, 2, 10); });
    R(x, '#a8322c', 26, 118, 428, 94); for (var by = 122; by < 210; by += 7) R(x, '#b33a33', 26, by, 428, 1);
    R(x, '#8a2722', 26, 200, 428, 12);
    [[96, 20], [168, 24], [240, 32], [312, 24], [384, 20]].forEach(function (d) { R(x, '#2a1410', d[0] - d[1] / 2, 164, d[1], 48); R(x, '#2a1410', d[0] - d[1] / 2 + 3, 159, d[1] - 6, 5); R(x, '#4a2a1a', d[0] - d[1] / 2, 164, 2, 48); });
    // 성루 난간
    R(x, '#ece4d4', 20, 110, 440, 9); for (var px = 20; px < 460; px += 8) R(x, '#c8bca8', px, 110, 2, 9); R(x, '#a89c88', 20, 118, 440, 1);
    // 위층 건물
    R(x, '#b2352e', 76, 70, 328, 40); for (var pl = 80; pl < 404; pl += 27) { R(x, '#7a201c', pl, 70, 4, 40); R(x, '#5a3a20', pl + 8, 78, 13, 26); for (var ly = 80; ly < 104; ly += 4) R(x, '#8a6a3a', pl + 9, ly, 11, 1); }
    R(x, '#3a6a5a', 76, 70, 328, 4);
    R(x, '#e2b443', 66, 58, 348, 11); for (var tx = 66; tx < 414; tx += 4) R(x, '#c89428', tx, 58, 1, 11); R(x, '#a8781c', 52, 68, 376, 4); R(x, '#e2b443', 50, 63, 14, 5); R(x, '#e2b443', 416, 63, 14, 5);
    R(x, '#b2352e', 118, 40, 244, 18); for (var pu = 122; pu < 362; pu += 30) R(x, '#7a201c', pu, 40, 3, 18); R(x, '#3a6a5a', 118, 40, 244, 3);
    R(x, '#e2b443', 104, 27, 272, 13); for (var tu = 104; tu < 376; tu += 4) R(x, '#c89428', tu, 27, 1, 13); R(x, '#a8781c', 94, 38, 292, 4); R(x, '#e2b443', 92, 33, 12, 5); R(x, '#e2b443', 376, 33, 12, 5);
    R(x, '#a8781c', 128, 22, 224, 5); R(x, '#a8781c', 124, 15, 6, 10); R(x, '#a8781c', 350, 15, 6, 10);
    // 등롱
    [150, 330].forEach(function (lx) { R(x, '#5a3a1a', lx, 74, 1, 18); R(x, '#e03a2a', lx - 6, 92, 13, 14); R(x, '#ff6a4a', lx - 4, 94, 3, 10); R(x, '#ffd34a', lx - 6, 92, 13, 2); R(x, '#ffd34a', lx - 6, 104, 13, 2); R(x, '#ffd34a', lx, 106, 1, 4); });
    // 성루 위 사람들(작은 실루엣) · 가운데 마이크 앞에서 원고를 읽는 사람
    for (var pp = 198; pp <= 292; pp += 9) { if (Math.abs(pp - 243) < 5) continue; R(x, '#3a3a40', pp - 3, 103, 7, 8); R(x, '#d8a070', pp - 2, 98, 5, 5); R(x, '#1a1a1a', pp - 2, 97, 5, 2); }
    R(x, '#4a4a50', 241, 101, 8, 10); R(x, '#d8a070', 243, 95, 5, 6); R(x, '#1a1a1a', 243, 94, 5, 2); R(x, '#f4eedd', 239, 103, 3, 4);
    R(x, '#2a2a2a', 252, 96, 1, 14); R(x, '#9a9aa0', 250, 93, 5, 4); R(x, '#2a2a2a', 256, 98, 1, 12); R(x, '#9a9aa0', 255, 95, 4, 3);
    // 광장과 사람들
    R(x, '#c8bca8', 0, 212, VW, 58); for (var gy = 214; gy < VH; gy += 5) R(x, '#bcb09c', 0, gy, VW, 1);
    var body = ['#3a4a6a', '#4a4a52', '#5a4a3a', '#3a5a4a', '#6a5a4a'];
    for (var ry = 222; ry < VH + 4; ry += 6) for (var rx = (ry % 12 ? 2 : 5); rx < VW; rx += 6) { var jx = rx + ((rr() * 3) | 0); R(x, body[(rr() * 5) | 0], jx - 2, ry, 5, 6); R(x, rr() < 0.5 ? '#1a1a1a' : '#2a2420', jx - 1, ry - 3, 3, 3); }
    for (var fl = 0; fl < 26; fl++) { var fx = (rr() * (VW - 10)) | 0, fy = 222 + (rr() * 40) | 0; R(x, '#5a3a1a', fx, fy - 15, 1, 15); R(x, '#d23c3c', fx + 1, fy - 15, 7, 5); R(x, '#a82a2a', fx + 1, fy - 11, 7, 1); }
    this.bgc = bg;
    if (this.textures.exists('pkBg')) this.textures.remove('pkBg');
    this.textures.addCanvas('pkBg', bg); this.add.image(0, 0, 'pkBg').setOrigin(0);
    txt(this, VW / 2, 6, '1949 베이징 · 역사의 순간을 찍어라', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(50);
    this.T = [
      { t: '성루 위의 건물', x: 240, y: 60, r: 26 },
      { t: '마이크 앞에서 원고를 읽는 사람', x: 245, y: 101, r: 12 },
      { t: '광장에 모인 사람들', x: 240, y: 238, r: 34 }
    ];
    this.FW = 112; this.FH = 74;
    this.vf = { x: 240, y: 160 }; this.prev = { x: 240, y: 160 };
    this.g = this.add.graphics().setDepth(40);
    this.mark = txt(this, 0, 0, '▼', 13, '#ffd34a').setOrigin(0.5, 1).setDepth(41);
    this.tweens.add({ targets: this.mark, alpha: 0.25, duration: 380, yoyo: true, repeat: -1, ease: 'Stepped' });
    this.hud = txt(this, 10, 22, '', 12, '#ffd34a').setDepth(50);
    this.bar = this.add.rectangle(10, 40, 140, 5, 0xffd34a).setOrigin(0).setDepth(50);
    this.msg = txt(this, VW / 2, 150, '', 13, '#ff9a8a').setOrigin(0.5).setDepth(60).setAlpha(0);
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE', false);
    this.ptr = null; this.tap = false;
    // 손가락: 끌면 사진기가 따라오고, 찍기는 '찰칵' 버튼(톡 하면 그 자리로 옮기기만 함). 마우스: 따라오고 클릭 = 찰칵.
    var BX = VW - 36, BY = VH - 34, BR = 24;
    if (TOUCH) {
      this.add.circle(BX, BY + 3, BR, 0x141222).setDepth(79);
      this.shut = this.add.circle(BX, BY, BR, 0xffd34a).setStrokeStyle(3, 0x141222).setDepth(80);
      txt(this, BX, BY, '찰칵', 12, '#141222', { stroke: '#ffd34a', strokeThickness: 0 }).setOrigin(0.5).setDepth(81);
    }
    function onBtn(p) { return TOUCH && Math.hypot(p.x - BX, p.y - BY) < BR + 8; }
    this.input.on('pointermove', function (p) { if (self.btnHit) return; if (!p.wasTouch || p.isDown) self.ptr = { x: p.x, y: p.y }; });
    this.input.on('pointerdown', function (p) {
      if (onBtn(p)) { self.btnHit = true; self.tap = true; if (self.shut) { self.shut.setScale(0.88); self.time.delayedCall(120, function () { self.shut.setScale(1); }); } return; }
      self.ptr = { x: p.x, y: p.y }; self.downAt = self.time.now;
    });
    this.input.on('pointerup', function (p) { if (self.btnHit) { self.btnHit = false; return; } if (!p.wasTouch && self.time.now - self.downAt < 260) self.tap = true; });
    $('miniTip').innerHTML = TT('← ↑ ↓ → 또는 마우스로 사진기를 움직여요 · 틀이 <b>초록</b>이 되면 <b>Space</b>/클릭 = 찰칵!', '화면을 <b>손가락으로 끌어</b> 사진기를 움직여요 · 틀이 <b>초록</b>이 되면 오른쪽 아래 <b>찰칵</b> 버튼!');
    $('miniTip').classList.remove('hidden'); clearTimeout(UI._tipT); UI._tipT = setTimeout(function () { $('miniTip').classList.add('hidden'); }, 6000);
    if (webgl) this.cameras.main.postFX.addVignette(0.5, 0.5, 0.95, 0.3);
  }
  shoot(ex, ey) {
    var self = this;
    tone(1800, 0.03, 'square', 0.05); tone(300, 0.06, 'square', 0.04, 0.03);
    if (this.focus < 1) { this.miss++; this.msg.setText('초점이 맞지 않았어요. 틀이 초록이 될 때까지 멈춰 보세요').setAlpha(1); this.tweens.add({ targets: this.msg, alpha: 0, delay: 1100, duration: 300 }); this.focus = 0; return; }
    this.cameras.main.flash(160, 255, 255, 255);
    // 찍힌 부분을 흑백 사진으로
    var c = mk(66, 46), q = c.getContext('2d');
    R(q, '#f4eedd', 0, 0, 66, 46); q.drawImage(this.bgc, ex - this.FW / 2, ey - this.FH / 2, this.FW, this.FH, 3, 3, 60, 40);
    var im = q.getImageData(3, 3, 60, 40), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = d[i + 1] = d[i + 2] = Math.min(255, v * 1.05); }
    q.putImageData(im, 3, 3);
    var key = 'pkShot' + this.k; if (this.textures.exists(key)) this.textures.remove(key); this.textures.addCanvas(key, c);
    var ph = this.add.image(ex, ey, key).setDepth(70).setScale(1.6);
    this.tweens.add({ targets: ph, x: VW - 44, y: 52 + this.k * 50, scale: 1, angle: this.k % 2 ? 3 : -3, duration: 520, ease: 'Quad.Out' });
    SFX.ok(); this.shots.push(this.T[this.k].t); this.k++; this.focus = 0;
  }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, k = this.keys, vf = this.vf, sp = 150 * dt; this.t += dt;
    var kx = (k.LEFT.isDown || k.A.isDown) ? -1 : (k.RIGHT.isDown || k.D.isDown) ? 1 : 0, ky = (k.UP.isDown || k.W.isDown) ? -1 : (k.DOWN.isDown || k.S.isDown) ? 1 : 0;
    if (kx || ky) { vf.x += kx * sp; vf.y += ky * sp; this.ptr = null; }
    else if (this.ptr) { var dx = this.ptr.x - vf.x, dy = this.ptr.y - vf.y, dd = Math.hypot(dx, dy); if (dd > 1) { var m = Math.min(dd, 260 * dt); vf.x += dx / dd * m; vf.y += dy / dd * m; } }
    vf.x = Phaser.Math.Clamp(vf.x, this.FW / 2, VW - this.FW / 2); vf.y = Phaser.Math.Clamp(vf.y, this.FH / 2 + 14, VH - this.FH / 2);
    var spd = Math.hypot(vf.x - this.prev.x, vf.y - this.prev.y) / Math.max(dt, 0.001); this.prev = { x: vf.x, y: vf.y };
    var ex = vf.x + Math.sin(this.t * 2.1) * 4 + Math.sin(this.t * 3.7) * 2, ey = vf.y + Math.cos(this.t * 1.7) * 3;   // 손 떨림
    var T = this.T[this.k], near = T && Math.hypot(ex - T.x, ey - T.y) < T.r;
    if (near && spd < 45) this.focus = Math.min(1, this.focus + dt / 0.7); else this.focus = Math.max(0, this.focus - dt * 1.6);
    var col = this.focus >= 1 ? 0x5dff8a : near ? 0xffd34a : 0xffffff, g = this.g, L = this.FW / 2, H = this.FH / 2;
    g.clear(); g.lineStyle(2, col, 1);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var cx = ex + s[0] * L, cy = ey + s[1] * H; g.lineBetween(cx, cy, cx - s[0] * 14, cy); g.lineBetween(cx, cy, cx, cy - s[1] * 10); });
    g.lineBetween(ex - 5, ey, ex + 5, ey); g.lineBetween(ex, ey - 5, ex, ey + 5);
    g.fillStyle(0x141222, 0.8).fillRect(ex - 30, ey + H + 4, 60, 5); g.fillStyle(col, 1).fillRect(ex - 30, ey + H + 4, 60 * this.focus, 5);
    if (T) this.mark.setPosition(T.x, T.y - T.r * 0.4 - 4).setVisible(true); else this.mark.setVisible(false);
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) || this.tap) { this.tap = false; if (T) this.shoot(ex, ey); }
    var T2 = this.T[this.k]; this.hud.setText(T2 ? '찍을 장면 ' + (this.k + 1) + '/3 : ' + T2.t : '사진 3장 완성!');
    this.bar.width = 140 * Math.max(0, 1 - this.t / this.limit);
    if (this.k >= 3 || this.t >= this.limit) {
      this.over = true; this.g.clear(); this.mark.setVisible(false);
      S.mini.photo = { shots: this.k, miss: this.miss }; save();
      endMini(this, this.k >= 3 ? '사진 완성!' : '시간 끝!', '역사의 순간을 ' + this.k + '장 찍었어요', S.mini.photo);
    }
  }
}

/* ---------------- 미니게임 ④ 1960 아프리카의 해 ---------------- */
// 실제로 1960년에 독립한 17개국의 대략적 위치와 달(1·4·6·6·7·8월 9곳·9·10·11월)에 맞춰 깃발이 오른다.
// 깃발은 실제 국기가 아닌 '독립' 표시다. 기록을 놓쳐도 독립은 그대로 이루어진다(결과는 바뀌지 않음).
class Africa extends Phaser.Scene {
  constructor() { super('africa'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    var S0 = 3.05, AX = 30, AY = 22, LO = -20, LA = 38;
    function AP(lon, lat) { return { x: AX + (lon - LO) * S0, y: AY + (LA - lat) * S0 }; }
    this.t = 0; this.over = false; this.rec = 0; this.flags = [];
    var bg = mk(VW, VH), x = bg.getContext('2d');
    for (var y = 0; y < VH; y++) R(x, y % 4 ? '#163a5c' : '#1b4268', 0, y, VW, 1);
    var m = mk(VW, VH), mx = m.getContext('2d'); mx.fillStyle = '#fff'; mx.beginPath();
    window.LAND.forEach(function (ring) {
      var mn = 999, mxl = -999; for (var i = 0; i < ring.length; i += 2) { mn = Math.min(mn, ring[i]); mxl = Math.max(mxl, ring[i]); }
      if (mxl < -40 || mn > 80) return;
      for (var j = 0; j < ring.length; j += 2) { var p = AP(ring[j], ring[j + 1]); if (j === 0) mx.moveTo(p.x, p.y); else mx.lineTo(p.x, p.y); } mx.closePath();
    });
    mx.fill('evenodd');
    var md = mx.getImageData(0, 0, VW, VH).data, im = x.getImageData(0, 0, VW, VH), d = im.data;
    function isL(xx, yy) { return xx >= 0 && yy >= 0 && xx < VW && yy < VH && md[(yy * VW + xx) * 4 + 3] > 110; }
    for (var yy = 0; yy < VH; yy++) for (var xx = 0; xx < 290; xx++) {
      if (!isL(xx, yy)) { if (isL(xx - 1, yy) || isL(xx + 1, yy) || isL(xx, yy - 1) || isL(xx, yy + 1)) { var o = (yy * VW + xx) * 4; d[o] = 120; d[o + 1] = 190; d[o + 2] = 210; } continue; }
      var n = vnoise(xx, yy, 7), lat = LA - (yy - AY) / S0 + (vnoise(xx + 300, yy, 16) - 0.5) * 9, c;   // 경계를 흔들어 띠가 보이지 않게
      if (Math.abs(lat) < 8) c = n > 0.55 ? [63, 143, 71] : [47, 122, 58];
      else if (Math.abs(lat) < 16 || lat < -16) c = n > 0.55 ? [201, 194, 98] : [176, 170, 80];
      else c = n > 0.55 ? [240, 213, 140] : [227, 192, 114];
      if (n > 0.48 && n < 0.52 && (xx + yy) % 2) c = c.map(function (v) { return Math.round(v * 0.94); });
      if (!isL(xx + 1, yy + 1)) c = c.map(function (v) { return Math.round(v * 0.65); });
      var oo = (yy * VW + xx) * 4; d[oo] = c[0]; d[oo + 1] = c[1]; d[oo + 2] = c[2];
    }
    x.putImageData(im, 0, 0);
    // 오른쪽 달력·기록장
    R(x, '#2a1a12', 292, 0, VW - 292, VH); R(x, '#f6ecd2', 302, 34, 166, 96); R(x, '#d23c3c', 302, 34, 166, 18); R(x, '#1b1626', 302, 52, 166, 1);
    R(x, '#e9dbb6', 302, 142, 166, 112); for (var ln = 160; ln < 250; ln += 12) R(x, '#c8b88e', 308, ln, 154, 1);
    if (this.textures.exists('afBg')) this.textures.remove('afBg');
    this.textures.addCanvas('afBg', bg); this.add.image(0, 0, 'afBg').setOrigin(0);
    txt(this, 385, 36, '1960년', 12, '#ffffff').setOrigin(0.5, 0).setDepth(20);
    this.mon = txt(this, 385, 62, '1월', 30, '#1b1626', { stroke: '#f6ecd2', strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    this.cnt = txt(this, 385, 104, '', 11, '#d23c3c', { stroke: '#f6ecd2', strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    txt(this, 385, 145, '외교관 기록장', 11, '#1b1626', { stroke: '#e9dbb6', strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    this.log = txt(this, 310, 162, '', 11, '#1b1626', { stroke: '#e9dbb6', strokeThickness: 0, lineSpacing: 2, wordWrap: { width: 152 } }).setDepth(20);
    txt(this, 145, 6, '1960 · 아프리카에서 독립 소식이 이어지다', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(30);
    this.hud = txt(this, 8, 250, '', 11, '#ffd34a').setDepth(30);
    if (!this.textures.exists('afFlag')) this.textures.addCanvas('afFlag', (function () { var c = mk(12, 16), q = c.getContext('2d'); R(q, '#5a3a1a', 1, 0, 1, 16); R(q, '#ffffff', 2, 1, 9, 6); R(q, '#e9e2cc', 2, 6, 9, 1); return outline(c); })());
    if (!this.textures.exists('dotA')) this.textures.addCanvas('dotA', (function () { var c = mk(2, 2); R(c.getContext('2d'), '#fff', 0, 0, 2, 2); return c; })());
    // 일정: 달마다 길이(8월은 9곳이라 길게), 달 안에서 고르게
    var MON = [1, 4, 6, 6, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 9, 10, 11], DUR = [], st = [], acc = 0;
    for (var mo = 1; mo <= 12; mo++) { st[mo] = acc; DUR[mo] = mo === 8 ? 11 : 2.6; acc += DUR[mo]; }
    this.MS = st; this.MD = DUR; this.total = acc;
    var cntM = {}; MON.forEach(function (mm) { cntM[mm] = (cntM[mm] || 0) + 1; });
    var seen = {}, tints = [0x3fbf5a, 0xffd34a, 0xe04a3a, 0x4a8ae0];
    D.africa.forEach(function (ll, i) {
      var mm = MON[i]; seen[mm] = (seen[mm] || 0) + 1;
      var p = AP(ll[0], ll[1]);
      self.flags.push({ i: i, x: p.x, y: p.y, at: st[mm] + DUR[mm] * (seen[mm] - 0.5) / cntM[mm], state: 0, tint: tints[i % 4] });
    });
    this.keys = this.input.keyboard.addKeys('SPACE', false);
    this.input.on('pointerdown', function (p) {
      var best = null, bd = 18; self.flags.forEach(function (f) { if (f.state !== 1) return; var dd = Math.hypot(p.x - f.x, p.y - (f.y - 6)); if (dd < bd) { bd = dd; best = f; } });
      if (best) self.record(best);
    });
    $('miniTip').innerHTML = TT('깃발이 오르면 <b>눌러서</b> 기록장에 적어요 (키보드는 <b>Space</b> = 가장 먼저 오른 깃발)', '깃발이 오르면 <b>손가락으로 톡</b> 눌러서 기록장에 적어요');
    $('miniTip').classList.remove('hidden'); clearTimeout(UI._tipT); UI._tipT = setTimeout(function () { $('miniTip').classList.add('hidden'); }, 6000);
    if (webgl) this.cameras.main.postFX.addVignette(0.5, 0.5, 0.98, 0.25);
  }
  raise(f) {
    f.state = 1; f.t0 = this.t;
    f.ring = this.add.circle(f.x, f.y, 5).setStrokeStyle(2, 0xffd34a).setDepth(9);
    this.tweens.add({ targets: f.ring, scale: { from: 0.6, to: 2.8 }, alpha: { from: 1, to: 0.15 }, duration: 900, repeat: -1 });
    f.img = this.add.image(f.x + 5, f.y + 2, 'afFlag').setOrigin(0.5, 1).setDepth(10).setScale(1, 0.1).setTint(f.tint);
    this.tweens.add({ targets: f.img, scaleY: 1, duration: 420, ease: 'Back.Out' });
    var t = txt(this, f.x, f.y - 18, '독립!', 11, '#ffd34a').setOrigin(0.5).setDepth(12);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, delay: 500, duration: 700, onComplete: function () { t.destroy(); } });
    tone(880, 0.08, 'square', 0.035); tone(1175, 0.1, 'square', 0.03, 0.07);
  }
  record(f) {
    f.state = 2; this.rec++; SFX.ok(); f.ring.destroy(); f.img.setTint(0xffe27a);
    var e = this.add.particles(f.x, f.y - 6, 'dotA', { speed: { min: 20, max: 60 }, lifespan: 450, tint: 0xffd34a, quantity: 10, emitting: false }).setDepth(20); e.explode(12); this.time.delayedCall(500, function () { e.destroy(); });
    var c = txt(this, f.x + 6, f.y - 12, '✓', 12, '#5dff8a').setOrigin(0.5).setDepth(13);
  }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, self = this; this.t += dt;
    var mo = 1; for (var m = 12; m >= 1; m--) if (this.t >= this.MS[m]) { mo = m; break; }
    this.mon.setText(mo + '월');
    this.flags.forEach(function (f) {
      if (f.state === 0 && self.t >= f.at) self.raise(f);
      if (f.state === 1 && self.t - f.t0 > 4.5) { f.state = 3; f.ring.destroy(); f.img.setTint(0xd8d8d8); var t = txt(self, f.x, f.y + 8, '기록 놓침', 10, '#f4eedd').setOrigin(0.5).setDepth(12); self.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 500, onComplete: function () { t.destroy(); } }); }
    });
    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) { var act = this.flags.filter(function (f) { return f.state === 1; }).sort(function (a, b) { return a.t0 - b.t0; }); if (act.length) this.record(act[0]); }
    var up = this.flags.filter(function (f) { return f.state > 0; }).length;
    this.cnt.setText('독립한 나라 ' + up + '개');
    var lost = this.flags.filter(function (f) { return f.state === 3; }).length;
    this.log.setText('기록한 독립 소식\n' + this.rec + '개' + (lost ? '\n(놓친 소식 ' + lost + '개)' : ''));
    this.hud.setText('깃발을 눌러 기록하세요 · 기록 ' + this.rec);
    if (this.t >= this.total + 1.2) {
      this.over = true; S.mini.africa = { rec: this.rec, total: this.flags.length }; save();
      endMini(this, '아프리카의 해!', '1960년 한 해에 17개국이 독립했어요 · 기록 ' + this.rec + '개', S.mini.africa);
    }
  }
}

/* ---------------- 화면(HTML) 진행 ---------------- */
var UI = window.CWUI = {
  busy: false, playing: false, _mini: null,
  map: function () { return MAP; },
  mapReady: function () { $('startMsg').textContent = ''; },
  arrive: function (i) { var q = D.quests[i]; UI.busy = true; UI.runQuest(q).then(function () { UI.busy = !$('report').classList.contains('hidden'); }); },
  runQuest: function (q) {
    var res = { tries: 0, hint: 0, ok: true, fails: [] };
    var p = (q.scene ? UI.scene(q) : Promise.resolve()).then(function () { return UI.dialog(q.lines, q.link); });
    if (q.mini) p = p.then(function () { return UI.miniIntro(q.mini); }).then(function () { return UI.startMini(q.mini); }).then(function () { return UI.dialog(q.after || []); });
    q.parts.forEach(function (part, pi) { p = p.then(function () { return UI.quiz(q, part, pi); }).then(function (r) { res.tries += r.tries; res.hint = Math.max(res.hint, r.hint); if (!r.ok) res.ok = false; }); });
    return p.then(function () {
      S.res[q.id] = res; if (S.clues.indexOf(q.clue) < 0) S.clues.push(q.clue); S.idx = q.id; save();
      UI.updateHud();
      return UI.clue(q.clue);
    }).then(function () {
      if (q.id === 2) MAP.showCurtain();
      if (q.id === NQ) return UI.finishAll();
      var nx = D.quests[q.id];
      var chain = Promise.resolve();
      if (nx.ch !== q.ch) chain = chain.then(function () { MAP.setChapter(nx.ch, true); MUS.chapter(); return UI.banner(D.chapters[nx.ch - 1]); });
      return chain.then(function () { MAP.refresh(true); });
    });
  },
  dialog: function (lines, link) {
    return new Promise(function (done) {
      if (!lines || !lines.length) return done();
      var i = 0, typing = null, full = '', box = $('dlg');
      box.classList.remove('hidden');
      function show() {
        var L = lines[i], who = L.who;
        UI.cut(who);
        if (who === 'note') { $('dlgFace').classList.remove('hidden'); drawFace($('dlgFace'), who); } else $('dlgFace').classList.add('hidden');
        $('dlgName').textContent = who === 'note' ? '기록 메모' : D.npcs[who].name; $('dlgName').className = who === 'note' ? 'note' : who === 'hero' ? 'hero' : '';
        full = L.t; var n = 0, el = $('dlgText'); el.textContent = '';
        var lk = $('dlgLink'); if (link && i === lines.length - 1) { lk.textContent = link.t + ' ↗'; lk.href = link.href; lk.classList.remove('hidden'); } else lk.classList.add('hidden');
        clearInterval(typing);
        typing = setInterval(function () { n += 1; el.textContent = full.slice(0, n); if (n % 2) SFX.tick(); if (n >= full.length) { clearInterval(typing); typing = null; } }, 24);
      }
      function next(e) {
        if (e && e.target && e.target.id === 'dlgLink') return;
        if (typing) { clearInterval(typing); typing = null; $('dlgText').textContent = full; return; }
        i++; if (i >= lines.length) { box.classList.add('hidden'); UI.cutOff(); box.removeEventListener('click', next); document.removeEventListener('keydown', kd); document.removeEventListener('pointerup', tapAny); return done(); }
        show();
      }
      function kd(e) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); next(); } }
      // 손가락으로는 대화창 말고 인물 그림이나 지도 어디를 눌러도 다음 대화로 넘어간다
      function tapAny(e) { if (!e.target.closest('#dlg, a, button, #hud, input, select, textarea')) next(); }
      box.addEventListener('click', next); document.addEventListener('keydown', kd);
      setTimeout(function () { if (!box.classList.contains('hidden')) document.addEventListener('pointerup', tapAny); }, 250);
      show();
    });
  },
  _cutKey: null,
  cut: function (who) {
    var c = $('cut'), L = $('cutL'), Rr = $('cutR');
    c.classList.add('on');
    if (L.classList.contains('hidden')) { UI.paint(L, 'hero'); L.classList.remove('hidden'); L.classList.remove('in'); void L.offsetWidth; L.classList.add('in'); }
    var npc = who !== 'hero' && who !== 'note';
    if (npc && UI._cutKey !== who) {
      UI._cutKey = who; UI.paint(Rr, who);
      Rr.classList.remove('hidden', 'in'); void Rr.offsetWidth; Rr.classList.add('in'); SFX.tick();
    }
    L.classList.toggle('off', who !== 'hero');
    Rr.classList.toggle('off', !npc);
    if (!UI._cutKey) Rr.classList.add('hidden');
  },
  paint: function (slot, key) {   // 그림 초상(사진풍)이 있으면 쓰고, 없으면 SVG 초상
    var b = slot.querySelector('.band'), f = slot.querySelector('.fig'), src = D.people && D.people[key];
    var old = b.querySelector('img'); if (old) old.remove();
    if (src) { b.classList.add('ph'); f.innerHTML = ''; var im = new Image(); im.alt = ''; im.src = src; im.onerror = function () { im.remove(); b.classList.remove('ph'); f.innerHTML = portraitSVG(key); }; b.appendChild(im); }
    else { b.classList.remove('ph'); f.innerHTML = portraitSVG(key); }
  },
  cutOff: function () {
    $('cut').classList.remove('on'); UI._cutKey = null;
    setTimeout(function () { if (!$('cut').classList.contains('on')) { $('cutL').classList.add('hidden'); $('cutR').classList.add('hidden'); } }, 260);
  },
  card: function (img, small, title, body, btn) {
    return new Promise(function (done) {
      var w = $('scene'), b = $('scBox');
      b.innerHTML = (img ? '<div class="scph"><img src="' + img + '" alt=""><span class="scstamp">기록 사진</span></div>' : '') +
        '<div class="sctx"><small>' + esc(small) + '</small><h2>' + esc(title) + '</h2>' + body + '<button class="btn" type="button" id="scGo">' + esc(btn) + '</button></div>';
      b.classList.toggle('noimg', !img); w.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      SFX.tick();
      function go() { w.classList.add('hidden'); document.removeEventListener('keydown', kd); done(); }
      function kd(e) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); go(); } }
      $('scGo').addEventListener('click', go); setTimeout(function () { document.addEventListener('keydown', kd); }, 250);
    });
  },
  scene: function (q) {
    var sc = q.scene;
    return UI.card(sc.img, sc.y, sc.t,
      '<p>' + esc(sc.cap) + '</p><p class="tb">교과서 ' + q.page + '쪽에서 이 장면과 관련된 내용을 찾아보세요.</p><p class="cr">사진: ' + esc(sc.credit) + '</p>',
      '현지 사람들 만나기 ▶');
  },
  miniIntro: function (name) {
    if (name === 'airlift') return UI.card('img/scenes/q3.jpg', '미니게임 · 1948 베를린', '하늘길로 보급품 나르기',
      '<p>소련이 베를린으로 가는 <b>육로를 막았어요.</b> 서베를린 사람들에게 필요한 물자는 이제 <b>비행기로만</b> 들어와요.</p>' +
      TT('<p><b>← →</b>로 수송기를 움직이고 <b>Space</b>(또는 화면 톡)로 보급품을 떨어뜨려요.', '<p>화면을 <b>좌우로 끌어</b> 수송기를 움직이고, 화면을 <b>톡</b> 눌러 보급품을 떨어뜨려요.') + ' 땅 위의 <b>초록 표시</b>가 활주로 안에 있을 때 떨어뜨리면 성공! 8개를 전달하세요.</p>' +
      '<p class="cr">게임용으로 단순하게 만들었어요. 실제로는 수송기가 비행장에 내려앉아 짐을 내렸어요.</p>', '수송 시작 ▶');
    if (name === 'telegram') return UI.card('img/scenes/q5.jpg', '미니게임 · 1962 쿠바', '본부로 보낼 전보 받기',
      '<p>소식이 쏟아지는데, 그중에는 <b>잘못된 소문</b>도 섞여 있어요.</p>' +
      TT('<p><b>← →</b> 또는 마우스로', '<p>화면을 <b>좌우로 끌어</b>') + ' 전보함을 움직여 <b>사실인 낱말만</b> 받으세요. 6개를 모으면 전보 완성!</p>', '전보 받기 시작 ▶');
    if (name === 'photo') return UI.card('img/scenes/beijing.jpg', '미니게임 · 1949 베이징', '선포식 사진 찍기',
      '<p>국공 내전에서 승리한 공산당이 <b>중화 인민 공화국</b>의 수립을 선포하는 날이에요. 기자와 함께 이 순간을 사진으로 남겨요.</p>' +
      TT('<p>방향키(또는 마우스)로 사진기를 움직여 <b>노란 ▼</b>가 가리키는 장면에 맞추고, 틀이 <b>초록</b>이 되면 <b>Space</b>(또는 클릭)로 찍어요. 3장을 찍으면 성공!</p>', '<p>화면을 <b>손가락으로 끌어</b> 사진기를 <b>노란 ▼</b>가 가리키는 장면에 맞추고, 손을 떼고 기다려 틀이 <b>초록</b>이 되면 오른쪽 아래 <b>찰칵</b> 버튼을 눌러요. 3장을 찍으면 성공!</p>') +
      '<p class="cr">게임 그림은 일반적인 모습이에요. 위 사진이 실제 그날의 기록 사진입니다.</p>', '사진기 들기 ▶');
    if (name === 'africa') return UI.card(null, '미니게임 · 1960 아프리카', '독립 소식 기록하기',
      '<p>1960년, 아프리카에서 독립 소식이 잇따라 들려와요. 지도에 <b>독립 깃발</b>이 오르면 재빨리 <b>눌러서</b> 외교관 기록장에 적어 주세요.' + TT(' (키보드는 Space)', '') + '</p>' +
      '<p>기록을 놓쳐도 독립은 그대로 이루어져요. 외교관은 결과를 바꾸지 않고 <b>기록</b>할 뿐이에요.</p>' +
      '<p class="cr">깃발은 실제 국기가 아니라 독립을 나타내는 표시이고, 위치는 대략적이에요.</p>', '기록 시작 ▶');
    if (name === 'typing') return UI.card('img/scenes/q8.jpg', '미니게임 · 1955 반둥', '회의록 타자 치기',
      '<p>회의장 안내원이 회의록 정리를 부탁했어요. 문장 속 <b>노란 낱말</b>을 그대로 쳐서 회의록을 완성해요.</p>' +
      '<p>띄어쓰기는 틀려도 괜찮아요. 6줄을 완성하면 성공!</p>', '타자기 앞에 앉기 ▶');
    return Promise.resolve();
  },
  startMini: function (name) {
    MUS.play('mini'); $('joy').classList.add('off'); UI.joy.reset();
    if (name === 'typing') return UI.typing();
    return new Promise(function (done) {
      UI._mini = done; MAP.scene.pause(); MAP.scene.setVisible(false); $('hud').classList.add('hidden');
      MAP.scene.launch(name);
    });
  },
  miniDone: function () { MUS.chapter(); MAP.scene.setVisible(true); MAP.scene.resume(); $('hud').classList.remove('hidden'); var f = UI._mini; UI._mini = null; if (f) f(); },
  typing: function () {
    return new Promise(function (done) {
      var w = $('typing'), box = $('twBox'), L = D.typing, i = 0, skip = 0, t0 = Date.now(), lines = [], prevW = '', prevAt = 0;
      var vv = window.visualViewport, h0 = Math.max(window.innerHeight, vv ? vv.height : 0);
      function norm(v) { return String(v).replace(/[\s·.,]/g, ''); }
      // 화면 키보드가 올라오면 보이는 부분(visualViewport)에 창을 맞추고, 지난 줄은 한 줄만 남겨 작게 보여 준다
      function fit() {
        if (!vv) return;
        var kb = vv.height < h0 - 120;
        w.classList.toggle('kbopen', kb);
        w.style.top = kb ? vv.offsetTop + 'px' : ''; w.style.height = kb ? vv.height + 'px' : ''; w.style.bottom = kb ? 'auto' : '';
        if (kb) { var t = box.querySelector('.twp'); if (t) t.scrollTop = t.scrollHeight; }
      }
      if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
      w.classList.remove('hidden'); UI.busy = true;
      // 입력칸은 한 번만 만들고 계속 쓴다(줄마다 새로 만들면 휴대폰 키보드가 닫혔다 열림)
      box.innerHTML = '<div class="twh"><b>1955 반둥 · 아시아·아프리카 회의 회의록</b><span id="twCnt"></span></div><div class="twp" id="twP"></div>' +
        '<div class="twi" id="twRow"><input class="inp" id="twIn" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button class="btn ghost" type="button" id="twSkip">넘기기</button></div>' +
        '<p class="note" id="twMsg">띄어쓰기는 틀려도 괜찮아요. 다 치면 저절로 다음 줄로 넘어가요.</p><div class="actions hidden" id="twEnd"><button class="btn" type="button" id="twGo">계속 ▶</button></div>';
      var inp = $('twIn');
      function draw() {
        var cur = L[i];
        $('twCnt').textContent = cur ? (i + 1) + ' / ' + L.length : '완성';
        $('twP').innerHTML = lines.map(function (l) { return '<p class="done">' + esc(l) + '</p>'; }).join('') +
          (cur ? '<p class="now">' + esc(cur.s).replace(/\[(.+?)\]/, '<mark>$1</mark>') + '</p>' : '<p class="fin">— 회의록 완성 —</p>');
        $('twP').scrollTop = $('twP').scrollHeight;
        if (cur) { inp.placeholder = '노란 낱말: ' + cur.w; fit(); return; }
        inp.blur(); $('twRow').classList.add('hidden'); $('twMsg').classList.add('hidden'); $('twEnd').classList.remove('hidden');
        SFX.fanfare();
        S.mini.typing = { done: L.length - skip, total: L.length, sec: Math.round((Date.now() - t0) / 1000) }; save();
        $('twGo').onclick = function () {
          if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
          w.classList.add('hidden'); w.classList.remove('kbopen'); w.style.top = w.style.height = w.style.bottom = '';
          MUS.chapter(); done(S.mini.typing);
        };
      }
      function next(ok) {
        var cur = L[i]; if (!cur) return;
        if (ok) { tone(1760, 0.12, 'triangle', 0.05); tone(2350, 0.18, 'triangle', 0.04, 0.06); } else skip++;
        lines.push(cur.s.replace(/[\[\]]/g, '')); prevW = cur.w; prevAt = Date.now(); i++;
        $('twMsg').textContent = '띄어쓰기는 틀려도 괜찮아요. 다 치면 저절로 다음 줄로 넘어가요.';
        setTimeout(function () { inp.value = ''; }, 0); draw();
      }
      // 한글은 마지막 글자가 조합 중일 때 넘어가므로, 칸을 비운 뒤 남은 조각(지난 낱말의 끝 글자)이 다시 들어오면 지운다
      function stray() { var v = inp.value; if (v && Date.now() - prevAt < 800 && norm(prevW).slice(-norm(v).length) === norm(v)) { inp.value = ''; return true; } return false; }
      inp.addEventListener('input', function () {
        if (stray()) return; SFX.tick();
        var cur = L[i]; if (cur && norm(inp.value) === norm(cur.w)) next(true);
      });
      inp.addEventListener('compositionend', function () { setTimeout(stray, 0); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var cur = L[i]; if (cur && norm(inp.value) !== norm(cur.w)) { SFX.bad(); $('twMsg').textContent = '노란 낱말과 똑같이 쳐 보세요: ' + cur.w; } } });
      inp.addEventListener('focus', function () { setTimeout(fit, 300); });
      $('twSkip').addEventListener('pointerdown', function (e) { e.preventDefault(); });   // 넘기기를 눌러도 키보드가 닫히지 않게
      $('twSkip').onclick = function () { next(false); };
      draw();
      if (!TOUCH) inp.focus();
    });
  },
  senior: function () {
    var sv = D.senior, el = $('senior');
    if (!el.classList.contains('hidden')) { el.classList.add('hidden'); $('srBtn').textContent = '선배 외교관의 보고서 보기'; return; }
    el.innerHTML = '<div class="srh"><img src="' + D.people.senior + '" alt=""><div><small>선배 외교관(가상 인물)의 보고서 예시 · 다른 주제예요</small><b>' + esc(sv.title) + '</b></div></div>' +
      '<div class="srp">' + sv.parts.map(function (p) { return '<p><span class="tg ' + p.col + '">' + esc(p.tag) + '</span> ' + esc(p.t) + '</p>'; }).join('') + '</div>' +
      '<p class="srn">이렇게 <b>① 무슨 일이 → ② 그래서 → ③ 결과 → ④ 내 생각</b> 순서로 쓰면 읽기 쉬워요. 내 보고서는 <b>새 독립국들</b> 이야기로 써야 해요!</p>' +
      '<ul class="src">' + sv.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    el.classList.remove('hidden'); $('srBtn').textContent = '선배 보고서 접기';
  },
  quiz: function (q, part, pi) {
    return new Promise(function (done) {
      var box = $('quizBox'), wrap = $('quiz'), tries = 0, hint = 0, finished = false;
      var who = part.who, npc = D.npcs[who];
      box.innerHTML = '<span class="tab">' + NUMS[q.id - 1] + ' ' + esc(q.city) + ' · 외교관 수첩</span><span class="stamp" id="qStamp">확인</span>' +
        '<div class="qhead"><div class="qwho"><canvas width="32" height="32" id="qFace"></canvas></div><div><div class="qmeta">' + esc(npc.name) + '의 질문 · 교과서 ' + esc(q.page) + '쪽</div><p class="qtxt">' + esc(part.q) + '</p></div></div>' +
        '<div id="qBody"></div><div id="qMsg"></div><div class="qact"><span class="tries" id="qTries">기회 3번 · 틀리면 힌트를 드려요</span><button class="btn" id="qCheck" type="button">확인</button></div>';
      drawFace($('qFace'), who);
      var body = $('qBody'), get = UI.renderPart(part, body);
      wrap.classList.remove('hidden');
      var first = body.querySelector('input,select,button'); if (first && window.matchMedia('(pointer:fine)').matches) first.focus();
      function msg(cls, t) { $('qMsg').innerHTML = '<div class="bubble ' + cls + '">' + t + '</div>'; }
      $('qCheck').onclick = function () {
        if (finished) { wrap.classList.add('hidden'); return done({ ok: tries <= 3 && part._ok, tries: tries, hint: hint }); }
        var r = get(); if (r === null) { msg('', '아직 빈 곳이 있어요. 모두 채운 뒤 확인을 눌러 주세요.'); return; }
        tries++;
        if (r) {
          part._ok = true; finished = true; SFX.ok(); SFX.stamp();
          $('qStamp').classList.add('show');
          msg('ok', '<b>' + esc(npc.name) + ':</b> ' + esc(q.done));
          body.querySelectorAll('input,select,button').forEach(function (el) { el.disabled = true; });
          $('qCheck').textContent = '계속'; $('qTries').textContent = tries === 1 ? '한 번에 맞혔어요!' : tries + '번 만에 맞혔어요';
          return;
        }
        SFX.bad();
        if (tries >= 3) {
          part._ok = false; finished = true; hint = 2;
          msg('bad', '<b>' + esc(npc.name) + ':</b> 괜찮아요. 이 내용은 <b>교과서 ' + esc(q.page) + '쪽</b>에서 다시 확인해 보세요. 수첩에 "다시 볼 곳"으로 적어 둘게요.');
          body.querySelectorAll('input,select,button').forEach(function (el) { el.disabled = true; });
          $('qCheck').textContent = '계속'; $('qTries').textContent = '다시 볼 곳으로 기록됨'; return;
        }
        hint = tries; msg('bad', '<b>힌트 ' + tries + ' · ' + esc(npc.name) + ':</b> ' + esc(part.hints[tries - 1]));
        $('qTries').textContent = '남은 기회 ' + (3 - tries) + '번';
      };
    });
  },
  renderPart: function (part, body) {
    if (part.type === 'match') {
      body.innerHTML = part.items.map(function (it, i) { return '<div class="mrow"><span>' + esc(it.t) + '</span><select class="sel" data-i="' + i + '"><option value="">고르기</option>' + part.options.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></div>'; }).join('');
      return function () { var ok = true, empty = false; body.querySelectorAll('select').forEach(function (s) { if (!s.value) empty = true; if (s.value !== part.items[+s.dataset.i].a) ok = false; }); return empty ? null : ok; };
    }
    if (part.type === 'sort') {
      var pick = {};
      body.innerHTML = part.items.map(function (it, i) { return '<div class="srow"><span>' + esc(it.t) + '</span><span class="bins">' + part.bins.map(function (b, j) { return '<button type="button" class="bin" data-i="' + i + '" data-j="' + j + '">' + esc(b) + '</button>'; }).join('') + '</span></div>'; }).join('');
      body.querySelectorAll('.bin').forEach(function (b) { b.onclick = function () { pick[b.dataset.i] = +b.dataset.j; body.querySelectorAll('.bin[data-i="' + b.dataset.i + '"]').forEach(function (x) { x.className = 'bin' + (+x.dataset.j === pick[b.dataset.i] ? ' on' + x.dataset.j : ''); }); SFX.tick(); }; });
      return function () { if (Object.keys(pick).length < part.items.length) return null; return part.items.every(function (it, i) { return pick[i] === it.a; }); };
    }
    if (part.type === 'order') {
      var seq = [], order = part.items.map(function (t, i) { return i; }), rr = rnd(Date.now() % 100000 + 7);
      for (var k = order.length - 1; k > 0; k--) { var j = Math.floor(rr() * (k + 1)), t = order[k]; order[k] = order[j]; order[j] = t; }
      function draw() {
        body.innerHTML = '<ol class="seq">' + part.items.map(function (x, n) { return seq[n] !== undefined ? '<li data-n="' + n + '">' + esc(part.items[seq[n]]) + '</li>' : '<li class="empty">' + (n === seq.length ? '여기에 다음 사건' : '') + '</li>'; }).join('') + '</ol>' +
          '<div class="chips">' + order.filter(function (i) { return seq.indexOf(i) < 0; }).map(function (i) { return '<button type="button" class="chipb" data-i="' + i + '">' + esc(part.items[i]) + '</button>'; }).join('') + '</div>' +
          '<p class="qmeta">잘못 넣었으면 위 칸을 눌러 빼세요.</p>';
        body.querySelectorAll('.chipb').forEach(function (b) { b.onclick = function () { seq.push(+b.dataset.i); SFX.tick(); draw(); }; });
        body.querySelectorAll('.seq li[data-n]').forEach(function (l) { l.onclick = function () { seq.splice(+l.dataset.n, 1); draw(); }; });
      }
      draw();
      return function () { if (seq.length < part.items.length) return null; return seq.every(function (v, i) { return v === i; }); };
    }
    // blank
    var n = 0;
    body.innerHTML = '<p class="btext">' + esc(part.text).replace(/\[\[(.+?)\]\]/g, function (m, a) { var w = Math.max(3.5, a.length * 1.2 + 2); return '<input class="blank" data-i="' + (n++) + '" style="width:' + w + 'em" autocomplete="off" aria-label="빈칸 ' + n + '">'; }) + '</p>';
    var SUF = ['전쟁', '주의', '회의', '원칙', '개혁', '장벽', '기지', '베트남', '을', '를', '이', '가', '은', '는', '의', '으로', '로'];
    function norm(s) { return String(s).replace(/[\s'"“”‘’]/g, '').toLowerCase(); }
    function match(v, alts) { v = norm(v); return alts.some(function (a) { a = norm(a); if (v === a) return true; if (v.indexOf(a) === 0) { var rest = v.slice(a.length); return SUF.indexOf(rest) > -1; } return false; }); }
    body.querySelectorAll('.blank').forEach(function (inp) { inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('qCheck').click(); } }); });
    return function () {
      var ins = body.querySelectorAll('.blank'), ok = true, empty = false;
      ins.forEach(function (inp) { var i = +inp.dataset.i; if (!inp.value.trim()) empty = true; var good = match(inp.value, part.alts[i]); inp.classList.toggle('right', good); if (!good) ok = false; });
      return empty ? null : ok;
    };
  },
  clue: function (t) {
    return new Promise(function (done) { var c = $('clue'); $('clueTxt').textContent = t; c.classList.remove('hidden', 'go'); void c.offsetWidth; c.classList.add('go'); SFX.card(); setTimeout(function () { c.classList.add('hidden'); done(); }, 2250); });
  },
  banner: function (ch) {
    return new Promise(function (done) { var b = $('banner'); $('banT').textContent = ch.title; $('banS').textContent = ch.sub; if (ch.n) $('chapLbl').textContent = ch.title; b.classList.remove('hidden', 'go'); void b.offsetWidth; b.classList.add('go'); SFX.fanfare(); setTimeout(function () { b.classList.add('hidden'); done(); }, 2650); });
  },
  updateHud: function () {
    var n = Object.keys(S.res).length; $('qCount').textContent = n;
    var ch = D.quests[Math.min(S.idx, NQ - 1)].ch; $('chapLbl').textContent = D.chapters[ch - 1].title;
    $('repBtn').classList.toggle('hidden', !(n >= NQ || UI.left() <= 0));
  },
  left: function () { return S.startedAt ? PLAY_SEC - Math.floor((Date.now() - S.startedAt) / 1000) : PLAY_SEC; },
  tick: function () {
    var l = UI.left(), m = Math.max(0, l), el = $('tLeft');
    el.textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    $('timer').classList.toggle('low', l < 300);
    if (l <= 0 && $('repBtn').classList.contains('hidden')) { $('repBtn').classList.remove('hidden'); if (!UI.busy) UI.openReport(); }
  },
  finishAll: function () {
    return UI.banner({ title: '모든 출장 완료!', sub: '이제 본부로 보고서를 보내세요' }).then(function () { UI.openReport(); });
  },
  openReport: function () {
    $('repQ').textContent = D.report.q; $('repTip').textContent = D.report.tip;
    $('repCards').innerHTML = D.quests.map(function (q) { var has = S.clues.indexOf(q.clue) > -1; return '<span class="' + (has ? '' : 'off') + '">' + esc(has ? q.clue : NUMS[q.id - 1] + ' 미완료') + '</span>'; }).join('');
    $('repText').value = S.report || ''; $('repCnt').textContent = (S.report || '').length;
    $('report').classList.remove('hidden'); UI.busy = true; MUS.play('report');
  },
  summary: function () {
    var done = 0, hints = [], miss = [];
    D.quests.forEach(function (q) { var r = S.res[q.id]; if (!r) { miss.push(NUMS[q.id - 1] + '(못 감)'); return; } if (r.ok) done++; else miss.push(NUMS[q.id - 1] + ' ' + q.city); if (r.hint) hints.push(NUMS[q.id - 1] + ' 힌트' + r.hint); });
    var a = S.mini.airlift, t = S.mini.telegram, ph = S.mini.photo, af = S.mini.africa, ty = S.mini.typing;
    return { questScore: NQ + '개 중 ' + done + '개', hints: hints.join(', ') || '없음', incomplete: miss.join(', ') || '없음',
      mini: [a ? '보급품 ' + a.landed + '개' : '보급 안 함', ph ? '사진 ' + ph.shots + '장' : '사진 안 함', t ? '전보 사실 ' + t.good + '개·오류 ' + t.bad + '개' : '전보 안 함',
             af ? '독립 기록 ' + af.rec + '/' + af.total : '독립 기록 안 함', ty ? '회의록 ' + ty.done + '/' + ty.total + '줄' : '회의록 안 함'].join(' / '),
      playTime: S.startedAt ? Math.round((Date.now() - S.startedAt) / 60000) + '분' : '' };
  },
  openNotebook: function () {
    $('nbCards').innerHTML = S.clues.length ? S.clues.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') : '<span class="off">아직 없음</span>';
    $('nbList').innerHTML = D.quests.map(function (q) { var r = S.res[q.id]; return '<li>' + NUMS[q.id - 1] + ' ' + esc(q.city) + ' — ' + (!r ? (q.id - 1 === S.idx ? '<b>지금 갈 곳</b>' : '아직') : r.ok ? '완료' + (r.hint ? ' (힌트 ' + r.hint + ')' : '') : '다시 볼 곳 · ' + q.page + '쪽') + '</li>'; }).join('');
    $('notebook').classList.remove('hidden'); UI.busy = true;
  }
};

function post(payload) {
  var ctrl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
  return fetch(SHEET_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined })
    .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('status ' + r.status); return r.json(); });
}

/* ---------------- 버튼 연결 ---------------- */
function wire() {
  // 손가락 이동판(지도에서만 보임)
  var jb = $('joy'), kn = jb.querySelector('i'), jid = null, J = UI.joy = { x: 0, y: 0, reset: function () { J.x = J.y = 0; jid = null; kn.style.transform = ''; } };
  function jmove(e) {
    var r = jb.getBoundingClientRect(), R0 = r.width / 2, dx = e.clientX - (r.left + R0), dy = e.clientY - (r.top + R0), d = Math.hypot(dx, dy);
    if (d > R0) { dx = dx / d * R0; dy = dy / d * R0; d = R0; }
    kn.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    if (d < R0 * 0.22) { J.x = J.y = 0; } else { J.x = dx / R0; J.y = dy / R0; }
  }
  jb.addEventListener('pointerdown', function (e) { e.preventDefault(); jid = e.pointerId; try { jb.setPointerCapture(jid); } catch (er) {} jmove(e); });
  jb.addEventListener('pointermove', function (e) { if (e.pointerId === jid) jmove(e); });
  function jend(e) { if (e.pointerId === jid) J.reset(); }
  jb.addEventListener('pointerup', jend); jb.addEventListener('pointercancel', jend); jb.addEventListener('lostpointercapture', jend);
  jb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  ['stClass', 'stNum', 'stName'].forEach(function (id) { var k = { stClass: 'cls', stNum: 'num', stName: 'name' }[id]; $(id).value = S[k] || ''; });
  if (S.startedAt) { $('goBtn').textContent = '출장 계속'; $('resetBtn').classList.remove('hidden'); }
  $('goBtn').onclick = function () {
    var c = $('stClass').value.trim(), n = $('stNum').value.trim(), nm = $('stName').value.trim();
    if (!c || !n || !nm) { $('startMsg').textContent = '학반, 번호, 이름을 모두 써 주세요.'; return; }
    S.cls = c; S.num = n; S.name = nm; audio(); MUS.chapter();
    var firstTime = !S.startedAt; if (firstTime) S.startedAt = Date.now(); save();
    $('start').classList.add('hidden'); $('backLink').classList.add('hidden'); $('hud').classList.remove('hidden');
    UI.updateHud(); UI.tick(); setInterval(UI.tick, 1000);
    var cam = MAP.cameras.main; cam.startFollow(MAP.player, true, 0.12, 0.12);
    UI.busy = true;
    var p = firstTime ? UI.dialog(D.briefing).then(function () { return UI.banner(D.chapters[0]); }) : Promise.resolve();
    p.then(function () { UI.busy = false; UI.playing = true; if (S.idx < NQ) MAP.refresh(true); else { MAP.frozen = false; UI.openReport(); } });
  };
  $('resetBtn').onclick = function () { if ($('resetBtn').dataset.sure) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } location.reload(); } else { $('resetBtn').dataset.sure = '1'; $('resetBtn').textContent = '정말 지울까요? 한 번 더 누르기'; } };
  $('noteBtn').onclick = function () { if (!UI.busy) UI.openNotebook(); };
  $('nbClose').onclick = function () { $('notebook').classList.add('hidden'); UI.busy = false; };
  $('sndBtn').onclick = function () { soundOn = !soundOn; this.textContent = soundOn ? '소리 켬' : '소리 끔'; this.setAttribute('aria-pressed', soundOn); };
  $('repBtn').onclick = function () { if (!UI.busy) UI.openReport(); };
  $('repBack').onclick = function () { $('report').classList.add('hidden'); UI.busy = false; MUS.chapter(); };
  $('srBtn').onclick = function () { UI.senior(); };
  $('musBtn').onclick = function () { var o = MUS.toggle(); this.textContent = o ? '음악 켬' : '음악 끔'; this.setAttribute('aria-pressed', o); };
  $('repText').oninput = function () { S.report = this.value; $('repCnt').textContent = this.value.length; save(); };
  $('sendBtn').onclick = function () {
    var btn = this, msg = $('sendMsg'), rep = $('repText').value.trim();
    msg.className = 'msg';
    if (rep.length < 30) { msg.className = 'msg err'; msg.textContent = '보고서를 30자 이상 써 주세요.'; return; }
    var sm = UI.summary();
    var payload = { action: 'submitcw', className: S.cls, studentNumber: S.num, studentName: S.name, questScore: sm.questScore, hints: sm.hints, incomplete: sm.incomplete, report: rep, mini: sm.mini, playTime: sm.playTime };
    btn.disabled = true; btn.textContent = '보내는 중…';
    post(payload).then(function (d) { if (!d || !d.ok) throw new Error(d && d.error || 'server'); S.sent = true; save(); msg.className = 'msg ok'; msg.textContent = '보고서를 보냈어요! (' + d.timestamp + ') 선생님 화면에 바로 나타납니다. 고쳐서 다시 보내도 됩니다.'; SFX.fanfare(); })
      .catch(function () { msg.className = 'msg err'; msg.textContent = '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (쓴 글은 그대로 남아 있어요)'; })
      .then(function () { btn.disabled = false; btn.textContent = '보고서 보내기'; });
  };
  $('fbBtn').onclick = function () {
    var btn = this, box = $('fbBox'); btn.disabled = true; box.classList.remove('hidden'); box.textContent = '불러오는 중…';
    post({ action: 'myFeedback', lesson: 'cw', className: S.cls, studentNumber: S.num, studentName: S.name }).then(function (d) {
      if (!d || !d.ok) throw new Error('server');
      if (!d.found) { box.textContent = '아직 보낸 보고서가 없어요.'; return; }
      if (!d.grade && !d.feedback) { box.textContent = '보고서는 도착했어요(' + d.timestamp + '). 선생님이 아직 읽지 않았어요.'; return; }
      box.innerHTML = ''; if (d.grade) { var g = document.createElement('span'); g.className = 'g'; g.textContent = d.grade; box.appendChild(g); } box.appendChild(document.createTextNode(d.feedback || ''));
    }).catch(function () { box.textContent = '불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }).then(function () { btn.disabled = false; });
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ['notebook'].forEach(function (id) { if (!$(id).classList.contains('hidden')) { $(id).classList.add('hidden'); UI.busy = false; } }); } });
}

/* ---------------- 시작 ---------------- */
function boot() {
  wire();
  $('startMsg').textContent = '지도를 그리는 중…';
  new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: VW, height: VH, pixelArt: true, roundPixels: true, backgroundColor: '#07060c',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 2 },
    scene: [MapScene, Airlift, Telegram, Photo, Africa]
  });
}
var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('11px Galmuri11'), document.fonts.load('bold 11px Galmuri11')]).catch(function () { }) : Promise.resolve();
Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 2500); })]).then(boot);
})();
