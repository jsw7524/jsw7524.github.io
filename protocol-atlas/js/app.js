/*! Protocol Atlas — interface. MIT License. */
(function () {
  'use strict';
  var PX = window.PX, tr = PX.tr;

  /* ---------- tiny DOM helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.from((r || document).querySelectorAll(s)); }
  function mk(create, attrs, kids) {
    var e = create;
    for (var k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.setAttribute('class', v);
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach(function (c) { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  function h(tag, attrs) { return mk(document.createElement(tag), attrs, Array.prototype.slice.call(arguments, 2)); }
  function s(tag, attrs) { return mk(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, Array.prototype.slice.call(arguments, 2)); }
  /* replace an element's children; accepts nested arrays, skips null/false */
  function fill(el) { el.replaceChildren.apply(el, Array.prototype.slice.call(arguments, 1).flat(Infinity).filter(function (c) { return c != null && c !== false; })); }
  function icon(d) { return s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: d })); }

  /* ---------- interface text: [zh, en] ---------- */
  var UI = {
    sub: ['協定圖鑑', 'see every byte'],
    eyebrow: ['開源 · 免費 · {n} 門互動課程', 'Open source · free · {n} interactive courses'],
    heroTitle: ['把封包攤開來看。', 'Open the packet.'],
    heroLede: ['一步一步播放常見網路協定的每一個封包：誰送給誰、每個位元組代表什麼、為什麼要這樣設計。每個欄位都對得上真實的位元組，檢查碼也是真的算出來的。', 'Play common network protocols one packet at a time: who sends what to whom, what every byte means, and why it was designed that way. Every field maps to real bytes, and the checksums are really computed.'],
    nestCap: ['每一層只是把上一層的資料，再裝進一個信封。', 'Each layer simply puts the one above it into another envelope.'],
    nest: [
      ['Ethernet', ['14 B · 送到下一站', '14 B · reach the next hop']],
      ['IPv4', ['20 B · 送到哪台主機', '20 B · reach the right host']],
      ['TCP', ['20 B · 哪個服務、第幾個位元組', '20 B · which service, which byte']],
      ['TLS', ['5 B + 密文 · 加密與驗證', '5 B + ciphertext · privacy and integrity']]
    ],
    search: ['搜尋', 'Search'], searchPh: ['搜尋協定，例如 DNS、VPN、握手…', 'Search protocols, e.g. DNS, VPN, handshake…'],
    all: ['全部課程', 'All courses'], steps: ['步', 'steps'],
    progressAll: ['已完成 {a} / {b} 門', '{a} of {b} completed'], totalSteps: ['共 {n} 個步驟', '{n} steps in total'], reset: ['清除進度', 'Reset progress'],
    packet: ['封包解析', 'Packet'], seq: ['時序圖', 'Sequence'], list: ['封包列表', 'Packet list'], quiz: ['小測驗', 'Quiz'],
    play: ['播放', 'Play'], pause: ['暫停', 'Pause'], prev: ['上一步', 'Previous step'], next: ['下一步', 'Next step'], restart: ['從頭開始', 'Restart'], speed: ['播放速度', 'Playback speed'],
    local: ['裝置內部處理', 'inside the device'],
    noPacket: ['這一步是裝置內部的處理，線路上沒有封包。', 'This step happens inside the device; nothing is on the wire.'],
    frame: ['封包', 'Packet'], onWire: ['位元組', 'bytes on the wire'],
    enc: ['已加密', 'Encrypted'], lost: ['途中遺失', 'Lost in transit'], bc: ['廣播／群播', 'Broadcast / multicast'], cut: ['長欄位已節錄', 'Long fields abridged'],
    tapField: ['點任何一個欄位，下方對應的位元組會亮起來；也可以反過來直接點位元組。', 'Tap any field to light up its bytes below, or tap a byte to find its field.'],
    offset: ['位移', 'offset'], bytes: ['位元組', 'bytes'], bitsOf: ['位於上層欄位中的位元', 'bits inside the parent field'], wholeLayer: ['整層標頭', 'whole header'],
    virt: ['解密後', 'decrypted'],
    virtNote: ['這一層是解密之後才看得到的內容。線路上只有上面那段密文。', 'This is what you would see after decryption. On the wire there is only the ciphertext above.'],
    quizQ: ['接下來會發生什麼？', 'What happens next?'], quizAfter: ['目前為止：', 'So far:'],
    right: ['答對了。', 'Correct.'], wrong: ['不對。正確答案是：', 'Not quite. The answer is:'], nextQ: ['下一題', 'Next question'],
    score: ['答對 {a} / {b}', '{a} of {b} correct'], quizFew: ['這門課步驟太少，出不了題。', 'This course has too few steps for a quiz.'],
    prevC: ['上一門', 'Previous'], nextC: ['下一門', 'Next'],
    kbd: ['鍵盤操作：空白鍵播放／暫停，← → 切換步驟，Home 從頭，Ctrl+K 搜尋。', 'Keyboard: Space plays or pauses, ← → change step, Home restarts, Ctrl+K searches.'],
    foot1: ['Protocol Atlas 是開源專案，採 MIT 授權，歡迎補充協定或翻譯。', 'Protocol Atlas is open source under the MIT License. New protocols and translations are welcome.'],
    foot2: ['課程裡的封包是為教學而建構的範例，不是真實擷取檔；位址多採用 RFC 5737／RFC 3849 的文件保留範圍。', 'The packets are constructed teaching examples, not real captures. Most addresses come from the RFC 5737 / RFC 3849 documentation ranges.'],
    noMatch: ['找不到符合的協定。', 'No protocol matches.'],
    broken: ['這門課建構失敗，請回報問題。', 'This course failed to build. Please report it.'],
    layerNames: { l2: ['資料鏈結層', 'Link layer'], l3: ['網路層', 'Network layer'], l4: ['傳輸層', 'Transport layer'], sec: ['安全／加密', 'Security'], app: ['應用層', 'Application layer'] }
  };
  function t(k, vars) { var x = tr(UI[k]); for (var v in vars || {}) x = x.replace('{' + v + '}', vars[v]); return x; }

  /* ---------- state ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('pa.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('pa.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable: fine */ } }
  };
  var S = { pid: null, i: 0, playing: false, speed: 1, tab: 'packet', open: {}, flat: [], progress: store.get('progress', {}), quiz: { a: 0, b: 0 } };
  var B = null, built = {}, raf = 0, timer = 0;
  var wide = window.matchMedia('(min-width: 980px)');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var app = $('#app');

  function course(id) {
    if (!(id in built)) { try { built[id] = PX.build(PX.byId[id]); } catch (e) { console.error('Course "' + id + '" failed to build:', e); built[id] = null; } }
    return built[id];
  }
  function initLang() {
    var l = store.get('lang', null);
    try { l = new URLSearchParams(location.search).get('lang') || l; } catch (e) { /* no query */ }
    if (!l) l = /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
    PX.lang = /^zh/i.test(l) ? 'zh' : 'en';
  }
  function parseRoute() {
    var id = (location.hash || '').replace(/^#/, '');
    if (!id) { try { id = new URLSearchParams(location.search).get('p') || ''; } catch (e) { id = ''; } }
    return PX.byId[id] ? id : null;
  }
  function nm(id) { return tr(B.N[id].name); }
  function topCls(st) { var r = st.layers.filter(function (L) { return !L.virt && !L.trailer; }); return r.length ? r[r.length - 1].cls : 'virt'; }

  /* ---------- top bar + footer ---------- */
  function drawTop() {
    fill($('#top'), 
      h('a', { class: 'brand', href: '#home' },
        s('svg', { width: 26, height: 26, viewBox: '0 0 26 26', 'aria-hidden': 'true' },
          s('rect', { x: 1, y: 1, width: 24, height: 24, rx: 4, fill: 'var(--l2)' }), s('rect', { x: 5, y: 5, width: 16, height: 16, rx: 3, fill: 'var(--l3)' }),
          s('rect', { x: 9, y: 9, width: 8, height: 8, rx: 2, fill: 'var(--app)' })),
        h('b', null, 'Protocol Atlas'), h('span', null, t('sub'))),
      h('button', { class: 'tbtn', onclick: openSearch, 'aria-label': t('search') },
        s('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, s('circle', { cx: 7, cy: 7, r: 4.5 }), s('path', { d: 'M10.5 10.5 14 14' })),
        h('span', { class: 'lbl' }, t('search')), h('kbd', null, 'Ctrl K')),
      h('div', { class: 'langs', role: 'group', 'aria-label': 'Language' },
        h('button', { 'aria-pressed': String(PX.lang === 'zh'), onclick: function () { setLang('zh'); } }, '繁中'),
        h('button', { 'aria-pressed': String(PX.lang === 'en'), onclick: function () { setLang('en'); } }, 'EN')));
    fill($('#foot'), h('p', null, t('foot1')), h('p', null, t('foot2')));
  }
  function setLang(l) { PX.lang = l; store.set('lang', l); render(); }

  /* ---------- home ---------- */
  function drawHome() {
    document.body.classList.remove('in-course');
    var total = 0, doneN = 0;
    PX.list.forEach(function (d) { var c = course(d.id); if (c) { total += c.steps.length; if ((S.progress[d.id] || 0) >= c.steps.length) doneN++; } });
    var nest = h('div', { class: 'nb core app', style: '--k:0' }, 'HTTP   GET /index.html HTTP/1.1');
    UI.nest.slice().reverse().forEach(function (L, k) {
      nest = h('div', { class: 'nb ' + ['sec', 'l4', 'l3', 'l2'][k], style: '--k:' + (k + 1) }, h('span', null, L[0], h('i', null, tr(L[1]))), nest);
    });
    var cats = PX.cats.map(function (c) {
      var defs = PX.list.filter(function (d) { return d.cat === c[0]; });
      return h('section', { class: 'cat', 'data-cat': c[0] }, h('h2', null, tr(c[1])), h('p', null, tr(c[2])), h('div', { class: 'cards' }, defs.map(card)));
    });
    var none = h('p', { class: 'empty', hidden: true }, t('noMatch'));
    fill(app, 
      h('section', { class: 'hero' },
        h('div', null,
          h('p', { class: 'eyebrow' }, t('eyebrow', { n: PX.list.length })),
          h('h1', null, t('heroTitle')),
          h('p', { class: 'lede' }, t('heroLede')),
          h('p', { class: 'hero-meta' }, h('span', null, t('progressAll', { a: doneN, b: PX.list.length })), h('span', null, t('totalSteps', { n: total })),
            doneN || Object.keys(S.progress).length ? h('button', { onclick: function () { S.progress = {}; store.set('progress', {}); render(); } }, t('reset')) : null)),
        h('figure', { class: 'nest' }, nest, h('figcaption', null, t('nestCap')))),
      h('div', { class: 'find' }, h('input', { id: 'find', type: 'search', placeholder: t('searchPh'), 'aria-label': t('search'), autocomplete: 'off', oninput: function (e) {
        var q = e.target.value.trim().toLowerCase(), any = false;
        $$('.cat').forEach(function (sec) {
          var shown = 0;
          $$('.pcard', sec).forEach(function (a) { var ok = !q || a.dataset.k.indexOf(q) >= 0; a.hidden = !ok; if (ok) shown++; });
          sec.hidden = !shown; if (shown) any = true;
        });
        none.hidden = any;
      } })),
      cats, none);
  }
  function dn(d) { return tr(d.name); }
  function searchKey(d) { return [d.id].concat(d.name, d.full, d.port, d.rfc).join(' ').toLowerCase(); }
  function card(d) {
    var c = course(d.id), n = c ? c.steps.length : 0, p = Math.min(n, S.progress[d.id] || 0), fin = n && p >= n;
    return h('a', { class: 'pcard ' + (d.layer || 'app'), href: '#' + d.id, 'data-k': searchKey(d) },
      h('b', null, dn(d)), h('span', { class: 'full' }, tr(d.full)),
      h('span', { class: 'meta' }, h('span', null, d.port || ''), h('span', fin ? { class: 'tick' } : null, fin ? '✓ ' + n : (c ? n + ' ' + t('steps') : '!'))),
      h('span', { class: 'bar' }, h('i', { style: 'width:' + (n ? Math.round(p / n * 100) : 0) + '%' })));
  }

  /* ---------- course ---------- */
  var ICON = {
    laptop: 'M5 6h14v9H5zM2.5 18.5h19',
    pc: 'M4 5h16v10H4zM9 19h6M12 15v4',
    server: 'M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.01M7.5 16.5h.01',
    router: 'M3 13h18v6H3zM7 13V8M17 13V8M7 16h.01M11 16h.01',
    switch: 'M3 8h18v8H3zM7 12h.01M11 12h.01M15 12h.01M19 12h.01',
    cloud: 'M7 18h10a4 4 0 0 0 .7-7.94A6 6 0 0 0 6.2 9.2 4.4 4.4 0 0 0 7 18z',
    phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    ap: 'M5 9.5a10 10 0 0 1 14 0M8 12.5a6 6 0 0 1 8 0M12 16v4M9 20h6',
    dns: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
    shield: 'M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z',
    chip: 'M7 7h10v10H7zM10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3',
    camera: 'M3 7h12v10H3zM15 11l6-3v8l-6-3',
    mail: 'M3 6h18v12H3zM3 7l9 6 9-6'
  };
  var CTL = { restart: 'M3 2h2v12H3zM14 2v12L6 8z', prev: 'M11.5 2v12L4 8z', next: 'M4.5 2v12L12 8z', play: 'M4 2v12l10-6z', pause: 'M3.5 2h3.2v12H3.5zM9.3 2h3.2v12H9.3z' };

  function drawCourse() {
    B = course(S.pid);
    var d = PX.byId[S.pid];
    document.body.classList.add('in-course');
    if (!B) { fill(app, h('div', { class: 'chead' }, h('a', { class: 'back', href: '#home' }, '← ' + t('all')), h('h1', null, dn(d)), h('p', { class: 'empty' }, t('broken')))); return; }
    if (wide.matches && S.tab === 'packet') S.tab = 'seq';
    S.i = Math.max(0, Math.min(S.i, B.steps.length - 1));
    var idx = PX.list.indexOf(d), pv = PX.list[idx - 1], nx = PX.list[idx + 1];
    var tabs = ['packet', 'seq', 'list', 'quiz'];
    fill(app, 
      h('div', { class: 'chead' },
        h('a', { class: 'back', href: '#home' }, '← ' + t('all')),
        h('h1', null, dn(d), h('small', null, tr(d.full))),
        h('div', { class: 'chips' },
          h('span', { class: 'chip lay ' + (d.layer || 'app') }, tr(UI.layerNames[d.layer || 'app'])),
          d.port ? h('span', { class: 'chip' }, d.port) : null, d.rfc ? h('span', { class: 'chip' }, d.rfc) : null,
          h('span', { class: 'chip' }, B.steps.length + ' ' + t('steps'))),
        h('p', { class: 'intro' }, tr(d.intro))),
      h('div', { class: 'grid2' },
        h('div', { class: 'colA' },
          h('div', { class: 'stage', id: 'stage' }),
          h('div', { class: 'controls', id: 'ctl' },
            h('button', { class: 'cb restart', 'aria-label': t('restart'), title: t('restart'), onclick: function () { setPlaying(false); go(0); } }, icon(CTL.restart)),
            h('button', { class: 'cb', id: 'bprev', 'aria-label': t('prev'), title: t('prev'), onclick: function () { setPlaying(false); go(S.i - 1); } }, icon(CTL.prev)),
            h('button', { class: 'cb play', id: 'bplay', onclick: togglePlay }),
            h('button', { class: 'cb', id: 'bnext', 'aria-label': t('next'), title: t('next'), onclick: function () { setPlaying(false); go(S.i + 1); } }, icon(CTL.next)),
            h('div', { class: 'ctl-info' }, h('b', { id: 'cnt' }), h('span', { id: 'clab' })),
            h('input', { type: 'range', id: 'scrub', min: 0, max: B.steps.length - 1, step: 1, 'aria-label': 'Step', oninput: function (e) { setPlaying(false); go(+e.target.value, false); } }),
            h('select', { class: 'speed', id: 'speed', 'aria-label': t('speed'), onchange: function (e) { S.speed = +e.target.value; } },
              [0.5, 1, 2].map(function (v) { return h('option', { value: v, selected: v === S.speed }, v + '×'); }))),
          h('div', { class: 'explain', id: 'explain', 'aria-live': 'polite' }),
          h('div', { class: 'tabs', role: 'tablist' }, tabs.map(function (k) {
            return h('button', { role: 'tab', 'data-tab': k, 'aria-selected': String(S.tab === k), onclick: function () { setTab(k); } }, t(k));
          })),
          h('div', { class: 'panel box', id: 'seq', 'data-tab': 'seq' }),
          h('div', { class: 'panel box', id: 'list', 'data-tab': 'list' }),
          h('div', { class: 'panel box', id: 'quiz', 'data-tab': 'quiz' })),
        h('div', { class: 'colB panel box', id: 'pv', 'data-tab': 'packet' })),
      h('p', { class: 'kbd' }, t('kbd')),
      h('nav', { class: 'pn' },
        pv ? h('a', { href: '#' + pv.id }, h('small', null, '← ' + t('prevC')), dn(pv)) : h('span'),
        nx ? h('a', { href: '#' + nx.id, style: 'text-align:right' }, h('small', null, t('nextC') + ' →'), dn(nx)) : h('span')));
    $('#seq').addEventListener('click', function (e) { var r = e.target.closest('.srow'); if (r) { setPlaying(false); go(+r.dataset.i); } });
    setTab(S.tab);
    drawStage(); drawSeq(); drawList(); drawQuiz();
    paint(); run(true);
  }
  function setTab(k) {
    S.tab = k;
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); });
    $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.tab === k); });
    if (k === 'seq') drawSeq();
  }

  /* ----- network diagram ----- */
  var pktG, hotL, xM;
  function drawStage() {
    var box = $('#stage'); if (!box) return;
    var W = Math.max(280, box.clientWidth), rows = B.def.rows || 1, H = rows === 1 ? 132 : 100 * rows + 36;
    var n = B.order.length, padX = Math.max(42, Math.min(72, W * 0.12));
    B.order.forEach(function (id, k) {
      var nd = B.N[id], gx = nd.gx != null ? nd.gx : (n === 1 ? .5 : k / (n - 1)), gy = nd.gy != null ? nd.gy : .5;
      nd.x = Math.round(padX + gx * (W - 2 * padX)); nd.y = Math.round(rows === 1 ? 48 : 38 + gy * (H - 38 - 60));
    });
    var xs = B.order.map(function (id) { return B.N[id].x; }).sort(function (a, b) { return a - b; }), gap = 1e9;
    for (var i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 4) gap = Math.min(gap, xs[i] - xs[i - 1]);
    var showIp = gap >= 74;
    hotL = s('polyline', { class: 'hot' });
    xM = s('path', { class: 'xmark', d: 'M-7-7 7 7M7-7-7 7', style: 'display:none' });
    pktG = s('g', { class: 'pkt', style: 'display:none' }, s('rect', { rx: 5, y: -10, height: 20 }), s('path', { class: 'lock', d: 'M-3 0h6v4.5h-6zM-1.8 0v-1.8a1.8 1.8 0 0 1 3.6 0V0' }), s('text', { y: 3.6, 'text-anchor': 'middle' }));
    fill(box, s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Network diagram' },
      B.links.map(function (l) { var a = B.N[l.a], b = B.N[l.b]; return s('line', { class: 'link ' + l.kind, x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }),
      hotL,
      B.order.map(function (id) {
        var nd = B.N[id];
        return s('g', { class: 'node', 'data-id': id, transform: 'translate(' + nd.x + ',' + nd.y + ')' },
          s('rect', { x: -20, y: -20, width: 40, height: 40, rx: 9 }),
          s('path', { class: 'ic', d: ICON[nd.kind] || ICON.server, transform: 'translate(-12,-12)' }),
          s('text', { class: 'nm', y: 36, 'text-anchor': 'middle' }, tr(nd.name)),
          showIp ? s('text', { class: 'ip', y: 49, 'text-anchor': 'middle' }, nd.label || nd.ip) : null);
      }),
      pktG, xM));
  }
  function pathPts(st) {
    var pts = st.path.map(function (id) { return [B.N[id].x, B.N[id].y]; });
    if (pts.length < 2) return pts;
    function trim(a, b, d) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; d = Math.min(d, L * .4); return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]; }
    var m = pts.length - 1;
    pts[0] = trim(pts[0], pts[1], 30); pts[m] = trim(pts[m], pts[m - 1], 30);
    return pts;
  }
  function placePkt(pts, p) {
    var segs = [], total = 0, i;
    for (i = 1; i < pts.length; i++) { var L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); total += L; }
    var d = p * total, x = pts[0][0], y = pts[0][1];
    for (i = 0; i < segs.length; i++) {
      if (d <= segs[i] || i === segs.length - 1) { var f = segs[i] ? Math.min(1, d / segs[i]) : 0; x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f; y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f; break; }
      d -= segs[i];
    }
    pktG.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')');
    return [x, y];
  }
  function stageStep(st) {
    if (!pktG) return;
    $$('#stage .node').forEach(function (g) {
      var id = g.dataset.id;
      g.setAttribute('class', 'node' + (st.note && id === st.from ? ' think' : (!st.note && id === st.from ? ' src' : '') + (!st.note && id === st.to ? ' dst' : '')));
    });
    xM.style.display = 'none';
    if (st.note) { pktG.style.display = 'none'; hotL.setAttribute('points', ''); return; }
    var cls = topCls(st), tag = st.proto.length > 10 ? st.proto.slice(0, 9) + '…' : st.proto, w = Math.max(36, tag.length * 6.3 + 14 + (st.enc ? 12 : 0));
    hotL.setAttribute('class', 'hot ' + cls);
    hotL.setAttribute('points', st.path.map(function (id) { return B.N[id].x + ',' + B.N[id].y; }).join(' '));
    pktG.setAttribute('class', 'pkt ' + cls);
    pktG.style.display = '';
    var r = pktG.children[0], lk = pktG.children[1], tx = pktG.children[2];
    r.setAttribute('x', -w / 2); r.setAttribute('width', w);
    lk.style.display = st.enc ? '' : 'none'; lk.setAttribute('transform', 'translate(' + (-w / 2 + 9) + ',-1.5)');
    tx.setAttribute('x', st.enc ? 6 : 0); tx.textContent = tag;
  }
  function animate(anim, done) {
    cancelAnimationFrame(raf);
    var st = B.steps[S.i];
    if (st.note || !pktG) { if (done) done(); return; }
    var pts = pathPts(st), stop = st.lost ? .55 : 1;
    var dur = (!anim || calm.matches) ? 0 : (480 + 360 * (pts.length - 1)) / S.speed, t0 = performance.now();
    function fin() { if (st.lost) { var xy = placePkt(pts, stop); xM.setAttribute('transform', 'translate(' + xy[0] + ',' + (xy[1] - 22) + ')'); xM.style.display = ''; } if (done) done(); }
    if (!dur) { placePkt(pts, stop); fin(); return; }
    (function frame(now) {
      var p = Math.min(1, (now - t0) / dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      placePkt(pts, e * stop);
      if (p < 1) raf = requestAnimationFrame(frame); else fin();
    })(t0);
  }

  /* ----- sequence diagram ----- */
  function est(txt) { var w = 0; for (var i = 0; i < txt.length; i++) w += txt.charCodeAt(i) > 0x2e80 ? 11.2 : 5.9; return w; }
  function clip(txt, max) { if (est(txt) <= max) return txt; while (txt.length > 1 && est(txt + '…') > max) txt = txt.slice(0, -1); return txt + '…'; }
  function fit(cx, w, W, left) { return Math.max((left || 4) + w / 2, Math.min(W - 4 - w / 2, cx)); }
  function drawSeq() {
    var box = $('#seq'); if (!box || !box.classList.contains('on')) return;
    var W = Math.max(260, box.clientWidth - 2);
    var ids = B.order.filter(function (id) { return B.steps.some(function (st) { return st.from === id || st.to === id; }); });
    var n = ids.length, pad = Math.max(36, Math.min(90, W / (n * 2))), X = {};
    ids.forEach(function (id, k) { X[id] = Math.round(n === 1 ? W / 2 : pad + k * (W - 2 * pad) / (n - 1)); });
    var top = 30, rh = 40, H = top + B.steps.length * rh + 8;
    var root = s('svg', { class: 'seqsvg', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Sequence diagram' });
    ids.forEach(function (id) {
      var name = clip(nm(id), Math.max(60, (W - 2 * pad) / Math.max(1, n - 1) - 6));
      root.append(s('line', { class: 'life', x1: X[id], x2: X[id], y1: 24, y2: H - 4 }), s('text', { class: 'who', x: fit(X[id], est(name) * 1.05, W), y: 15, 'text-anchor': 'middle' }, name));
    });
    B.steps.forEach(function (st, i) {
      var y = top + i * rh, g = s('g', { class: 'srow', 'data-i': i });
      g.append(s('rect', { class: 'hit', x: 0, y: y, width: W, height: rh }), s('text', { class: 'num', x: 3, y: y + 30 }, st.n));
      var lab = tr(st.label), w, cx;
      if (st.note) {
        lab = clip(lab, W - 44); w = est(lab) + 20; cx = fit(X[st.from], w, W, 18);
        g.append(s('rect', { class: 'nbox', x: cx - w / 2, y: y + 9, width: w, height: 23, rx: 11.5 }), s('text', { class: 'nlab', x: cx, y: y + 24.5, 'text-anchor': 'middle' }, lab));
      } else {
        var x1 = X[st.from], x2 = X[st.to], dir = x2 >= x1 ? 1 : -1, ay = y + 29, xe = st.lost ? (x1 + x2) / 2 : x2;
        g.append(s('line', { class: 'arr', x1: x1, y1: ay, x2: xe - dir * (st.lost ? 0 : 6), y2: ay }));
        g.append(st.lost ? s('path', { class: 'xm', d: 'M' + (xe - 5) + ' ' + (ay - 5) + 'l10 10M' + (xe + 5) + ' ' + (ay - 5) + 'l-10 10' }) : s('path', { class: 'ah', d: 'M' + x2 + ' ' + ay + 'l' + (-dir * 9) + ' -4.5v9z' }));
        lab = clip(lab, W - 26 - (st.enc ? 14 : 0)); w = est(lab) + (st.enc ? 14 : 0); cx = fit((x1 + x2) / 2, w, W, 16);
        if (st.enc) g.append(s('path', { class: 'lk', d: 'M-3 0h6v4.5h-6zM-1.8 0v-1.8a1.8 1.8 0 0 1 3.6 0V0', transform: 'translate(' + (cx - w / 2 + 4) + ',' + (y + 13) + ')' }));
        g.append(s('text', { class: 'lab', x: cx + (st.enc ? 7 : 0), y: y + 21, 'text-anchor': 'middle' }, lab));
      }
      root.append(g);
    });
    fill(box, root);
    markRows();
  }
  function drawList() {
    fill($('#list'), B.steps.map(function (st, i) {
      return h('button', { class: 'lrow', 'data-i': i, onclick: function () { setPlaying(false); go(i); } },
        h('span', { class: 'c-no' }, st.n),
        h('span', null, h('span', { class: 'tag ' + topCls(st) }, st.note ? '···' : st.proto)),
        h('span', { class: 'c-in' }, tr(st.label)),
        h('span', { class: 'c-ln' }, st.note ? '' : st.bytes.length + ' B'),
        h('span', { class: 'c-ad' }, st.note ? nm(st.from) + ' · ' + t('local') : nm(st.from) + ' → ' + nm(st.to)));
    }));
  }
  function markRows() {
    $$('.srow, .lrow').forEach(function (r) {
      var i = +r.dataset.i, c = r.getAttribute('class').replace(/ (cur|future)/g, '');
      r.setAttribute('class', c + (i === S.i ? ' cur' : i > S.i ? ' future' : ''));
    });
    if (wide.matches) ['#seq', '#list'].forEach(function (sel) {
      var box = $(sel), cur = box && box.classList.contains('on') && $('.cur', box);
      if (!cur) return;
      var rb = cur.getBoundingClientRect(), bb = box.getBoundingClientRect();
      if (rb.top < bb.top || rb.bottom > bb.bottom) box.scrollTop += rb.top - bb.top - bb.height / 2 + rb.height / 2;
    });
  }

  /* ----- explanation + controls ----- */
  function drawExplain(st) {
    var ex = $('#explain');
    ex.setAttribute('class', 'explain ' + topCls(st));
    fill(ex, 
      h('div', { class: 'ex-meta' },
        h('span', null, (S.i + 1) + ' / ' + B.steps.length),
        st.note ? h('span', null, nm(st.from) + ' · ' + t('local')) : h('span', null, nm(st.from), h('i', null, ' → '), nm(st.to)),
        st.enc ? h('span', { class: 'badge enc' }, t('enc')) : null, st.lost ? h('span', { class: 'badge lost' }, t('lost')) : null, st.bc ? h('span', { class: 'badge bc' }, t('bc')) : null),
      h('h2', null, tr(st.label)),
      h('p', null, tr(st.text)));
    $('#cnt').textContent = (S.i + 1) + ' / ' + B.steps.length;
    $('#clab').textContent = tr(st.label);
    $('#scrub').value = S.i;
    $('#bprev').disabled = S.i === 0;
    $('#bnext').disabled = S.i === B.steps.length - 1;
  }
  function setPlaying(v) {
    S.playing = v;
    if (!v) clearTimeout(timer);
    var b = $('#bplay'); if (!b) return;
    fill(b, icon(v ? CTL.pause : CTL.play));
    b.setAttribute('aria-label', t(v ? 'pause' : 'play')); b.title = t(v ? 'pause' : 'play');
  }
  function togglePlay() {
    if (S.playing) { setPlaying(false); return; }
    setPlaying(true);
    go(S.i >= B.steps.length - 1 ? 0 : S.i);
  }
  function go(i, anim) {
    clearTimeout(timer); cancelAnimationFrame(raf);
    S.i = Math.max(0, Math.min(B.steps.length - 1, i));
    paint(); run(anim !== false);
  }
  function run(anim) {
    animate(anim, function () {
      if (!S.playing) return;
      if (S.i >= B.steps.length - 1) { setPlaying(false); return; }
      var len = tr(B.steps[S.i].text).length;
      timer = setTimeout(function () { go(S.i + 1); }, Math.min(7500, 1400 + len * (PX.lang === 'zh' ? 95 : 40)) / S.speed);
    });
  }
  function paint() {
    var st = B.steps[S.i];
    stageStep(st); drawExplain(st); markRows(); drawPacket(st);
    if (!$('#bplay').firstChild) setPlaying(S.playing);
    if ((S.progress[S.pid] || 0) < S.i + 1) { S.progress[S.pid] = S.i + 1; store.set('progress', S.progress); }
  }

  /* ----- packet viewer ----- */
  function drawPacket(st) {
    var box = $('#pv'); S.flat = [];
    if (st.note) { fill(box, h('p', { class: 'empty' }, t('noPacket'))); return; }
    var real = st.layers.filter(function (L) { return !L.virt; });
    var focus = real.filter(function (L) { return !L.trailer; }).pop();
    fill(box, 
      h('div', { class: 'pvh' }, h('b', null, t('frame') + ' ' + st.n), h('span', null, st.bytes.length + ' ' + t('onWire')),
        st.enc ? h('span', { class: 'badge enc' }, t('enc')) : null, st.cut ? h('span', { class: 'badge cut' }, t('cut')) : null),
      h('div', { class: 'encap' }, real.map(function (L) {
        return h('button', { class: 'seg ' + L.cls, style: 'flex-grow:' + Math.max(1.6, Math.sqrt(L.len)).toFixed(2), title: L.title, onclick: function () { pickLayer(L); } }, h('b', null, L.tag), h('i', null, L.len + ' B'));
      })),
      h('div', { class: 'tree', id: 'tree' }, st.layers.map(function (L) {
        var open = S.open[L.tag] != null ? S.open[L.tag] : (L === focus || L.virt);
        var head = h('button', { class: 'lh', 'aria-expanded': String(open), onclick: function () {
          var o = wrap.classList.toggle('open'); S.open[L.tag] = o; head.setAttribute('aria-expanded', String(o)); if (o) hilite(L.off, L.len, L.title, t('wholeLayer'));
        } }, h('span', { class: 'tw' }, '▸'), h('span', { class: 'lt' }, L.title), h('span', { class: 'lr' }, L.virt ? t('virt') : L.len + ' B'));
        var wrap = h('div', { class: 'lay ' + L.cls + (L.virt ? ' virt' : '') + (open ? ' open' : '') }, head,
          h('div', { class: 'lb' }, L.virt ? h('p', { class: 'vnote' }, t('virtNote')) : null, L.nodes.map(function (n) { return nodeEl(n, 0, L); })));
        L._el = wrap;
        return wrap;
      })),
      h('div', { class: 'finfo', id: 'finfo' }, t('tapField')),
      hexEl(st));
  }
  function nodeEl(n, d, L) {
    n._i = S.flat.length; S.flat.push(n); n._L = L;
    var kids = n.kids && n.kids.length, open = kids && !n.kids[0].bit && d < 1;
    var row = h('div', { class: 'row', 'data-n': n._i, style: '--d:' + d, role: 'button', tabindex: 0,
      onclick: function () { if (kids) row.parentNode.classList.toggle('open'); pick(n); },
      onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); row.click(); } } },
      h('span', { class: 'tw' }, kids ? '▸' : ''), n.bit ? h('code', { class: 'bm' }, n.bit) : null,
      h('span', { class: 'fn' }, n.name), n.disp != null && n.disp !== '' ? h('span', { class: 'fv' }, n.disp) : null);
    n._el = row;
    if (!kids) return row;
    return h('div', { class: 'grp' + (open ? ' open' : '') }, row, h('div', { class: 'kids' }, n.kids.map(function (k) { return nodeEl(k, d + 1, L); })));
  }
  function hexEl(st) {
    var cols = (($('#pv').clientWidth || app.clientWidth) >= 560) ? 16 : 8, b = st.bytes, cls = new Array(b.length);
    st.layers.forEach(function (L) { if (!L.virt) for (var i = L.off; i < L.off + L.len; i++) cls[i] = L.cls; });
    var box = h('div', { class: 'hex', id: 'hex', onclick: function (e) { var i = e.target.dataset && e.target.dataset.i; if (i != null) pickByte(+i); } });
    for (var r = 0; r < b.length; r += cols) {
      var hb = h('span', { class: 'hb', style: 'width:' + (cols * 2.55 + (cols / 8) * .75).toFixed(2) + 'ch' }), ha = h('span', { class: 'ha' });
      for (var i = r; i < Math.min(b.length, r + cols); i++) {
        hb.append(h('span', { class: 'b ' + cls[i] + ((i - r) % 8 === 7 ? ' g8' : ''), 'data-i': i }, b[i].toString(16).padStart(2, '0')));
        ha.append(h('span', { class: 'a', 'data-i': i }, b[i] >= 32 && b[i] < 127 ? String.fromCharCode(b[i]) : '·'));
      }
      box.append(h('div', { class: 'hr' }, h('span', { class: 'ho' }, r.toString(16).padStart(4, '0')), hb, ha));
    }
    return box;
  }
  function hilite(off, len, title, value, note, bit) {
    $$('#hex .on').forEach(function (e) { e.classList.remove('on'); });
    if (len) $$('#hex [data-i]').forEach(function (e) { var i = +e.dataset.i; if (i >= off && i < off + len) e.classList.add('on'); });
    var info = $('#finfo'); if (!info) return;
    fill(info, h('b', null, title), value != null && value !== '' ? ' = ' + value : '',
      h('span', { class: 'fo' }, t('offset') + ' ' + off + ' (0x' + off.toString(16).padStart(4, '0') + ') · ' + len + ' ' + t('bytes') + (bit ? ' · ' + t('bitsOf') : '')),
      note ? h('p', null, note) : null);
  }
  function pick(n) {
    $$('#tree .sel').forEach(function (e) { e.classList.remove('sel'); });
    n._el.classList.add('sel');
    var note = n.note ? tr(n.note) : (PX.fieldNotes[n.name] ? tr(PX.fieldNotes[n.name]) : '');
    hilite(n.off, n.len, n.name, n.disp, note, !!n.bit);
  }
  function pickLayer(L) {
    L._el.classList.add('open'); S.open[L.tag] = true;
    hilite(L.off, L.len, L.title, t('wholeLayer'));
    L._el.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function pickByte(i) {
    var best = null;
    S.flat.forEach(function (n) { if (!n.virt && !n._L.virt && n.len && i >= n.off && i < n.off + n.len && (!best || n.len <= best.len)) best = n; });
    if (!best) return;
    for (var e = best._el.parentNode; e && e.id !== 'tree'; e = e.parentNode) if (e.classList.contains('grp') || e.classList.contains('lay')) e.classList.add('open');
    pick(best);
    best._el.scrollIntoView({ block: 'nearest' });
  }

  /* ----- quiz ----- */
  function drawQuiz() {
    var box = $('#quiz'); if (!box) return;
    function key(st) { return (st.note ? nm(st.from) + ' · ' : nm(st.from) + ' → ' + nm(st.to) + ' · ') + tr(st.label); }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
    var uniq = Array.from(new Set(B.steps.map(key)));
    if (uniq.length < 3) { fill(box, h('p', { class: 'empty' }, t('quizFew'))); return; }
    var k = 1 + Math.floor(Math.random() * (B.steps.length - 1)), ans = key(B.steps[k]);
    var opts = shuffle([ans].concat(shuffle(uniq.filter(function (u) { return u !== ans; })).slice(0, 3)));
    var res = h('div', { class: 'q-res', 'aria-live': 'polite' });
    var score = h('span', null, t('score', S.quiz));
    fill(box, 
      h('p', { class: 'q-ctx' }, t('quizAfter')),
      h('ul', { class: 'q-ctx' }, B.steps.slice(Math.max(0, k - 2), k).map(function (st) { return h('li', null, st.n + '. ' + key(st)); })),
      h('h3', { class: 'q-h' }, (k + 1) + '. ' + t('quizQ')),
      h('div', { class: 'q-opts' }, opts.map(function (o) {
        return h('button', { onclick: function (e) {
          if (box.dataset.done) return; box.dataset.done = '1';
          var ok = o === ans; S.quiz.b++; if (ok) S.quiz.a++;
          e.currentTarget.classList.add(ok ? 'ok' : 'no');
          $$('.q-opts button', box).forEach(function (b) { if (b.textContent === ans) b.classList.add('ok'); b.disabled = true; });
          fill(res, h('p', null, h('b', null, ok ? t('right') : t('wrong') + ' ' + ans)), h('p', null, tr(B.steps[k].text)));
          score.textContent = t('score', S.quiz);
        } }, o);
      })),
      res,
      h('div', { class: 'q-foot' }, score, h('button', { class: 'btn', onclick: function () { delete box.dataset.done; drawQuiz(); } }, t('nextQ'))));
    delete box.dataset.done;
  }

  /* ----- search overlay ----- */
  function openSearch() {
    if ($('.ov')) return;
    var list = h('div', { class: 'ovlist' });
    function close() { ov.remove(); }
    function fill(q) {
      q = q.trim().toLowerCase();
      var hits = PX.list.filter(function (d) { return !q || searchKey(d).indexOf(q) >= 0; });
      fill(list, hits.length ? hits.map(function (d, i) { return h('a', { href: '#' + d.id, class: i === 0 ? 'first' : null, onclick: close }, h('b', null, dn(d)), h('span', null, tr(d.full))); }) : h('p', { class: 'empty' }, t('noMatch')));
    }
    var input = h('input', { type: 'search', placeholder: t('searchPh'), 'aria-label': t('search'), autocomplete: 'off', id: 'ovq',
      oninput: function (e) { fill(e.target.value); },
      onkeydown: function (e) { if (e.key === 'Enter') { var a = $('a', list); if (a) { location.hash = a.getAttribute('href'); close(); } } if (e.key === 'Escape') close(); } });
    var ov = h('div', { class: 'ov', onclick: function (e) { if (e.target === ov) close(); } }, h('div', { class: 'ovbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('search') }, input, list));
    document.body.append(ov); fill(''); input.focus();
  }

  /* ---------- wiring ---------- */
  function render() {
    clearTimeout(timer); cancelAnimationFrame(raf);
    document.documentElement.lang = PX.lang === 'zh' ? 'zh-Hant' : 'en';
    drawTop();
    if (S.pid) drawCourse(); else drawHome();
  }
  window.addEventListener('hashchange', function () {
    var id = parseRoute();
    if (id === S.pid && id) return;
    S.pid = id; S.i = 0; S.playing = false; S.quiz = { a: 0, b: 0 };
    render(); window.scrollTo(0, 0);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
    if (e.key === 'Escape' && $('.ov')) { $('.ov').remove(); return; }
    if (!S.pid || !B) return;
    var tag = e.target.tagName;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ' && (tag === 'BUTTON' || tag === 'A' || e.target.getAttribute('role') === 'button')) return;
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowRight') { setPlaying(false); go(S.i + 1); }
    else if (e.key === 'ArrowLeft') { setPlaying(false); go(S.i - 1); }
    else if (e.key === 'Home') { setPlaying(false); go(0); }
  });
  var lastW = 0, rz = 0;
  new ResizeObserver(function () {
    var w = app.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w;
    clearTimeout(rz);
    rz = setTimeout(function () { if (S.pid && B) { drawStage(); drawSeq(); paint(); animate(false); } }, 140);
  }).observe(app);
  wide.addEventListener('change', function () { if (S.pid) { if (!wide.matches) S.tab = 'packet'; render(); } });

  initLang();
  S.pid = parseRoute();
  lastW = app.clientWidth;
  render();
})();
