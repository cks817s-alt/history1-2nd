/* 냉전 외교관 — 대화 컷인용 큰 초상(SVG)
   등장인물은 모두 가상 인물. 1950~60년대 기록 사진 같은 느낌을 내려고
   한쪽에서 들어오는 빛, 차가운 그림자, 필름 입자를 덧입힌다. */
(function () {
  var SK = ['#f1c8a0', '#f1c8a0', '#e6b088', '#d9a273', '#b27a4e', '#6e4529'];
  function hx(c) { c = c.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function to(a) { return '#' + a.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function sh(c, f) { return to(hx(c).map(function (v) { return v * f; })); }
  function mix(a, b, t) { var A = hx(a), B = hx(b); return to(A.map(function (v, i) { return v + (B[i] - v) * t; })); }
  // 넥타이 색(정장 차림 인물만)
  var TIE = { hero: '#b8322a', chief: '#5a2a30', usoff: '#2a3a6a', reporter: '#6a2a2a', guide: '#8a6a2a', indonesia: '#2a4a3a' };
  var OLD = { chief: 1 };

  function mirror(d) { // x → 300 - x (좌우 대칭 경로)
    return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, function (m, x, y) { return (300 - parseFloat(x)) + ',' + y; });
  }

  window.portraitSVG = function (key) {
    var p = (window.CW.npcs || {})[key]; if (!p) return '';
    var id = 'pt_' + key;
    var sk = SK[p.skin] || SK[1], skd = sh(sk, 0.76), skl = mix(sk, '#ffffff', 0.12);
    var hc = p.hc || '#2b2118', hcl = mix(hc, '#ffffff', 0.25), coat = p.coat || '#333';
    var lip = mix(sk, '#a8423c', 0.42), eye = p.skin >= 3 ? '#2a1a12' : (key === 'berlin' || key === 'usoff' ? '#3a5a7a' : '#4a3424');
    var tie = TIE[key], hat = p.hatc || '#333';
    var o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">');
    o.push('<defs>' +
      '<linearGradient id="' + id + 'f" x1="0" x2="1" y1="0" y2="0.3"><stop offset="0" stop-color="' + skl + '"/><stop offset=".5" stop-color="' + sk + '"/><stop offset="1" stop-color="' + skd + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'c" x1="0" x2="0.6" y1="0" y2="1"><stop offset="0" stop-color="' + mix(coat, '#ffffff', 0.12) + '"/><stop offset="1" stop-color="' + sh(coat, 0.62) + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'h" x1="0" x2="1"><stop offset="0" stop-color="' + hcl + '"/><stop offset=".45" stop-color="' + hc + '"/><stop offset="1" stop-color="' + sh(hc, 0.7) + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'k" x1="0" x2="1"><stop offset="0" stop-color="' + mix(hat, '#ffffff', 0.18) + '"/><stop offset="1" stop-color="' + sh(hat, 0.6) + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'l" x1="0" x2="1" y1="0" y2="0.2"><stop offset="0" stop-color="#ffe6c4" stop-opacity=".18"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#101a3a" stop-opacity=".42"/></linearGradient>' +
      '<radialGradient id="' + id + 'b"><stop offset="0" stop-color="#d0645a" stop-opacity=".28"/><stop offset="1" stop-color="#d0645a" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="' + id + 'fc"><path d="M97,150 C97,98 203,98 203,150 L201,188 C198,228 176,252 150,254 C124,252 102,228 99,188 Z"/></clipPath>' +
      '<clipPath id="' + id + 'hc"><path d="' + ({1:'M90,168 C80,100 115,76 152,76 C192,76 222,102 210,168 L204,168 C203,140 196,126 186,116 C160,128 128,124 104,120 C98,132 96,150 96,168 Z',2:'M90,165 C84,110 100,84 124,80 L130,68 L142,80 L156,66 L164,80 L180,70 L182,86 C206,92 218,120 210,165 L204,165 C202,138 192,122 176,116 C152,124 126,120 104,124 C98,138 96,150 96,165 Z',3:'M92,168 C84,98 120,78 152,78 C186,78 218,98 208,168 L202,150 C196,126 176,110 150,110 C126,114 108,126 100,150 Z',4:'M90,165 C82,110 106,80 130,82 C140,72 160,72 170,82 C200,84 222,110 210,165 L204,162 C200,140 190,124 172,118 C164,128 148,126 140,118 C128,128 112,128 102,132 C98,142 96,154 96,165 Z'}[p.hair] || 'M0,0') + '"/></clipPath>' +
      '<pattern id="' + id + 'dt" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.1" fill="#0a0a1a"/></pattern>' +
      '<linearGradient id="' + id + 'dm" x1="0" x2="1"><stop offset=".5" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>' +
      '<mask id="' + id + 'dk" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="400"><rect width="300" height="400" fill="url(#' + id + 'dm)"/></mask>' +
      '<clipPath id="' + id + 'scc"><path d="M78,190 C66,76 234,76 222,190 C220,234 198,266 168,278 L150,282 L132,278 C102,266 80,234 78,190 Z M97,150 C97,98 203,98 203,150 L201,188 C198,228 176,252 150,254 C124,252 102,228 99,188 Z" clip-rule="evenodd"/><path d="M94,156 C96,100 204,100 206,156 C192,126 172,114 150,114 C128,114 108,126 94,156 Z"/></clipPath>' +
      '<clipPath id="' + id + 'bc"><path d="M0,400 C2,338 36,302 118,286 L182,286 C264,302 298,338 300,400 Z"/></clipPath>' +
      '<filter id="' + id + 'g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0"/></filter>' +
      '</defs>');
    o.push('<g id="' + id + 'fig">');

    // 긴 머리(뒤쪽)
    if (p.hair === 3 && p.hat !== 3) o.push('<path d="M84,150 C76,86 224,86 216,150 L224,300 C204,312 184,302 178,290 L122,290 C116,302 96,312 76,300 Z" fill="url(#' + id + 'h)"/>');

    if (p.hat === 3) o.push('<path id="' + id + 'sc" d="M78,190 C66,76 234,76 222,190 C220,234 198,266 168,278 L150,282 L132,278 C102,266 80,234 78,190 Z" fill="url(#' + id + 'k)"/>');
    // 몸·옷
    o.push('<path d="M0,400 C2,338 36,302 118,286 L182,286 C264,302 298,338 300,400 Z" fill="url(#' + id + 'c)"/>');
    if (p.pattern) { // 켄테 천 무늬(가나 시민)
      var st = ''; for (var k = 0; k < 9; k++) st += '<rect x="' + (8 + k * 32) + '" y="280" width="14" height="130" fill="' + ['#2f8a3a', '#c8302a', '#1b1626'][k % 3] + '" opacity=".55"/>' + '<rect x="0" y="' + (300 + k * 14) + '" width="300" height="4" fill="#f2d060" opacity=".35"/>';
      o.push('<g clip-path="url(#' + id + 'bc)">' + st + '</g>');
    }
    o.push('<path d="M40,330 C70,304 100,294 118,290" stroke="' + mix(coat, '#ffffff', 0.3) + '" stroke-width="3" fill="none" opacity=".5"/>');
    // 목
    o.push('<path d="M127,232 L127,290 Q150,302 173,290 L173,232 Z" fill="' + skd + '"/>');
    o.push('<path d="M127,240 Q150,268 173,240 L173,252 Q150,276 127,252 Z" fill="#000" opacity=".18"/>');
    if (tie) {
      o.push('<path d="M120,284 L150,356 L180,284 Z" fill="#efeae0"/>');
      o.push('<path d="M120,284 L136,308 L150,294 Z" fill="#ffffff"/><path d="M180,284 L164,308 L150,294 Z" fill="#dcd6ca"/>');
      o.push('<path d="M141,292 L159,292 L156,305 L144,305 Z" fill="' + sh(tie, 0.75) + '"/><path d="M144,304 L156,304 L162,372 L150,392 L138,372 Z" fill="' + tie + '"/>');
      var lap = 'M118,286 L98,312 L116,322 L148,400 L138,400 L126,300 Z';
      o.push('<path d="' + lap + '" fill="' + sh(coat, 0.82) + '"/><path d="' + mirror(lap) + '" fill="' + sh(coat, 0.7) + '"/>');
    } else {
      o.push('<path d="M116,286 Q150,318 184,286 L178,282 Q150,306 122,282 Z" fill="' + sh(coat, 0.72) + '"/>');
      if (!p.pattern) o.push('<circle cx="150" cy="330" r="3" fill="' + sh(coat, 0.55) + '"/><circle cx="150" cy="362" r="3" fill="' + sh(coat, 0.55) + '"/>');
    }
    // 귀
    o.push('<ellipse cx="97" cy="184" rx="10" ry="17" fill="' + sk + '"/><ellipse cx="203" cy="184" rx="10" ry="17" fill="' + skd + '"/>' +
      '<path d="M95,174 Q90,184 96,196" stroke="' + skd + '" stroke-width="3" fill="none"/><path d="M205,174 Q210,184 204,196" stroke="' + sh(skd, 0.85) + '" stroke-width="3" fill="none"/>');
    // 얼굴
    o.push('<path d="M97,150 C97,98 203,98 203,150 L201,188 C198,228 176,252 150,254 C124,252 102,228 99,188 Z" fill="url(#' + id + 'f)"/>');
    o.push('<g clip-path="url(#' + id + 'fc)">' +
      '<path d="M192,180 C190,222 174,246 150,256 L210,256 L210,180 Z" fill="' + skd + '" opacity=".55"/>' +
      '<ellipse cx="118" cy="210" rx="15" ry="9" fill="url(#' + id + 'b)"/><ellipse cx="182" cy="210" rx="15" ry="9" fill="url(#' + id + 'b)"/>' +
      '<ellipse cx="126" cy="174" rx="18" ry="9" fill="' + skd + '" opacity=".45"/><ellipse cx="174" cy="174" rx="18" ry="9" fill="' + skd + '" opacity=".55"/>' +
      '<path d="M98,150 C100,180 104,196 112,206" stroke="' + skd + '" stroke-width="10" fill="none" opacity=".25"/>' +
      '<path d="M202,140 C200,178 196,200 186,214" stroke="#1a1a30" stroke-width="16" fill="none" opacity=".18"/>' +
      '<path d="M140,196 C132,206 130,216 134,224" stroke="' + skd + '" stroke-width="3" fill="none" opacity=".45"/><path d="M162,196 C170,206 172,216 166,224" stroke="' + skd + '" stroke-width="3.5" fill="none" opacity=".55"/>' +
      '<path d="M147,214 L146,223 M153,214 L154,223" stroke="' + skd + '" stroke-width="1.6" opacity=".5"/>' +
      '<ellipse cx="146" cy="244" rx="14" ry="5" fill="' + skl + '" opacity=".5"/>' +
      '<ellipse cx="114" cy="196" rx="10" ry="6" fill="' + skl + '" opacity=".45"/><ellipse cx="140" cy="132" rx="26" ry="10" fill="' + skl + '" opacity=".35"/>' +
      '</g>');
    if (OLD[key]) o.push('<path d="M120,140 Q150,134 180,140 M124,150 Q150,145 176,150" stroke="' + skd + '" stroke-width="2" fill="none" opacity=".7"/><path d="M134,200 Q128,214 132,226 M166,200 Q172,214 168,226" stroke="' + skd + '" stroke-width="2.4" fill="none" opacity=".7"/>');
    // 눈
    [[126, 1], [174, -1]].forEach(function (e) {
      var cx = e[0];
      o.push('<ellipse cx="' + cx + '" cy="181" rx="12" ry="6" fill="#efe9dc"/>' +
        '<circle cx="' + (cx + 1) + '" cy="181" r="5.6" fill="' + eye + '"/><circle cx="' + (cx + 1) + '" cy="181" r="2.6" fill="#0d0a08"/><circle cx="' + (cx + 3) + '" cy="179" r="1.6" fill="#fff"/>' +
        '<path d="M' + (cx - 14) + ',180 Q' + cx + ',166 ' + (cx + 14) + ',180 Q' + cx + ',173 ' + (cx - 14) + ',180 Z" fill="' + skd + '"/>' +
        '<path d="M' + (cx - 13) + ',180 Q' + cx + ',170 ' + (cx + 13) + ',179" stroke="#24160f" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M' + (cx - 10) + ',185 Q' + cx + ',189 ' + (cx + 10) + ',185" stroke="' + skd + '" stroke-width="1.4" fill="none"/>');
    });
    // 눈썹
    var bw = p.skin >= 4 || OLD[key] ? 5.5 : 5, bc = OLD[key] ? '#8a8a8a' : sh(hc, 0.85);
    o.push('<path d="M109,165 Q124,156 141,162" stroke="' + bc + '" stroke-width="' + bw + '" fill="none" stroke-linecap="round"/><path d="M159,162 Q176,156 191,165" stroke="' + bc + '" stroke-width="' + bw + '" fill="none" stroke-linecap="round"/>');
    // 코
    o.push('<path d="M147,184 L145,204" stroke="' + skl + '" stroke-width="2.4" opacity=".7"/>' +
      '<path d="M155,182 C157,196 161,206 158,212 Q150,217 141,212" stroke="' + skd + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="144" cy="211" rx="3" ry="1.6" fill="#3a201a" opacity=".55"/><ellipse cx="156" cy="211" rx="3" ry="1.6" fill="#3a201a" opacity=".55"/>');
    // 입
    o.push('<path d="M131,228 Q141,223 150,226 Q159,223 169,228 Q150,231 131,228 Z" fill="' + sh(lip, 0.85) + '"/>' +
      '<path d="M133,229 Q150,241 167,229 Q150,233 133,229 Z" fill="' + lip + '"/>' +
      '<path d="M131,228 Q150,232 169,228" stroke="#3a1a16" stroke-width="1.6" fill="none"/>' +
      '<path d="M142,236 Q150,238 158,236" stroke="' + mix(lip, '#ffffff', 0.35) + '" stroke-width="1.4" fill="none" opacity=".6"/>');
    if (p.hair === 5) o.push('<path d="M130,218 Q150,208 170,218 Q162,226 150,221 Q138,226 130,218 Z" fill="#8a8a8a"/>');

    // 앞머리
    var H = {
      1: 'M90,168 C80,100 115,76 152,76 C192,76 222,102 210,168 L204,168 C203,140 196,126 186,116 C160,128 128,124 104,120 C98,132 96,150 96,168 Z',
      2: 'M90,165 C84,110 100,84 124,80 L130,68 L142,80 L156,66 L164,80 L180,70 L182,86 C206,92 218,120 210,165 L204,165 C202,138 192,122 176,116 C152,124 126,120 104,124 C98,138 96,150 96,165 Z',
      3: 'M92,168 C84,98 120,78 152,78 C186,78 218,98 208,168 L202,150 C196,126 176,110 150,110 C126,114 108,126 100,150 Z',
      4: 'M90,165 C82,110 106,80 130,82 C140,72 160,72 170,82 C200,84 222,110 210,165 L204,162 C200,140 190,124 172,118 C164,128 148,126 140,118 C128,128 112,128 102,132 C98,142 96,154 96,165 Z',
      5: 'M92,178 C90,150 96,128 108,122 L112,150 C106,160 104,170 102,186 Z M208,178 C210,150 204,128 192,122 L188,150 C194,160 196,170 198,186 Z'
    };
    if (p.hat !== 3 && H[p.hair]) {
      o.push('<path d="' + H[p.hair] + '" fill="' + (p.hair === 5 ? '#8a8a8a' : 'url(#' + id + 'h)') + '"/>');
      if (p.hair !== 5) { var strands = ''; for (var sx = 0; sx < 9; sx++) strands += '<path d="M' + (104 + sx * 11) + ',' + (124 - (sx % 3) * 4) + ' Q' + (110 + sx * 11) + ',100 ' + (124 + sx * 9) + ',' + (84 + (sx % 2) * 4) + '" stroke="' + (sx % 2 ? hcl : sh(hc, 0.6)) + '" stroke-width="1.6" fill="none" opacity=".55"/>';
        o.push('<g clip-path="url(#' + id + 'hc)">' + strands + '</g><path d="M118,96 Q140,86 164,90" stroke="' + hcl + '" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>'); }
    }
    // 모자
    var hatShadow = '<g clip-path="url(#' + id + 'fc)"><ellipse cx="150" cy="138" rx="62" ry="22" fill="#000" opacity=".3"/></g>';
    if (p.hat === 1) o.push(hatShadow + '<path d="M102,124 C100,72 120,60 150,62 C180,60 200,72 198,124 Z" fill="url(#' + id + 'k)"/>' +
      '<path d="M128,72 Q150,86 172,72" stroke="' + sh(hat, 0.55) + '" stroke-width="3" fill="none"/>' +
      '<path d="M101,106 L199,106 L199,122 L101,122 Z" fill="' + (key === 'hero' ? '#b8322a' : sh(hat, 0.5)) + '"/>' +
      '<ellipse cx="150" cy="124" rx="90" ry="13" fill="' + sh(hat, 0.9) + '"/><path d="M62,122 Q150,112 238,122" stroke="' + mix(hat, '#ffffff', 0.3) + '" stroke-width="2" fill="none" opacity=".6"/>');
    if (p.hat === 2) o.push(hatShadow + '<path d="M94,134 C92,88 120,74 152,74 C188,74 210,92 208,134 Z" fill="url(#' + id + 'k)"/>' +
      '<path d="M96,130 Q150,118 214,126 Q224,140 196,144 Q150,148 96,136 Z" fill="' + sh(hat, 0.72) + '"/><circle cx="152" cy="76" r="4" fill="' + sh(hat, 0.6) + '"/>');
    if (p.hat === 3) {
      var dots = ''; for (var d = 0; d < 40; d++) dots += '<circle cx="' + (70 + (d * 37) % 160) + '" cy="' + (80 + (d * 53) % 200) + '" r="3" fill="#f4eedd" opacity=".75"/>';
      o.push('<path d="M94,156 C96,100 204,100 206,156 C192,126 172,114 150,114 C128,114 108,126 94,156 Z" fill="url(#' + id + 'k)"/>' +
        '<path d="M96,152 C108,124 128,116 150,116 C172,116 192,124 204,152" stroke="' + sh(hat, 0.6) + '" stroke-width="3" fill="none"/>' +
        '<g clip-path="url(#' + id + 'scc)">' + dots + '</g>' +
        '<path d="M138,276 L150,300 L162,276 Z" fill="' + sh(hat, 0.75) + '"/>');
    }
    if (p.hat === 4) {
      var rib = ''; for (var r = -4; r <= 4; r++) rib += '<path d="M150,52 L' + (150 + r * 28) + ',146" stroke="' + sh(hat, 0.8) + '" stroke-width="1.5" opacity=".6"/>';
      o.push('<g clip-path="url(#' + id + 'fc)"><ellipse cx="150" cy="150" rx="70" ry="30" fill="#000" opacity=".3"/></g>' +
        '<path d="M28,144 L150,50 L272,144 Q150,162 28,144 Z" fill="url(#' + id + 'k)"/>' + rib + '<path d="M28,144 Q150,162 272,144" stroke="' + sh(hat, 0.6) + '" stroke-width="3" fill="none"/>');
    }
    if (p.hat === 5) o.push('<path d="M114,116 L120,66 L180,66 L186,116 Q150,122 114,116 Z" fill="url(#' + id + 'k)"/><path d="M174,68 Q192,74 192,104" stroke="#1b1626" stroke-width="3" fill="none"/><circle cx="192" cy="106" r="4" fill="#1b1626"/>');
    if (p.hat === 6) o.push('<path d="M104,118 L108,84 Q150,78 192,84 L196,118 Q150,112 104,118 Z" fill="#1d1d22"/><path d="M112,90 Q150,84 188,90" stroke="#55555f" stroke-width="2" fill="none"/>');
    // 안경
    if (p.glasses) o.push('<rect x="108" y="168" width="38" height="25" rx="8" fill="#ffffff" fill-opacity=".08" stroke="#16121c" stroke-width="4"/><rect x="154" y="168" width="38" height="25" rx="8" fill="#ffffff" fill-opacity=".08" stroke="#16121c" stroke-width="4"/><path d="M146,178 Q150,174 154,178" stroke="#16121c" stroke-width="3.5" fill="none"/><path d="M114,172 L122,172" stroke="#fff" stroke-width="2" opacity=".5"/>');
    o.push('</g>');
    // 빛(왼쪽 따뜻한 빛, 오른쪽 차가운 그림자)과 필름 입자 — 인물 모양 안에만
    o.push('<defs><filter id="' + id + 'w"><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>' +
      '<mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="400"><use href="#' + id + 'fig" filter="url(#' + id + 'w)"/></mask></defs>');
    o.push('<g mask="url(#' + id + 'm)">' +
      '<rect x="0" y="0" width="300" height="400" fill="url(#' + id + 'l)"/>' +
      '<path d="M100,150 C98,196 110,230 140,250" stroke="#ffe9cc" stroke-width="2.5" fill="none" opacity=".45"/>' +
      '<rect x="0" y="0" width="300" height="400" fill="url(#' + id + 'dt)" opacity=".28" mask="url(#' + id + 'dk)"/>' +
      '<rect x="0" y="0" width="300" height="400" filter="url(#' + id + 'g)" opacity=".28"/></g>');
    o.push('</svg>');
    return o.join('');
  };
})();
