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
var FINAL = D.eras.length - 1;          // 모든 출장을 마친 뒤(본부 귀환) 주인공 모습

/* ---------------- 가벼운 화면(느린 노트북) ----------------
   주소 끝 #low 또는 '가벼운 화면' 버튼 → 캔버스 그리기로 바꾸고 효과를 줄인다. #high 로 되돌린다.
   #fps 를 붙이면 왼쪽 아래에 초당 화면 수(FPS)와 그래픽 처리 방식을 보여 준다(선생님 점검용). */
var LOW_KEY = 'cw-low';
if (/[#&?]high\b/.test(location.href)) { try { localStorage.removeItem(LOW_KEY); } catch (e) { } }
var LOW = /[#&?]low\b/.test(location.href) || (function () { try { return localStorage.getItem(LOW_KEY) === '1'; } catch (e) { return false; } })();
var SHOW_FPS = /[#&?]fps\b/.test(location.href);
// 크롬이 그래픽 카드를 못 쓰고 소프트웨어로 WebGL을 흉내 내는 경우(SwiftShader 등)는 WebGL이 오히려 아주 느리다.
var GPU = (function () {
  try {
    var c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return { name: 'WebGL 없음', soft: true };
    var d = gl.getExtension('WEBGL_debug_renderer_info'), n = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : '';
    return { name: n || '알 수 없음', soft: /swiftshader|software|llvmpipe|basic render|microsoft basic/i.test(n) };
  } catch (e) { return { name: '확인 실패', soft: false }; }
})();
var USE_CANVAS = LOW || GPU.soft;

/* ---------------- 크롬 번역(러시아어 등) ----------------
   크롬 번역은 HTML 글자만 바꾸고, 게임 그림(캔버스) 속 글자는 못 바꾼다. 그래서
   ① 번역 중인지 알아내고(TRX) ② 러시아어면 캔버스 글자를 아래 사전으로 바꾸고(tr)
   ③ 한글을 쳐야 하는 곳(빈칸·타자)은 낱말 고르기로 바꿔 준다. 주소 끝 #ru 로 러시아어 그림 글자를 켤 수 있다. */
var FORCE_RU = /[#&?]ru\b/.test(location.href);
function TRX() { var h = document.documentElement; return FORCE_RU || /translated-(ltr|rtl)/.test(h.className) || !!document.querySelector('html.translated-ltr, html.translated-rtl'); }
function isRU() { if (FORCE_RU) return true; var h = document.documentElement, l = (h.getAttribute('lang') || '').toLowerCase(); return TRX() && (l.indexOf('ru') === 0 || (l.indexOf('ko') !== 0 && /^ru/i.test(navigator.language || ''))); }
var RU = {
  '서유럽': 'Западная Европа', '동유럽': 'Восточная Европа', '베를린': 'Берлин', '베이징': 'Пекин', '서울': 'Сеул', '쿠바': 'Куба', '베트남': 'Вьетнам', '카이로': 'Каир', '반둥': 'Бандунг',
  '철의 장막': 'Железный занавес',
  '서베를린 비행장 활주로': 'ВПП аэродрома Западного Берлина', '기다리는 시민들': 'Жители ждут', '관제탑': 'Вышка', '1948 베를린 봉쇄 · 하늘길 보급': '1948 · Блокада Берлина · воздушный мост',
  '구름 속으로 사라짐': 'Пропал в облаках', '빗나감': 'Мимо', '보급 완료!': 'Доставка завершена!', '시간 끝!': 'Время вышло!',
  '창밖: 바다를 막은 배들': 'За окном: корабли блокады', '카리브해 지도 · 빨간 곳이 쿠바': 'Карибское море · Куба — красным', '전보함': 'Ящик', '본부행 전보 · 1962': 'Телеграмма в центр · 1962', '전보 완성': 'Готово', '전보 완성!': 'Телеграмма готова!',
  '결과는 바뀌지 않아요.\n외교관은 확인된 사실만 본부에 알립니다.': 'Итог истории не изменится.\nДипломат сообщает только проверенные факты.',
  '1962년': '1962 год', '소련': 'СССР', '핵미사일 기지': 'ядерные ракетные базы', '미국의 해상 봉쇄': 'морская блокада США', '핵전쟁의 위기': 'угроза ядерной войны', '미사일 철수 발표': 'объявлен вывод ракет',
  '미국이 쿠바에 미사일 기지': 'США строят базы на Кубе', '핵전쟁이 일어남': 'началась ядерная война', '베를린 육로 봉쇄': 'блокада дорог в Берлин', '1948년': '1948 год', '마셜 계획': 'план Маршалла',
  '1949 베이징 · 역사의 순간을 찍어라': '1949 · Пекин · сними исторический момент', '찰칵': 'Щёлк', '초점이 맞지 않았어요. 틀이 초록이 될 때까지 멈춰 보세요': 'Не в фокусе. Подожди, пока рамка станет зелёной',
  '국기가 올라가는 중…': 'флаг поднимается…', '사진 3장 완성!': '3 фото готовы!', '마이크 앞에서 선포하는 사람': 'человек у микрофона', '처음 오르는 새 국기': 'новый флаг поднимается', '광장에 모인 사람들': 'люди на площади', '사진 완성!': 'Фото готовы!',
  '1960 · 아프리카 독립 소식 취재 경쟁': '1960 · гонка за новостями Африки', '타전!': 'Передать!', '특종!': 'Сенсация!', '내가 가장 먼저 보냈어요!': 'Я отправил первым!', '부정 출발! ': 'Фальстарт! ',
  '다음 소식을 기다리는 중…\n\n신호가 뜨기 전에 누르면\n부정 출발이에요.': 'Ждём следующую новость…\n\nНажмёшь до сигнала —\nфальстарт.',
  '앗, 아직 소식이 없어요!\n(부정 출발 · 이번 소식은 늦게 보내져요)': 'Ой, новости ещё нет!\n(фальстарт · эта новость уйдёт позже)',
  '국기는 독립하던 1960년 무렵의 모양이에요.\n늦게 보내도 독립은 그대로 이루어져요.': 'Флаги — как в 1960 году.\nДаже если опоздаешь, независимость всё равно наступит.',
  '아프리카의 해!': 'Год Африки!', '나(외교관)': 'Я (дипломат)', '런던 기자': 'Журналист из Лондона', '파리 기자': 'Журналист из Парижа', '모스크바 기자': 'Журналист из Москвы',
  '프랑스': 'Франции', '영국': 'Великобритании', '벨기에': 'Бельгии', '영국·이탈리아': 'Великобритании и Италии',
  '카메룬': 'Камерун', '토고': 'Того', '마다가스카르': 'Мадагаскар', '콩고(레오폴드빌)': 'Конго (Леопольдвиль)', '소말리아': 'Сомали', '다호메이': 'Дагомея', '니제르': 'Нигер', '오트볼타': 'Верхняя Вольта',
  '코트디부아르': "Кот-д'Ивуар", '차드': 'Чад', '중앙아프리카 공화국': 'ЦАР', '콩고(브라자빌)': 'Конго (Браззавиль)', '가봉': 'Габон', '세네갈': 'Сенегал', '말리': 'Мали', '나이지리아': 'Нигерия', '모리타니': 'Мавритания',
  '지금의 콩고 민주 공화국': 'ныне ДР Конго', '지금의 베냉': 'ныне Бенин', '지금의 부르키나파소': 'ныне Буркина-Фасо', '지금의 콩고 공화국': 'ныне Республика Конго',
  '독립 때 국기에는 별이 없었어요.': 'На флаге при независимости не было звезды.', '독립 때는 파란 바탕에 노란 별이 있는 국기였어요.': 'При независимости флаг был синим с жёлтыми звёздами.',
  '영국령과 이탈리아 신탁 통치령이 합쳐져 독립했어요.': 'Британская и итальянская части объединились.', '6월에 말리 연방으로 함께 독립했다가 8월 20일에 따로 나왔어요.': 'В июне — в Федерации Мали, 20 августа вышел из неё.',
  '독립 때 국기 가운데에는 검은 사람 모양(카나가)이 있었어요.': 'В центре флага была чёрная фигура человека (канага).', '독립 때 국기에는 위아래 빨간 줄이 없었어요.': 'На флаге не было красных полос сверху и снизу.'
};
var RU_MON = ['', 'январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
var RU_PAT = [
  [/^보급품 (\d+) \/ (\d+)$/, 'Грузы $1 / $2'], [/^바람 (\S+) (\d+)$/, 'Ветер $1 $2'], [/^보급품 (\d+)개를 비행장에 전달했어요$/, 'Доставлено на аэродром: $1'],
  [/^확인된 사실 (\d+) \/ (\d+)$/, 'Факты $1 / $2'], [/^확인된 사실 (\d+) \/ (\d+)   잘못 받음 (\d+)$/, 'Факты $1 / $2   Ошибки $3'],
  [/^사실 (\d+)개 · 잘못 받은 정보 (\d+)개$/, 'Фактов: $1 · ошибок: $2'], [/^역사의 순간을 (\d+)장 찍었어요$/, 'Снято кадров: $1'],
  [/^(\d+)월$/, function (m, a) { return RU_MON[+a] || m; }], [/^독립 소식 (\d+) \/ (\d+)$/, 'Новость $1 / $2'], [/^특종 (\d+)개$/, 'Сенсаций: $1'], [/^(\d+)등$/, '$1-е место'],
  [/^1960년 (\d+)월 (\d+)일 독립$/, function (m, a, b) { return 'Независимость: ' + b + ' ' + (RU_MON[+a] || a) + ' 1960'; }],
  [/^1960년 한 해에 17개국이 독립했어요 · 특종 (\d+)개$/, 'В 1960 году независимыми стали 17 стран · сенсаций: $1'],
  [/^속보: (\d+)월 (\d+)일, 아프리카에서 새 나라가 독립!$/, function (m, a, b) { return 'Срочно: ' + b + ' ' + (RU_MON[+a] || a) + ' — в Африке новая независимая страна!'; }],
  [/^(.+)가 먼저 보냈어요\.$/, function (m, a) { return (RU[a] || a) + ' отправил первым.'; }], [/^  \(나 ([\d.]+)초\)$/, '  (я: $1 с)'],
  [/^(.+)의 지배에서 벗어남$/, function (m, a) { return 'Освободилась от власти ' + (RU[a] || a); }], [/^\((.+)\)$/, function (m, a) { return '(' + (RU[a] || a) + ')'; }],
  [/^확인되지 않은 정보!\n"(.+)"$/, function (m, a) { return 'Непроверенная информация!\n"' + (RU[a] || a) + '"'; }],
  [/^찍을 장면 (\d)\/3 : (.+)$/, function (m, a, b) { return 'Кадр ' + a + '/3: ' + (RU[b] || b); }],
  [/^· (.+)$/, function (m, a) { return '· ' + (RU[a] || a); }]
];
// 캔버스 글자 번역: 러시아어 모드가 아니면 그대로
function tr(s) {
  if (!isRU() || s == null) return s; s = String(s);
  if (RU[s]) return RU[s];
  if (s.indexOf('\n') > -1 && !RU[s]) { var ls = s.split('\n'); if (ls.length > 1 && ls.every(function (l) { return /^· /.test(l) || !l; })) return ls.map(tr).join('\n'); }
  for (var i = 0; i < RU_PAT.length; i++) if (RU_PAT[i][0].test(s)) return s.replace(RU_PAT[i][0], RU_PAT[i][1]);
  return s;
}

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
  fanfare: function () { [523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, 'square', 0.045, i * 0.12); }); },
  // 타자기: 활자대가 종이를 때리는 찰칵 + 몸체 울림
  type: function () { var v = 0.85 + Math.random() * 0.3; noise(0.03, 3400 * v, 0.9, 0.3); noise(0.05, 1100 * v, 1.4, 0.16, 0.006); tone(150 + Math.random() * 40, 0.045, 'triangle', 0.09); },
  typeSoft: function () { noise(0.025, 2200, 1, 0.14); tone(120, 0.03, 'triangle', 0.05); },
  // 줄 끝 종소리와 캐리지 되돌리기(드르륵)
  wash: function () { [262, 330, 392, 523].forEach(function (f, i) { tone(f, 0.7, 'triangle', 0.035, i * 0.22); }); },
  bell: function () { tone(2093, 0.9, 'sine', 0.08); tone(4186, 0.5, 'sine', 0.025); tone(2637, 0.6, 'sine', 0.02, 0.01); },
  ret: function () { for (var k = 0; k < 10; k++) noise(0.018, 2600, 2, 0.1, k * 0.026); noise(0.28, 600, 0.7, 0.08, 0, 'lowpass'); noise(0.06, 1400, 1, 0.26, 0.29); tone(90, 0.08, 'triangle', 0.1, 0.29); }
};
var NB = null;
function noise(dur, freq, q, vol, when, type) {
  if (!soundOn) return; var a = audio(); if (!a) return;
  if (!NB) { NB = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate); var ch = NB.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  var t = a.currentTime + (when || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = NB; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
}

/* ---------------- 배경 음악(16비트 풍, 직접 작곡·합성 — 음원 파일 없음) ----------------
   사각파 멜로디 + 삼각파 베이스 + 얇은 펄스 아르페지오 + 잡음 드럼, 메아리(SNES 느낌의 에코)를 얹는다. */
var MUS = (function () {
  var on = true, cur = null, timer = null, nextT = 0, step = 0, out = null, pulse = null, nb = null, ev = null;
  var CH = { C: [0, 'M'], Dm: [2, 'm'], E: [4, 'M'], F: [5, 'M'], Gm: [7, 'm'], G: [7, 'M'], Em: [4, 'm'], A: [9, 'M'], Am: [9, 'm'], Bb: [10, 'M'] };
  var SONGS = {
    // 시작 화면: 느리고 장중한 행진(라단조)
    title: { bpm: 84, lead: 0.045, drum: 1, chords: 'Dm Bb Gm A Dm F Gm A',
      mel: 'D5:6 F5:2 A5:8 | Bb5:4 A5:4 G5:4 F5:4 | G5:6 F5:2 E5:4 D5:4 | E5:8 C#5:4 A4:4 | D5:6 F5:2 A5:6 D6:2 | C6:4 A5:4 F5:4 A5:4 | Bb5:6 A5:2 G5:4 E5:4 | A5:12 .:4' },
    // 1·2장: 긴장된 첩보 분위기(라단조)
    map1: { bpm: 96, lead: 0.05, drum: 1, swing: 0, chords: 'Dm Dm Bb C Dm Dm Gm A Bb C Am Dm Gm C F A',
      mel: 'D5:6 A4:2 D5:4 E5:4 | F5:6 E5:2 D5:4 C5:4 | D5:6 C5:2 Bb4:8 | C5:4 E5:4 G5:4 E5:4 | D5:6 A4:2 D5:4 F5:4 | A5:8 G5:4 F5:4 | G5:6 F5:2 E5:4 D5:4 | C#5:8 E5:4 A4:4 | F5:4 D5:4 Bb4:4 D5:4 | E5:4 C5:4 G4:4 C5:4 | E5:6 D5:2 C5:4 E5:4 | D5:12 .:4 | Bb5:4 A5:4 G5:4 D5:4 | E5:4 G5:4 E5:4 C5:4 | F5:6 E5:2 F5:4 A5:4 | E5:8 C#5:4 .:4' },
    // 3장: 새로 독립한 나라들, 희망(바장조)
    map3: { bpm: 104, lead: 0.05, drum: 1, chords: 'F C Dm Bb F C Bb C Am Dm Bb F Gm C F F',
      mel: 'A4:4 C5:4 F5:6 E5:2 | E5:4 D5:4 C5:8 | D5:4 F5:4 A5:6 G5:2 | F5:12 .:4 | A5:4 G5:4 F5:4 C5:4 | E5:6 F5:2 G5:8 | F5:4 D5:4 Bb4:4 D5:4 | C5:12 .:4 | E5:4 A5:4 G5:4 E5:4 | F5:6 E5:2 D5:8 | D5:4 F5:4 Bb5:4 A5:4 | A5:8 F5:4 C5:4 | Bb4:4 D5:4 G5:6 F5:2 | E5:4 G5:4 C5:4 E5:4 | F5:16 | .:16' },
    // 미니게임: 빠르고 힘차게
    mini: { bpm: 144, lead: 0.045, drum: 2, chords: 'Am Am F G Am Am F E',
      mel: 'A4:2 A4:2 C5:2 E5:2 A5:4 G5:4 | E5:2 D5:2 C5:2 D5:2 E5:8 | F5:2 F5:2 E5:2 D5:2 C5:4 A4:4 | B4:4 D5:4 G5:4 F5:4 | E5:2 E5:2 A5:2 E5:2 C6:4 B5:4 | A5:4 E5:4 C5:4 A4:4 | F5:4 A5:4 G5:4 F5:4 | E5:4 G#5:4 B5:4 .:4' },
    // 엔딩: 밝고 넓게(다장조)
    ending: { bpm: 92, lead: 0.045, drum: 1, chords: 'C G Am Em F C F G C G Am Em F G C C',
      mel: 'E5:4 G5:4 C6:6 B5:2 | B5:4 A5:4 G5:8 | A5:4 C6:4 E6:6 D6:2 | B5:12 .:4 | A5:4 G5:4 F5:4 A5:4 | G5:6 E5:2 C5:8 | F5:4 A5:4 C6:4 A5:4 | B5:12 .:4 | E5:4 G5:4 C6:6 B5:2 | B5:4 A5:4 G5:8 | A5:4 C6:4 E6:6 D6:2 | B5:8 G5:8 | A5:4 C6:4 F6:4 E6:4 | D6:4 B5:4 G5:4 B5:4 | C6:16 | .:16' },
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
function dipFrame(dir, f, era) {
  era = era || 0;
  var c = mk(14, 18), x = c.getContext('2d'), o = 1;
  var sk = '#f1c29a', coat = ['#2f3550', '#4a4f5e', '#26304a', '#2a2d3a'][era], coatL = ['#46507a', '#666c80', '#3a4670', '#4a4e60'][era], pants = '#22263a', hc = era === 3 ? '#ececf2' : era === 2 ? '#a0a0a8' : '#3a2a1d';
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
  if (dir === 'u') { R(x, hc, o + 3, 3, 6, 3); }
  if (dir === 's') { R(x, '#1b1626', o + 7, 4); R(x, hc, o + 3, 3, 2, 3); }
  if (era === 0) { R(x, '#2b2b3a', o + 1, 2, 10, 1); R(x, '#2b2b3a', o + 3, 0, 6, 2); R(x, '#d23c3c', o + 3, 1, 6, 1); }   // 1940년대: 중절모
  else { R(x, hc, o + 3, 1, 6, 2); R(x, hc, o + 2, 2, 1, 3); R(x, hc, o + 9, 2, 1, 3); if (era === 1) R(x, shade(hc, 1.6), o + 4, 1, 2, 1); }   // 1950년대: 모자 없이 단정한 머리
  if (era >= 2 && dir !== 'u') { if (dir === 'd') { R(x, '#1b1626', o + 3, 4, 3, 1); R(x, '#1b1626', o + 6, 4, 3, 1); } else R(x, '#1b1626', o + 6, 4, 3, 1); }   // 1960년대: 회색 머리·안경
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
/* 진영 물들이기: 지형 그림(나무·산·바다 결)은 그대로 두고, 원래 픽셀의 밝기를 살린 채 진영 색만 입힌다.
   단계(D.blocs[i])마다 그 지역만 칠한 투명 그림을 만들고, 다 번지면 세계 지도 그림에 구워 넣는다(평소에는 추가 부담 없음). */
var BLOC_RGB = { w: [56, 128, 250], e: [222, 50, 44], t: [246, 202, 30] }, BLOC_A = { w: 0.7, e: 0.6, t: 0.62 };
function blocLayer(base, land, st) {
  var x0 = MW, y0 = MH, x1 = 0, y1 = 0;
  st.paint.forEach(function (p) { p[1].forEach(function (c) { var q = P(c[0], c[1]); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }); });
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(MW, Math.ceil(x1) + 2); y1 = Math.min(MH, Math.ceil(y1) + 2);
  var w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), m = mk(w, h), mx = m.getContext('2d');
  st.paint.forEach(function (p) {
    mx.fillStyle = { w: '#0000ff', e: '#ff0000', t: '#00ff00' }[p[0]]; mx.beginPath();
    p[1].forEach(function (c, k) { var q = P(c[0], c[1]); if (k) mx.lineTo(q.x - x0, q.y - y0); else mx.moveTo(q.x - x0, q.y - y0); });
    mx.closePath(); mx.fill();
  });
  var md = mx.getImageData(0, 0, w, h).data, out = mk(w, h), ox = out.getContext('2d'), im = ox.createImageData(w, h), d = im.data;
  function owner(x, y) { if (x < 0 || y < 0 || x >= w || y >= h) return 0; var k = (y * w + x) * 4; if (md[k + 3] < 160) return 0; return md[k + 2] > 128 ? 'w' : md[k] > 128 ? 'e' : 't'; }
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var gx = x + x0, gy = y + y0, gi = gy * MW + gx; if (!land[gi]) continue;
    var o = owner(x, y); if (!o) continue;
    var bi = gi * 4, r = base[bi], g = base[bi + 1], b = base[bi + 2], T = BLOC_RGB[o];
    var L = (0.3 * r + 0.59 * g + 0.11 * b) / 255, f = 0.5 + L * 0.8, A = BLOC_A[o];
    var nr = r * (1 - A) + Math.min(255, T[0] * f) * A, ng = g * (1 - A) + Math.min(255, T[1] * f) * A, nb = b * (1 - A) + Math.min(255, T[2] * f) * A;
    // 다른 색과 맞닿은 곳(국경)은 살짝 진하게
    var edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (dd) { var nx = gx + dd[0], ny = gy + dd[1]; if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || !land[ny * MW + nx]) return false; return owner(x + dd[0], y + dd[1]) !== o; });
    if (edge) { nr *= 0.72; ng *= 0.72; nb *= 0.72; }
    var k4 = (y * w + x) * 4; d[k4] = nr; d[k4 + 1] = ng; d[k4 + 2] = nb; d[k4 + 3] = 255;
  }
  ox.putImageData(im, 0, 0);
  return { c: out, x: x0, y: y0 };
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

function drawDip(c, era) { var x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); ['d', 'u', 's'].forEach(function (dr, i) { for (var f = 0; f < 3; f++) x.drawImage(dipFrame(dr, f, era), (i * 3 + f) * 14, 0); }); }
function eraOf(yr) { var e = 0; while (e < FINAL - 1 && yr > D.eras[e].to) e++; return e; }   // 마지막(귀환) 모습은 연도로 고르지 않는다

/* ---------------- 지도 장면 ---------------- */
var MAP = null;
class MapScene extends Phaser.Scene {
  constructor() { super('map'); }
  create() {
    MAP = this; var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    var W = buildWorld(); this.land = W.land;
    this.worldCv = W.canvas; this.basePix = W.canvas.getContext('2d').getImageData(0, 0, MW, MH).data; this.painted = {};
    this.worldTex = this.textures.addCanvas('world', W.canvas);
    // 이미 지나온 사건의 진영 색은 바로 칠해 둔다(이어 하기)
    D.blocs.forEach(function (st, i) { if (st.q === 0 || S.res[st.q]) self.paintBloc(i, false); });
    [-MW, 0, MW].forEach(function (ox) { self.add.image(ox, 0, 'world').setOrigin(0).setDepth(0); });   // 양옆 복사본으로 지도가 이어져 보인다
    // 텍스처
    var dc = mk(14 * 9, 18); drawDip(dc, UI.era); var tex = this.textures.addCanvas('dip', dc);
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
      var cps = [-MW, 0, MW].map(function (ox) { return { ox: ox, sh: self.add.image(cx + ox + 14, cy + 22, key).setScale(sc).setTint(0x0a1830).setAlpha(0.16).setDepth(4).setVisible(webgl), cl: self.add.image(cx + ox, cy, key).setScale(sc).setAlpha(0.72).setDepth(30) }; });   // 캔버스 그리기에서는 색 입히기(tint)가 안 돼 그림자를 숨긴다
      this.clouds.push({ x: cx, cps: cps, v: 4 + r() * 5 });
    }
    // 철의 장막(2번 퀘스트 뒤에 나타남)
    this.curtain = this.add.graphics().setDepth(32).setAlpha(0);
    // 동서 진영 경계(뤼베크 → 동서독 경계 → 체코·오스트리아 국경 → 트리에스테), 대략적인 선
    var CUR = [[10.9, 54.0], [10.6, 52.4], [10.0, 51.0], [11.9, 50.3], [13.8, 48.8], [16.9, 48.6], [16.4, 46.6], [13.8, 45.7]].map(function (c) { return P(c[0], c[1]); });
    // 빛 번짐 대신 굵고 옅은 선을 먼저 깔아 둔다(가벼움)
    this.curtain.lineStyle(7, 0xff4040, 0.12).strokePoints(CUR); this.curtain.lineStyle(4, 0xff4040, 0.22).strokePoints(CUR);
    for (var ci2 = 0; ci2 < CUR.length - 1; ci2++) { var a = CUR[ci2], b = CUR[ci2 + 1], seg = Math.hypot(b.x - a.x, b.y - a.y);
      for (var t = 0; t < seg; t += 4) { var u = t / seg, v = Math.min(1, (t + 2.5) / seg); this.curtain.lineStyle(2, 0xff4a4a, 1).lineBetween(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v); } }
    var cl0 = P(8.6, 47.6);
    this.curtainLbl = this.add.text(cl0.x, cl0.y, tr('철의 장막'), { fontFamily: 'Galmuri11', fontSize: '11px', color: '#ffd0d0', stroke: '#2a0a0a', strokeThickness: 3 }).setOrigin(1, 0.5).setDepth(33).setAlpha(0);
    // 도시
    this.cities = D.quests.map(function (q, i) {
      var p = P(q.lon, q.lat);
      var L = { '서유럽': [-6, -6, 1, 1], '동유럽': [6, -6, 0, 1], '베를린': [5, 7, 0, 0], '베이징': [-6, -6, 1, 1], '서울': [6, -6, 0, 1] }[q.city] || [0, -9, 0.5, 1];
      var rings = [], icons = [], lbls = [];
      [-MW, 0, MW].forEach(function (ox) {   // 지도 복사본마다 같은 표시를 둔다
        rings.push(self.add.circle(p.x + ox, p.y, 6).setStrokeStyle(1, 0xffd34a, 1).setDepth(7).setAlpha(0));
        icons.push(self.add.image(p.x + ox, p.y, 'lock').setDepth(8));
        lbls.push(self.add.text(p.x + ox + L[0], p.y + L[1], NUMS[i] + ' ' + tr(q.city), { fontFamily: 'Galmuri11', fontSize: '11px', color: '#c9c9d6', stroke: '#141222', strokeThickness: 3 }).setOrigin(L[2], L[3]).setDepth(31));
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
    if (!LOW) addVig(this, 0.32, true, 55);
    this.light =this.add.rectangle(0, 0, VW, VH, 0xcfe0ff).setOrigin(0).setScrollFactor(0).setDepth(50).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // 화면 밖 목표 안내 화살표
    this.arrow = this.add.image(0, 0, 'arrow').setScrollFactor(0).setDepth(60).setVisible(false);
    this.arrowLbl = this.add.text(0, 0, '', { fontFamily: 'Galmuri11', fontSize: '11px', color: '#ffd34a', stroke: '#141222', strokeThickness: 3 }).setScrollFactor(0).setDepth(60).setOrigin(0.5).setVisible(false);
    // 반짝이는 바다
    this.sparks = [];
    this.time.addEvent({ delay: LOW ? 360 : 90, loop: true, callback: function () { self.twinkle(); } });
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
      self.tweens.killTweensOf(c.icons.concat(c.rings, c.glows));
      c.icons.forEach(function (ic) { ic.setScale(1).setY(c.y); }); c.rings.forEach(function (rg) { rg.setAlpha(0); });
      c.glows.forEach(function (g) { g.destroy(); }); c.glows = [];
      if (st === 'active') {
        c.glows = c.icons.map(function (ic) { return glowAt(self, ic.x, c.y, '255,211,74', 34, 0.75, 7.5); });
        self.tweens.add({ targets: c.glows, alpha: 0.35, duration: 650, yoyo: true, repeat: -1 });
        self.tweens.add({ targets: c.icons, y: c.y - 2, duration: 500, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] });
        self.tweens.add({ targets: c.rings, scale: { from: 0.6, to: 2.6 }, alpha: { from: 0.9, to: 0 }, duration: 1300, repeat: -1 });
      }
    });
    if (focus && S.idx < NQ) this.focusCity(S.idx);
  }
  // 크롬 번역을 켜고 끌 때 지도 위 도시 이름을 다시 쓴다
  relabel() {
    this.cities.forEach(function (c, i) { c.lbls.forEach(function (lb) { lb.setText(NUMS[i] + ' ' + tr(c.q.city)); }); });
    this.curtainLbl.setText(tr('철의 장막'));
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
  // 진영 색 칠하기. anim이면 그 사건이 일어난 도시에서부터 잉크처럼 번진다.
  paintBloc(i, anim) {
    var st = D.blocs[i], self = this; if (!st || this.painted[i]) return Promise.resolve();
    this.painted[i] = true;
    var Ly = blocLayer(this.basePix, this.land, st);
    function bake() { self.worldCv.getContext('2d').drawImage(Ly.c, Ly.x, Ly.y); self.worldTex.refresh(); }
    if (!anim) { bake(); return Promise.resolve(); }
    UI.blocNews(st.news);
    var key = 'bloc' + i; if (this.textures.exists(key)) this.textures.remove(key);
    this.textures.addCanvas(key, Ly.c);
    var imgs = [-MW, 0, MW].map(function (ox) { return self.add.image(Ly.x + ox, Ly.y, key).setOrigin(0).setDepth(1); });
    var q = D.quests[Math.max(0, st.q - 1)], c = P(q.lon, q.lat), g = this.make.graphics({ add: false }), mask = g.createGeometryMask();
    imgs.forEach(function (im) { im.setMask(mask); });
    SFX.wash();
    this.tweens.addCounter({ from: 4, to: 760, duration: 3800, ease: 'Quad.easeIn',
      onUpdate: function (tw) { var r = tw.getValue(); g.clear(); g.fillStyle(0xffffff, 1); [-MW, 0, MW].forEach(function (ox) { g.fillCircle(c.x + ox, c.y, r); }); },
      onComplete: function () { bake(); imgs.forEach(function (im) { im.clearMask(); im.destroy(); }); mask.destroy(); g.destroy(); self.textures.remove(key); } });
    return new Promise(function (res) { self.time.delayedCall(2300, res); });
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
        this.arrowLbl.setVisible(true).setText(tr(c.q.city)).setPosition(Phaser.Math.Clamp(ex - Math.cos(ang) * 16, 30, VW - 30), Phaser.Math.Clamp(ey - Math.sin(ang) * 14, 44, VH - 12));
      } else { this.arrow.setVisible(false); this.arrowLbl.setVisible(false); }
    } else { this.arrow.setVisible(false); this.arrowLbl.setVisible(false); }
    if (!UI.playing && this.frozen && !UI.busy) { var cam = this.cameras.main; cam.stopFollow(); cam.scrollX = (Math.sin(time / 9000) * 0.5 + 0.5) * (MW - VW); cam.scrollY = 60; }
  }
}

/* ---------------- 미니게임 공통 ----------------
   미니게임은 게임 화면을 2배(960x540)로 키워서 그린다. 좌표는 예전처럼 480x270 기준으로 쓰고
   카메라를 2배로 확대하므로, 그림은 2배 촘촘한 캔버스(big)에 그려 반으로 줄여(pic) 붙인다. */
var HD = 2;
function txt(scene, x, y, s, size, col, o) {
  var t = scene.add.text(x, y, tr(s), Object.assign({ fontFamily: 'Galmuri11', fontSize: (size || 11) + 'px', color: col || '#ffffff', stroke: '#141222', strokeThickness: 3, resolution: HD }, o || {}));
  var st = t.setText; t.setText = function (v) { return st.call(this, tr(v)); };   // 러시아어 모드면 바뀌는 글자도 번역
  return t;
}
/* 빛 번짐·화면 가장자리 어둡게: 예전에는 Phaser 효과(postFX)를 썼는데, 효과 하나마다 화면 전체를 한 번 더 그려서
   그래픽 성능이 낮은 노트북에서 크게 느려졌다(비행장 미니게임에 12개). 미리 그린 그림 한 장으로 바꾼다. */
function softTex(scene, key, rgb) {
  if (!scene.textures.exists(key)) {
    var s = 64, c = mk(s, s), x = c.getContext('2d'), g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(' + rgb + ',1)'); g.addColorStop(0.28, 'rgba(' + rgb + ',.5)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    scene.textures.addCanvas(key, c).setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  return key;
}
function glowAt(scene, x, y, rgb, size, alpha, depth) {
  return scene.add.image(x, y, softTex(scene, 'glow_' + rgb.replace(/,/g, '_'), rgb)).setDisplaySize(size, size).setBlendMode(Phaser.BlendModes.ADD).setAlpha(alpha == null ? 0.8 : alpha).setDepth(depth || 0);
}
function addVig(scene, strength, fixed, depth) {
  var key = 'vig' + Math.round(strength * 100);
  if (!scene.textures.exists(key)) {
    var w = 320, h = 180, c = mk(w, h), x = c.getContext('2d'), g = x.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + Math.min(0.85, strength * 1.9).toFixed(2) + ')');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    scene.textures.addCanvas(key, c).setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  var im = scene.add.image(VW / 2, VH / 2, key).setDisplaySize(VW, VH).setDepth(depth || 90);
  if (fixed) im.setScrollFactor(0);
  return im;
}
function hdCam(scene) { var cam = scene.cameras.main; cam.setZoom(HD); cam.centerOn(VW / 2, VH / 2); return cam; }
// w x h(화면 좌표) 크기의 2배 캔버스. 0.5 단위로 그리면 실제 1픽셀이 된다.
function big(w, h, fn) { var c = mk(w * HD, h * HD), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(HD, HD); fn(x, c); return c; }
function addBig(scene, key, w, h, fn) { if (scene.textures.exists(key)) scene.textures.remove(key); scene.textures.addCanvas(key, big(w, h, fn)); return key; }
function pic(scene, x, y, key) { return scene.add.image(x, y, key).setScale(1 / HD); }
function poly(x, col, pts) { x.fillStyle = col; x.beginPath(); for (var i = 0; i < pts.length; i += 2) { if (i) x.lineTo(pts[i], pts[i + 1]); else x.moveTo(pts[i], pts[i + 1]); } x.closePath(); x.fill(); }
function star(x, cx, cy, r, col, rot) {
  var p = []; rot = rot || -Math.PI / 2;
  for (var i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.4 : r, a = rot + i * Math.PI / 5; p.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  poly(x, col, p);
}
function grad(x, x0, y0, x1, y1, stops) { var g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
// 픽셀 사람(실제 18x32 픽셀 = 화면 9x16). o: skin, hair, coat, pants, hat(fedora/cap/scarf/peci/helmet), arm(up/both/hold), back, dress, tie, glasses, long
function personCv(o) {
  o = o || {};
  var c = mk(18, 32), x = c.getContext('2d'), X = 1;
  var sk = o.skin || '#e6b088', skd = shade(sk, 0.8), coat = o.coat || '#3a3f55', coatL = shade(coat, 1.28), coatD = shade(coat, 0.72), pants = o.pants || '#2a2a34', hc = o.hair || '#2a1e16';
  if (o.dress) { R(x, coat, X + 3, 19, 10, 6); R(x, coatD, X + 3, 24, 10, 1); R(x, coatL, X + 3, 19, 2, 5); R(x, sk, X + 5, 25, 2, 4); R(x, sk, X + 9, 25, 2, 4); }
  else { R(x, pants, X + 4, 20, 3, 9); R(x, pants, X + 9, 20, 3, 9); R(x, shade(pants, 1.35), X + 4, 20, 1, 9); R(x, shade(pants, 0.7), X + 7, 21, 2, 8); }
  R(x, '#1a1414', X + 3, 29, 4, 2); R(x, '#1a1414', X + 9, 29, 4, 2);
  R(x, coat, X + 3, 11, 10, 10); R(x, coatL, X + 3, 11, 2, 10); R(x, coatD, X + 11, 11, 2, 10); R(x, coatD, X + 3, 20, 10, 1);
  if (!o.back) {
    R(x, o.shirt || '#f4eedd', X + 7, 11, 2, 3);
    if (o.tie) R(x, o.tie, X + 7, 12, 2, 5);
    R(x, coatD, X + 6, 11, 1, 4); R(x, coatD, X + 9, 11, 1, 4);
    R(x, coatD, X + 8, 16, 1, 1); R(x, coatD, X + 8, 18, 1, 1);
  }
  if (o.arm === 'up') { R(x, coat, X + 13, 4, 2, 8); R(x, sk, X + 13, 2, 2, 2); R(x, coat, X + 1, 12, 2, 8); R(x, sk, X + 1, 20, 2, 2); }
  else if (o.arm === 'both') { R(x, coat, X + 13, 4, 2, 8); R(x, sk, X + 13, 2, 2, 2); R(x, coat, X + 1, 4, 2, 8); R(x, sk, X + 1, 2, 2, 2); }
  else if (o.arm === 'hold') { R(x, coat, X + 1, 12, 2, 5); R(x, coat, X + 13, 12, 2, 5); R(x, sk, X + 2, 16, 3, 2); R(x, sk, X + 11, 16, 3, 2); }
  else { R(x, coat, X + 1, 12, 2, 8); R(x, coatD, X + 1, 19, 2, 1); R(x, sk, X + 1, 20, 2, 2); R(x, coat, X + 13, 12, 2, 8); R(x, coatD, X + 13, 19, 2, 1); R(x, sk, X + 13, 20, 2, 2); }
  R(x, skd, X + 6, 10, 4, 2);
  R(x, sk, X + 4, 3, 8, 8); R(x, sk, X + 5, 2, 6, 1); R(x, skd, X + 4, 10, 8, 1); R(x, sk, X + 3, 6, 1, 2); R(x, sk, X + 12, 6, 1, 2);
  if (o.back) { R(x, hc, X + 4, 1, 8, 9); R(x, shade(hc, 1.35), X + 5, 2, 3, 1); }
  else {
    R(x, hc, X + 4, 1, 8, 3); R(x, hc, X + 4, 4, 1, 2); R(x, hc, X + 11, 4, 1, 2); R(x, shade(hc, 1.4), X + 6, 1, 3, 1);
    if (o.long) { R(x, hc, X + 3, 3, 1, 9); R(x, hc, X + 12, 3, 1, 9); }
    R(x, '#1b1626', X + 6, 6, 1, 2); R(x, '#1b1626', X + 9, 6, 1, 2); R(x, skd, X + 7, 8, 2, 1); R(x, '#9a4a40', X + 7, 9, 2, 1);
    R(x, 'rgba(230,110,110,.5)', X + 5, 8, 1, 1); R(x, 'rgba(230,110,110,.5)', X + 10, 8, 1, 1);
    if (o.glasses) { R(x, '#1b1626', X + 5, 5, 3, 1); R(x, '#1b1626', X + 8, 5, 3, 1); R(x, '#1b1626', X + 5, 7, 3, 1); R(x, '#1b1626', X + 8, 7, 3, 1); }
  }
  var hcol = o.hatc || '#3a3a44';
  if (o.hat === 'fedora') { R(x, hcol, X + 2, 3, 12, 1); R(x, hcol, X + 4, 0, 8, 3); R(x, o.band || '#1a1a1a', X + 4, 2, 8, 1); R(x, shade(hcol, 1.3), X + 5, 0, 3, 1); }
  else if (o.hat === 'cap') { R(x, hcol, X + 4, 0, 8, 3); R(x, shade(hcol, 0.75), X + 10, 3, 5, 1); }
  else if (o.hat === 'scarf') { R(x, hcol, X + 3, 0, 10, 4); R(x, hcol, X + 3, 4, 2, 6); R(x, hcol, X + 11, 4, 2, 6); R(x, shade(hcol, 1.3), X + 5, 1, 4, 1); }
  else if (o.hat === 'peci') { R(x, '#1a1a1a', X + 4, 0, 8, 3); R(x, '#3a3a3a', X + 5, 0, 3, 1); }
  else if (o.hat === 'helmet') { R(x, hcol, X + 3, 0, 10, 4); R(x, shade(hcol, 0.75), X + 2, 3, 12, 1); }
  return outline(c);
}
// 사람을 배경 캔버스(big)에 붙인다. (cx, by) = 발 가운데. s = 크기 배율(아이는 0.75)
function putPerson(x, o, cx, by, s) { s = s || 1; x.drawImage(personCv(o), cx - 4.5 * s, by - 16 * s, 9 * s, 16 * s); }
// 둥실한 구름(2배 캔버스)
function cloudBig(seed, w, h) {
  return big(w, h, function (x) {
    var r = rnd(seed), blobs = [];
    for (var i = 0; i < 7; i++) blobs.push([w * 0.16 + r() * w * 0.68, h * 0.42 + r() * h * 0.25, h * 0.22 + r() * h * 0.22]);
    for (var y = 0; y < h; y += 0.5) for (var xx = 0; xx < w; xx += 0.5) {
      var f = 0; blobs.forEach(function (b) { var dx = (xx - b[0]) / (b[2] * 1.25), dy = (y - b[1]) / b[2]; f += Math.max(0, 1 - (dx * dx + dy * dy)); });
      if (f > 0.5) x.fillStyle = y > h * 0.62 && f < 1.1 ? '#cfd8e6' : (y < h * 0.4 && f > 0.9 ? '#ffffff' : '#eef2f8');
      else if (f > 0.36 && ((xx * 2 + y * 2) | 0) % 2 === 0) x.fillStyle = '#e2e8f2';
      else continue;
      x.fillRect(xx, y, 0.5, 0.5);
    }
  });
}
function endMini(scene, title, sub, result) {
  var bg = scene.add.rectangle(VW / 2, VH / 2, 320, 80, 0x141222, 0.94).setStrokeStyle(3, 0xffd34a).setDepth(100).setScale(0.2);
  var t1 = txt(scene, VW / 2, VH / 2 - 14, title, 22, '#ffd34a').setOrigin(0.5).setDepth(101).setAlpha(0);
  var t2 = txt(scene, VW / 2, VH / 2 + 16, sub, 11, '#f4eedd', { wordWrap: { width: 300 }, align: 'center' }).setOrigin(0.5).setDepth(101).setAlpha(0);
  scene.tweens.add({ targets: bg, scale: 1, duration: 220, ease: 'Back.Out' });
  scene.tweens.add({ targets: [t1, t2], alpha: 1, delay: 160, duration: 200 });
  SFX.fanfare();
  scene.time.delayedCall(2400, function () { $('miniTip').classList.add('hidden'); scene.scene.stop(); UI.miniDone(result); });
}
function showTip(html) { $('miniTip').innerHTML = html; $('miniTip').classList.remove('hidden'); clearTimeout(UI._tipT); UI._tipT = setTimeout(function () { $('miniTip').classList.add('hidden'); }, 6500); }
function ctrl(scene) {
  var k = scene.input.keyboard.addKeys('LEFT,RIGHT,A,D,SPACE', false);
  var st = { k: k, px: null, down: 0, sx: 0 };
  scene.input.on('pointerdown', function (p) { st.down = scene.time.now; st.sx = p.worldX; st.px = p.worldX; });
  scene.input.on('pointermove', function (p) { if (p.isDown) st.px = p.worldX; });
  scene.input.on('pointerup', function (p) { if (scene.time.now - st.down < 220 && Math.abs(p.worldX - st.sx) < 8) st.tap = true; st.px = null; });
  return st;
}
function steerX(st, obj, speed, dt, minX, maxX) {
  var v = 0;
  if (st.k.LEFT.isDown || st.k.A.isDown) v = -1; else if (st.k.RIGHT.isDown || st.k.D.isDown) v = 1;
  if (v) obj.x += v * speed * dt;
  else if (st.px !== null) { var d = st.px - obj.x; obj.x += Phaser.Math.Clamp(d, -speed * dt, speed * dt); v = Math.sign(d); }
  obj.x = Phaser.Math.Clamp(obj.x, minX, maxX); return v;
}
function hudBar(scene, x, y, w) {
  scene.add.rectangle(x - 1, y - 1, w + 2, 7, 0x141222).setOrigin(0).setDepth(49);
  return scene.add.rectangle(x, y, w, 5, 0xffd34a).setOrigin(0).setDepth(50);
}
function dotTex(scene, key) { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, (function () { var c = mk(2, 2); R(c.getContext('2d'), '#fff', 0, 0, 2, 2); return c; })()); return key; }

/* ---------------- 미니게임 ① 베를린 보급품 수송 ---------------- */
class Airlift extends Phaser.Scene {
  constructor() { super('airlift'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    hdCam(this);
    this.goal = 8; this.limit = 90; this.t = 0; this.landed = 0; this.drops = 0; this.over = false; this.cool = 0;
    var rr = rnd(1948);
    addBig(this, 'alBg', VW, VH, function (x) {
      // 저녁 하늘
      x.fillStyle = grad(x, 0, 0, 0, 236, [[0, '#24386e'], [0.45, '#4f6c9e'], [0.75, '#a89a98'], [1, '#e9b986']]); x.fillRect(0, 0, VW, 240);
      for (var s = 0; s < 40; s++) R(x, 'rgba(255,255,255,' + (0.3 + rr() * 0.5).toFixed(2) + ')', (rr() * VW * 2 | 0) / 2, (rr() * 60 * 2 | 0) / 2, 0.5, 0.5);
      // 먼 도시: 전쟁으로 부서진 건물이 섞인 일반적인 도시 실루엣
      function skyline(col, win, base, hmin, hmax, broken) {
        var xx = 0;
        while (xx < VW) {
          var w = 12 + (rr() * 22 | 0), h = hmin + (rr() * (hmax - hmin) | 0);
          R(x, col, xx, base - h, w, h + 6);
          if (broken && rr() < 0.4) { for (var b = 0; b < w; b += 2) R(x, col, xx + b, base - h - (rr() * 6 | 0), 2, 6); for (var b2 = 0; b2 < 3; b2++) R(x, 'rgba(0,0,0,.25)', xx + 2 + rr() * (w - 6), base - h + 3 + rr() * h * 0.5, 3, 4); }
          else if (rr() < 0.3) { R(x, col, xx + w / 2 - 1, base - h - 10, 2, 10); poly(x, col, [xx + w / 2 - 3, base - h - 6, xx + w / 2, base - h - 16, xx + w / 2 + 3, base - h - 6]); }
          if (win) for (var wy = base - h + 4; wy < base - 3; wy += 5) for (var wx = xx + 2; wx < xx + w - 3; wx += 4) if (rr() < 0.32) R(x, rr() < 0.5 ? '#ffd98a' : '#f0b860', wx, wy, 1.5, 2);
          xx += w + 1;
        }
      }
      skyline('#7a84a0', false, 222, 12, 40, true); skyline('#4a5470', true, 230, 8, 30, true);
      // 공항 땅
      x.fillStyle = grad(x, 0, 228, 0, VH, [[0, '#5f7a44'], [1, '#3e5530']]); x.fillRect(0, 228, VW, VH - 228);
      for (var g = 0; g < 300; g++) R(x, rr() < 0.5 ? '#6f8a50' : '#4a6236', (rr() * VW * 2 | 0) / 2, 230 + (rr() * 40 * 2 | 0) / 2, 1, 0.5);
      // 울타리
      for (var fx = 0; fx < VW; fx += 6) R(x, '#8a8070', fx, 228, 0.5, 6); R(x, '#8a8070', 0, 229.5, VW, 0.5); R(x, '#8a8070', 0, 232, VW, 0.5);
      // 격납고 두 동(둥근 지붕)
      [[196, 226, 46], [248, 226, 40]].forEach(function (hg) {
        var cx = hg[0] + hg[2] / 2, hh = 18;
        for (var i = 0; i < hg[2]; i += 0.5) { var t = (i / hg[2]) * 2 - 1, top = hg[1] - hh * Math.sqrt(Math.max(0, 1 - t * t)); R(x, ((i * 2) | 0) % 4 < 2 ? '#8e96a4' : '#7c8494', hg[0] + i, top, 0.5, hg[1] - top); }
        R(x, '#3a3a44', cx - 10, hg[1] - 10, 20, 10); R(x, '#2a2a33', cx - 10, hg[1] - 10, 20, 1); for (var d = cx - 10; d < cx + 10; d += 4) R(x, '#4a4a55', d, hg[1] - 9, 0.5, 9);
      });
      // 관제탑
      R(x, '#c8c0b0', 446, 196, 18, 32); R(x, '#a8a090', 460, 196, 4, 32); R(x, '#5a5a66', 443, 188, 24, 8); R(x, '#9ad0e8', 445, 190, 20, 4); R(x, '#d23c3c', 454, 182, 2, 6); R(x, '#ff6060', 453.5, 181, 3, 1.5);
      for (var tw = 200; tw < 226; tw += 6) { R(x, '#ffd98a', 449, tw, 3, 2.5); R(x, '#ffd98a', 456, tw, 3, 2.5); }
      // 활주로
      R(x, '#55565c', RW0 - 2, 238, RW1 - RW0 + 4, 12); R(x, '#46474c', RW0 - 2, 249, RW1 - RW0 + 4, 1.5); R(x, '#6a6b72', RW0 - 2, 238, RW1 - RW0 + 4, 0.5);
      for (var dsh = RW0 + 14; dsh < RW1 - 14; dsh += 12) R(x, '#e8e4d0', dsh, 243.5, 6, 1);
      for (var th = 0; th < 5; th++) { R(x, '#e8e4d0', RW0 + 2, 239.5 + th * 2, 6, 1); R(x, '#e8e4d0', RW1 - 8, 239.5 + th * 2, 6, 1); }
      // 하역 중인 트럭과 일꾼
      R(x, '#4a5a3a', 300, 228, 22, 8); R(x, '#3a4a2e', 316, 224, 7, 6); R(x, '#9ad0e8', 318, 225, 4, 2); R(x, '#1a1a1a', 302, 235, 4, 3); R(x, '#1a1a1a', 316, 235, 4, 3);
      for (var cr = 0; cr < 3; cr++) { R(x, '#b07a3a', 303 + cr * 4.5, 224, 4, 4); R(x, '#7a5020', 303 + cr * 4.5, 225.5, 4, 0.5); }
      putPerson(x, { coat: '#d8782a', pants: '#3a3a44', hat: 'cap', hatc: '#2a3a5a', arm: 'hold' }, 330, 237);
      putPerson(x, { coat: '#d8782a', pants: '#3a3a44', hat: 'cap', hatc: '#2a3a5a' }, 340, 237);
      // 기다리는 시민들(무너진 벽돌 더미 위, 손을 흔드는 사람·아이)
      poly(x, '#7a6a5a', [8, 240, 30, 222, 70, 218, 112, 224, 150, 240]); poly(x, '#8a7a68', [20, 236, 40, 224, 72, 221, 100, 226, 128, 238]);
      for (var rb = 0; rb < 60; rb++) R(x, rr() < 0.5 ? '#9a6a4a' : '#6a5a4a', 14 + rr() * 130, 222 + rr() * 16, 1.5, 1);
      var people = [
        { o: { coat: '#4a4f62', hat: 'fedora', hatc: '#3a3a3a', arm: 'up' }, x: 30, y: 230 },
        { o: { coat: '#6a3a3a', dress: 1, hat: 'scarf', hatc: '#b8a070', long: 1 }, x: 42, y: 226 },
        { o: { coat: '#3a5a4a', arm: 'both', hair: '#c9a25a' }, x: 54, y: 222, s: 0.75 },
        { o: { coat: '#5a4632', hat: 'cap', hatc: '#4a4a52', arm: 'up' }, x: 66, y: 220 },
        { o: { coat: '#8a5a3a', dress: 1, long: 1, hair: '#7a4a2a', arm: 'up' }, x: 80, y: 221 },
        { o: { coat: '#2a4a6a', arm: 'both', hair: '#3a2a1a' }, x: 92, y: 222, s: 0.75 },
        { o: { coat: '#4a4a4a', hat: 'fedora', hatc: '#5a4a3a' }, x: 104, y: 225 },
        { o: { coat: '#6a5a4a', dress: 1, hat: 'scarf', hatc: '#8a3a3a', arm: 'up' }, x: 118, y: 230 }
      ];
      people.forEach(function (p) { putPerson(x, p.o, p.x, p.y, p.s); });
    });
    pic(this, 0, 0, 'alBg').setOrigin(0);
    glowAt(this, 408, 78, '255,224,160', 70, 0.55, 0); this.add.circle(408, 78, 15, 0xfff1c0).setAlpha(0.9);
    txt(this, (RW0 + RW1) / 2, 256, '서베를린 비행장 활주로', 11, '#ffd34a').setOrigin(0.5);
    txt(this, 78, 256, '기다리는 시민들', 10, '#f4eedd').setOrigin(0.5);
    txt(this, 455, 256, '관제탑', 10, '#f4eedd').setOrigin(0.5);
    txt(this, VW / 2, 10, '1948 베를린 봉쇄 · 하늘길 보급', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(50);
    for (var l = 0; l < 10; l++) { var lx = RW0 + 4 + l * (RW1 - RW0 - 8) / 9, lt = this.add.rectangle(lx, 237.5, 2, 2, 0xff5050), lg = glowAt(this, lx, 237.5, '255,64,64', 12, 0.9, 1); this.tweens.add({ targets: [lt, lg], alpha: 0.2, duration: 400, yoyo: true, repeat: -1, delay: l * 120, ease: 'Stepped' }); }
    // 수송기(옆모습, 프로펠러 넷)
    addBig(this, 'plane2', 60, 22, function (x) {
      x.fillStyle = grad(x, 0, 6, 0, 15, [[0, '#f2f4f8'], [0.5, '#c4c9d4'], [1, '#8e95a3']]);
      poly(x, x.fillStyle, [6, 8, 46, 7, 54, 9, 57, 11.5, 54, 14, 46, 15, 8, 14.5, 3, 12]);
      poly(x, '#b8bec9', [2, 3, 7, 3, 12, 8.5, 5, 9]); R(x, '#9aa0ac', 1, 10.5, 12, 2);
      R(x, '#1b2a44', 50, 9, 4, 1.5); R(x, '#4a6a9a', 50.5, 9.5, 3, 0.5);
      for (var w = 14; w < 46; w += 3.5) R(x, '#2a3a5a', w, 9.5, 1.5, 1.5);
      R(x, '#7a808c', 20, 12.5, 24, 1); poly(x, '#9aa0ac', [20, 11.5, 40, 11.5, 36, 18, 24, 18]);
      [[24, 17], [33, 17]].forEach(function (e) { R(x, '#6a707c', e[0], e[1] - 1, 6, 3); R(x, '#4a505c', e[0] + 5.5, e[1] - 1, 1, 3); });
      x.fillStyle = '#2a4a9a'; x.beginPath(); x.arc(30, 10.5, 2.2, 0, Math.PI * 2); x.fill(); star(x, 30, 10.5, 1.8, '#ffffff');
      R(x, '#3a3a44', 18, 15, 1, 3); R(x, '#1a1a1a', 17.5, 18, 2, 2);
    });
    this.plane = pic(this, 80, 50, 'plane2').setDepth(20);
    this.props = [this.add.rectangle(0, 0, 0.5, 6, 0x222222).setDepth(21), this.add.rectangle(0, 0, 0.5, 6, 0x222222).setDepth(21)];
    this.tweens.add({ targets: this.plane, y: 54, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    addBig(this, 'crate2', 8, 8, function (x) { R(x, '#b07a3a', 0.5, 0.5, 7, 7); R(x, '#d8a060', 0.5, 0.5, 7, 1); R(x, '#7a5020', 0.5, 3.5, 7, 0.5); R(x, '#7a5020', 3.5, 0.5, 0.5, 7); R(x, '#5a3810', 0.5, 7, 7, 0.5); });
    addBig(this, 'chute2', 18, 12, function (x) {
      x.fillStyle = '#f4eedd'; x.beginPath(); x.arc(9, 6, 8, Math.PI, 0); x.fill();
      x.fillStyle = '#d23c3c'; x.beginPath(); x.moveTo(9, 6); x.arc(9, 6, 8, Math.PI * 1.35, Math.PI * 1.65); x.fill();
      R(x, '#c8bca0', 2, 6, 0.5, 6); R(x, '#c8bca0', 15.5, 6, 0.5, 6); R(x, '#c8bca0', 8.75, 6, 0.5, 6);
    });
    // 구름 넷(예전 둘 + 새로 둘): 높이와 속도가 서로 달라 길을 막는다
    this.clouds = [];
    var CL = [[380, 104, 13, 1], [60, 140, -10, 1], [230, 122, 16, 0.9], [150, 168, -12, 1.05]];
    CL.forEach(function (c, i) {
      var key = 'alCloud' + i; if (self.textures.exists(key)) self.textures.remove(key); self.textures.addCanvas(key, cloudBig(31 + i * 17, 72, 32));
      var o = pic(self, c[0], c[1], key).setDepth(15).setAlpha(0.96).setScale(c[3] / HD);
      self.clouds.push({ o: o, v: c[2], w: 30 * c[3], h: 9 * c[3] });
    });
    this.aim = this.add.triangle(0, 236, 0, 0, 10, 0, 5, -7, 0x5dff8a).setDepth(19).setAlpha(0.95);
    this.aimLine = this.add.rectangle(0, 238, 14, 2, 0x5dff8a).setDepth(19);
    this.crates = [];
    this.hud = txt(this, 10, 8, '', 13, '#ffd34a').setDepth(50);
    this.bar = hudBar(this, 10, 30, 140);
    this.wind = txt(this, VW - 10, 8, '', 11, '#f4eedd').setOrigin(1, 0).setDepth(50);
    this.st = ctrl(this);
    showTip(TT('← → 수송기 이동 · <b>Space</b>/화면 톡 = 떨어뜨리기 · <b>구름 4개</b>를 피해 <b>초록 표시</b>가 활주로 안일 때!', '화면을 <b>좌우로 끌어</b> 수송기 이동 · 화면 <b>톡</b> = 떨어뜨리기 · <b>구름</b>을 피해 <b>초록 표시</b>가 활주로 안일 때!'));
    if (!LOW) addVig(this, 0.25);
  }
  windAt(t) { return Math.sin(t * 0.16) * 7; }
  predict() {
    var x = this.plane.x - 4, y = this.plane.y + 8, vy = 0, t = 0, w = this.windAt(this.t), h = 1 / 30;
    while (y < 236 && t < 12) { t += h; vy = Math.min(t > 0.35 ? 30 : 90, vy + 120 * h); y += vy * h; x += w * h * (t > 0.35 ? 1 : 0.3); }
    return x;
  }
  drop() {
    if (this.cool > 0 || this.crates.length >= 3 || this.over) return;
    this.cool = 0.45; this.drops++; SFX.drop();
    var c = pic(this, this.plane.x - 4, this.plane.y + 8, 'crate2').setDepth(18);
    var ch = pic(this, c.x, c.y - 8, 'chute2').setDepth(18).setVisible(false);
    this.crates.push({ c: c, ch: ch, vy: 0, t: 0 });
  }
  puff(x, y, col) { var e = this.add.particles(x, y, dotTex(this, 'dotAl'), { speed: { min: 10, max: 40 }, lifespan: 500, quantity: 8, tint: col, scale: 0.5, alpha: { start: 1, end: 0 }, emitting: false }).setDepth(40); e.explode(12); this.time.delayedCall(600, function () { e.destroy(); }); }
  float(x, y, s, col) { var t = txt(this, x, y, s, 11, col).setOrigin(0.5).setDepth(45); this.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 900, onComplete: function () { t.destroy(); } }); }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, self = this; this.t += dt; this.cool -= dt;
    var wind = this.windAt(this.t);
    this.wind.setText('바람 ' + (wind > 1.5 ? '→' : wind < -1.5 ? '←' : '·') + ' ' + Math.abs(wind).toFixed(0));
    steerX(this.st, this.plane, 130, dt, 30, VW - 30);
    var on = (time / 35 | 0) % 2 === 0;
    this.props[0].setPosition(this.plane.x - 3.5, this.plane.y + 6).setVisible(on); this.props[1].setPosition(this.plane.x + 5.5, this.plane.y + 6).setVisible(!on);
    if (Phaser.Input.Keyboard.JustDown(this.st.k.SPACE) || this.st.tap) { this.st.tap = false; this.drop(); }
    var lx = this.predict(), okx = lx > RW0 && lx < RW1, col = okx ? 0x5dff8a : 0xff8a6a;
    this.aim.setPosition(lx - 5, 236).setFillStyle(col); this.aimLine.setPosition(lx, 239).setFillStyle(col);
    this.clouds.forEach(function (c) { c.o.x += c.v * dt; if (c.o.x > VW + 50) c.o.x = -50; if (c.o.x < -50) c.o.x = VW + 50; });
    this.crates = this.crates.filter(function (k) {
      k.t += dt; k.vy = Math.min(k.t > 0.35 ? 30 : 90, k.vy + 120 * dt);
      if (k.t > 0.35) k.ch.setVisible(true);
      k.c.y += k.vy * dt; k.c.x += wind * dt * (k.t > 0.35 ? 1 : 0.3);
      k.ch.setPosition(k.c.x, k.c.y - 8);
      var hit = self.clouds.some(function (c) { return Math.abs(c.o.x - k.c.x) < c.w && Math.abs(c.o.y - k.c.y) < c.h; });
      if (hit) { self.puff(k.c.x, k.c.y, 0xffffff); self.float(k.c.x, k.c.y - 6, '구름 속으로 사라짐', '#dfe6f0'); k.c.destroy(); k.ch.destroy(); return false; }
      if (k.c.y >= 236) {
        if (k.c.x > RW0 && k.c.x < RW1) { self.landed++; SFX.land(); self.puff(k.c.x, 236, 0xffd34a); self.float(k.c.x, 226, '+1', '#ffd34a'); var st = pic(self, k.c.x, 236, 'crate2').setDepth(17); self.tweens.add({ targets: st, alpha: 0, delay: 600, duration: 400, onComplete: function () { st.destroy(); } }); }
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
var TG = { L: 8, R: 318, PX: 326, PY: 38, PW: 146, PH: 200 };   // 낱말이 떨어지는 곳(L~R), 오른쪽 전보 용지
class Telegram extends Phaser.Scene {
  constructor() { super('telegram'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    hdCam(this);
    this.goal = 6; this.limit = 60; this.t = 0; this.got = []; this.bad = 0; this.over = false; this.spawn = 0.4; this.slips = [];
    var rr = rnd(1962);
    addBig(this, 'tgBg', VW, VH, function (x) {
      // 나무 벽
      for (var px = 0; px < VW; px += 12) { R(x, (px / 12) % 2 ? '#4a3226' : '#553a2b', px, 0, 12, 224); R(x, '#2e1e16', px, 0, 0.5, 224); for (var k = 0; k < 8; k++) R(x, '#3e2a20', px + 2 + rr() * 8, rr() * 220, 2.5, 0.5); }
      R(x, '#3a271c', 0, 0, VW, 6);
      // 창문: 밤바다와 바다를 막은 배들
      var WX = 168, WY = 22, WW = 146, WH = 92;
      R(x, '#2a1a12', WX - 6, WY - 6, WW + 12, WH + 12); R(x, '#6a4a32', WX - 6, WY + WH + 2, WW + 12, 4);
      x.fillStyle = grad(x, 0, WY, 0, WY + WH, [[0, '#0e1a36'], [0.55, '#1d3260'], [0.56, '#16294a'], [1, '#0e1c34']]); x.fillRect(WX, WY, WW, WH);
      for (var s = 0; s < 30; s++) R(x, 'rgba(255,255,255,.75)', WX + rr() * WW, WY + rr() * 40, 0.5, 0.5);
      x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(WX + 118, WY + 18, 7, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0e1a36'; x.beginPath(); x.arc(WX + 121, WY + 16, 6, 0, Math.PI * 2); x.fill();
      for (var wv = 0; wv < 46; wv++) R(x, rr() < 0.5 ? '#3a6a9a' : '#2a5080', WX + rr() * (WW - 4), WY + 54 + rr() * 36, 3 + rr() * 3, 0.5);
      x.fillStyle = 'rgba(255,246,216,.22)'; poly(x, x.fillStyle, [WX + 112, WY + 54, WX + 126, WY + 54, WX + 140, WY + WH, WX + 98, WY + WH]);
      // 수평선의 군함 실루엣(가상의 일반 군함) + 탐조등
      [[WX + 14, 1], [WX + 58, 1.3], [WX + 104, 0.9]].forEach(function (sh) {
        var bx = sh[0], s2 = sh[1], by = WY + 53;
        poly(x, '#0a1020', [bx, by, bx + 30 * s2, by, bx + 27 * s2, by + 3 * s2, bx + 3 * s2, by + 3 * s2]);
        R(x, '#0a1020', bx + 10 * s2, by - 4 * s2, 9 * s2, 4 * s2); R(x, '#0a1020', bx + 13 * s2, by - 8 * s2, 2 * s2, 4 * s2); R(x, '#0a1020', bx + 6 * s2, by - 2 * s2, 18 * s2, 2 * s2);
        R(x, '#ffd98a', bx + 12 * s2, by - 3 * s2, 1, 0.5);
        x.fillStyle = 'rgba(255,240,190,.12)'; poly(x, x.fillStyle, [bx + 14 * s2, by - 7 * s2, bx + 14 * s2 - 40, WY + 2, bx + 14 * s2 - 28, WY + 2]);
      });
      R(x, '#2a1a12', WX + WW / 2 - 1, WY, 2, WH); R(x, '#2a1a12', WX, WY + 44, WW, 2);
      // 벽 지도(카리브해)
      R(x, '#e9dbb6', 26, 26, 118, 76); R(x, '#a8cfe0', 30, 30, 110, 68);
      poly(x, '#8cbc5a', [30, 30, 76, 30, 74, 40, 64, 44, 60, 52, 56, 46, 48, 42, 30, 44]);    // 미국 남부
      poly(x, '#8cbc5a', [62, 44, 66, 44, 68, 56, 64, 56]);                                       // 플로리다
      poly(x, '#d23c3c', [60, 64, 72, 62, 86, 64, 98, 70, 84, 69, 70, 68]);                       // 쿠바
      poly(x, '#8cbc5a', [102, 72, 116, 71, 120, 75, 104, 76]); poly(x, '#8cbc5a', [30, 78, 46, 84, 52, 98, 30, 98]);
      R(x, '#1b1626', 30, 30, 110, 0.5); R(x, '#c8b88e', 26, 100, 118, 2);
      // 책상과 전신기
      x.fillStyle = grad(x, 0, 224, 0, VH, [[0, '#94683f'], [0.1, '#7a5434'], [1, '#5a3c22']]); x.fillRect(0, 224, VW, VH - 224); R(x, '#a87a4a', 0, 224, VW, 1);
      R(x, '#2a2a30', 14, 214, 40, 10); R(x, '#3a3a44', 14, 214, 40, 1.5); R(x, '#b08a3a', 20, 208, 8, 6); R(x, '#d8b860', 20, 208, 8, 1); R(x, '#1b1626', 34, 210, 16, 2); R(x, '#d8b860', 48, 206, 3, 4);
      R(x, '#c8c0a8', 60, 216, 16, 8); for (var ln = 0; ln < 4; ln++) R(x, '#8a8070', 62, 218 + ln * 1.5, 12, 0.5);
    });
    pic(this, 0, 0, 'tgBg').setOrigin(0);
    txt(this, 241, 118, '창밖: 바다를 막은 배들', 10, '#f4eedd').setOrigin(0.5, 0).setDepth(5);
    txt(this, 85, 104, '카리브해 지도 · 빨간 곳이 쿠바', 10, '#f4eedd').setOrigin(0.5, 0).setDepth(5);
    if (!this.textures.exists('lampglow')) this.textures.addCanvas('lampglow', (function () { var c = mk(256, 256), q = c.getContext('2d'), g = q.createRadialGradient(128, 128, 6, 128, 128, 128); g.addColorStop(0, 'rgba(255,214,140,.5)'); g.addColorStop(0.45, 'rgba(255,200,120,.16)'); g.addColorStop(1, 'rgba(255,200,120,0)'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); return c; })());
    var lamp = this.add.image(40, 200, 'lampglow').setScale(1.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8);
    this.tweens.add({ targets: lamp, alpha: 0.55, duration: 90, yoyo: true, repeat: -1, repeatDelay: 2300, ease: 'Stepped' });
    addBig(this, 'tbox2', 64, 18, function (x) {
      R(x, '#7a5a2a', 1, 4, 62, 13); R(x, '#b08a3a', 1.5, 4.5, 61, 11); R(x, '#e0c070', 1.5, 4.5, 61, 1.5); R(x, '#3a2a10', 6, 6, 52, 3); R(x, '#5a3a10', 1, 16, 62, 1);
      R(x, '#f6ecd2', 22, 10, 20, 5); R(x, '#d23c3c', 22, 10, 20, 1);
    });
    this.box = pic(this, (TG.L + TG.R) / 2, 216, 'tbox2').setDepth(30);
    this.blbl = txt(this, 0, 0, '전보함', 10, '#ffd34a').setOrigin(0.5, 0).setDepth(31);
    // 오른쪽 전보 용지(글자는 용지 안에서 줄을 바꿈)
    this.add.rectangle(TG.PX + 3, TG.PY + 3, TG.PW, TG.PH, 0x000000, 0.35).setOrigin(0).setDepth(39);
    this.add.rectangle(TG.PX, TG.PY, TG.PW, TG.PH, 0xf6ecd2).setOrigin(0).setStrokeStyle(2, 0x1b1626).setDepth(40);
    this.add.rectangle(TG.PX, TG.PY, TG.PW, 22, 0xd23c3c).setOrigin(0).setDepth(40);
    txt(this, TG.PX + TG.PW / 2, TG.PY + 5, '본부행 전보 · 1962', 11, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(41);
    for (var li = 0; li < 8; li++) this.add.rectangle(TG.PX + 6, TG.PY + 44 + li * 16, TG.PW - 12, 0.5, 0xc8b88e).setOrigin(0).setDepth(40);
    this.plist = txt(this, TG.PX + 8, TG.PY + 30, '', 11, '#1b1626', { strokeThickness: 0, lineSpacing: 3, wordWrap: { width: TG.PW - 16, useAdvancedWrap: true }, fixedWidth: TG.PW - 16 }).setDepth(41);
    this.pstamp = txt(this, TG.PX + TG.PW / 2, TG.PY + TG.PH - 30, '전보 완성', 16, '#d23c3c', { strokeThickness: 0 }).setOrigin(0.5).setDepth(42).setAngle(-8).setAlpha(0);
    this.add.rectangle(4, 4, 160, 34, 0x1b1626, 0.82).setOrigin(0).setStrokeStyle(1, 0xffd34a, 0.6).setDepth(49);
    this.hud = txt(this, 10, 8, '', 13, '#ffd34a').setDepth(50);
    this.bar = hudBar(this, 10, 30, 140);
    this.warn = txt(this, (TG.L + TG.R) / 2, 140, '', 12, '#ff9a8a', { wordWrap: { width: 290 }, align: 'center' }).setOrigin(0.5).setDepth(60);
    txt(this, 96, 236, '결과는 바뀌지 않아요.\n외교관은 확인된 사실만 본부에 알립니다.', 10, '#f4eedd', { lineSpacing: 2 }).setDepth(50);
    this.st = ctrl(this);
    showTip(TT('← → 또는 마우스로 전보함을 움직여 <b>사실인 낱말</b>만 받으세요 · 6개를 모으면 전보 완성!', '화면을 <b>좌우로 끌어</b> 전보함을 움직여 <b>사실인 낱말</b>만 받으세요 · 6개를 모으면 전보 완성!'));
    if (!LOW) addVig(this, 0.35);
  }
  newSlip() {
    var good = D.telegram.good.filter(function (w) { return this.got.indexOf(w) < 0; }, this), isGood = Math.random() < 0.6 && good.length, w = isGood ? good[(Math.random() * good.length) | 0] : D.telegram.bad[(Math.random() * D.telegram.bad.length) | 0];
    var t = txt(this, 0, 1, w, 11, '#1b1626', { strokeThickness: 0 }).setOrigin(0.5);
    var wdt = Math.ceil(t.width) + 14, bg = this.add.rectangle(0, 0, wdt, 20, 0xf6ecd2).setStrokeStyle(1.5, 0x1b1626), stripe = this.add.rectangle(0, -8.5, wdt - 2, 2, 0xd23c3c);
    var lo = TG.L + wdt / 2 + 2, hi = TG.R - wdt / 2 - 2, c = this.add.container(Phaser.Math.Between(lo, Math.max(lo, hi)), -12, [bg, stripe, t]).setDepth(20);
    this.slips.push({ c: c, w: w, good: !!isGood, vy: 30 + Math.random() * 14 + this.t * 0.35, wdt: wdt, lo: lo, hi: Math.max(lo, hi) });
  }
  update(time, dtm) {
    if (this.over) return;
    var dt = dtm / 1000, self = this; this.t += dt; this.spawn -= dt;
    if (this.spawn <= 0) { this.spawn = 1.05 - Math.min(0.35, this.t * 0.006); this.newSlip(); }
    steerX(this.st, this.box, 170, dt, TG.L + 32, TG.R - 32);
    this.blbl.setPosition(this.box.x, this.box.y + 6);
    this.slips = this.slips.filter(function (s) {
      s.c.y += s.vy * dt; s.c.x = Phaser.Math.Clamp(s.c.x + Math.sin(time / 300 + s.wdt) * 0.15, s.lo, s.hi);
      if (s.c.y > 202 && s.c.y < 222 && Math.abs(s.c.x - self.box.x) < 30 + s.wdt / 2 - 8) {
        if (s.good) {
          if (self.got.indexOf(s.w) < 0) self.got.push(s.w); SFX.ok();
          var e = self.add.particles(s.c.x, 210, dotTex(self, 'dotTg'), { speed: { min: 20, max: 50 }, lifespan: 450, tint: 0xffd34a, scale: 0.5, quantity: 10, emitting: false }).setDepth(45); e.explode(14); self.time.delayedCall(500, function () { e.destroy(); });
          self.tweens.add({ targets: s.c, x: TG.PX + TG.PW / 2, y: TG.PY + 30 + self.got.length * 16, scale: 0.3, alpha: 0, duration: 380, onComplete: function () { s.c.destroy(); } });
        } else {
          self.bad++; SFX.bad(); self.cameras.main.shake(140, 0.004); self.cameras.main.flash(120, 210, 60, 60);
          self.warn.setText('확인되지 않은 정보!\n"' + s.w + '"').setAlpha(1); self.tweens.add({ targets: self.warn, alpha: 0, delay: 900, duration: 300 });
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
      if (this.got.length >= this.goal) { this.pstamp.setAlpha(1).setScale(2); this.tweens.add({ targets: this.pstamp, scale: 1, duration: 260, ease: 'Back.Out' }); SFX.stamp(); }
      endMini(this, this.got.length >= this.goal ? '전보 완성!' : '시간 끝!', '사실 ' + this.got.length + '개 · 잘못 받은 정보 ' + this.bad + '개', S.mini.telegram);
    }
  }
}

/* ---------------- 미니게임 ③ 베이징 사진 기자(1949) ---------------- */
// 성루·사람·광장은 특정 인물을 그리지 않은 일반적인 픽셀 그림이다.
// 한 장 찍을 때마다 '인화'하면서 같은 순간의 실제 기록 사진(교과서 218쪽과 같은 사진 포함)으로 바뀌어 보인다.
var PK_SHOTS = [
  { t: '마이크 앞에서 선포하는 사람', x: 245, y: 101, r: 12, img: 'img/scenes/beijing.jpg', tb: 1,
    cap: '톈안먼 성루에서 원고를 읽으며 중화 인민 공화국의 수립을 선포하는 마오쩌둥(1949년 10월 1일)', credit: '퍼블릭 도메인' },
  { t: '처음 오르는 새 국기', x: 440, y: 46, r: 20, img: 'img/scenes/pk_flag.jpg', flag: 1,
    cap: '같은 날 톈안먼 광장에 처음으로 오른 중화 인민 공화국 국기', credit: '1949년 10월 1일 촬영 · 퍼블릭 도메인' },
  { t: '광장에 모인 사람들', x: 196, y: 240, r: 34, img: 'img/scenes/pk_crowd.jpg',
    cap: '같은 날 깃발과 현수막을 들고 톈안먼 광장을 가득 메운 사람들', credit: '1949년 10월 1일 촬영 · 퍼블릭 도메인' }
];
class Photo extends Phaser.Scene {
  constructor() { super('photo'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    hdCam(this);
    this.limit = 90; this.t = 0; this.over = false; this.k = 0; this.focus = 0; this.miss = 0; this.shots = []; this.wait = false; this.flagUp = false;
    var rr = rnd(1001);
    addBig(this, 'pkBg2', VW, VH, function (x) {
      x.fillStyle = grad(x, 0, 0, 0, 120, [[0, '#7f98b8'], [1, '#cdd6de']]); x.fillRect(0, 0, VW, 120);
      for (var cl = 0; cl < 6; cl++) { var cx = rr() * VW, cy = 6 + rr() * 26, w = 30 + rr() * 40; R(x, 'rgba(240,244,248,.8)', cx, cy, w, 2); R(x, 'rgba(220,228,236,.8)', cx + 6, cy + 2, w - 12, 1.5); }
      // 양옆 낮은 담
      R(x, '#8c8474', 0, 118, VW, 94); for (var sw = 120; sw < 212; sw += 6) R(x, '#968e7e', 0, sw, VW, 0.5); R(x, '#6a6458', 0, 200, VW, 12);
      // 성벽
      x.fillStyle = grad(x, 0, 118, 0, 212, [[0, '#b23a32'], [1, '#8e2a24']]); x.fillRect(24, 118, 432, 94);
      for (var by = 121; by < 210; by += 6) R(x, 'rgba(0,0,0,.08)', 24, by, 432, 0.5);
      R(x, '#7a221e', 24, 204, 432, 8);
      // 아치형 문 다섯
      [[96, 18], [168, 22], [240, 30], [312, 22], [384, 18]].forEach(function (d) {
        var cx = d[0], w = d[1], top = 166;
        R(x, '#24120e', cx - w / 2, top, w, 46); x.fillStyle = '#24120e'; x.beginPath(); x.arc(cx, top, w / 2, Math.PI, 0); x.fill();
        R(x, '#4a2a1a', cx - w / 2, top, 1, 46); R(x, '#d8b860', cx - w / 2 - 1, top - w / 2 - 1.5, w + 2, 0.5);
      });
      // 바깥 나무
      [8, 18, 462, 472].forEach(function (tx) { x.fillStyle = '#2e4a30'; x.beginPath(); x.arc(tx, 104, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = '#3a5a3a'; x.beginPath(); x.arc(tx - 2, 100, 6, 0, Math.PI * 2); x.fill(); R(x, '#4a3a2a', tx - 0.5, 110, 1.5, 12); });
      // 흰 대리석 난간
      R(x, '#ece4d4', 18, 109, 444, 10); for (var px = 18; px < 462; px += 6) { R(x, '#c8bca8', px, 109, 1, 10); R(x, '#fffaf0', px + 1, 109, 0.5, 10); } R(x, '#a89c88', 18, 118, 444, 1); R(x, '#fffaf0', 18, 109, 444, 0.5);
      // 위층 건물(붉은 기둥과 창살)
      R(x, '#b2352e', 74, 70, 332, 40);
      for (var pl = 78; pl < 404; pl += 27) { R(x, '#7a201c', pl, 70, 4, 40); R(x, '#5a3a20', pl + 7, 76, 14, 30); for (var ly = 78; ly < 104; ly += 3) R(x, '#8a6a3a', pl + 8, ly, 12, 0.5); for (var lx = pl + 8; lx < pl + 20; lx += 3) R(x, '#8a6a3a', lx, 77, 0.5, 28); }
      R(x, '#3a6a5a', 74, 70, 332, 3); for (var gx = 74; gx < 406; gx += 4) R(x, gx % 8 ? '#e2b443' : '#3a8a8a', gx, 72.5, 2, 1);
      // 두 겹 노란 기와지붕
      function roof(y, x0, x1, h) {
        x.fillStyle = grad(x, 0, y, 0, y + h, [[0, '#f0c858'], [1, '#c8941c']]);
        poly(x, x.fillStyle, [x0 + 10, y, x1 - 10, y, x1 + 6, y + h, x1 + 12, y + h - 3, x1 + 12, y + h + 1, x0 - 12, y + h + 1, x0 - 12, y + h - 3, x0 - 6, y + h]);
        for (var tx2 = x0; tx2 < x1; tx2 += 3) R(x, 'rgba(120,70,0,.35)', tx2, y + 1, 0.5, h);
        R(x, '#a8781c', x0 - 12, y + h + 1, x1 - x0 + 24, 2.5);
      }
      roof(56, 68, 412, 13); R(x, '#b2352e', 118, 40, 244, 17); for (var pu = 122; pu < 362; pu += 24) R(x, '#7a201c', pu, 40, 3, 17); R(x, '#3a6a5a', 118, 40, 244, 2);
      roof(24, 108, 372, 14); R(x, '#a8781c', 120, 20, 240, 4); poly(x, '#a8781c', [116, 24, 120, 14, 124, 24]); poly(x, '#a8781c', [356, 24, 360, 14, 364, 24]);
      // 등롱
      [150, 330].forEach(function (lx) { R(x, '#5a3a1a', lx, 74, 0.5, 18); x.fillStyle = '#e03a2a'; x.beginPath(); x.ellipse(lx, 99, 7, 7.5, 0, 0, Math.PI * 2); x.fill(); R(x, '#ff7a5a', lx - 4, 94, 2, 9); R(x, '#ffd34a', lx - 5, 91.5, 10, 1.5); R(x, '#ffd34a', lx - 5, 105.5, 10, 1.5); R(x, '#ffd34a', lx - 0.5, 107, 1, 4); });
      // 성루 위 사람들(작게) · 가운데 마이크 앞
      for (var pp = 196; pp <= 294; pp += 8) { if (Math.abs(pp - 245) < 6) continue; putPerson(x, { coat: pp % 16 ? '#3a3a42' : '#4a4a40', hair: '#1a1a1a', skin: '#e0b088' }, pp, 112, 0.62); }
      putPerson(x, { coat: '#5a5a52', hair: '#1a1a1a', skin: '#e0b088', arm: 'hold', shirt: '#5a5a52' }, 244, 112, 0.66);
      R(x, '#f4eedd', 243, 101.5, 3, 2.5);
      R(x, '#2a2a2a', 251, 97, 0.5, 13); R(x, '#9aa0a8', 249.5, 94, 3.5, 3); R(x, '#2a2a2a', 254.5, 99, 0.5, 11); R(x, '#9aa0a8', 253.5, 96.5, 3, 2.5);
      // 광장 바닥
      x.fillStyle = grad(x, 0, 212, 0, VH, [[0, '#cfc4ae'], [1, '#b2a68e']]); x.fillRect(0, 212, VW, VH - 212);
      for (var gy = 214; gy < VH; gy += 5) R(x, 'rgba(0,0,0,.06)', 0, gy, VW, 0.5);
      // 국기 게양대(광장 앞쪽)
      R(x, '#8a8a90', 437.5, 36, 1.5, 200); R(x, '#d8d8de', 437.5, 36, 0.5, 200); R(x, '#cfc4ae', 430, 234, 16, 3); R(x, '#a8a090', 428, 236, 20, 3); R(x, '#ffd34a', 437, 34, 2.5, 2.5);
      // 광장에 모인 사람들: 앞줄일수록 크게
      var bodies = ['#3a4a6a', '#4a4a52', '#5a4a3a', '#3a5a4a', '#6a5a4a', '#2a2a32', '#5a5a6a'];
      for (var ry = 220; ry < VH + 8; ry += 5) {
        var s = 0.42 + (ry - 220) / 60 * 0.4;
        for (var rx = (ry % 10 ? 2 : 6); rx < 426; rx += 6 + s * 3) {
          var jx = rx + rr() * 3;
          putPerson(x, { coat: bodies[(rr() * bodies.length) | 0], hair: '#1a1a1a', skin: '#d8a878', back: 1, hat: rr() < 0.25 ? 'cap' : undefined, hatc: '#3a3a44', arm: rr() < 0.12 ? 'up' : undefined }, jx, ry + 6, s);
        }
        if (ry % 15 === 0) for (var fl = 0; fl < 5; fl++) { var fx = rr() * 420, fy = ry - 6; R(x, '#5a3a1a', fx, fy - 12, 0.5, 14); R(x, '#d23c3c', fx + 0.5, fy - 12, 7, 4.5); R(x, '#ffd34a', fx + 1.5, fy - 11, 1, 1); }
      }
      // 현수막
      [[70, 236], [250, 246], [360, 232]].forEach(function (b) { R(x, '#4a3a2a', b[0], b[1] - 14, 0.5, 16); R(x, '#4a3a2a', b[0] + 40, b[1] - 14, 0.5, 16); R(x, '#f4eedd', b[0], b[1] - 13, 40, 7); R(x, '#d23c3c', b[0], b[1] - 13, 40, 1); for (var cc = 0; cc < 8; cc++) R(x, '#8a2a2a', b[0] + 3 + cc * 4.6, b[1] - 10.5, 2.5, 2.5); });
    });
    pic(this, 0, 0, 'pkBg2').setOrigin(0);
    // 새 국기: 첫 사진을 찍은 뒤 게양대를 따라 올라간다(찍지 않아도 시간이 되면 오른다)
    addBig(this, 'prcFlag', 22, 15, function (x) { R(x, '#de2910', 0, 0, 22, 15); star(x, 4, 4, 2.6, '#ffde00'); [[8, 1.6], [9.5, 3.2], [9.5, 5.5], [8, 7]].forEach(function (p) { star(x, p[0], p[1], 0.9, '#ffde00'); }); });
    this.flag = pic(this, 439, 222, 'prcFlag').setOrigin(0, 0).setDepth(6);
    txt(this, VW / 2, 6, '1949 베이징 · 역사의 순간을 찍어라', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(50);
    this.T = PK_SHOTS;
    this.FW = 112; this.FH = 74;
    this.vf = { x: 240, y: 160 }; this.prev = { x: 240, y: 160 };
    this.g = this.add.graphics().setDepth(40);
    this.mark = txt(this, 0, 0, '▼', 13, '#ffd34a').setOrigin(0.5, 1).setDepth(41);
    this.tweens.add({ targets: this.mark, alpha: 0.25, duration: 380, yoyo: true, repeat: -1, ease: 'Stepped' });
    this.hud = txt(this, 10, 22, '', 12, '#ffd34a').setDepth(50);
    this.bar = hudBar(this, 10, 40, 140);
    this.msg = txt(this, VW / 2, 150, '', 13, '#ff9a8a').setOrigin(0.5).setDepth(60).setAlpha(0);
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE', false);
    this.ptr = null; this.tap = false;
    var BX = VW - 36, BY = VH - 34, BR = 24;
    if (TOUCH) {
      this.add.circle(BX, BY + 3, BR, 0x141222).setDepth(79);
      this.shut = this.add.circle(BX, BY, BR, 0xffd34a).setStrokeStyle(3, 0x141222).setDepth(80);
      txt(this, BX, BY, '찰칵', 12, '#141222', { strokeThickness: 0 }).setOrigin(0.5).setDepth(81);
    }
    function onBtn(p) { return TOUCH && Math.hypot(p.worldX - BX, p.worldY - BY) < BR + 8; }
    this.input.on('pointermove', function (p) { if (self.btnHit) return; if (!p.wasTouch || p.isDown) self.ptr = { x: p.worldX, y: p.worldY }; });
    this.input.on('pointerdown', function (p) {
      if (onBtn(p)) { self.btnHit = true; self.tap = true; if (self.shut) { self.shut.setScale(0.88); self.time.delayedCall(120, function () { self.shut.setScale(1); }); } return; }
      self.ptr = { x: p.worldX, y: p.worldY }; self.downAt = self.time.now;
    });
    this.input.on('pointerup', function (p) { if (self.btnHit) { self.btnHit = false; return; } if (!p.wasTouch && self.time.now - self.downAt < 260) self.tap = true; });
    showTip(TT('← ↑ ↓ → 또는 마우스로 사진기를 움직여요 · 틀이 <b>초록</b>이 되면 <b>Space</b>/클릭 = 찰칵!', '화면을 <b>손가락으로 끌어</b> 사진기를 움직여요 · 틀이 <b>초록</b>이 되면 오른쪽 아래 <b>찰칵</b> 버튼!'));
    if (!LOW) addVig(this, 0.3, false, 78);
  }
  raiseFlag() {
    if (this.raising) return; this.raising = true; var self = this;
    this.tweens.add({ targets: this.flag, y: 37, duration: 4200, ease: 'Sine.InOut', onComplete: function () { self.flagUp = true; } });
    this.tweens.add({ targets: this.flag, scaleY: { from: 0.5, to: 0.42 }, duration: 260, yoyo: true, repeat: -1 });
  }
  shoot(ex, ey) {
    var self = this, T = this.T[this.k];
    tone(1800, 0.03, 'square', 0.05); tone(300, 0.06, 'square', 0.04, 0.03);
    if (this.focus < 1) { this.miss++; this.msg.setText('초점이 맞지 않았어요. 틀이 초록이 될 때까지 멈춰 보세요').setAlpha(1); this.tweens.add({ targets: this.msg, alpha: 0, delay: 1100, duration: 300 }); this.focus = 0; return; }
    this.wait = true; this.g.clear(); this.mark.setVisible(false);
    var sx = Math.round((ex - this.FW / 2) * HD), sy = Math.round((ey - this.FH / 2) * HD), k = this.k;
    // 지금 화면(틀 안)을 그대로 찍는다
    this.game.renderer.snapshotArea(sx, sy, this.FW * HD, this.FH * HD, function (im) {
      self.cameras.main.flash(160, 255, 255, 255);
      var c = mk(self.FW * HD, self.FH * HD), q = c.getContext('2d'); q.drawImage(im, 0, 0);
      var d = q.getImageData(0, 0, c.width, c.height), a = d.data;
      for (var i = 0; i < a.length; i += 4) { var v = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = Math.min(255, v * 1.05); }
      q.putImageData(d, 0, 0);
      var key = 'pkShot' + k; if (self.textures.exists(key)) self.textures.remove(key); self.textures.addCanvas(key, c);
      SFX.ok();
      UI.develop(c.toDataURL(), T, k).then(function () {
        var ph = pic(self, VW / 2, VH / 2, key).setDepth(70).setScale(0.9 / HD);
        self.tweens.add({ targets: ph, x: 30, y: 72 + k * 42, scale: 0.42 / HD, angle: k % 2 ? 3 : -3, duration: 520, ease: 'Quad.Out' });
        self.shots.push(T.t); self.k++; self.focus = 0; self.wait = false;
        Object.keys(self.keys).forEach(function (kk) { self.keys[kk].reset(); }); self.tap = false;
        if (k === 0) self.raiseFlag();
      });
    });
  }
  update(time, dtm) {
    if (this.over || this.wait) return;
    var dt = dtm / 1000, k = this.keys, vf = this.vf, sp = 150 * dt; this.t += dt;
    if (this.t > 20 && !this.raising) this.raiseFlag();
    var kx = (k.LEFT.isDown || k.A.isDown) ? -1 : (k.RIGHT.isDown || k.D.isDown) ? 1 : 0, ky = (k.UP.isDown || k.W.isDown) ? -1 : (k.DOWN.isDown || k.S.isDown) ? 1 : 0;
    if (kx || ky) { vf.x += kx * sp; vf.y += ky * sp; this.ptr = null; }
    else if (this.ptr) { var dx = this.ptr.x - vf.x, dy = this.ptr.y - vf.y, dd = Math.hypot(dx, dy); if (dd > 1) { var m = Math.min(dd, 260 * dt); vf.x += dx / dd * m; vf.y += dy / dd * m; } }
    vf.x = Phaser.Math.Clamp(vf.x, this.FW / 2, VW - this.FW / 2); vf.y = Phaser.Math.Clamp(vf.y, this.FH / 2 + 14, VH - this.FH / 2);
    var spd = Math.hypot(vf.x - this.prev.x, vf.y - this.prev.y) / Math.max(dt, 0.001); this.prev = { x: vf.x, y: vf.y };
    var ex = vf.x + Math.sin(this.t * 2.1) * 4 + Math.sin(this.t * 3.7) * 2, ey = vf.y + Math.cos(this.t * 1.7) * 3;
    var T = this.T[this.k], ready = T && (!T.flag || this.flagUp), near = ready && Math.hypot(ex - T.x, ey - T.y) < T.r;
    if (near && spd < 45) this.focus = Math.min(1, this.focus + dt / 0.7); else this.focus = Math.max(0, this.focus - dt * 1.6);
    var col = this.focus >= 1 ? 0x5dff8a : near ? 0xffd34a : 0xffffff, g = this.g, L = this.FW / 2, H = this.FH / 2;
    g.clear(); g.lineStyle(2, col, 1);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var cx = ex + s[0] * L, cy = ey + s[1] * H; g.lineBetween(cx, cy, cx - s[0] * 14, cy); g.lineBetween(cx, cy, cx, cy - s[1] * 10); });
    g.lineBetween(ex - 5, ey, ex + 5, ey); g.lineBetween(ex, ey - 5, ex, ey + 5);
    g.fillStyle(0x141222, 0.8).fillRect(ex - 30, ey + H + 4, 60, 5); g.fillStyle(col, 1).fillRect(ex - 30, ey + H + 4, 60 * this.focus, 5);
    if (ready) this.mark.setPosition(T.x, T.y - T.r * 0.4 - 4).setVisible(true); else this.mark.setVisible(false);
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) || this.tap) { this.tap = false; if (ready) this.shoot(ex, ey); }
    this.hud.setText(T ? '찍을 장면 ' + (this.k + 1) + '/3 : ' + (ready ? T.t : '국기가 올라가는 중…') : '사진 3장 완성!');
    this.bar.width = 140 * Math.max(0, 1 - this.t / this.limit);
    if (this.k >= 3 || this.t >= this.limit) {
      this.over = true; this.g.clear(); this.mark.setVisible(false);
      S.mini.photo = { shots: this.k, miss: this.miss }; save();
      endMini(this, this.k >= 3 ? '사진 완성!' : '시간 끝!', '역사의 순간을 ' + this.k + '장 찍었어요', S.mini.photo);
    }
  }
}

/* ---------------- 미니게임 ⑥ 베트남 전쟁 종군 기자 현장 취재(2구역) ---------------- */
// 총을 쏘는 게임이 아니다. 기자가 들고 가는 것은 사진기뿐.
// 1구역(밤의 정글 마을): 경계등·포탄·총알을 피해 3장 → 2구역(교전 지역): 빗발치는 총알·포탄을 피해 3장.
// 총알은 화면 밖에서 날아오는 예광탄 줄기로만 그리고, 쏘는 사람·맞는 사람은 그리지 않는다. 맞을 뻔하면 뒤로 물러날 뿐이다.
// 그림은 일반적인 모습이고, 찍을 때마다 같은 시기의 실제 기록 사진(퍼블릭 도메인/CC0)으로 '인화'된다.
// 플레이어는 결과를 바꾸지 못한다(전쟁은 1975년 북베트남의 승리와 통일로 끝남 — 교과서 219쪽).
var VN_NS = 6;
var VN_ST = [
  { title: '1966 베트남 · 1구역 밤의 정글 마을', night: 1, heli: 1, limit: 100, alert: 0.35, shell: [3.4, 5.4], start: { x: 26, y: 246 },
    shots: [
      { t: '마을 사람들', s: '마을', x: 88, y: 84, r: 20, img: 'img/scenes/vn_village.jpg', when: '1965년', of: VN_NS,
        head: '냉전이 아시아에서는 실제 전쟁(열전)이 되었어요',
        cap: '전쟁을 피해 피란민 수용소에 머무르는 베트남의 노부부(1965년).', credit: '미국 국립 문서 기록 관리청 · 퍼블릭 도메인' },
      { t: '여러 나라 국기가 걸린 건물', s: '국기 건물', x: 420, y: 82, r: 22, img: 'img/scenes/vn_flags.jpg', when: '1966년 · 사이공', of: VN_NS,
        head: '여러 나라가 참전하면서 국제전이 되었어요',
        cap: '남베트남 편에서 참전한 여러 나라의 국기가 걸린 사이공의 군사 본부 건물(1966년).', credit: 'Gerald Westbury(오스트레일리아 전쟁 기념관) · CC0' },
      { t: '헬리콥터 착륙장', s: '착륙장', x: 410, y: 214, r: 24, img: 'img/scenes/vn_heli.jpg', when: '1966년', of: VN_NS,
        head: '미국은 남베트남을 지원했어요',
        cap: '병사들을 태우고 착륙장으로 날아가는 미군 헬리콥터들(1966년).', credit: 'James K. F. Dung(미국 육군) · 퍼블릭 도메인' }
    ],
    path: [[[26, 246], [90, 200], [88, 84]], [[90, 200], [250, 112], [420, 84]], [[250, 112], [300, 196], [410, 214]]],
    paddy: [[118, 168, 104, 64], [284, 222, 92, 42], [20, 124, 50, 40], [300, 20, 64, 46]],
    bush: [[58, 226, 10], [92, 166, 10], [86, 108, 9], [140, 186, 10], [176, 150, 11], [226, 146, 10], [268, 150, 10], [300, 92, 10],
      [350, 80, 10], [382, 100, 9], [292, 184, 10], [338, 204, 10], [372, 170, 9], [48, 70, 9], [206, 210, 10], [440, 150, 10]],
    tower: [{ x: 200, y: 160, range: 108, half: 0.36, sp: 1.05, ph: 0 }, { x: 330, y: 150, range: 74, half: 0.34, sp: -0.95, ph: 2.2 },
      { x: 150, y: 232, range: 70, half: 0.32, sp: 0.8, ph: 4 }],
    lane: [{ a: [0, 128], b: [330, 128], w: 8, idle: [3.5, 6] }],
    fox: [[98, 130, 9], [232, 128, 9]] },
  { title: '베트남 전쟁 · 2구역 총알이 빗발치는 교전 지역', night: 0, limit: 100, alert: 0.35, shell: [3.0, 4.6], start: { x: 24, y: 244 }, river: 1,
    shots: [
      { t: '개울을 건너는 병사들', s: '개울', x: 130, y: 118, r: 20, img: 'img/scenes/vn_wade.jpg', when: '1966년', of: VN_NS,
        head: '1964년에 전쟁이 일어났어요',
        cap: '물에 몸을 담근 채 정글 속 개울을 건너는 미국 해병대(1966년).', credit: '미국 해병대 · 퍼블릭 도메인' },
      { t: '총격 속에 달려가는 병사', s: '총격 현장', x: 262, y: 206, r: 20, img: 'img/scenes/vn_cover.jpg', when: '1968년 · 사이공', of: VN_NS,
        head: '공산주의 북베트남과 미국이 지원한 남베트남이 맞서 싸웠어요',
        cap: '총격이 벌어진 사이공 거리에서, 동료가 지켜 주는 가운데 길에 떨어진 탄약을 가지러 달려가는 미군(1968년).', credit: 'James Egan(미국 육군) · 퍼블릭 도메인' },
      { t: '피란민을 태운 헬리콥터', s: '헬기장', x: 404, y: 106, r: 22, img: 'img/scenes/vn_1975.jpg', when: '1975년 4월 29일', of: VN_NS,
        head: '1975년, 북베트남이 승리하여 베트남은 통일되었어요',
        cap: '전쟁이 끝날 무렵, 남베트남을 떠나는 피란민들을 태우고 미국 항공모함에 내린 헬리콥터(1975년 4월 29일).', credit: '미국 해군 · 퍼블릭 도메인' }
    ],
    path: [[[24, 244], [70, 214], [128, 206], [262, 206]], [[128, 206], [112, 160], [130, 118]], [[262, 206], [300, 164], [300, 108], [404, 106]]],
    paddy: [[30, 100, 56, 42], [150, 226, 44, 34]],
    bush: [], tower: [],
    lane: [{ a: [0, 168], b: [330, 168], w: 8, idle: [2, 3.6] }, { a: [210, VH], b: [210, 46], w: 8, idle: [2.2, 4] }, { a: [VW, 142], b: [280, 142], w: 8, idle: [1.8, 3.4] }],
    fox: [[106, 168, 9], [284, 168, 9], [210, 188, 9], [318, 142, 9]],
    ruins: [[322, 56, 58, 34], [392, 52, 80, 30], [322, 124, 60, 52], [398, 124, 76, 52], [322, 190, 60, 66], [398, 190, 76, 66], [222, 222, 26, 28]],
    smoke: [[352, 150], [436, 214], [236, 230], [430, 66]] }
];
function segDist(px, py, a, b) {
  var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Phaser.Math.Clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function nearPath(ST, px, py, m) { return ST.path.some(function (p) { for (var i = 0; i < p.length - 1; i++) if (segDist(px, py, p[i], p[i + 1]) < m) return true; return false; }); }
function vnRiverX(y) { return 128 + 10 * Math.sin(y / 40); }
// 공통: 논, 길, 모래주머니 참호
function vnPaddy(x, ST) {
  ST.paddy.forEach(function (p) {
    R(x, '#5a5038', p[0] - 2, p[1] - 2, p[2] + 4, p[3] + 4);
    x.fillStyle = grad(x, p[0], p[1], p[0] + p[2], p[1] + p[3], [[0, '#3c6c6c'], [1, '#2e5a5e']]); x.fillRect(p[0], p[1], p[2], p[3]);
    for (var yy = p[1] + 2; yy < p[1] + p[3]; yy += 4) for (var xx = p[0] + 2 + (yy % 8 ? 0 : 2); xx < p[0] + p[2] - 1; xx += 4) R(x, '#6a9a50', xx, yy, 1, 1.5);
    R(x, 'rgba(255,255,255,.12)', p[0] + 4, p[1] + 3, p[2] * 0.4, 0.5);
    R(x, '#6a5e42', p[0] + p[2] / 2, p[1], 1.5, p[3]);
  });
}
function vnPaths(x, ST, cols) {
  x.lineCap = 'round'; x.lineJoin = 'round';
  cols.forEach(function (s) {
    x.lineWidth = s[0]; x.strokeStyle = s[1];
    ST.path.forEach(function (p) { x.beginPath(); p.forEach(function (pt, i) { if (i) x.lineTo(pt[0], pt[1]); else x.moveTo(pt[0], pt[1]); }); x.stroke(); });
  });
}
function vnFox(x, ST) {
  ST.fox.forEach(function (f) {
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(f[0] + 1, f[1] + 2, f[2] + 2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#3a3222'; x.beginPath(); x.arc(f[0], f[1], f[2] - 1, 0, Math.PI * 2); x.fill();
    for (var a = 0; a < 12; a++) {
      var an = a / 12 * Math.PI * 2, bx = f[0] + Math.cos(an) * f[2], by = f[1] + Math.sin(an) * f[2];
      x.fillStyle = a % 2 ? '#b8a070' : '#a48e60'; x.beginPath(); x.ellipse(bx, by, 3.2, 2.2, an + Math.PI / 2, 0, Math.PI * 2); x.fill();
      R(x, '#d2bc88', bx - 1, by - 1.2, 1.5, 0.5);
    }
  });
}
class Jungle extends Phaser.Scene {
  constructor() { super('jungle'); }
  create(data) {
    var self = this; data = data || {};
    hdCam(this);
    var si = this.si = data.si || 0, ST = this.ST = VN_ST[si];
    this.t = 0; this.over = false; this.wait = false; this.k = data.k || 0; this.kk = 0; this.got = ST.shots.map(function () { return 0; });
    this.caught = data.caught || 0; this.hit = data.hit || 0; this.shotHit = data.shotHit || 0;
    this.alert = 0; this.stun = 0; this.safe = 0; this.focus = 0; this.cur = -1;
    this.cp = { x: ST.start.x, y: ST.start.y }; this.shells = []; this.nextShell = 7; this.target = null; this.amb = 2;
    this.lanes = ST.lane.map(function (l, i) { return { a: l.a, b: l.b, w: l.w, idle: l.idle, st: 'idle', t: 2.5 + i * 1.3 + Math.random() * 1.5, tr: [], acc: 0, rat: 0 }; });
    var rr = rnd(1966 + si * 7);
    addBig(this, 'vnBg' + si, VW, VH, si === 0 ? function (x) { self.drawNight(x, ST, rr); } : function (x) { self.drawBattle(x, ST, rr); });
    pic(this, 0, 0, 'vnBg' + si).setOrigin(0).setDepth(0);
    // 숨을 수 있는 수풀(기자보다 위층에 그려서 숨으면 가려진다)
    if (ST.bush.length) {
      addBig(this, 'vnBush' + si, VW, VH, function (x) {
        ST.bush.forEach(function (b, i) {
          var r2 = rnd(77 + i);
          x.fillStyle = 'rgba(8,20,12,.4)'; x.beginPath(); x.ellipse(b[0] + 2, b[1] + 3, b[2], b[2] * 0.8, 0, 0, Math.PI * 2); x.fill();
          for (var l = 0; l < 14; l++) {
            var a = r2() * Math.PI * 2, d = r2() * b[2] * 0.75, lr = 3 + r2() * 3;
            x.fillStyle = ['#2e6a36', '#3a7a3e', '#28602e'][l % 3]; x.beginPath(); x.arc(b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d * 0.8, lr, 0, Math.PI * 2); x.fill();
          }
          for (var h = 0; h < 8; h++) R(x, '#5a9a52', b[0] - b[2] * 0.6 + r2() * b[2] * 1.2, b[1] - b[2] * 0.6 + r2() * b[2], 1.5, 1);
        });
      });
      pic(this, 0, 0, 'vnBush' + si).setOrigin(0).setDepth(20);
    }
    // 종군 기자(철모, 사진기)
    if (!this.textures.exists('vnMe')) this.textures.addCanvas('vnMe', personCv({ coat: '#7a7458', pants: '#4a4636', hat: 'helmet', hatc: '#5a5a3e', arm: 'hold', shirt: '#f4eedd', skin: '#e6b088' }));
    var S0 = ST.start;
    this.shadow = this.add.ellipse(S0.x, S0.y + 1, 9, 3, 0x000000, 0.35).setDepth(9);
    this.ring = this.add.ellipse(S0.x, S0.y + 1, 15, 6).setStrokeStyle(1.5, 0xffd34a, 0.9).setDepth(9);
    this.tweens.add({ targets: this.ring, scaleX: 1.35, scaleY: 1.35, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    this.me = this.add.image(S0.x, S0.y, 'vnMe').setOrigin(0.5, 1).setScale(0.62).setDepth(10);
    this.cam = this.add.rectangle(S0.x, S0.y - 5, 2.5, 2, 0x1a1a1a).setDepth(11);
    this.bang = txt(this, 0, 0, '!', 12, '#ff5a4a').setOrigin(0.5, 1).setDepth(60).setAlpha(0);
    // 헬리콥터(위에서 본 모습) — 1구역 착륙장 위를 맴돈다
    if (ST.heli) {
      addBig(this, 'vnHeli', 30, 12, function (x) {
        R(x, '#141222', 1, 4.5, 14, 2.5); R(x, '#141222', 0, 2, 3, 8);
        R(x, '#5a6640', 2, 5, 12, 1.5); R(x, '#5a6640', 1, 3, 2, 5);
        x.fillStyle = '#141222'; x.beginPath(); x.ellipse(20, 6, 9, 5, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#6a7848'; x.beginPath(); x.ellipse(20, 6, 8, 4, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#6a7a8a'; x.beginPath(); x.ellipse(25, 6, 2.5, 2.6, 0, 0, Math.PI * 2); x.fill();
        R(x, '#7a8a5a', 16, 4, 6, 1);
      });
      this.heliSh = this.add.ellipse(0, 0, 16, 6, 0x000000, 0.25).setDepth(5);
      this.heli = pic(this, 0, 0, 'vnHeli').setDepth(30);
      this.rotor = this.add.graphics().setDepth(31);
    }
    // 2구역: 불타는 폐허와 연기
    if (ST.smoke) {
      ST.smoke.forEach(function (s, i) {
        var f = glowAt(self, s[0], s[1], '255,140,40', 22, 0.55, 3);
        self.tweens.add({ targets: f, alpha: 0.25, duration: 160 + i * 40, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
      });
      this.time.addEvent({ delay: LOW ? 700 : 260, loop: true, callback: function () {
        if (self.over) return;
        var s = ST.smoke[(Math.random() * ST.smoke.length) | 0], p = glowAt(self, s[0] + Math.random() * 6 - 3, s[1], '90,86,78', 14, 0.45, 27).setBlendMode(Phaser.BlendModes.NORMAL);
        self.tweens.add({ targets: p, x: p.x + 18 + Math.random() * 14, y: p.y - 40 - Math.random() * 20, alpha: 0, scaleX: p.scaleX * 3, scaleY: p.scaleY * 3, duration: 2600, onComplete: function () { p.destroy(); } });
      } });
    }
    // 그때그때 그리는 것들
    this.lightG = this.add.graphics().setDepth(25);
    this.shellG = this.add.graphics().setDepth(8);
    this.bulG = this.add.graphics().setDepth(26).setBlendMode(Phaser.BlendModes.ADD);
    this.warnG = this.add.graphics().setDepth(24);
    this.g = this.add.graphics().setDepth(40);
    this.lanes.forEach(function (l) { l.flash = glowAt(self, l.a[0], l.a[1], '255,210,120', 26, 0, 27); });
    this.marks = ST.shots.map(function (s) { var m = txt(self, s.x, s.y - s.r - 2, '▼', 13, '#ffd34a').setOrigin(0.5, 1).setDepth(41); self.tweens.add({ targets: m, y: m.y - 3, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); return m; });
    ST.tower.forEach(function (T) { glowAt(self, T.x, T.y, '255,236,170', 18, 0.9, 26); });
    txt(this, VW / 2, 6, ST.title, 11, '#f4eedd').setOrigin(0.5, 0).setDepth(50);
    this.hud = txt(this, 10, 22, '', 11, '#ffd34a').setDepth(50);
    this.bar = hudBar(this, 10, 38, 140);
    this.msg = txt(this, VW / 2, 120, '', 13, '#ff9a8a', { align: 'center' }).setOrigin(0.5).setDepth(60).setAlpha(0);
    // 앞 구역에서 찍은 사진(오른쪽 위)
    for (var q = 0; q < this.k; q++) if (this.textures.exists('vnShot' + q)) pic(this, this.thumbX(q), 28, 'vnShot' + q).setDepth(70).setScale(0.22 / HD).setAngle(q % 2 ? 3 : -3);
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D', false);
    this.input.on('pointerdown', function (p) { self.target = { x: p.worldX, y: p.worldY }; });
    this.input.on('pointermove', function (p) { if (p.isDown) self.target = { x: p.worldX, y: p.worldY }; });
    if (si === 0) showTip(TT('<b>← ↑ ↓ →</b>(또는 마우스 클릭)로 움직여요 · <b>노란 ▼</b>에서 멈춰 서면 찰칵 · 경계등은 <b>수풀</b>에 숨고, 붉은 줄이 깜빡이면 <b>모래주머니 참호</b>로!',
      '왼쪽 아래 <b>이동판</b>(또는 화면 톡)으로 움직여요 · <b>노란 ▼</b>에서 멈춰 서면 찰칵 · 경계등은 <b>수풀</b>에 숨고, 붉은 줄이 깜빡이면 <b>모래주머니 참호</b>로!'));
    else showTip('<b>2구역</b> · 붉은 줄이 깜빡이면 곧 <b>총알이 빗발쳐요</b>. 줄 밖으로 피하거나 <b>모래주머니 참호</b> 안에 들어가요 · 개울과 논에서는 느려져요');
    if (!LOW) addVig(this, si === 0 ? 0.42 : 0.3, false, 78);
    if (si === 1) this.add.rectangle(VW / 2, VH / 2, VW, VH, 0x3a2410, 0.14).setDepth(77);
  }
  thumbX(q) { return VW - 18 - q * 27; }
  drawNight(x, ST, rr) {
    x.fillStyle = grad(x, 0, 0, 0, VH, [[0, '#2a4a34'], [1, '#304e36']]); x.fillRect(0, 0, VW, VH);
    for (var i = 0; i < 2600; i++) R(x, ['#284530', '#33553a', '#2c4c34', '#3a5c3e'][(rr() * 4) | 0], rr() * VW, rr() * VH, 1 + rr() * 2, 0.5 + rr());
    vnPaddy(x, ST);
    vnPaths(x, ST, [[8, '#463c2a'], [5, '#6e5e42'], [1, '#7e6c4c']]);
    for (var n = 0; n < 420; n++) {
      var tx = rr() * VW, ty = rr() * VH, tr2 = 4 + rr() * 7;
      if (nearPath(ST, tx, ty, 14 + tr2)) continue;
      if (ST.shots.some(function (s) { return Math.hypot(tx - s.x, ty - s.y) < s.r + 22; })) continue;
      if (ST.paddy.some(function (p) { return tx > p[0] - 8 && tx < p[0] + p[2] + 8 && ty > p[1] - 8 && ty < p[1] + p[3] + 8; })) continue;
      if (ST.fox.some(function (f) { return Math.hypot(tx - f[0], ty - f[1]) < f[2] + 8; })) continue;
      if (Math.hypot(tx - ST.start.x, ty - ST.start.y) < 26) continue;
      x.fillStyle = 'rgba(10,24,16,.45)'; x.beginPath(); x.arc(tx + 2, ty + 3, tr2, 0, Math.PI * 2); x.fill();
      x.fillStyle = ['#1c3a26', '#22442c', '#1a3424'][n % 3]; x.beginPath(); x.arc(tx, ty, tr2, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#2e5a38'; x.beginPath(); x.arc(tx - tr2 * 0.3, ty - tr2 * 0.3, tr2 * 0.55, 0, Math.PI * 2); x.fill();
      R(x, '#4a7a4a', tx - tr2 * 0.45, ty - tr2 * 0.5, 1.5, 1);
    }
    // 마을(초가 지붕을 위에서 본 모습)
    var V = ST.shots[0]; x.fillStyle = '#6a5a40'; x.beginPath(); x.ellipse(V.x, V.y + 2, 30, 20, 0, 0, Math.PI * 2); x.fill();
    [[-16, -8, 18, 12], [6, -12, 16, 11], [-4, 6, 20, 12]].forEach(function (h) {
      var hx = V.x + h[0], hy = V.y + h[1];
      R(x, 'rgba(0,0,0,.3)', hx + 2, hy + 2, h[2], h[3]); R(x, '#a8844a', hx, hy, h[2], h[3]);
      for (var sx = hx + 1; sx < hx + h[2]; sx += 2) R(x, '#8a6a34', sx, hy, 0.5, h[3]);
      R(x, '#6a4e24', hx, hy + h[3] / 2 - 0.5, h[2], 1); R(x, '#c8a868', hx, hy, h[2], 0.5);
    });
    [[V.x - 22, V.y + 14], [V.x + 18, V.y + 8], [V.x + 4, V.y - 18]].forEach(function (p) { x.fillStyle = '#e0d098'; x.beginPath(); x.arc(p[0], p[1], 2.6, 0, Math.PI * 2); x.fill(); R(x, '#b8a060', p[0] - 0.5, p[1] - 0.5, 1, 1); });
    // 여러 나라 국기가 걸린 건물(국기는 일반적인 색 띠로만)
    var B = ST.shots[1];
    R(x, 'rgba(0,0,0,.35)', B.x - 26, B.y - 14, 54, 22); R(x, '#d8d4c8', B.x - 28, B.y - 16, 54, 22); R(x, '#b8b2a4', B.x - 28, B.y + 3, 54, 3);
    for (var wx = B.x - 25; wx < B.x + 24; wx += 5) R(x, '#7a8088', wx, B.y - 13, 3, 2);
    R(x, '#8a8a80', B.x - 30, B.y + 8, 58, 6);
    ['#c8302a', '#2a4aa8', '#f0ece0', '#e0b830', '#3a7a3a', '#c8302a', '#2a4aa8'].forEach(function (c, i) {
      var fx = B.x - 26 + i * 8; R(x, '#c8c8c8', fx, B.y + 6, 0.5, 8); R(x, c, fx + 0.5, B.y + 6, 5, 3); R(x, i % 2 ? '#f0ece0' : '#1a1a1a', fx + 0.5, B.y + 7.2, 5, 0.6);
    });
    // 헬리콥터 착륙장(풀을 베어 낸 빈터)
    var L = ST.shots[2]; x.fillStyle = '#7a7450'; x.beginPath(); x.ellipse(L.x, L.y, 30, 22, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#8a845c'; x.beginPath(); x.ellipse(L.x, L.y, 22, 15, 0, 0, Math.PI * 2); x.fill();
    for (var g2 = 0; g2 < 60; g2++) { var ga = rr() * Math.PI * 2, gd = rr() * 26; R(x, '#9a9468', L.x + Math.cos(ga) * gd, L.y + Math.sin(ga) * gd * 0.7, 1.5, 0.5); }
    vnFox(x, ST);
    // 경계 초소(망루)
    ST.tower.forEach(function (T) { R(x, 'rgba(0,0,0,.35)', T.x - 4, T.y - 2, 10, 9); R(x, '#4a3a28', T.x - 5, T.y - 5, 10, 10); R(x, '#6a5638', T.x - 4, T.y - 4, 8, 8); R(x, '#3a2c1c', T.x - 5, T.y - 0.5, 10, 1); R(x, '#3a2c1c', T.x - 0.5, T.y - 5, 1, 10); });
    var S0 = ST.start; R(x, '#5a5440', S0.x - 12, S0.y - 4, 24, 14); R(x, '#4a5a3a', S0.x - 8, S0.y - 2, 14, 9); R(x, '#2a2a22', S0.x - 8, S0.y + 6, 4, 2); R(x, '#2a2a22', S0.x + 3, S0.y + 6, 4, 2);
  }
  drawBattle(x, ST, rr) {
    // 해 질 녘 흙빛 들판, 개울, 무너진 시가지, 포탄 구덩이
    x.fillStyle = grad(x, 0, 0, VW, VH, [[0, '#5e5a3a'], [1, '#4a4630']]); x.fillRect(0, 0, VW, VH);
    for (var i = 0; i < 2800; i++) R(x, ['#56522f', '#666040', '#4e4a2e', '#6e6644', '#5a4e34'][(rr() * 5) | 0], rr() * VW, rr() * VH, 1 + rr() * 2, 0.5 + rr());
    // 개울(굽이치는 물줄기)
    for (var y = 40; y < VH; y += 1) {
      var cx = vnRiverX(y);
      R(x, '#4a4228', cx - 16, y, 32, 1.2); R(x, '#3e5a56', cx - 13, y, 26, 1.2); R(x, '#4a6a64', cx - 9, y, 18, 1.2);
      if (y % 7 === 0) R(x, 'rgba(220,235,230,.25)', cx - 6 + (y % 3) * 3, y, 5, 0.5);
    }
    vnPaddy(x, ST);
    // 시가지 길(가로·세로)
    R(x, '#4a4840', 288, 98, VW - 288, 22); R(x, '#4a4840', 290, 98, 20, VH - 98);
    for (var d = 292; d < VW; d += 12) R(x, '#8a8670', d, 108.5, 6, 1);
    vnPaths(x, ST, [[8, '#3e3624'], [5, '#7a6a48'], [1, '#8a7a56']]);
    // 무너진 건물(위에서 본 모습): 벽 테두리, 부서진 지붕, 벽돌 더미
    ST.ruins.forEach(function (b, n) {
      var r2 = rnd(500 + n);
      R(x, 'rgba(0,0,0,.35)', b[0] + 3, b[1] + 3, b[2], b[3]);
      R(x, '#8a8070', b[0], b[1], b[2], b[3]); R(x, '#6e6658', b[0] + 3, b[1] + 3, b[2] - 6, b[3] - 6);
      for (var k = 0; k < 4; k++) R(x, '#a8382e', b[0] + 3 + r2() * (b[2] - 16), b[1] + 3 + r2() * (b[3] - 12), 8 + r2() * 8, 6 + r2() * 5);
      for (var j = 0; j < 30; j++) R(x, ['#9a9080', '#5a5248', '#b8ae9a'][j % 3], b[0] + r2() * b[2], b[1] + r2() * b[3], 1 + r2() * 2, 1 + r2() * 1.5);
      R(x, '#4e483e', b[0] + b[2] * (0.3 + r2() * 0.4), b[1], 6, 3);   // 무너진 벽 틈
      R(x, '#c8bea8', b[0], b[1], b[2], 0.5); R(x, '#c8bea8', b[0], b[1], 0.5, b[3]);
    });
    // 포탄 구덩이
    for (var c = 0; c < 26; c++) {
      var px = rr() * VW, py = 50 + rr() * (VH - 50), pr = 3 + rr() * 6;
      if (nearPath(ST, px, py, 10 + pr) || ST.shots.some(function (s) { return Math.hypot(px - s.x, py - s.y) < s.r + 10; })) continue;
      x.fillStyle = '#7a7254'; x.beginPath(); x.ellipse(px, py, pr + 1.5, pr * 0.8 + 1.5, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#2e2a1c'; x.beginPath(); x.ellipse(px, py, pr, pr * 0.75, 0, 0, Math.PI * 2); x.fill();
    }
    // 쓰러진 나무와 남은 덤불(가장자리)
    for (var n = 0; n < 160; n++) {
      var tx = rr() * 280, ty = 44 + rr() * (VH - 44), tr2 = 3 + rr() * 5;
      if (nearPath(ST, tx, ty, 12 + tr2) || Math.abs(tx - vnRiverX(ty)) < 20 + tr2) continue;
      if (ST.shots.some(function (s) { return Math.hypot(tx - s.x, ty - s.y) < s.r + 16; })) continue;
      if (ST.fox.some(function (f) { return Math.hypot(tx - f[0], ty - f[1]) < f[2] + 8; })) continue;
      if (ST.paddy.some(function (p) { return tx > p[0] - 6 && tx < p[0] + p[2] + 6 && ty > p[1] - 6 && ty < p[1] + p[3] + 6; })) continue;
      if (ST.ruins.some(function (b) { return tx > b[0] - 6 && tx < b[0] + b[2] + 6 && ty > b[1] - 6 && ty < b[1] + b[3] + 6; })) continue;
      if (Math.hypot(tx - ST.start.x, ty - ST.start.y) < 24) continue;
      x.fillStyle = 'rgba(20,18,10,.4)'; x.beginPath(); x.arc(tx + 2, ty + 2, tr2, 0, Math.PI * 2); x.fill();
      x.fillStyle = ['#3e4a2a', '#4a5430', '#353e22'][n % 3]; x.beginPath(); x.arc(tx, ty, tr2, 0, Math.PI * 2); x.fill();
      R(x, '#6a7440', tx - tr2 * 0.4, ty - tr2 * 0.5, 1.5, 1);
    }
    // 헬기장(H 표시)과 내려앉은 헬리콥터, 기다리는 사람들(점)
    var A = ST.shots[2];
    x.fillStyle = '#6a6858'; x.beginPath(); x.arc(A.x, A.y, 17, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#d8d0b0'; x.lineWidth = 1; x.beginPath(); x.arc(A.x, A.y, 15, 0, Math.PI * 2); x.stroke();
    R(x, '#d8d0b0', A.x - 8, A.y - 7, 2, 14); R(x, '#d8d0b0', A.x + 6, A.y - 7, 2, 14); R(x, '#d8d0b0', A.x - 6, A.y - 1, 12, 2);
    R(x, 'rgba(0,0,0,.35)', A.x - 12, A.y - 1, 26, 8); R(x, '#141222', A.x - 15, A.y - 1, 12, 2.5); R(x, '#5a6640', A.x - 14, A.y - 0.5, 10, 1.5);
    x.fillStyle = '#141222'; x.beginPath(); x.ellipse(A.x + 4, A.y, 9, 5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#6a7848'; x.beginPath(); x.ellipse(A.x + 4, A.y, 8, 4, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#6a7a8a'; x.beginPath(); x.ellipse(A.x + 9, A.y, 2.5, 2.6, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(220,220,200,.6)'; x.beginPath(); x.moveTo(A.x - 11, A.y - 9); x.lineTo(A.x + 19, A.y + 9); x.moveTo(A.x - 11, A.y + 9); x.lineTo(A.x + 19, A.y - 9); x.stroke();
    [[-20, 12], [-17, 14], [-14, 12], [-22, 15], [-11, 15], [-19, 18]].forEach(function (d, i) { x.fillStyle = ['#e0d098', '#c8b888', '#f0e0b0'][i % 3]; x.beginPath(); x.arc(A.x + d[0], A.y + d[1], 1.6, 0, Math.PI * 2); x.fill(); });
    // 총격 현장 옆 작은 집과 흩어진 상자
    var C2 = ST.shots[1]; [[C2.x + 6, C2.y + 6], [C2.x - 4, C2.y + 10], [C2.x + 12, C2.y - 2]].forEach(function (p) { R(x, '#7a5a30', p[0], p[1], 5, 4); R(x, '#9a7840', p[0], p[1], 5, 1); });
    vnFox(x, ST);
    // 가시철조망
    x.strokeStyle = '#2a2620'; x.lineWidth = 0.6;
    [[40, 74, 100], [160, 72, 200], [330, 268, 470]].forEach(function (w) { x.beginPath(); for (var wx = w[0]; wx <= w[2]; wx += 3) x.lineTo(wx, w[1] + (wx / 3 % 2 ? 1.5 : -1.5)); x.stroke(); });
    var S0 = ST.start; R(x, '#5a5440', S0.x - 12, S0.y - 4, 24, 14); R(x, '#4a5a3a', S0.x - 8, S0.y - 2, 14, 9); R(x, '#2a2a22', S0.x - 8, S0.y + 6, 4, 2); R(x, '#2a2a22', S0.x + 3, S0.y + 6, 4, 2);
  }
  say(s, col) { this.msg.setText(s).setColor(col || '#ff9a8a').setAlpha(1); this.tweens.killTweensOf(this.msg); this.tweens.add({ targets: this.msg, alpha: 0, delay: 1600, duration: 400 }); }
  hidden() { var m = this.me; return this.ST.bush.some(function (b) { return Math.hypot(m.x - b[0], m.y - 3 - b[1]) < b[2] - 1; }); }
  inFox() { var m = this.me; return this.ST.fox.some(function (f) { return Math.hypot(m.x - f[0], m.y - 3 - f[1]) < f[2]; }); }
  slow() {
    var m = this.me, ST = this.ST;
    if (ST.river && Math.abs(m.x - vnRiverX(m.y)) < 13) return true;
    return ST.paddy.some(function (p) { return m.x > p[0] && m.x < p[0] + p[2] && m.y > p[1] && m.y < p[1] + p[3]; });
  }
  backOff(msg, flash) {
    this.alert = 0; this.safe = 1.6; this.target = null; this.stun = 0; this.me.setAngle(0);
    SFX.bad(); this.cameras.main.flash(160, flash[0], flash[1], flash[2]);
    this.me.setPosition(this.cp.x, this.cp.y);
    this.say(msg);
  }
  dropShell() {
    var m = this.me, a = Math.random() * Math.PI * 2, d = Math.random() * 26;
    var sx = Phaser.Math.Clamp(m.x + Math.cos(a) * d, 20, VW - 20), sy = Phaser.Math.Clamp(m.y - 4 + Math.sin(a) * d, 50, VH - 14);
    this.shells.push({ x: sx, y: sy, r: 22, t: 0, fuse: 1.6 });
    tone(880, 0.08, 'square', 0.03); tone(880, 0.08, 'square', 0.03, 0.18);
  }
  boom(s) {
    var self = this;
    noise(0.5, 160, 0.6, 0.5, 0, 'lowpass'); tone(60, 0.35, 'triangle', 0.12);
    this.cameras.main.shake(220, 0.006);
    var crater = this.add.ellipse(s.x, s.y, s.r * 1.1, s.r * 0.8, 0x2a2418, 0.55).setDepth(2);
    this.tweens.add({ targets: crater, alpha: 0, delay: 5000, duration: 2000, onComplete: function () { crater.destroy(); } });
    for (var i = 0; i < 9; i++) {
      var p = glowAt(this, s.x, s.y, i < 3 ? '255,200,120' : '150,130,100', 10 + Math.random() * 10, 0.8, 28).setBlendMode(i < 3 ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
      var a = Math.random() * Math.PI * 2, d = 6 + Math.random() * s.r;
      (function (p) { self.tweens.add({ targets: p, x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * 0.8 - 6, alpha: 0, scaleX: p.scaleX * 2, scaleY: p.scaleY * 2, duration: 600 + Math.random() * 500, onComplete: function () { p.destroy(); } }); })(p);
    }
    if (Math.hypot(this.me.x - s.x, this.me.y - 3 - s.y) < s.r && this.safe <= 0) {
      this.hit++; this.stun = 1.5; this.target = null; this.me.setAngle(-90);
      this.say('엎드려서 몸을 지켰어요!\n붉은 원이 보이면 얼른 밖으로 피해요', '#ffd34a');
    }
  }
  // 멀리서 들리는 총성·포성(분위기)
  ambient() {
    var e = [[Math.random() * VW, 46], [VW - 4, 50 + Math.random() * 210], [4, 50 + Math.random() * 210], [Math.random() * VW, VH - 4]][(Math.random() * 4) | 0];
    var f = glowAt(this, e[0], e[1], '255,190,110', 30 + Math.random() * 30, 0.5, 27), self = this;
    this.tweens.add({ targets: f, alpha: 0, duration: 500, onComplete: function () { f.destroy(); } });
    if (Math.random() < 0.5) { noise(0.6, 120, 0.5, 0.18, 0, 'lowpass'); tone(48, 0.4, 'triangle', 0.05); }
    else for (var i = 0; i < 6; i++) noise(0.02, 1400 + Math.random() * 600, 1.3, 0.05, i * 0.07);
  }
  // 총알 줄기: 쉬기 → 붉은 줄 깜빡(1초) → 1.3초 동안 예광탄이 화면 가장자리에서 빗발친다(쏘는 사람은 그리지 않는다)
  lanesUpdate(dt) {
    var self = this, m = this.me, wg = this.warnG, bg = this.bulG; wg.clear(); bg.clear();
    var inF = this.inFox();
    this.lanes.forEach(function (l) {
      var dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      l.t -= dt;
      if (l.st === 'idle' && l.t <= 0) { l.st = 'warn'; l.t = 1.0; l.rev = false;   // 총알은 늘 화면 가장자리(a)에서 날아온다
        tone(220, 0.06, 'square', 0.025); tone(220, 0.06, 'square', 0.025, 0.25); tone(220, 0.06, 'square', 0.025, 0.5); }
      else if (l.st === 'warn' && l.t <= 0) { l.st = 'fire'; l.t = 1.3; l.tr = []; l.acc = 0; l.rat = 0; }
      else if (l.st === 'fire' && l.t <= 0 && !l.tr.length) { l.st = 'idle'; l.t = l.idle[0] + Math.random() * (l.idle[1] - l.idle[0]); l.flash.setAlpha(0); }
      var ox = l.rev ? l.b[0] : l.a[0], oy = l.rev ? l.b[1] : l.a[1], sx = l.rev ? -ux : ux, sy = l.rev ? -uy : uy;
      if (l.st === 'warn') {
        var on = Math.floor(l.t * 8) % 2 === 0;
        wg.fillStyle(0xff3a2a, on ? 0.22 : 0.09); wg.fillPoints([{ x: l.a[0] + nx * l.w, y: l.a[1] + ny * l.w }, { x: l.b[0] + nx * l.w, y: l.b[1] + ny * l.w }, { x: l.b[0] - nx * l.w, y: l.b[1] - ny * l.w }, { x: l.a[0] - nx * l.w, y: l.a[1] - ny * l.w }], true);
        wg.lineStyle(1, 0xff4a3a, on ? 0.9 : 0.35);
        for (var s = 0; s < len; s += 10) [1, -1].forEach(function (k) { wg.lineBetween(l.a[0] + ux * s + nx * l.w * k, l.a[1] + uy * s + ny * l.w * k, l.a[0] + ux * Math.min(len, s + 6) + nx * l.w * k, l.a[1] + uy * Math.min(len, s + 6) + ny * l.w * k); });
        // 날아올 쪽을 가리키는 화살표
        wg.fillStyle(0xff4a3a, on ? 1 : 0.4); var ax = ox + sx * 8, ay = oy + sy * 8;
        wg.fillTriangle(ax + sx * 6, ay + sy * 6, ax - nx * 4, ay - ny * 4, ax + nx * 4, ay + ny * 4);
      }
      if (l.st === 'fire') {
        if (l.t > 0) {
          l.acc += dt; while (l.acc > 0.03) { l.acc -= 0.03; l.tr.push({ s: -10, off: (Math.random() * 2 - 1) * (l.w - 1.5), sp: 520 + Math.random() * 220 }); }
          l.rat -= dt; if (l.rat <= 0) { l.rat = 0.075; noise(0.025, 1500 + Math.random() * 900, 1.2, 0.16); tone(110 + Math.random() * 30, 0.03, 'square', 0.025); }
          l.flash.setPosition(ox, oy).setAlpha(Math.random() < 0.5 ? 0.9 : 0.4);
          bg.fillStyle(0xffa040, 0.06); bg.fillPoints([{ x: l.a[0] + nx * l.w, y: l.a[1] + ny * l.w }, { x: l.b[0] + nx * l.w, y: l.b[1] + ny * l.w }, { x: l.b[0] - nx * l.w, y: l.b[1] - ny * l.w }, { x: l.a[0] - nx * l.w, y: l.a[1] - ny * l.w }], true);
          // 맞을 뻔했는지: 줄 안 + 참호 밖
          var px = m.x - l.a[0], py = m.y - 3 - l.a[1], along = px * ux + py * uy, perp = Math.abs(px * nx + py * ny);
          if (along > -2 && along < len + 2 && perp < l.w && !inF && self.safe <= 0) {
            self.shotHit++;
            self.backOff('총알이 빗발쳐요! 안전한 곳으로 물러났어요\n붉은 줄이 깜빡이면 줄 밖이나 모래주머니 참호로!', [255, 220, 150]);
          }
        } else l.flash.setAlpha(0);
        l.tr = l.tr.filter(function (b) {
          b.s += b.sp * dt; if (b.s > len + 14) return false;
          var hx = ox + sx * b.s + nx * b.off, hy = oy + sy * b.s + ny * b.off;
          bg.lineStyle(3, 0xff9a30, 0.35); bg.lineBetween(hx - sx * 14, hy - sy * 14, hx, hy);
          bg.lineStyle(1.2, 0xfff2b0, 1); bg.lineBetween(hx - sx * 9, hy - sy * 9, hx, hy);
          return true;
        });
      }
    });
  }
  shoot(i) {
    var self = this, T = this.ST.shots[i], k = this.k, FW = 112, FH = 74;
    this.wait = true; this.g.clear(); this.marks[i].setVisible(false); this.bang.setAlpha(0);
    tone(1800, 0.03, 'square', 0.05); tone(300, 0.06, 'square', 0.04, 0.03);
    var cx = Phaser.Math.Clamp(T.x, FW / 2, VW - FW / 2), cy = Phaser.Math.Clamp(T.y, FH / 2, VH - FH / 2);
    this.game.renderer.snapshotArea(Math.round((cx - FW / 2) * HD), Math.round((cy - FH / 2) * HD), FW * HD, FH * HD, function (im) {
      self.cameras.main.flash(160, 255, 255, 255);
      var c = mk(FW * HD, FH * HD), q = c.getContext('2d'); q.drawImage(im, 0, 0);
      var d = q.getImageData(0, 0, c.width, c.height), a = d.data;
      for (var j = 0; j < a.length; j += 4) { var v = a[j] * 0.3 + a[j + 1] * 0.59 + a[j + 2] * 0.11; a[j] = a[j + 1] = a[j + 2] = Math.min(255, v * 1.15); }
      q.putImageData(d, 0, 0);
      var key = 'vnShot' + k; if (self.textures.exists(key)) self.textures.remove(key); self.textures.addCanvas(key, c);
      SFX.ok();
      UI.develop(c.toDataURL(), T, k).then(function () {
        var ph = pic(self, VW / 2, VH / 2, key).setDepth(70).setScale(0.9 / HD);
        self.tweens.add({ targets: ph, x: self.thumbX(k), y: 28, scale: 0.22 / HD, angle: k % 2 ? 3 : -3, duration: 520, ease: 'Quad.Out' });
        self.got[i] = 1; self.k++; self.kk++; self.focus = 0; self.cur = -1; self.wait = false; self.target = null;
        self.cp = { x: T.x, y: T.y + T.r * 0.5 };
        self.shells = []; self.shellG.clear(); self.nextShell = self.t + 3;
        Object.keys(self.keys).forEach(function (kk) { self.keys[kk].reset(); });
      });
    });
  }
  endStage() {
    var self = this;
    this.over = true; this.g.clear(); this.shellG.clear(); this.warnG.clear(); this.bulG.clear(); this.lightG.clear(); this.shells = []; this.bang.setAlpha(0); this.ring.setVisible(false);
    this.lanes.forEach(function (l) { l.flash.setAlpha(0); });
    this.marks.forEach(function (mm) { mm.setVisible(false); });
    if (this.si === 0) {   // 2구역으로
      var bx = this.add.rectangle(VW / 2, VH / 2, 330, 92, 0x141222, 0.94).setStrokeStyle(3, 0xffd34a).setDepth(100);
      txt(this, VW / 2, VH / 2 - 26, this.kk >= this.ST.shots.length ? '1구역 취재 끝!' : '1구역 시간 끝!', 18, '#ffd34a').setOrigin(0.5).setDepth(101);
      txt(this, VW / 2, VH / 2 + 4, '다음은 2구역: 총알이 빗발치는 교전 지역', 12, '#f4eedd').setOrigin(0.5).setDepth(101);
      txt(this, VW / 2, VH / 2 + 26, '붉은 줄이 깜빡이면 줄 밖이나 모래주머니 참호로!', 10, '#ff9a8a').setOrigin(0.5).setDepth(101);
      SFX.card(); $('miniTip').classList.add('hidden');
      this.time.delayedCall(2800, function () { self.scene.restart({ si: 1, k: self.k, caught: self.caught, hit: self.hit, shotHit: self.shotHit }); });
      return;
    }
    S.mini.jungle = { shots: this.k, total: VN_NS, caught: this.caught, hit: this.hit, shot: this.shotHit }; save();
    endMini(this, this.k >= VN_NS ? '취재 완료!' : '시간 끝!', '현장 사진 ' + this.k + '장 · 이 전쟁은 1975년 북베트남의 승리로 끝나고 베트남은 통일되었어요', S.mini.jungle);
  }
  update(time, dtm) {
    if (this.over) return;
    var self = this, dt = Math.min(0.05, dtm / 1000), m = this.me, k = this.keys, ST = this.ST;
    // 헬리콥터는 멈춤 중에도 돈다
    if (ST.heli) {
      var L = ST.shots[2], ht = time / 1000, hx = L.x - 6 + Math.cos(ht * 0.5) * 22, hy = L.y - 26 + Math.sin(ht * 0.5) * 10;
      this.heli.setPosition(hx, hy).setRotation(ht * 0.5 + Math.PI); this.heliSh.setPosition(hx + 6, hy + 30);
      var ra = ht * 22; this.rotor.clear().lineStyle(1, 0xd8d8c8, 0.55);
      this.rotor.lineBetween(hx - Math.cos(ra) * 15, hy - Math.sin(ra) * 15, hx + Math.cos(ra) * 15, hy + Math.sin(ra) * 15);
      this.rotor.lineBetween(hx - Math.cos(ra + 1.57) * 15, hy - Math.sin(ra + 1.57) * 15, hx + Math.cos(ra + 1.57) * 15, hy + Math.sin(ra + 1.57) * 15);
    }
    if (this.wait) return;
    this.t += dt; if (this.safe > 0) this.safe -= dt;
    // 이동
    var vx = 0, vy = 0, moving = false;
    if (this.stun > 0) { this.stun -= dt; if (this.stun <= 0) m.setAngle(0); }
    else {
      if (k.LEFT.isDown || k.A.isDown) vx = -1; else if (k.RIGHT.isDown || k.D.isDown) vx = 1;
      if (k.UP.isDown || k.W.isDown) vy = -1; else if (k.DOWN.isDown || k.S.isDown) vy = 1;
      if (!vx && !vy && UI.joy && (UI.joy.x || UI.joy.y)) { vx = UI.joy.x; vy = UI.joy.y; }
      if (vx || vy) this.target = null;
      else if (this.target) { var tdx = this.target.x - m.x, tdy = this.target.y - m.y, td = Math.hypot(tdx, tdy); if (td < 2) this.target = null; else { vx = tdx / td; vy = tdy / td; } }
      if (vx || vy) {
        var len = Math.hypot(vx, vy), sp = (this.slow() ? 30 : 58) * dt * Math.min(1, len);
        m.x = Phaser.Math.Clamp(m.x + vx / len * sp, 8, VW - 8); m.y = Phaser.Math.Clamp(m.y + vy / len * sp, 52, VH - 4);
        if (vx) m.setFlipX(vx < 0); moving = true;
      }
    }
    var hid = this.hidden(), fox = this.inFox();
    m.setAlpha(hid ? 0.45 : 1).setScale(fox ? 0.52 : 0.62);
    this.shadow.setPosition(m.x, m.y + 0.5); this.ring.setPosition(m.x, m.y + 0.5);
    this.cam.setPosition(m.x + (m.flipX ? -2.5 : 2.5), m.y - 6).setVisible(this.stun <= 0 && !fox);
    // 경계등(1구역)
    var lg = this.lightG; lg.clear(); var lit = false;
    ST.tower.forEach(function (T) {
      var a = T.ph + self.t * T.sp;
      lg.fillStyle(0xfff0b0, 0.3); lg.slice(T.x, T.y, T.range, a - T.half, a + T.half, false); lg.fillPath();
      lg.lineStyle(1, 0xfff0b0, 0.5); lg.strokePath();
      lg.fillStyle(0xfff6d0, 0.22); lg.slice(T.x, T.y, T.range * 0.7, a - T.half * 0.55, a + T.half * 0.55, false); lg.fillPath();
      var dx = m.x - T.x, dy = m.y - 4 - T.y, dd = Math.hypot(dx, dy);
      if (dd < T.range && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - a)) < T.half) lit = true;
    });
    if (lit && !hid && this.safe <= 0 && this.stun <= 0) this.alert += dt / ST.alert; else this.alert = Math.max(0, this.alert - dt * 0.9);
    this.bang.setPosition(m.x, m.y - 12).setAlpha(Math.min(1, this.alert * 1.4));
    if (this.alert >= 1) { this.caught++; this.backOff('경계등에 들켰어요! 안전한 곳으로 물러나요\n수풀에 숨어서 불빛이 지나가길 기다려요', [255, 236, 170]); }
    // 총알 줄기
    this.lanesUpdate(dt);
    // 포탄 떨어질 곳(붉은 원)
    if (this.t > this.nextShell && Math.hypot(m.x - this.cp.x, m.y - this.cp.y) < 26) this.nextShell = this.t + 1;   // 출발점·찍은 곳 근처는 안전
    if (this.t > this.nextShell) { this.dropShell(); this.nextShell = this.t + ST.shell[0] + Math.random() * (ST.shell[1] - ST.shell[0]); }
    var sg = this.shellG; sg.clear();
    this.shells = this.shells.filter(function (s) {
      s.t += dt; var f = s.t / s.fuse;
      if (f >= 1) { self.boom(s); return false; }
      sg.fillStyle(0xd03020, 0.12 + 0.25 * f); sg.fillCircle(s.x, s.y, s.r * f);
      sg.lineStyle(1.5, 0xff5a3a, 0.5 + 0.5 * Math.abs(Math.sin(s.t * 10))); sg.strokeCircle(s.x, s.y, s.r);
      return true;
    });
    this.amb -= dt; if (this.amb <= 0) { this.ambient(); this.amb = this.si ? 1.4 + Math.random() * 1.8 : 3.5 + Math.random() * 3; }
    // 취재 지점: 원 안에서 멈춰 서면 초점이 맞고 찰칵
    var g = this.g; g.clear(); var here = -1;
    ST.shots.forEach(function (s, i) { if (!self.got[i] && Math.hypot(m.x - s.x, m.y - 3 - s.y) < s.r) here = i; });
    if (here !== this.cur) { this.cur = here; this.focus = 0; }
    if (here >= 0) {
      var S0 = ST.shots[here];
      if (!moving && this.stun <= 0) this.focus = Math.min(1, this.focus + dt / 0.9); else this.focus = Math.max(0, this.focus - dt * 1.5);
      var col = this.focus >= 1 ? 0x5dff8a : 0xffd34a, Lw = 34, Hh = 24;
      g.lineStyle(2, col, 1);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var cx = S0.x + s[0] * Lw, cy = S0.y + s[1] * Hh; g.lineBetween(cx, cy, cx - s[0] * 9, cy); g.lineBetween(cx, cy, cx, cy - s[1] * 7); });
      g.fillStyle(0x141222, 0.8).fillRect(S0.x - 24, S0.y + Hh + 4, 48, 5); g.fillStyle(col, 1).fillRect(S0.x - 24, S0.y + Hh + 4, 48 * this.focus, 5);
      if (this.focus >= 1) { this.shoot(here); return; }
    }
    if (moving && time - (this.lastStep || 0) > 260) { this.lastStep = time; SFX.step(); }
    var next = ST.shots.filter(function (s, i) { return !self.got[i]; }).map(function (s) { return s.s; });
    this.hud.setText('취재 사진 ' + this.k + '/' + VN_NS + (next.length ? ' · 남은 곳: ' + next.join(', ') : ''));
    this.bar.width = 140 * Math.max(0, 1 - this.t / ST.limit);
    if (this.kk >= ST.shots.length || this.t >= ST.limit) this.endStage();
  }
}

/* ---------------- 미니게임 ④ 1960 아프리카의 해: 취재 경쟁 ---------------- */
// 독립한 날짜 순서대로 17개국 소식이 들어온다. "타전!" 신호가 뜨면 누구보다 빨리 Space(또는 화면 톡)를 눌러 본부에 알린다.
// 다른 나라 기자(가상 인물)보다 빨리 보내면 '특종'. 늦어도 독립은 그대로 이루어진다(결과는 바뀌지 않음).
function drawFlag(x, f, w, h) {
  var t = f.t, c = f.c;
  if (t === 'v') { c.forEach(function (col, i) { R(x, col, w * i / 3, 0, w / 3 + 0.5, h); }); }
  else if (t === 'h') { c.forEach(function (col, i) { R(x, col, 0, h * i / 3, w, h / 3 + 0.5); }); }
  else if (t === 'togo') { for (var i = 0; i < 5; i++) R(x, i % 2 ? '#ffce00' : '#006a4e', 0, h * i / 5, w, h / 5 + 0.5); R(x, '#d21034', 0, 0, h * 3 / 5, h * 3 / 5); star(x, h * 3 / 10, h * 3 / 10, h * 0.2, '#ffffff'); }
  else if (t === 'mada') { R(x, '#ffffff', 0, 0, w / 3, h); R(x, '#fc3d32', w / 3, 0, w * 2 / 3, h / 2); R(x, '#007e3a', w / 3, h / 2, w * 2 / 3, h / 2); }
  else if (t === 'congoL') { R(x, '#0085ca', 0, 0, w, h); star(x, w / 2, h / 2, h * 0.32, '#f7d618'); for (var k = 0; k < 6; k++) star(x, w * 0.09, h * (0.1 + k * 0.16), h * 0.065, '#f7d618'); }
  else if (t === 'somalia') { R(x, '#4189dd', 0, 0, w, h); star(x, w / 2, h / 2, h * 0.3, '#ffffff'); }
  else if (t === 'dahomey') { R(x, '#008751', 0, 0, w * 0.4, h); R(x, '#fcd116', w * 0.4, 0, w * 0.6, h / 2); R(x, '#e8112d', w * 0.4, h / 2, w * 0.6, h / 2); }
  else if (t === 'niger') { R(x, '#e05206', 0, 0, w, h / 3); R(x, '#ffffff', 0, h / 3, w, h / 3); R(x, '#0db02b', 0, h * 2 / 3, w, h / 3); x.fillStyle = '#e05206'; x.beginPath(); x.arc(w / 2, h / 2, h * 0.13, 0, Math.PI * 2); x.fill(); }
  else if (t === 'car') { ['#003082', '#ffffff', '#289728', '#ffce00'].forEach(function (col, i) { R(x, col, 0, h * i / 4, w, h / 4 + 0.5); }); R(x, '#d21034', w * 0.4, 0, w * 0.2, h); star(x, w * 0.13, h * 0.125, h * 0.1, '#ffce00'); }
  else if (t === 'congoB') { poly(x, '#009543', [0, 0, w * 0.62, 0, 0, h]); poly(x, '#fbde4a', [w * 0.62, 0, w, 0, w, h * 0.0, w * 0.38, h, 0, h]); poly(x, '#dc241f', [w, 0, w, h, w * 0.38, h]); }
  else if (t === 'senegal') { R(x, '#00853f', 0, 0, w / 3, h); R(x, '#fdef42', w / 3, 0, w / 3 + 0.5, h); R(x, '#e31b23', w * 2 / 3, 0, w / 3, h); star(x, w / 2, h / 2, h * 0.17, '#00853f'); }
  else if (t === 'mali') {
    R(x, '#14b53a', 0, 0, w / 3, h); R(x, '#fcd116', w / 3, 0, w / 3 + 0.5, h); R(x, '#ce1126', w * 2 / 3, 0, w / 3, h);
    var cx = w / 2, u = h / 14; x.fillStyle = '#111';   // 카나가(사람 모양)
    x.fillRect(cx - u * 0.5, h * 0.2, u, h * 0.6); x.fillRect(cx - u * 2.5, h * 0.32, u * 5, u * 0.9); x.fillRect(cx - u * 2.5, h * 0.62, u * 5, u * 0.9);
    x.fillRect(cx - u * 2.5, h * 0.2, u * 0.9, h * 0.12); x.fillRect(cx + u * 1.6, h * 0.2, u * 0.9, h * 0.12);
    x.fillRect(cx - u * 2.5, h * 0.62, u * 0.9, h * 0.16); x.fillRect(cx + u * 1.6, h * 0.62, u * 0.9, h * 0.16);
  }
  else if (t === 'mauri') { R(x, '#00a95c', 0, 0, w, h); x.fillStyle = '#ffd700'; x.beginPath(); x.arc(w / 2, h * 0.46, h * 0.28, 0.05 * Math.PI, 0.95 * Math.PI); x.arc(w / 2, h * 0.34, h * 0.3, 0.92 * Math.PI, 0.08 * Math.PI, true); x.fill(); star(x, w / 2, h * 0.36, h * 0.11, '#ffd700'); }
  R(x, 'rgba(0,0,0,.35)', 0, h - 0.5, w, 0.5); R(x, 'rgba(0,0,0,.35)', w - 0.5, 0, 0.5, h);
}
var MONTH = ['', '1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
class Africa extends Phaser.Scene {
  constructor() { super('africa'); }
  create() {
    var self = this, webgl = this.game.renderer.type === Phaser.WEBGL;
    hdCam(this);
    var S0 = 3.05, AX = 30, AY = 22, LO = -20, LA = 38;
    function AP(lon, lat) { return { x: AX + (lon - LO) * S0, y: AY + (LA - lat) * S0 }; }
    this.over = false; this.i = -1; this.state = 'start'; this.st0 = 0; this.wins = 0; this.best = 99; this.times = []; this.L = D.africa;
    addBig(this, 'afBg2', VW, VH, function (x, cv) {
      x.fillStyle = grad(x, 0, 0, 0, VH, [[0, '#13355a'], [1, '#0d2440']]); x.fillRect(0, 0, VW, VH);
      // 땅 모양(2배 해상도)을 그린 뒤 위도에 따라 사막·초원·밀림 색을 입힌다
      var m = mk(VW * HD, VH * HD), mx = m.getContext('2d'); mx.scale(HD, HD); mx.fillStyle = '#fff'; mx.beginPath();
      window.LAND.forEach(function (ring) {
        var mn = 999, mxl = -999; for (var i = 0; i < ring.length; i += 2) { mn = Math.min(mn, ring[i]); mxl = Math.max(mxl, ring[i]); }
        if (mxl < -40 || mn > 80) return;
        for (var j = 0; j < ring.length; j += 2) { var p = AP(ring[j], ring[j + 1]); if (j === 0) mx.moveTo(p.x, p.y); else mx.lineTo(p.x, p.y); } mx.closePath();
      });
      mx.fill('evenodd');
      var W2 = VW * HD, H2 = VH * HD, md = mx.getImageData(0, 0, W2, H2).data, im = x.getImageData(0, 0, W2, H2), d = im.data;
      function isL(xx, yy) { return xx >= 0 && yy >= 0 && xx < W2 && yy < H2 && md[(yy * W2 + xx) * 4 + 3] > 110; }
      for (var yy = 0; yy < H2; yy++) for (var xx = 0; xx < 290 * HD; xx++) {
        var o = (yy * W2 + xx) * 4;
        if (!isL(xx, yy)) { if (isL(xx - 2, yy) || isL(xx + 2, yy) || isL(xx, yy - 2) || isL(xx, yy + 2)) { d[o] = 110; d[o + 1] = 180; d[o + 2] = 205; } else if ((xx + yy * 3) % 97 === 0) { d[o] = 40; d[o + 1] = 80; d[o + 2] = 120; } continue; }
        var n = vnoise(xx / 2, yy / 2, 7), lat = LA - (yy / HD - AY) / S0 + (vnoise(xx / 2 + 300, yy / 2, 16) - 0.5) * 9, c;
        if (Math.abs(lat) < 8) c = n > 0.55 ? [63, 143, 71] : [47, 122, 58];
        else if (Math.abs(lat) < 16 || lat < -16) c = n > 0.55 ? [201, 194, 98] : [176, 170, 80];
        else c = n > 0.55 ? [240, 213, 140] : [227, 192, 114];
        if (n > 0.48 && n < 0.52 && (xx + yy) % 2) c = c.map(function (v) { return Math.round(v * 0.94); });
        if (!isL(xx + 2, yy + 2)) c = c.map(function (v) { return Math.round(v * 0.62); });
        else if (!isL(xx - 2, yy - 2)) c = c.map(function (v) { return Math.min(255, v + 26); });
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
      x.putImageData(im, 0, 0);
      // 오른쪽 취재 데스크
      R(x, '#2a1a12', 290, 0, VW - 290, VH); R(x, '#3a271c', 290, 0, 2, VH);
      R(x, '#f6ecd2', 298, 26, 174, 30); R(x, '#d23c3c', 298, 26, 52, 30); R(x, '#1b1626', 298, 56, 174, 1);
      R(x, '#efe4c6', 298, 64, 174, 162); R(x, '#c8b88e', 298, 64, 174, 1);
      // 아래: 기자석
      R(x, 'rgba(10,14,28,.82)', 0, 222, 290, 48); R(x, '#5a3c22', 0, 252, 290, 18); R(x, '#7a5434', 0, 252, 290, 1);
    });
    pic(this, 0, 0, 'afBg2').setOrigin(0);
    this.AP = AP;
    txt(this, 145, 6, '1960 · 아프리카 독립 소식 취재 경쟁', 11, '#f4eedd').setOrigin(0.5, 0).setDepth(30);
    txt(this, 324, 30, '1960', 11, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    this.mon = txt(this, 324, 41, '', 11, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    this.cnt = txt(this, 412, 35, '', 11, '#1b1626', { strokeThickness: 0 }).setOrigin(0.5, 0).setDepth(20);
    this.score = txt(this, 385, 8, '', 11, '#ffd34a').setOrigin(0.5, 0).setDepth(30);
    // 국기 그림(크게·작게)
    this.L.forEach(function (c, i) {
      addBig(self, 'afF' + i, 60, 40, function (x) { drawFlag(x, c.flag, 60, 40); });
      addBig(self, 'afS' + i, 12, 8, function (x) { drawFlag(x, c.flag, 12, 8); });
    });
    // 기자석: 나 + 다른 나라 기자 셋
    var crew = [{ name: '나(외교관)', col: '#2f3550', hc: '#3a2a1d', me: 1 }].concat(D.rivals);
    addBig(this, 'afKey', 16, 6, function (x) { R(x, '#2a2a30', 0, 2, 16, 4); R(x, '#4a4a55', 0, 2, 16, 1); R(x, '#b08a3a', 6, 0, 4, 2); });
    this.crew = crew.map(function (r, i) {
      var cx = 38 + i * 70, key = 'afP' + i;
      if (self.textures.exists(key)) self.textures.remove(key);
      self.textures.addCanvas(key, personCv({ coat: r.col, hair: r.hc, tie: r.me ? '#d23c3c' : undefined, hat: r.me ? 'fedora' : undefined, hatc: '#4a4a44', band: '#d23c3c', arm: 'hold' }));
      var p = self.add.image(cx, 252, key).setOrigin(0.5, 1).setDepth(25);
      pic(self, cx, 251, 'afKey').setDepth(26);
      var nm = txt(self, cx, 255, r.name, 9, r.me ? '#ffd34a' : '#f4eedd', { strokeThickness: 2 }).setOrigin(0.5, 0).setDepth(27);
      var bub = txt(self, cx, 219, '', 11, '#141222', { backgroundColor: '#ffd34a', padding: { x: 3, y: 1 }, strokeThickness: 0 }).setOrigin(0.5, 1).setDepth(28).setVisible(false);
      return { r: r, p: p, nm: nm, bub: bub, x: cx };
    });
    this.big = txt(this, 145, 120, '', 22, '#ffd34a', { align: 'center' }).setOrigin(0.5).setDepth(60).setAlpha(0);
    this.sub = txt(this, 145, 184, '', 11, '#f4eedd', { align: 'center', wordWrap: { width: 270 } }).setOrigin(0.5).setDepth(60);
    // 결과 카드(오른쪽)
    this.card = this.add.container(0, 0).setDepth(40).setVisible(false);
    this.cFlag = pic(this, 385, 92, 'afF0');
    this.cName = txt(this, 385, 118, '', 15, '#1b1626', { strokeThickness: 0, align: 'center', wordWrap: { width: 166 } }).setOrigin(0.5, 0);
    this.cNow = txt(this, 385, 136, '', 9, '#6a5c44', { strokeThickness: 0 }).setOrigin(0.5, 0);
    this.cDate = txt(this, 385, 150, '', 12, '#d23c3c', { strokeThickness: 0 }).setOrigin(0.5, 0);
    this.cFrom = txt(this, 385, 166, '', 10, '#1b1626', { strokeThickness: 0 }).setOrigin(0.5, 0);
    this.cNote = txt(this, 385, 182, '', 9, '#5a4e3a', { strokeThickness: 0, align: 'center', wordWrap: { width: 166 }, lineSpacing: 1 }).setOrigin(0.5, 0);
    this.card.add([this.cFlag, this.cName, this.cNow, this.cDate, this.cFrom, this.cNote]);
    this.wait = txt(this, 385, 130, '', 11, '#6a5c44', { strokeThickness: 0, align: 'center', wordWrap: { width: 160 } }).setOrigin(0.5).setDepth(40);
    txt(this, 385, 232, '국기는 독립하던 1960년 무렵의 모양이에요.\n늦게 보내도 독립은 그대로 이루어져요.', 9, '#c8b88e', { strokeThickness: 0, align: 'center', lineSpacing: 2 }).setOrigin(0.5, 0).setDepth(20);
    this.keys = this.input.keyboard.addKeys('SPACE,ENTER', false);
    this.input.on('pointerdown', function () { self.hit = true; });
    showTip(TT('"<b>타전!</b>" 신호가 뜨면 누구보다 빨리 <b>Space</b>! 다른 나라 기자보다 먼저 보내면 <b>특종</b>', '"<b>타전!</b>" 신호가 뜨면 누구보다 빨리 <b>화면을 톡</b>! 다른 나라 기자보다 먼저 보내면 <b>특종</b>'));
    if (!LOW) addVig(this, 0.25);
    this.next();
  }
  pin(i, on) {
    var c = this.L[i], p = this.AP(c.lon, c.lat);
    if (on === 'ring') {
      if (this.ring) this.ring.destroy();
      this.ring = this.add.circle(p.x, p.y, 5).setStrokeStyle(2, 0xffd34a).setDepth(9);
      this.tweens.add({ targets: this.ring, scale: { from: 0.6, to: 3 }, alpha: { from: 1, to: 0.1 }, duration: 700, repeat: -1 });
      return;
    }
    if (this.ring) { this.ring.destroy(); this.ring = null; }
    this.add.rectangle(p.x, p.y + 1, 0.5, 10, 0x3a2a1a).setOrigin(0.5, 1).setDepth(10);
    var f = pic(this, p.x + 0.25, p.y - 9, 'afS' + i).setOrigin(0, 0).setDepth(11).setScale(0.1 / HD, 1 / HD);
    this.tweens.add({ targets: f, scaleX: 1 / HD, duration: 380, ease: 'Back.Out' });
    var d = this.add.circle(p.x, p.y + 1, 1.5, this.res && this.res.win ? 0xffd34a : 0xf4eedd).setDepth(10);
  }
  next() {
    var self = this;
    this.i++; this.hit = false; this.card.setVisible(false); this.big.setAlpha(0);
    this.crew.forEach(function (c) { c.bub.setVisible(false); c.p.setY(252); });
    if (this.i >= this.L.length) return this.finish();
    var c = this.L[this.i];
    this.mon.setText(MONTH[c.m]); this.cnt.setText('독립 소식 ' + (this.i + 1) + ' / ' + this.L.length);
    this.wait.setText('다음 소식을 기다리는 중…\n\n신호가 뜨기 전에 누르면\n부정 출발이에요.').setVisible(true);
    this.sub.setText('');
    this.state = 'wait'; this.goAt = this.time.now + 900 + Math.random() * 1500; this.early = false;
    tone(660, 0.05, 'square', 0.02);
  }
  go() {
    var self = this, c = this.L[this.i];
    this.state = 'go'; this.t0 = this.time.now; this.hit = false;
    this.rt = D.rivals.map(function (r, k) { return 0.38 + k * 0.07 + Math.random() * 0.4; });
    this.sent = [false, false, false];
    this.big.setText('타전!').setAlpha(1).setScale(1.8); this.tweens.add({ targets: this.big, scale: 1, duration: 160, ease: 'Back.Out' });
    this.sub.setText('속보: ' + MONTH[c.m] + ' ' + c.d + '일, 아프리카에서 새 나라가 독립!');
    this.cameras.main.flash(90, 255, 230, 140);
    this.wait.setVisible(false);
    this.pin(this.i, 'ring');
    tone(1320, 0.12, 'square', 0.05); tone(1760, 0.12, 'square', 0.04, 0.1);
  }
  resolve(myT) {
    var self = this, c = this.L[this.i], all = [{ k: -1, t: myT }].concat(this.rt.map(function (t, k) { return { k: k, t: t }; }));
    all.sort(function (a, b) { return a.t - b.t; });
    var rank = all.findIndex(function (a) { return a.k === -1; }) + 1, win = rank === 1;
    this.res = { win: win }; if (win) this.wins++; if (isFinite(myT)) this.best = Math.min(this.best, myT);
    this.times.push(isFinite(myT) ? Math.round(myT * 1000) : null);
    this.state = 'card'; this.cardAt = this.time.now;
    this.big.setText(win ? '특종!' : rank + '등').setColor(win ? '#ffd34a' : '#f4eedd').setAlpha(1);
    var first = all[0].k === -1 ? '내가 가장 먼저 보냈어요!' : D.rivals[all[0].k].name + '가 먼저 보냈어요.';
    this.sub.setText((this.early ? tr('부정 출발! ') : '') + tr(first) + (isFinite(myT) ? tr('  (나 ' + myT.toFixed(2) + '초)') : ''));
    if (win) { SFX.ok(); var me = this.crew[0]; this.tweens.add({ targets: me.p, y: 246, duration: 120, yoyo: true, repeat: 1 }); } else tone(330, 0.1, 'triangle', 0.04);
    this.pin(this.i);
    this.cFlag.setTexture('afF' + this.i);
    this.cName.setText(c.n); this.cNow.setText(c.now ? '(' + c.now + ')' : '');
    this.cDate.setText('1960년 ' + MONTH[c.m] + ' ' + c.d + '일 독립'); this.cFrom.setText(c.from + '의 지배에서 벗어남');
    this.cNote.setText(c.note || '');
    var b = this.cName.getBounds(), y = b.bottom + 2;
    this.cNow.setY(y); if (c.now) y += 12; this.cDate.setY(y + 2); this.cFrom.setY(y + 18); this.cNote.setY(y + 34);
    this.card.setVisible(true).setAlpha(0); this.tweens.add({ targets: this.card, alpha: 1, duration: 200 });
    SFX.stamp();
  }
  finish() {
    this.over = true; this.state = 'end';
    S.mini.africa = { rec: this.wins, total: this.L.length, best: this.best < 99 ? Math.round(this.best * 1000) : null }; save();
    endMini(this, '아프리카의 해!', '1960년 한 해에 17개국이 독립했어요 · 특종 ' + this.wins + '개', S.mini.africa);
  }
  update(time) {
    if (this.over) return;
    var self = this, press = Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || Phaser.Input.Keyboard.JustDown(this.keys.ENTER) || this.hit; this.hit = false;
    this.score.setText('특종 ' + this.wins + '개');
    if (this.state === 'wait') {
      if (press && !this.early) { this.early = true; SFX.bad(); this.wait.setText('앗, 아직 소식이 없어요!\n(부정 출발 · 이번 소식은 늦게 보내져요)'); }
      if (time >= this.goAt) this.go();
    } else if (this.state === 'go') {
      var el = (time - this.t0) / 1000;
      this.rt.forEach(function (t, k) { if (!self.sent[k] && el >= t) { self.sent[k] = true; var cr = self.crew[k + 1]; cr.bub.setText('타전!').setVisible(true); self.tweens.add({ targets: cr.p, y: 249, duration: 70, yoyo: true }); tone(900 + k * 120, 0.04, 'square', 0.02); } });
      if (press && !this.early) { var me = this.crew[0]; me.bub.setText('타전!').setVisible(true); tone(1500, 0.05, 'square', 0.04); this.resolve(el); }
      else if (el > 1.6) this.resolve(Infinity);
    } else if (this.state === 'card') {
      if (time - this.cardAt > 3200 || (press && time - this.cardAt > 700)) this.next();
    }
  }
}

/* ---------------- 화면(HTML) 진행 ---------------- */
var UI = window.CWUI = {
  busy: false, playing: false, _mini: null, era: 0,
  map: function () { return MAP; },
  mapReady: function () { $('startMsg').textContent = ''; },
  arrive: function (i) { var q = D.quests[i]; UI.busy = true; UI.runQuest(q).then(function () { UI.busy = !$('report').classList.contains('hidden'); }); },
  runQuest: function (q) {
    var res = { tries: 0, hint: 0, ok: true, fails: [] };
    var p = UI.setEra(q.yr).then(function () { return q.scene ? UI.scene(q) : null; }).then(function () { return UI.dialog(q.lines, q.link); });
    if (q.mini) p = p.then(function () { return UI.miniIntro(q.mini); }).then(function () { return UI.startMini(q.mini); }).then(function () { return UI.dialog(q.after || []); });
    q.parts.forEach(function (part, pi) { p = p.then(function () { return UI.quiz(q, part, pi); }).then(function (r) { res.tries += r.tries; res.hint = Math.max(res.hint, r.hint); if (!r.ok) res.ok = false; }); });
    return p.then(function () {
      S.res[q.id] = res; if (S.clues.indexOf(q.clue) < 0) S.clues.push(q.clue); S.idx = q.id; save();
      UI.updateHud();
      return UI.clue(q.clue);
    }).then(function () {
      if (q.id === 2) MAP.showCurtain();
      var bi = -1; D.blocs.forEach(function (st, k) { if (st.q === q.id) bi = k; });
      return (bi > -1 ? MAP.paintBloc(bi, true) : Promise.resolve()).then(function () { return q.id; });
    }).then(function () {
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
        $('dlgName').textContent = who === 'note' ? '기록 메모' : who === 'hero' ? '나(' + ['신입 외교관', '외교관 8년 차', '선임 외교관', '선임 외교관 · 경력 19년'][UI.era || 0] + ')' : D.npcs[who].name; $('dlgName').className = who === 'note' ? 'note' : who === 'hero' ? 'hero' : '';
        full = L.t; var n = 0, el = $('dlgText'); el.textContent = '';
        var lk = $('dlgLink'); if (link && i === lines.length - 1) { lk.textContent = link.t + ' ↗'; lk.href = link.href; lk.classList.remove('hidden'); } else lk.classList.add('hidden');
        clearInterval(typing); typing = null;
        // 크롬 번역 중에는 한 글자씩 쓰면 번역기가 매번 다시 번역해 글자가 뒤죽박죽이 된다 → 한 번에 보여 준다
        if (TRX()) { el.textContent = full; return; }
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
  // 시대가 바뀌면 주인공 모습(지도 인물·대화 그림)을 바꾸고, 바뀐 모습을 카드로 보여 준다
  applyEra: function (e) {
    UI.era = e;
    if (MAP && MAP.textures && MAP.textures.exists('dip')) { var t = MAP.textures.get('dip'); drawDip(t.getSourceImage(), e); t.refresh(); }
    if (!$('cutL').classList.contains('hidden')) UI.paint($('cutL'), 'hero');
  },
  setEra: function (yr) {
    if (yr) $('yrLbl').innerHTML = '<b>' + yr + '</b>년';
    var e = eraOf(yr || 1947), old = UI.era;
    if (e === old) return Promise.resolve();
    UI.applyEra(e);
    var a = D.eras[old], b = D.eras[e], back = e < old;
    return UI.card(null, back ? yr + '년 · 다시 1950년대로' : yr + '년 · 시간이 흘렀어요', b.label,
      '<div class="eras"><figure><img src="' + a.img + '" alt=""><figcaption>' + esc(a.label) + '</figcaption></figure><b>' + (back ? '◀' : '▶') + '</b><figure class="now"><img src="' + b.img + '" alt=""><figcaption>' + esc(b.label) + '</figcaption></figure></div>' +
      '<p>' + (back ? '3장은 <b>같은 시기(1947~1960년)</b> 아시아·아프리카에서 새로 독립한 나라들의 이야기예요. 사건이 일어난 그 시대의 모습으로 기록해요.' : '세계를 돌며 기록하는 사이 신입 외교관도 경력을 쌓았어요. 이제 <b>' + yr + '년</b>의 일을 기록하러 갑니다.') + '</p>' +
      '<p class="cr">주인공 그림은 AI로 그린 가상 인물이에요.</p>', '출장 계속 ▶');
  },
  paint: function (slot, key) {   // 그림 초상(사진풍)이 있으면 쓰고, 없으면 SVG 초상
    var b = slot.querySelector('.band'), f = slot.querySelector('.fig'), src = key === 'hero' ? D.eras[UI.era].img : D.people && D.people[key];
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
      '<p>이번에는 <b>구름이 4개</b>예요. 보급품이 구름 속으로 들어가면 사라지니, 구름 사이로 떨어뜨려요.</p>' +
      '<p class="cr">게임용으로 단순하게 만들었어요. 실제로는 수송기가 비행장에 내려앉아 짐을 내렸어요.</p>', '수송 시작 ▶');
    if (name === 'telegram') return UI.card('img/scenes/q5.jpg', '미니게임 · 1962 쿠바', '본부로 보낼 전보 받기',
      '<p>소식이 쏟아지는데, 그중에는 <b>잘못된 소문</b>도 섞여 있어요.</p>' +
      TT('<p><b>← →</b> 또는 마우스로', '<p>화면을 <b>좌우로 끌어</b>') + ' 전보함을 움직여 <b>사실인 낱말만</b> 받으세요. 6개를 모으면 전보 완성!</p>', '전보 받기 시작 ▶');
    if (name === 'photo') return UI.card('img/scenes/beijing.jpg', '미니게임 · 1949 베이징', '선포식 사진 찍기',
      '<p>국공 내전에서 승리한 공산당이 <b>중화 인민 공화국</b>의 수립을 선포하는 날이에요. 기자와 함께 이 순간을 사진으로 남겨요.</p>' +
      TT('<p>방향키(또는 마우스)로 사진기를 움직여 <b>노란 ▼</b>가 가리키는 장면에 맞추고, 틀이 <b>초록</b>이 되면 <b>Space</b>(또는 클릭)로 찍어요.</p>', '<p>화면을 <b>손가락으로 끌어</b> 사진기를 <b>노란 ▼</b>가 가리키는 장면에 맞추고, 손을 떼고 기다려 틀이 <b>초록</b>이 되면 오른쪽 아래 <b>찰칵</b> 버튼을 눌러요.</p>') +
      '<p>찍을 장면은 <b>① 선포하는 사람 → ② 처음 오르는 새 국기 → ③ 광장의 사람들</b>. 한 장 찍을 때마다 사진을 인화하면 <b>그날의 실제 기록 사진</b>으로 바뀌어요. 첫 장면은 교과서 218쪽 사진과 같은 순간이에요!</p>' +
      '<p class="cr">게임 그림은 일반적인 모습이에요. 실제 인물은 기록 사진으로만 보여 줘요.</p>', '사진기 들기 ▶');
    if (name === 'africa') return UI.card(null, '미니게임 · 1960 아프리카', '독립 소식 취재 경쟁',
      '<p>1960년, 아프리카에서 독립 소식이 날짜 순서대로 잇따라 들어와요. 런던·파리·모스크바에서 온 기자들도 소식을 기다리고 있어요.</p>' +
      '<p>화면에 <b>"타전!"</b>이 뜨는 순간 ' + TT('<b>Space</b>', '<b>화면을 톡</b>') + '! 누구보다 먼저 본부에 알리면 <b>특종</b>이에요. 신호보다 먼저 누르면 부정 출발!</p>' +
      '<p>소식마다 <b>그 나라의 국기, 이름, 실제 독립 날짜</b>가 나와요. 17개국을 모두 지켜보세요.</p>' +
      '<p class="cr">교과서 220쪽은 "1960년에 17개국 독립"까지 다뤄요. 나라 이름·날짜·국기(1960년 무렵 모양)는 더 알아보기 자료예요. 늦게 보내도 독립은 그대로 이루어져요.</p>', '취재 시작 ▶');
    if (name === 'jungle') return UI.card('img/scenes/vn_heli.jpg', '미니게임 · 베트남 전쟁', '종군 기자 현장 취재',
      '<p>냉전이 <b>실제 전쟁(열전)</b>이 된 베트남. <b>종군 기자</b>가 되어 현장에 들어가요. 총은 없어요. <b>사진기</b>뿐!</p>' +
      TT('<p><b>← ↑ ↓ →</b>(또는 마우스 클릭)로 움직여', '<p><b>이동판</b>(또는 화면 톡)으로 움직여') + ' <b>노란 ▼</b>에서 <b>멈춰 서면</b> 찰칵! <b>1구역 정글 마을</b> 3장 + <b>2구역 교전 지역</b> 3장, 모두 <b>6장</b>. 사진은 <b>실제 기록 사진</b>으로 인화돼요.</p>' +
      '<p><b>경계등</b>은 <b>수풀</b>에 숨어 피하고, <b>붉은 원</b>(포탄)은 얼른 벗어나요. <b>깜빡이는 붉은 줄</b>은 곧 총알이 빗발칠 곳! 줄 밖이나 <b>모래주머니 참호</b>로 피해요.</p>' +
      '<p class="cr">게임 그림은 일반적인 모습이고, 쏘는 사람은 그리지 않았어요. 기자는 결과를 바꿀 수 없어요. 이 전쟁은 1975년 북베트남의 승리로 끝나고 베트남은 통일되었어요(교과서 219쪽).</p>', '취재 시작 ▶');
    if (name === 'typing') return UI.card('img/scenes/q8.jpg', '미니게임 · 1955 반둥', '회의록 타자 치기',
      '<p>회의장 안내원이 회의록 정리를 부탁했어요. 1950년대 회의장의 <b>타자기</b>로, 문장 속 <b>노란 낱말</b>을 그대로 쳐서 회의록을 완성해요.</p>' +
      '<p>한 글자 칠 때마다 타자기가 찰칵! 한 줄을 다 치면 "땡" 하고 다음 줄로 넘어가요. 띄어쓰기는 틀려도 괜찮아요. 6줄을 완성하면 성공!</p>', '타자기 앞에 앉기 ▶');
    return Promise.resolve();
  },
  startMini: function (name) {
    MUS.play('mini'); $('joy').classList.add('off'); UI.joy.reset();
    if (name === 'jungle') $('joy').classList.remove('off');   // 베트남 취재는 걸어 다니므로 이동판을 쓴다
    if (name === 'typing') return UI.typing();
    return new Promise(function (done) {
      UI._mini = done; MAP.scene.pause(); MAP.scene.setVisible(false); $('hud').classList.add('hidden');
      MAP.scale.setGameSize(VW * HD, VH * HD);   // 미니게임은 2배 해상도
      MAP.scene.launch(name, {});   // 빈 데이터를 꼭 넘긴다(베트남 2구역에서 다시 시작한 데이터가 남지 않게)
    });
  },
  miniDone: function () { MAP.scale.setGameSize(VW, VH); if (!UI.practicing) { MUS.chapter(); $('hud').classList.remove('hidden'); } MAP.scene.setVisible(true); MAP.scene.resume(); var f = UI._mini; UI._mini = null; if (f) f(); },
  // 시작 화면의 '미니게임 체험': 출장 기록(S.mini)은 건드리지 않고 미니게임만 해 본다
  practiceList: [
    { n: 'airlift', q: '③ 베를린', y: '1948', t: '하늘길로 보급품 나르기', d: '육로가 막힌 서베를린에 수송기로 보급품 떨어뜨리기', img: 'img/scenes/q3.jpg' },
    { n: 'photo', q: '④ 베이징', y: '1949', t: '선포식 사진 찍기', d: '중화 인민 공화국 수립을 선포하는 날의 장면 찍기', img: 'img/scenes/beijing.jpg' },
    { n: 'telegram', q: '⑥ 쿠바', y: '1962', t: '본부로 보낼 전보 받기', d: '쏟아지는 소식 가운데 사실인 낱말만 받기', img: 'img/scenes/q5.jpg' },
    { n: 'jungle', q: '⑦ 베트남', y: '1964~1975', t: '종군 기자 현장 취재', d: '경계등·총알·포탄을 피해 현장 사진 6장 찍기', img: 'img/scenes/vn_heli.jpg' },
    { n: 'africa', q: '⑧ 카이로', y: '1960', t: '독립 소식 취재 경쟁', d: '"타전!"이 뜨면 누구보다 먼저 독립 소식 알리기', img: null },
    { n: 'typing', q: '⑨ 반둥', y: '1955', t: '회의록 타자 치기', d: '1950년대 타자기로 회의록 완성하기', img: 'img/scenes/q8.jpg' }
  ],
  openPractice: function () {
    $('pList').innerHTML = UI.practiceList.map(function (m, i) {
      return '<button class="pitem" type="button" data-i="' + i + '">' +
        (m.img ? '<img class="pimg" src="' + m.img + '" alt="" loading="lazy">' : '<div class="pimg ptxt">1960<small>아프리카의 해</small></div>') +
        '<div class="pinfo"><small>' + esc(m.q) + ' · ' + esc(m.y) + '</small><b>' + esc(m.t) + '</b><span>' + esc(m.d) + '</span></div></button>';
    }).join('');
    $('pList').querySelectorAll('.pitem').forEach(function (b) { b.onclick = function () { SFX.tick(); UI.practice(UI.practiceList[+b.dataset.i].n); }; });
    $('practice').classList.remove('hidden'); $('backLink').classList.add('hidden');
    var f = $('pList').querySelector('.pitem'); if (f) f.focus();
  },
  closePractice: function () { $('practice').classList.add('hidden'); $('backLink').classList.remove('hidden'); $('miniBtn').focus(); },
  practice: function (name) {
    if (!MAP) { $('startMsg').textContent = '지도를 그리는 중이에요. 잠시 뒤 다시 눌러 주세요.'; return; }
    var keep = JSON.stringify(S.mini || {});
    UI.practicing = name; UI.busy = true; audio();
    $('practice').classList.add('hidden'); $('start').classList.add('hidden'); $('backLink').classList.add('hidden');
    UI.miniIntro(name).then(function () {
      if (name !== 'typing') $('pqBtn').classList.remove('hidden');
      return UI.startMini(name);
    }).then(function () {
      try { S.mini = JSON.parse(keep); } catch (e) { S.mini = {}; }
      save();
      UI.practicing = false; UI.busy = false;
      $('pqBtn').classList.add('hidden'); $('hud').classList.add('hidden'); $('joy').classList.add('off');
      $('start').classList.remove('hidden'); $('practice').classList.remove('hidden');
      MUS.play('title');
      var b = $('pList').querySelector('.pitem[data-i="' + UI.practiceList.map(function (m) { return m.n; }).indexOf(name) + '"]'); if (b) b.focus();
    });
  },
  // 체험 중 '그만하기': 인화 창이 열려 있으면 먼저 닫고, 장면을 멈춘 뒤 목록으로
  quitPractice: function () {
    var n = UI.practicing; if (!n || n === 'typing' || !MAP) return;
    var sc = MAP.scene.get(n); if (!sc || !sc.sys.isActive() || sc.over) return;
    if (!$('develop').classList.contains('hidden')) { $('dvGo').disabled = false; $('dvGo').click(); }
    setTimeout(function () { if (!MAP.scene.isActive(n)) return; MAP.scene.stop(n); $('miniTip').classList.add('hidden'); $('develop').classList.add('hidden'); UI.miniDone(); }, 40);
  },
  // 반둥 회의록: 1950년대 타자기. 입력칸 하나를 계속 쓰고(휴대폰 키보드가 닫히지 않게), 칠 때마다 타자 소리·글쇠·활자대가 움직인다.
  typing: function () {
    return new Promise(function (done) {
      var w = $('typing'), box = $('twBox'), L = D.typing, i = 0, skip = 0, t0 = Date.now(), lastLen = 0, composing = false, commitT = null, tiles = TRX();
      var vv = window.visualViewport, h0 = Math.max(window.innerHeight, vv ? vv.height : 0);
      function norm(v) { return String(v).replace(/[\s·.,]/g, ''); }
      function fit() {
        if (!vv) return;
        var kb = vv.height < h0 - 120;
        w.classList.toggle('kbopen', kb);
        w.style.top = kb ? vv.offsetTop + 'px' : ''; w.style.height = kb ? vv.height + 'px' : ''; w.style.bottom = kb ? 'auto' : '';
      }
      if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
      w.classList.remove('hidden'); UI.busy = true;
      var ROWS = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
      box.innerHTML = '<div class="twh"><b>1955 반둥 · 아시아·아프리카 회의 회의록</b><span id="twCnt"></span></div>' +
        '<div class="tmach notranslate" id="twMach" translate="no">' +
        '<div class="tpaperw"><div class="tpaper" id="twP"></div></div>' +
        '<div class="troller"><span class="tknob l"></span><i></i><span class="tknob r"></span><b class="tlever" id="twLever"></b></div>' +
        '<div class="tbody"><div class="tbars" id="twBars">' + Array(13).join('<i></i>') + '</div><span class="tbrand">ROYAL-1955 (가상)</span>' +
        '<div class="tkeys" id="twKeys">' + ROWS.map(function (r, n) { return '<div class="tkrow" style="padding-left:' + (n * 14) + 'px">' + r.split('').map(function (k) { return '<span class="tk">' + k + '</span>'; }).join('') + '</div>'; }).join('') +
        '<div class="tkrow"><span class="tk sp"></span></div></div></div></div>' +
        '<div class="twi" id="twRow"><input class="inp" id="twIn" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="회의록 낱말 치기"><button class="btn ghost" type="button" id="twSkip">넘기기</button></div>' +
        '<div class="twtiles hidden notranslate" id="twTiles" translate="no"></div>' +
        '<p class="note" id="twMsg">노란 낱말을 그대로 치세요. 띄어쓰기는 틀려도 괜찮아요. 다 치면 "땡!" 하고 다음 줄로 넘어가요.</p>' +
        '<p class="note"><button class="btn ghost" type="button" id="twMode" style="min-height:34px;font-size:13px;padding:2px 10px">' + (tiles ? '키보드로 치기' : '글자 카드로 치기(한글 자판이 어려우면)') + '</button></p>' +
        '<div class="actions hidden" id="twEnd"><button class="btn" type="button" id="twGo">계속 ▶</button></div>';
      var inp = $('twIn'), keys = box.querySelectorAll('#twKeys .tk'), bars = box.querySelectorAll('#twBars i'), paper = $('twP'), done_ = [];
      function line(cur, val) {
        var m = /^(.*)\[(.+?)\](.*)$/.exec(cur.s), typed = val || '', rest = cur.w.slice(Math.min(cur.w.length, typed.length));
        return '<p class="now"><span class="ink">' + esc(m[1]) + '</span><mark><span class="ink">' + esc(typed) + '</span><span class="caret"></span><span class="guide">' + esc(rest) + '</span></mark><span class="ghost">' + esc(m[3]) + '</span></p>';
      }
      function draw() {
        var cur = L[i];
        $('twCnt').textContent = cur ? (i + 1) + ' / ' + L.length : '완성';
        paper.innerHTML = done_.map(function (l) { return '<p class="done">' + esc(l) + '</p>'; }).join('') + (cur ? line(cur, inp.value) : '<p class="fin">— 회의록 완성 —</p>');
        paper.style.transform = 'translateY(' + (-Math.max(0, done_.length - 2) * 30) + 'px)';
        if (cur) { inp.placeholder = '노란 낱말: ' + cur.w; drawTiles(cur); fit(); return; }
        inp.blur(); $('twRow').classList.add('hidden'); $('twMsg').classList.add('hidden'); $('twTiles').classList.add('hidden'); $('twMode').parentNode.classList.add('hidden'); $('twEnd').classList.remove('hidden');
        SFX.fanfare();
        S.mini.typing = { done: L.length - skip, total: L.length, sec: Math.round((Date.now() - t0) / 1000) }; save();
        $('twGo').onclick = function () {
          if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
          w.classList.add('hidden'); w.classList.remove('kbopen'); w.style.top = w.style.height = w.style.bottom = '';
          if (!UI.practicing) MUS.chapter(); done(S.mini.typing);
        };
      }
      // 글쇠 하나가 눌리고 활자대가 종이를 때린다
      function strike(soft) {
        var k = keys[(Math.random() * (keys.length - 1)) | 0], b = bars[(Math.random() * bars.length) | 0];
        k.classList.remove('on'); void k.offsetWidth; k.classList.add('on');
        b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
        var m = $('twMach'); m.classList.remove('jolt'); void m.offsetWidth; m.classList.add('jolt');
        if (soft) SFX.typeSoft(); else SFX.type();
      }
      function next(ok) {
        var cur = L[i]; if (!cur) return;
        if (!ok) skip++;
        clearTimeout(commitT); commitT = null;
        done_.push(cur.s.replace(/[\[\]]/g, '')); i++; lastLen = 0;
        SFX.bell(); setTimeout(SFX.ret, 260);
        var lv = $('twLever'); lv.classList.remove('pull'); void lv.offsetWidth; lv.classList.add('pull');
        $('twMsg').textContent = ok ? '땡! 다음 줄로 넘어가요.' : '이 줄은 넘겼어요.';
        inp.value = ''; draw();
      }
      /* 한글 입력(조합) 처리
         예전: 마지막 글자를 '조합하는 중'에 정답으로 보고 입력칸을 비워서, 아직 끝나지 않은 글자가 다음 줄에 다시 들어가
         "국국"처럼 겹쳐 쳐졌다. 이제는 조합이 끝난 뒤(compositionend)에만 정답을 확인한다.
         조합 중에 정답과 같아지면 잠깐 기다렸다가 입력칸에서 잠시 손을 떼게 해(blur) 글자를 확정한다. */
      function matches() { var cur = L[i]; return !!cur && norm(inp.value) === norm(cur.w); }
      function check() { if (matches()) { next(true); return true; } return false; }
      function commitSoon() {
        clearTimeout(commitT);
        commitT = setTimeout(function () {
          commitT = null;
          if (!composing || !matches()) return;
          if (TOUCH) { $('twMsg').textContent = '다 쳤어요! 띄어쓰기(Space)나 완료를 누르면 다음 줄로 넘어가요.'; return; }
          inp.blur(); setTimeout(function () { composing = false; inp.focus(); check(); }, 0);   // blur 하면 조합 중인 글자가 확정된다
        }, 350);
      }
      inp.addEventListener('compositionstart', function () { composing = true; });
      inp.addEventListener('compositionend', function () { composing = false; setTimeout(function () { if (!check()) draw(); }, 0); });
      inp.addEventListener('input', function (e) {
        var len = inp.value.length, back = (e.inputType || '').indexOf('delete') === 0;
        strike(back || len < lastLen); lastLen = len;
        if (e.isComposing || composing) { draw(); if (matches()) commitSoon(); return; }
        if (check()) return;
        draw();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.isComposing || e.keyCode === 229) return;   // 한글 조합 중의 Enter는 글자 확정용
        if (e.key === 'Enter') { e.preventDefault(); if (check()) return; var cur = L[i]; if (cur) { SFX.bad(); $('twMsg').textContent = '노란 낱말과 똑같이 쳐 보세요: ' + cur.w; } }
      });
      inp.addEventListener('focus', function () { setTimeout(fit, 300); });
      $('twMach').addEventListener('click', function () { if (!tiles) inp.focus(); });
      $('twSkip').addEventListener('pointerdown', function (e) { e.preventDefault(); });
      $('twSkip').onclick = function () { next(false); };
      // 글자 카드 모드(크롬 번역을 켠 학생·한글 자판이 어려운 학생): 낱말의 글자를 순서대로 누른다
      function drawTiles(cur) {
        var tb = $('twTiles'); tb.classList.toggle('hidden', !tiles); inp.readOnly = tiles;
        if (!tiles || !cur) return;
        var chars = norm(cur.w).split(''), have = norm(inp.value).length, rest = chars.slice(have);
        var order = rest.map(function (c, k) { return { c: c, k: k }; }), rr = rnd(i * 97 + have * 13 + 5);
        for (var a = order.length - 1; a > 0; a--) { var b = Math.floor(rr() * (a + 1)), t = order[a]; order[a] = order[b]; order[b] = t; }
        tb.innerHTML = '<span class="twth">낱말 글자를 순서대로 누르세요</span>' + order.map(function (o) { return '<button type="button" class="twtile" data-c="' + esc(o.c) + '">' + esc(o.c) + '</button>'; }).join('') +
          '<button type="button" class="twtile back" data-back="1">⌫</button>';
        tb.querySelectorAll('.twtile').forEach(function (bt) {
          bt.onclick = function () {
            if (bt.dataset.back) { inp.value = inp.value.slice(0, -1); strike(true); draw(); return; }
            var need = chars[norm(inp.value).length];
            if (bt.dataset.c !== need) { SFX.bad(); bt.classList.remove('no'); void bt.offsetWidth; bt.classList.add('no'); return; }
            inp.value = norm(inp.value) + need; strike(false);
            if (!check()) draw();
          };
        });
      }
      $('twMode').onclick = function () {
        tiles = !tiles; this.textContent = tiles ? '키보드로 치기' : '글자 카드로 치기(한글 자판이 어려우면)';
        inp.value = ''; draw(); if (!tiles && !TOUCH) inp.focus();
      };
      draw();
      if (!TOUCH && !tiles) inp.focus();
    });
  },
  // 사진 인화: 내가 찍은 픽셀 사진이 같은 순간의 실제 기록 사진으로 바뀐다
  develop: function (pix, T, k) {
    return new Promise(function (done) {
      var w = $('develop');
      $('dvPix').src = pix; $('dvReal').src = T.img; $('dvBox').classList.remove('dev');
      var of = T.of || 3;   // 베트남은 6장(T.of), T.when·T.head가 있으면 그 글을 쓴다
      $('dvN').textContent = '사진 ' + (k + 1) + ' / ' + of + ' · ' + T.t;
      $('dvT').textContent = '인화 중…'; $('dvCap').textContent = ''; $('dvTb').classList.add('hidden'); $('dvCr').textContent = '';
      $('dvLbl').textContent = '내가 찍은 사진'; $('dvGo').disabled = true; $('dvGo').textContent = k < of - 1 ? '다음 장면 찍기 ▶' : '사진 완성 ▶';
      w.classList.remove('hidden');
      tone(220, 0.4, 'sine', 0.03); tone(330, 0.4, 'sine', 0.02, 0.4);
      setTimeout(function () {
        $('dvBox').classList.add('dev'); SFX.card();
        $('dvLbl').textContent = '실제 기록 사진 · ' + (T.when || '1949년 10월 1일');
        $('dvT').textContent = T.head || (T.tb ? '교과서 218쪽의 바로 그 장면!' : '그날의 기록 사진');
        $('dvCap').textContent = T.cap; $('dvCr').textContent = '사진: ' + T.credit;
        $('dvTb').classList.toggle('hidden', !T.tb);
      }, 1300);
      setTimeout(function () { $('dvGo').disabled = false; document.addEventListener('keydown', kd); }, 2300);
      function go() { if ($('dvGo').disabled) return; w.classList.add('hidden'); document.removeEventListener('keydown', kd); done(); }
      function kd(e) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); go(); } }
      $('dvGo').onclick = go;
    });
  },
  // 틀렸을 때 펼쳐 보는 교과서 쪽(교과서 내용을 짧게 정리, 답이 되는 곳에 형광펜)
  book: function (q, sure) {
    var bk = q.book; if (!bk) return;
    var sc = q.scene;
    $('bkPage').innerHTML = '<div class="bkh"><span>중학교 역사①</span><b>교과서 ' + esc(q.page) + '쪽</b></div>' +
      '<h3><span>' + esc(bk.sec) + '</span></h3>' +
      bk.paras.map(function (p) {
        var kind = /^\[(낱말|사진)\] /.exec(p), body = esc(p.replace(/^\[(낱말|사진)\] /, '')).replace(/\{\{(.+?)\}\}/g, '<mark>$1</mark>');
        if (kind && kind[1] === '사진') return '<figure class="bkfig"><img src="' + sc.img + '" alt=""><figcaption>▲ ' + body + '</figcaption></figure>';
        if (kind) return '<p class="bkword"><b>낱말</b> ' + body + '</p>';
        return '<p>' + body + '</p>';
      }).join('') +
      '<p class="bkfoot">' + (sure ? '형광펜 친 곳이 정답이에요. ' : '형광펜 친 곳에 답이 있어요. ') + '교과서 내용을 짧게 정리한 쪽이에요. 실제 교과서 ' + esc(q.page) + '쪽도 펴서 확인해 보세요.</p>' +
      '<div class="actions"><button class="btn" type="button" id="bkClose">' + (sure ? '확인했어요' : '다시 풀어 보기') + '</button></div>';
    var w = $('book'); w.classList.remove('hidden'); SFX.card();
    var pg = $('bkPage'); pg.classList.remove('flip'); void pg.offsetWidth; pg.classList.add('flip');
    function close() { w.classList.add('hidden'); document.removeEventListener('keydown', kd); var f = $('quizBox').querySelector('input:not([disabled]),select:not([disabled])'); if (f && !TOUCH) f.focus(); }
    function kd(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } }
    $('bkClose').onclick = close; setTimeout(function () { document.addEventListener('keydown', kd); }, 200);
  },
  // 보고서를 보낸 뒤 엔딩
  ending: function () {
    var E = D.ending;
    $('report').classList.add('hidden'); $('hud').classList.add('hidden'); UI.busy = true;
    S.final = true; save(); UI.applyEra(FINAL); MUS.play('ending');
    return UI.dialog(E.lines).then(function () {
      var sm = UI.summary(), el = $('endBox');
      el.innerHTML = '<small class="endk">임무 완료 · 1947 → 1966</small><h1>냉전을 기록한 외교관</h1>' +
        '<div class="endeoras">' + D.eras.map(function (e, i) { return '<figure style="animation-delay:' + (0.3 + i * 0.35) + 's"><img src="' + e.img + '" alt=""><figcaption>' + esc(e.label) + '</figcaption></figure>'; }).join('<b>▶</b>') + '</div>' +
        '<ol class="endtl">' + E.steps.map(function (st, i) { return '<li style="--c:' + st.col + ';animation-delay:' + (1.4 + i * 0.45) + 's"><span>' + esc(st.y) + '</span><b>' + esc(st.t) + '</b><p>' + esc(st.d) + '</p></li>'; }).join('') + '</ol>' +
        '<div class="endgoal"><p>' + esc(E.goal) + '</p><p class="ask">' + esc(E.ask) + '</p></div>' +
        '<div class="endme"><b>' + esc(S.name || '외교관') + '</b>의 출장 기록 · 퀘스트 ' + esc(sm.questScore) + ' · 단서 카드 ' + S.clues.length + '장<br><span>' + esc(sm.mini) + '</span></div>' +
        '<p class="endcr">사진: 퍼블릭 도메인 기록 사진 · 인물 그림: AI로 그린 가상 인물 · 음악·효과음: 직접 합성 · 글꼴: Galmuri(OFL) · 내용: 중학교 역사① 216~221쪽</p>' +
        '<div class="actions"><button class="btn ghost" type="button" id="endRep">보고서 다시 보기</button><a class="btn" href="../">수업 목록으로</a></div>';
      $('ending').classList.remove('hidden'); SFX.fanfare();
      $('endRep').onclick = function () { $('ending').classList.add('hidden'); $('hud').classList.remove('hidden'); UI.openReport(); };
    });
  },
  senior: function () {
    var sv = D.senior, el = $('senior');
    if (!el.classList.contains('hidden')) { el.classList.add('hidden'); $('srBtn').textContent = '돌아오지 못한 선배의 찢어진 보고서 보기'; return; }
    // {{낱말|힌트}} → 찢어진 칸(힌트만 보임), {{##안내##}} → 불에 탄 문장(안내만 보임). 원래 낱말은 화면에 넣지 않는다.
    function torn(t) {
      return esc(t).replace(/\{\{##(.+?)##\}\}/g, function (m, a) { return '<span class="burnt">' + a + '</span>'; })
        .replace(/\{\{(.+?)\|(.+?)\}\}/g, function (m, w, h) { return '<span class="torn" title="찢어진 칸">' + h + '</span>'; });
    }
    el.innerHTML = '<div class="srh"><img src="' + D.people.senior + '" alt=""><div><small>' + esc(sv.who) + ' · 마지막 보고서</small><b>' + esc(sv.title) + '</b></div></div>' +
      '<p class="srst">' + esc(sv.story) + '</p>' +
      '<div class="srp">' + sv.parts.map(function (p) { return '<p><span class="tg ' + p.col + '">' + esc(p.tag) + '</span> ' + torn(p.t) + '</p>'; }).join('') + '</div>' +
      '<p class="srlast">' + esc(sv.last) + '</p>' +
      '<ul class="src">' + sv.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    ['copy', 'cut', 'contextmenu', 'dragstart'].forEach(function (ev) { el['on' + ev] = function (e) { e.preventDefault(); }; });
    el.classList.remove('hidden'); $('srBtn').textContent = '선배 보고서 접기';
  },
  quiz: function (q, part, pi) {
    return new Promise(function (done) {
      var box = $('quizBox'), wrap = $('quiz'), tries = 0, hint = 0, finished = false;
      var who = part.who, npc = D.npcs[who];
      box.innerHTML = '<span class="tab">' + NUMS[q.id - 1] + ' ' + esc(q.city) + ' · 외교관 수첩</span><span class="stamp" id="qStamp">확인</span>' +
        '<div class="qhead"><div class="qwho"><canvas width="32" height="32" id="qFace"></canvas></div><div><div class="qmeta">' + esc(npc.name) + '의 질문 · 교과서 ' + esc(q.page) + '쪽</div><p class="qtxt">' + esc(part.q) + '</p></div></div>' +
        '<div id="qBody"></div><div id="qMsg"></div><div class="qact"><span class="tries" id="qTries">기회 3번 · 틀리면 교과서 쪽을 펼쳐 드려요</span><span class="qbtns"><button class="btn ghost hidden" id="qBook" type="button">교과서 ' + esc(q.page) + '쪽 펼치기</button><button class="btn" id="qCheck" type="button">확인</button></span></div>';
      drawFace($('qFace'), who);
      var body = $('qBody'), get = UI.renderPart(part, body);
      wrap.classList.remove('hidden');
      var first = body.querySelector('input,select,button'); if (first && window.matchMedia('(pointer:fine)').matches) first.focus();
      function msg(cls, t) { $('qMsg').innerHTML = '<div class="bubble ' + cls + '">' + t + '</div>'; }
      $('qBook').onclick = function () { UI.book(q, finished); };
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
          $('qCheck').textContent = '계속'; $('qTries').textContent = '다시 볼 곳으로 기록됨';
          $('qBook').classList.remove('hidden'); setTimeout(function () { UI.book(q, true); }, 500); return;
        }
        hint = tries; msg('bad', '<b>힌트 ' + tries + ' · ' + esc(npc.name) + ':</b> ' + esc(part.hints[tries - 1]));
        $('qTries').textContent = '남은 기회 ' + (3 - tries) + '번';
        $('qBook').classList.remove('hidden'); setTimeout(function () { UI.book(q, false); }, 500);
      };
    });
  },
  renderPart: function (part, body) {
    if (part.type === 'match') {
      body.innerHTML = part.items.map(function (it, i) { return '<div class="mrow"><span>' + esc(it.t) + '</span><select class="sel" data-i="' + i + '"><option value="">고르기</option>' + part.options.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + '</option>'; }).join('') + '</select></div>'; }).join('');
      return function () {
        var ok = true, empty = false, sels = body.querySelectorAll('select');
        sels.forEach(function (s) { if (!s.value) empty = true; if (s.value !== part.items[+s.dataset.i].a) ok = false; });
        if (!empty && part.mark) sels.forEach(function (s) { var g = s.value === part.items[+s.dataset.i].a; s.classList.toggle('good', g); s.classList.toggle('bad', !g); });
        return empty ? null : ok;
      };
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
    body.querySelectorAll('.blank').forEach(function (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return; e.preventDefault();
        if (e.isComposing || e.keyCode === 229) { inp.addEventListener('compositionend', function once() { inp.removeEventListener('compositionend', once); setTimeout(function () { $('qCheck').click(); }, 0); }); return; }   // 한글 마지막 글자를 확정한 뒤 확인
        $('qCheck').click();
      });
      inp.addEventListener('focus', function () { body._last = inp; });
    });
    // 크롬 번역을 켰거나 한글 자판이 어려우면: 낱말 카드를 눌러 빈칸을 채운다(카드 글자는 한글 그대로 + 뜻은 번역됨)
    var bank = part.alts.map(function (a) { return a[0]; }), pool = [];
    D.quests.forEach(function (qq) { qq.parts.forEach(function (pp) { if (pp.type === 'blank' && pp !== part) pp.alts.forEach(function (a) { if (bank.indexOf(a[0]) < 0 && pool.indexOf(a[0]) < 0) pool.push(a[0]); }); }); });
    var rr2 = rnd(part.text.length * 31 + 7); pool.sort(function () { return rr2() - 0.5; });
    var words = bank.concat(pool.slice(0, 3)).sort(function () { return rr2() - 0.5; });
    var wb = document.createElement('div'); wb.className = 'wbank' + (TRX() ? '' : ' hidden');
    wb.innerHTML = '<span class="qmeta">낱말 카드를 누르면 빈칸에 들어가요</span>' + words.map(function (wd) { return '<button type="button" class="chipb" data-w="' + esc(wd) + '"><b class="notranslate" translate="no">' + esc(wd) + '</b>' + (/^[\d·.\s]+$/.test(wd) ? '' : ' <small>(' + esc(wd) + ')</small>') + '</button>'; }).join('');
    var wbt = document.createElement('button'); wbt.type = 'button'; wbt.className = 'btn ghost wbtog'; wbt.textContent = TRX() ? '낱말 카드 숨기기' : '낱말 카드로 채우기(한글 자판이 어려우면)';
    wbt.onclick = function () { var h = wb.classList.toggle('hidden'); wbt.textContent = h ? '낱말 카드로 채우기(한글 자판이 어려우면)' : '낱말 카드 숨기기'; };
    body.appendChild(wbt); body.appendChild(wb);
    wb.querySelectorAll('.chipb').forEach(function (bt) {
      bt.onclick = function () {
        var ins = Array.prototype.slice.call(body.querySelectorAll('.blank:not([disabled])')), t = body._last && !body._last.disabled && !body._last.value ? body._last : ins.filter(function (x) { return !x.value.trim(); })[0] || body._last || ins[0];
        if (!t) return; t.value = bt.dataset.w; SFX.tick();
        var nx = ins.filter(function (x) { return !x.value.trim(); })[0]; body._last = nx || t;
      };
    });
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
    return UI.banner({ title: '모든 출장 완료!', sub: '이제 본부로 보고서를 보내세요' }).then(function () { return UI.goFinal(); }).then(function () { UI.openReport(); });
  },
  // 모든 출장을 마치고 본부에 돌아온 모습(흰머리). 이후 보고서·엔딩·이어 하기는 늘 이 모습이다.
  goFinal: function () {
    var first = !S.final; S.final = true; save();
    $('yrLbl').innerHTML = '<b>1966</b>년';
    if (UI.era === FINAL) return Promise.resolve();
    var a = D.eras[UI.era], b = D.eras[FINAL];
    UI.applyEra(FINAL);
    if (!first) return Promise.resolve();
    return UI.card(null, '1966년 · 본부로 돌아왔어요', b.label,
      '<div class="eras"><figure><img src="' + D.eras[0].img + '" alt=""><figcaption>' + esc(D.eras[0].label) + '</figcaption></figure><b>▶</b><figure class="now"><img src="' + b.img + '" alt=""><figcaption>' + esc(b.label) + '</figcaption></figure></div>' +
      '<p>1947년 서유럽에서 시작한 출장이 20년 가까이 이어졌어요. 신입이던 외교관의 머리에도 <b>흰머리</b>가 내려앉았어요.</p>' +
      '<p>이제 본부에서 그동안 보고 들은 것을 <b>보고서</b>로 정리할 차례예요.</p>' +
      '<p class="cr">주인공 그림은 AI로 그린 가상 인물이에요.</p>', '보고서 쓰러 가기 ▶');
  },
  openReport: function () {
    $('repQ').textContent = D.report.q; $('repTip').textContent = D.report.tip;
    $('repCards').innerHTML = D.quests.map(function (q) { var has = S.clues.indexOf(q.clue) > -1; return '<span class="' + (has ? '' : 'off') + '"' + (has ? ' data-c="' + esc(q.clue) + '"' : '') + '>' + NUMS[q.id - 1] + ' ' + esc(has ? q.clue : '미완료') + '</span>'; }).join('');
    // 네 칸 보고서. 예전 한 칸 보고서(S.report)를 쓰던 학생은 ①칸에 옮겨 준다.
    if (!S.rparts) { S.rparts = ['', '', '', '']; if (S.report) S.rparts[0] = S.report; }
    var box = $('repParts');
    box.innerHTML = D.report.parts.map(function (p, i) {
      var cl = p.clues.filter(function (id) { return S.clues.indexOf(D.quests[id - 1].clue) > -1; }).map(function (id) { return NUMS[id - 1]; });
      return '<div class="rpart" data-i="' + i + '"><div class="rh"><span class="tg ' + p.col + '">' + esc(p.tag) + '</span><small>' + esc(p.ask) + '</small></div>' +
        '<textarea class="inp" rows="2" placeholder="' + esc(p.ex) + '"></textarea>' +
        '<div class="rhint">' + (p.clues.length ? '도움 될 단서 카드: ' + (cl.join(' ') || '아직 없음 — 교과서 ' + D.quests[p.clues[p.clues.length - 1] - 1].page + '쪽을 보세요') + ' · 선배 보고서의 같은 번호 칸도 보세요' : '정답은 없어요. "나는 ~라고 생각한다. 왜냐하면 ~"') + '</div></div>';
    }).join('');
    var tas = box.querySelectorAll('textarea'); UI.repCur = UI.repCur || 0;
    function count() { var n = 0; tas.forEach(function (t) { n += t.value.trim().length; }); $('repCnt').textContent = n; }
    tas.forEach(function (ta, i) {
      ta.value = S.rparts[i] || '';
      ta.onfocus = function () { UI.repCur = i; box.querySelectorAll('.rpart').forEach(function (d, k) { d.classList.toggle('on', k === i); }); };
      ta.oninput = function () { S.rparts[i] = ta.value; S.report = UI.reportText(); count(); save(); };
    });
    $('repCards').querySelectorAll('span[data-c]').forEach(function (sp) {
      sp.onclick = function () {
        var ta = tas[UI.repCur] || tas[0], w = sp.dataset.c.split(' · ')[0].replace(/\(.*\)/, '').trim();
        var a = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
        ta.value = ta.value.slice(0, a) + w + ta.value.slice(ta.selectionEnd == null ? a : ta.selectionEnd);
        ta.focus(); ta.selectionStart = ta.selectionEnd = a + w.length; ta.oninput(); SFX.tick();
      };
    });
    count();
    $('report').classList.remove('hidden'); UI.busy = true; MUS.play('report');
  },
  // 네 칸을 합친 보고서(선생님 시트에는 한 칸으로 간다)
  reportText: function () {
    if (!S.rparts) return (S.report || '').trim();
    return D.report.parts.map(function (p, i) { var v = (S.rparts[i] || '').trim(); return v ? p.tag + ' ' + v : ''; }).filter(Boolean).join('\n');
  },
  summary: function () {
    var done = 0, hints = [], miss = [];
    D.quests.forEach(function (q) { var r = S.res[q.id]; if (!r) { miss.push(NUMS[q.id - 1] + '(못 감)'); return; } if (r.ok) done++; else miss.push(NUMS[q.id - 1] + ' ' + q.city); if (r.hint) hints.push(NUMS[q.id - 1] + ' 힌트' + r.hint); });
    var a = S.mini.airlift, t = S.mini.telegram, ph = S.mini.photo, af = S.mini.africa, ty = S.mini.typing, vj = S.mini.jungle;
    return { questScore: NQ + '개 중 ' + done + '개', hints: hints.join(', ') || '없음', incomplete: miss.join(', ') || '없음',
      mini: [a ? '보급품 ' + a.landed + '개' : '보급 안 함', ph ? '사진 ' + ph.shots + '장' : '사진 안 함', t ? '전보 사실 ' + t.good + '개·오류 ' + t.bad + '개' : '전보 안 함',
             af ? '아프리카 특종 ' + af.rec + '/' + af.total : '아프리카 취재 안 함', vj ? '베트남 사진 ' + vj.shots + '/' + (vj.total || 3) + '장' : '베트남 취재 안 함', ty ? '회의록 ' + ty.done + '/' + ty.total + '줄' : '회의록 안 함'].join(' / '),
      playTime: S.startedAt ? Math.round((Date.now() - S.startedAt) / 60000) + '분' : '' };
  },
  // 지도가 물들 때 오른쪽 아래에 무슨 일인지 알려 준다(HTML이라 크롬 번역도 된다)
  blocNews: function (t) {
    var el = $('blocNews'); el.textContent = t; el.classList.remove('hidden');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(UI._newsT); UI._newsT = setTimeout(function () { el.classList.add('hidden'); }, 7000);
  },
  // 프롤로그(게임 설명): 처음 시작할 때 자동으로, 시작 화면의 '게임 설명' 버튼으로 언제든
  prologue: function () {
    return new Promise(function (done) {
      var el = $('prologue'), P = D.prologue, i = 0, was = UI.busy; UI.busy = true;
      function ctl() {
        return '<div class="plctl">' + (TOUCH
          ? '<div><b>이동</b>왼쪽 아래 이동판을 밀거나, 가고 싶은 곳을 톡</div><div><b>대화</b>대화창을 톡 누르면 다음</div><div><b>도시 들어가기</b>빛나는 도시에 닿으면 저절로</div><div><b>미니게임</b>화면의 큰 버튼을 눌러요</div>'
          : '<div><b>이동</b>방향키 ← ↑ ↓ → 또는 W A S D<br>지도를 마우스로 눌러도 돼요</div><div><b>대화 넘기기</b>Space 또는 Enter, 대화창 클릭</div><div><b>도시 들어가기</b>빛나는 도시에 닿으면 저절로</div><div><b>위 버튼</b>수첩(단서 카드) · 음악 · 소리 · 보고서</div>') +
          '</div><p style="margin-top:10px">게임이 너무 느리면 시작 화면의 <b>가벼운 화면</b> 버튼을 눌러요.</p>';
      }
      function draw() {
        var p = P[i], last = i === P.length - 1;
        el.innerHTML = '<div class="plbox px' + (p.img ? '' : ' noimg') + '">' +
          (p.img ? '<div class="plimg' + (p.gray ? ' gray' : '') + '"><img src="' + p.img + '" alt=""></div>' : '') +
          '<div class="pltx"><small>' + esc(p.k) + '</small><h2>' + esc(p.t) + '</h2>' +
          '<div class="pldots">' + P.map(function (x, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
          (p.ctl ? ctl() : p.p.map(function (s) { return '<p>' + s + '</p>'; }).join('')) +
          '<div class="plbtns"><button class="btn ghost" type="button" id="plSkip">건너뛰기</button><span>' +
          (i ? '<button class="btn ghost" type="button" id="plPrev">◀ 이전</button> ' : '') +
          '<button class="btn" type="button" id="plNext">' + (last ? '출장 떠나기 ▶' : '다음 ▶') + '</button></span></div></div></div>';
        $('plNext').onclick = function () { SFX.tick(); if (last) close(); else { i++; draw(); } };
        if (i) $('plPrev').onclick = function () { i--; draw(); };
        $('plSkip').onclick = close;
        $('plNext').focus();
      }
      function key(e) { if (e.key === 'ArrowRight') { e.preventDefault(); $('plNext').click(); } else if (e.key === 'ArrowLeft' && i) { e.preventDefault(); i--; draw(); } }
      function close() { document.removeEventListener('keydown', key); el.classList.add('hidden'); UI.busy = was; done(); }
      document.addEventListener('keydown', key);
      el.classList.remove('hidden'); draw();
    });
  },
  openNotebook: function () {
    $('nbCards').innerHTML = S.clues.length ? S.clues.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') : '<span class="off">아직 없음</span>';
    $('nbList').innerHTML = D.quests.map(function (q) { var r = S.res[q.id]; return '<li>' + NUMS[q.id - 1] + ' ' + esc(q.city) + ' — ' + (!r ? (q.id - 1 === S.idx ? '<b>지금 갈 곳</b>' : '아직') : r.ok ? '완료' + (r.hint ? ' (힌트 ' + r.hint + ')' : '') : '다시 볼 곳 · ' + q.page + '쪽') + '</li>'; }).join('');
    $('notebook').classList.remove('hidden'); UI.busy = true;
  }
};

// 피드백 확인 키: 다른 수업 페이지(assets/live.js)와 같은 저장 키. 남이 이름만 넣어 내 평가를 보지 못하게 함
function fbKey() {
  var k = null;
  try { k = localStorage.getItem('pc-fbkey'); } catch (e) {}
  if (!k || k.length < 16) {
    var a = new Uint8Array(16);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); }
    k = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    try { localStorage.setItem('pc-fbkey', k); } catch (e) {}
  }
  return k;
}

function post(payload) {
  if (payload && (/^submit/.test(payload.action || '') || payload.action === 'myFeedback')) payload.fbKey = fbKey();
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
    var lastQ = S.idx > 0 ? D.quests[Math.min(S.idx, NQ) - 1] : null, back = S.final || S.idx >= NQ;
    UI.applyEra(back ? FINAL : lastQ ? eraOf(lastQ.yr) : 0); $('yrLbl').innerHTML = '<b>' + (back ? 1966 : lastQ ? lastQ.yr : 1947) + '</b>년';
    var firstTime = !S.startedAt; if (firstTime) S.startedAt = Date.now(); save();
    $('start').classList.add('hidden'); $('backLink').classList.add('hidden'); $('hud').classList.remove('hidden');
    UI.updateHud(); UI.tick(); setInterval(UI.tick, 1000);
    var cam = MAP.cameras.main; cam.startFollow(MAP.player, true, 0.12, 0.12);
    UI.busy = true;
    var p = firstTime ? UI.prologue().then(function () { return UI.dialog(D.briefing); }).then(function () { return UI.banner(D.chapters[0]); }) : Promise.resolve();
    p.then(function () { UI.busy = false; UI.playing = true; if (S.idx < NQ) MAP.refresh(true); else { MAP.frozen = false; UI.openReport(); } });
  };
  $('proBtn').onclick = function () { UI.prologue(); };
  $('miniBtn').onclick = function () { SFX.tick(); UI.openPractice(); };
  $('pClose').onclick = function () { UI.closePractice(); };
  $('practice').addEventListener('click', function (e) { if (e.target === this) UI.closePractice(); });
  $('pqBtn').onclick = function () { UI.quitPractice(); };
  // 시작 화면 음악: 브라우저는 사용자가 한 번 누르거나 키를 쳐야 소리를 내 준다 → 첫 입력 때 바로 튼다
  function musLbl() {
    var o = MUS.isOn(), st = $('stMus');
    $('musBtn').textContent = o ? '음악 켬' : '음악 끔'; $('musBtn').setAttribute('aria-pressed', o);
    st.textContent = !UI.musStarted ? '♪ 음악 켜기' : o ? '♪ 음악 켬' : '♪ 음악 끔';
    st.setAttribute('aria-pressed', UI.musStarted && o); st.classList.toggle('wait', !UI.musStarted); st.classList.toggle('off', UI.musStarted && !o);
  }
  UI.musLbl = musLbl;
  function startTitle() { if (!$('start').classList.contains('hidden') && !UI.practicing && !UI.playing) MUS.play('title'); }
  function kick(e) {
    if (e && e.target && e.target.closest && e.target.closest('#stMus')) return;   // 음악 버튼은 자기 일을 한다
    audio(); UI.musStarted = true; startTitle(); musLbl();
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { document.removeEventListener(ev, kick, true); });
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, kick, true); });
  $('stMus').onclick = function () {
    audio();
    if (!UI.musStarted) { UI.musStarted = true; if (!MUS.isOn()) MUS.toggle(); startTitle(); kick(); }
    else MUS.toggle();
    musLbl();
  };
  startTitle();   // 이미 소리를 낼 수 있는 브라우저면 바로 흐른다
  if (AC && AC.state === 'running') kick();
  // 메뉴: 계속 / 시작 화면으로(기록 유지) / 게임 설명 / 처음부터 다시(기록 지움, 두 번 눌러 확인)
  var menuWas = false;
  function closeMenu() { $('menu').classList.add('hidden'); UI.busy = menuWas; $('mReset').dataset.sure = ''; $('mReset').textContent = '처음부터 다시 시작 (기록 지움)'; $('mMsg').textContent = ''; }
  $('menuBtn').onclick = function () { if (!$('menu').classList.contains('hidden')) return; menuWas = UI.busy; UI.busy = true; $('menu').classList.remove('hidden'); $('mResume').focus(); };
  $('mResume').onclick = closeMenu;
  $('mHome').onclick = function () { save(); location.href = location.href.replace(/#.*$/, ''); location.reload(); };
  $('mGuide').onclick = function () { $('menu').classList.add('hidden'); UI.prologue().then(closeMenu); };
  $('mReset').onclick = function () {
    var b = this;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '정말 지울까요? 한 번 더 누르면 처음부터'; $('mMsg').textContent = S.sent ? '보낸 보고서는 선생님 시트에 그대로 남아요. 이 컴퓨터의 진행 기록만 지워져요.' : '모은 단서 카드와 쓴 보고서가 모두 지워져요.'; return; }
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    location.href = location.href.replace(/#.*$/, ''); location.reload();
  };
  $('menu').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  function lowLbl() { $('lowBtn').textContent = USE_CANVAS ? (LOW ? '보통 화면으로' : '가벼운 화면 (자동)') : '가벼운 화면'; }
  lowLbl();
  $('lowBtn').onclick = function () {
    try { if (LOW) localStorage.removeItem(LOW_KEY); else localStorage.setItem(LOW_KEY, '1'); } catch (e) { }
    location.href = location.href.replace(/#.*$/, '') + (LOW ? '#high' : '#low'); location.reload();
  };
  // 크롬 번역을 켜고 끄는 것을 알아채서, 낱말 카드·러시아어 그림 글자를 바로 바꾼다
  var lastTR = TRX();
  new MutationObserver(function () {
    var now = TRX(); if (now === lastTR) return; lastTR = now;
    document.querySelectorAll('.wbank').forEach(function (b) { b.classList.toggle('hidden', !now); });
    if (MAP && MAP.relabel) MAP.relabel();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'lang'] });
  $('resetBtn').onclick = function () { if ($('resetBtn').dataset.sure) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } location.reload(); } else { $('resetBtn').dataset.sure = '1'; $('resetBtn').textContent = '정말 지울까요? 한 번 더 누르기'; } };
  $('noteBtn').onclick = function () { if (!UI.busy) UI.openNotebook(); };
  $('nbClose').onclick = function () { $('notebook').classList.add('hidden'); UI.busy = false; };
  $('sndBtn').onclick = function () { soundOn = !soundOn; this.textContent = soundOn ? '소리 켬' : '소리 끔'; this.setAttribute('aria-pressed', soundOn); };
  $('repBtn').onclick = function () { if (!UI.busy) UI.openReport(); };
  $('endBtn').onclick = function () { UI.ending(); };
  if (S.sent) $('endBtn').classList.remove('hidden');
  $('repBack').onclick = function () { $('report').classList.add('hidden'); UI.busy = false; MUS.chapter(); };
  $('srBtn').onclick = function () { UI.senior(); };
  $('musBtn').onclick = function () { MUS.toggle(); musLbl(); };
  $('sendBtn').onclick = function () {
    var btn = this, msg = $('sendMsg'), rep = UI.reportText();
    msg.className = 'msg';
    var empty = D.report.parts.filter(function (p, i) { return ((S.rparts || [])[i] || '').trim().length < D.report.min; }).map(function (p) { return p.tag; });
    if (empty.length) { msg.className = 'msg err'; msg.textContent = '아직 덜 쓴 칸이 있어요: ' + empty.join(', ') + ' (칸마다 한 문장 이상)'; return; }
    // 선배 보고서 문장을 그대로 옮겼는지 살핀다(찢어진 칸 표시가 남아 있으면)
    if (/단서 [①-⑨]|불에 타|찢겨|네 말로 채우게/.test(rep)) { msg.className = 'msg err'; msg.textContent = '선배 보고서의 안내 문장이 들어가 있어요. 그 자리에 내 문장을 써 주세요.'; return; }
    var sm = UI.summary();
    var payload = { action: 'submitcw', className: S.cls, studentNumber: S.num, studentName: S.name, questScore: sm.questScore, hints: sm.hints, incomplete: sm.incomplete, report: rep, mini: sm.mini, playTime: sm.playTime };
    btn.disabled = true; btn.textContent = '보내는 중…';
    post(payload).then(function (d) { if (!d || !d.ok) throw new Error(d && d.error || 'server'); S.sent = true; save(); msg.className = 'msg ok'; msg.textContent = '보고서를 보냈어요! (' + d.timestamp + ') 선생님 화면에 바로 나타납니다. 고쳐서 다시 보내도 됩니다.'; $('endBtn').classList.remove('hidden'); setTimeout(function () { if (!$('report').classList.contains('hidden')) UI.ending(); }, 1600); })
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
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('menu').classList.contains('hidden')) { closeMenu(); return; } if (e.key === 'Escape') { ['notebook'].forEach(function (id) { if (!$(id).classList.contains('hidden')) { $(id).classList.add('hidden'); UI.busy = false; } }); } });
}

/* ---------------- 시작 ---------------- */
function boot() {
  wire();
  $('startMsg').textContent = '지도를 그리는 중…';
  // 그래픽 카드가 정상이면 WebGL, 소프트웨어 흉내(SwiftShader 등)이거나 '가벼운 화면'이면 캔버스로 그린다
  var game = new Phaser.Game({
    type: USE_CANVAS ? Phaser.CANVAS : Phaser.AUTO, parent: 'game', width: VW, height: VH, pixelArt: true, roundPixels: true, backgroundColor: '#07060c',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { powerPreference: 'high-performance', antialias: false },
    input: { activePointers: 2 },
    scene: [MapScene, Airlift, Telegram, Photo, Africa, Jungle]
  });
  window.CW_GAME = game;
  if (SHOW_FPS) {
    var fb = document.createElement('div'); fb.id = 'fpsBox'; document.body.appendChild(fb);
    setInterval(function () { fb.textContent = 'FPS ' + Math.round(game.loop.actualFps) + ' · ' + (game.renderer && game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas') + (LOW ? ' · 가벼운 화면' : '') + '\nGPU ' + GPU.name.slice(0, 60); }, 500);
  }
  // 실제로 느리면(초당 20장 미만이 계속) 가벼운 화면을 권한다
  var slow = 0, warned = false;
  setInterval(function () {
    // 게임 화면(지도·미니게임)을 실제로 하고 있을 때만 잰다. 보고서·엔딩·대화창·다른 창을 보는 중에는 재지 않는다.
    var over = ['report', 'ending', 'prologue', 'start', 'notebook', 'typing', 'menu'].some(function (id) { var el = $(id); return el && !el.classList.contains('hidden'); });
    if (warned || USE_CANVAS || !game.loop || document.hidden || !document.hasFocus() || over || !UI.playing) { slow = 0; return; }
    slow = game.loop.actualFps < 20 ? slow + 1 : 0;
    if (slow < 6) return; warned = true;
    var d = document.createElement('div'); d.id = 'lowTip';
    d.innerHTML = '<span>게임이 느리게 움직이나요? 가벼운 화면으로 바꾸면 빨라져요. (지금까지 한 것은 그대로 남아요)</span><button class="btn" type="button" style="min-height:34px;font-size:14px">바꾸기</button><button class="btn ghost" type="button" style="min-height:34px;font-size:14px">괜찮아요</button>';
    document.body.appendChild(d);
    var bs = d.querySelectorAll('button');
    bs[0].onclick = function () { try { localStorage.setItem(LOW_KEY, '1'); } catch (e) { } location.reload(); };
    bs[1].onclick = function () { d.remove(); };
  }, 1500);
}
var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('11px Galmuri11'), document.fonts.load('bold 11px Galmuri11')]).catch(function () { }) : Promise.resolve();
Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 2500); })]).then(boot);
})();
