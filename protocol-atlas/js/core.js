/*! Protocol Atlas — core: registry, i18n and packet builders. MIT License. */
(function (g) {
  'use strict';
  var PX = g.PX = g.PX || {};

  /* ---------- registry + i18n ----------
     Bilingual text is written as [zh, en]. PX.tr() picks the active one. */
  PX.LANGS = ['zh', 'en'];
  PX.lang = 'zh';
  PX.list = [];
  PX.byId = {};
  PX.add = function (def) { PX.list.push(def); PX.byId[def.id] = def; };
  PX.tr = function (x) {
    if (x == null) return '';
    if (Array.isArray(x)) { var v = x[PX.LANGS.indexOf(PX.lang)]; return v == null ? x[0] : v; }
    return String(x);
  };
  PX.cats = [
    ['web', ['Web 與名稱解析', 'Web & naming'], ['瀏覽器打開一個網頁時，背後跑過的每一種協定。', 'Everything that runs behind the scenes when a browser opens a page.']],
    ['apps', ['郵件、檔案與遠端', 'Mail, files & remote access'], ['文字指令型的老牌協定，以及檔案分享、遠端登入與工控。', 'Classic text-command protocols, plus file sharing, remote login and industrial control.']],
    ['media', ['即時通訊與串流', 'Real-time & streaming'], ['語音通話、監視器串流、直播推流與瀏覽器點對點連線。', 'Voice calls, camera streams, live ingest and browser peer-to-peer.']],
    ['core', ['核心網路', 'Core networking'], ['從網路線上的訊框到跨越網際網路的路由。', 'From frames on the wire to routing across the internet.']],
    ['access', ['無線與接取認證', 'Wireless & access'], ['連上 Wi-Fi、通過身分驗證、被導去登入頁。', 'Joining Wi-Fi, proving who you are, and being sent to a login page.']],
    ['tunnel', ['安全通道', 'Secure tunnels'], ['把整個封包加密再包一層的 VPN 技術。', 'VPN technologies that encrypt a whole packet and wrap it again.']],
    ['proxy', ['代理', 'Proxies'], ['站在用戶端與伺服器中間代為轉送的角色。', 'The middlemen that relay traffic between clients and servers.']]
  ];

  /* ---------- byte helpers ---------- */
  var te = new TextEncoder();
  function utf8(s) { return Array.from(te.encode(s)); }
  function hexb(s) { s = String(s).replace(/[^0-9a-fA-F]/g, ''); var o = []; for (var i = 0; i < s.length; i += 2) o.push(parseInt(s.substr(i, 2), 16)); return o; }
  function uN(v, n) { var b = BigInt(v), o = new Array(n); for (var i = n - 1; i >= 0; i--) { o[i] = Number(b & 255n); b >>= 8n; } return o; }
  function ip4(s) { return s.split('.').map(Number); }
  function ip6(s) {
    var p = s.split('::'), head = p[0] ? p[0].split(':') : [], tail = p.length > 1 ? (p[1] ? p[1].split(':') : []) : null;
    var parts = tail === null ? head : head.concat(new Array(8 - head.length - tail.length).fill('0'), tail), o = [];
    parts.forEach(function (x) { var v = parseInt(x, 16); o.push(v >> 8, v & 255); });
    return o;
  }
  function macb(s) { return s.split(':').map(function (x) { return parseInt(x, 16); }); }
  function dnsName(s) { var o = []; if (s && s !== '.') s.replace(/\.$/, '').split('.').forEach(function (l) { var b = utf8(l); o.push(b.length); o = o.concat(b); }); o.push(0); return o; }
  function hx(v, w) { return '0x' + v.toString(16).padStart(w, '0'); }
  function hex2(b) { return b.toString(16).padStart(2, '0'); }
  function preview(b) { return b.slice(0, 8).map(hex2).join(' ') + (b.length > 8 ? ' … (' + b.length + ' bytes)' : ''); }
  function csum(b) { var s = 0; for (var i = 0; i < b.length; i += 2) s += (b[i] << 8) + (b[i + 1] || 0); while (s >> 16) s = (s & 0xffff) + (s >> 16); return (~s) & 0xffff; }
  function crc32(b) { var c = ~0; for (var i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return (~c) >>> 0; }
  function pseudo(sip, dip, proto, len) {
    return sip.indexOf(':') >= 0 ? ip6(sip).concat(ip6(dip), uN(len, 4), [0, 0, 0, proto]) : ip4(sip).concat(ip4(dip), [0, proto], uN(len, 2));
  }

  /* deterministic pseudo-random bytes, so every visitor sees the same capture */
  var seed = 1;
  function reseed(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } seed = (h >>> 0) || 1; }
  function rnd(n) { var o = []; for (var i = 0; i < n; i++) { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; o.push(seed & 255); } return o; }
  function rnd32() { return (rnd(4).reduce(function (a, b) { return a * 256 + b; }, 0) % 0x7fff0000) + 1000; }

  /* ---------- field tree ----------
     A field spec is [name, type, value, display?, note?]. Types:
       u8 u16 u24 u32 u64      unsigned integer, shown in decimal
       x8 x16 x32 x64          unsigned integer, shown in hex
       (append "le" for little-endian, e.g. u32le)
       bits8 bits16 bits32     [name, 'bits16', value, [[sub, width, meaning?], ...], note?]
       lp8 lp16 lp24 lp32      length-prefixed group: value is a list of child specs
       group                   plain group of child specs
       hex str utf16 ip ip6 mac name(DNS) bytes
       rand zero               N pseudo-random / zero bytes
       cut cutz                [realLength, shownLength] abridged random / zero bytes
       ck16                    Internet checksum over this layer (filled in automatically)
       info                    display-only line with no bytes of its own               */
  function cat(nodes) { var o = []; for (var i = 0; i < nodes.length; i++) o = o.concat(nodes[i].bytes); return o; }
  function bitKids(val, N, subs) {
    var pos = 0, V = BigInt(val);
    return subs.map(function (sub) {
      var w = sub[1], v = (V >> BigInt(N - pos - w)) & ((1n << BigInt(w)) - 1n), mask = '';
      for (var i = 0; i < N; i++) { mask += (i >= pos && i < pos + w) ? (((V >> BigInt(N - 1 - i)) & 1n) ? '1' : '0') : '.'; if (i % 4 === 3 && i < N - 1) mask += ' '; }
      pos += w;
      var disp = sub[2] != null ? sub[2] : (w === 1 ? (v ? 'Set' : 'Not set') : String(v));
      return { name: sub[0], disp: disp, bit: mask, bytes: [], kids: null, virt: true };
    });
  }
  function F(spec) {
    if (!Array.isArray(spec)) return spec;
    var name = spec[0], type = spec[1], val = spec[2], a = spec[3], b = spec[4];
    var n = { name: name, disp: a, note: b, bytes: [], kids: null }, le = false;
    var m = /^(u|x|bits|lp)(\d+)(le)?$/.exec(type);
    if (m) {
      var w = +m[2] / 8, kind = m[1]; le = !!m[3];
      if (kind === 'u' || kind === 'x') {
        n.bytes = uN(val, w); if (le) n.bytes.reverse();
        if (n.disp == null) n.disp = kind === 'x' ? hx(BigInt(val), w * 2) : String(val);
      } else if (kind === 'bits') {
        n.bytes = uN(val, w); if (le) n.bytes.reverse();
        n.disp = hx(BigInt(val), w * 2); n.note = b; n.kids = bitKids(val, w * 8, a);
      } else {
        var kids = val.map(F), body = cat(kids), len = { name: 'Length', disp: String(body.length), bytes: uN(body.length, w), kids: null };
        if (le) len.bytes.reverse();
        n.kids = [len].concat(kids); n.bytes = len.bytes.concat(body);
        if (n.disp == null) n.disp = body.length + ' bytes';
      }
      return n;
    }
    switch (type) {
      case 'hex': n.bytes = hexb(val); if (n.disp == null) n.disp = preview(n.bytes); break;
      case 'bytes': n.bytes = val.slice(); if (n.disp == null) n.disp = preview(n.bytes); break;
      case 'str': n.bytes = utf8(val); if (n.disp == null) n.disp = val; break;
      case 'utf16': n.bytes = []; for (var i = 0; i < val.length; i++) { var c = val.charCodeAt(i); n.bytes.push(c & 255, c >> 8); } if (n.disp == null) n.disp = val + ' (UTF-16LE)'; break;
      case 'ip': n.bytes = ip4(val); if (n.disp == null) n.disp = val; break;
      case 'ip6': n.bytes = ip6(val); if (n.disp == null) n.disp = val; break;
      case 'mac': n.bytes = macb(val); if (n.disp == null) n.disp = val; break;
      case 'name': n.bytes = dnsName(val); if (n.disp == null) n.disp = val; break;
      case 'rand': n.bytes = rnd(val); if (n.disp == null) n.disp = preview(n.bytes); break;
      case 'zero': n.bytes = new Array(val).fill(0); if (n.disp == null) n.disp = val + ' zero bytes'; break;
      case 'cut': n.bytes = rnd(val[1]); n.cut = true; if (n.disp == null) n.disp = val[0] + ' bytes (first ' + val[1] + ' shown)'; break;
      case 'cutz': n.bytes = new Array(val[1]).fill(0); n.cut = true; if (n.disp == null) n.disp = val[0] + ' zero bytes (first ' + val[1] + ' shown)'; break;
      case 'ck16': n.bytes = [0, 0]; n.ck = true; break;
      case 'group': n.kids = val.map(F); n.bytes = cat(n.kids); if (n.disp == null) n.disp = ''; break;
      case 'info': n.virt = true; n.disp = val; n.note = a; break;
      default: throw new Error('Unknown field type "' + type + '" for ' + name);
    }
    return n;
  }
  function findCk(nodes, off) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.ck) return { n: n, off: off };
      if (n.kids) { var r = findCk(n.kids, off); if (r) return r; }
      if (!n.virt) off += n.bytes.length;
    }
    return null;
  }
  /* layer(tag, fields, options) — options: {title, cls, pseudo:[srcIP,dstIP,proto], virt} or just a title string */
  function layer(tag, fields, o) {
    o = typeof o === 'string' ? { title: o } : (o || {});
    var nodes = fields.map(F), bytes = cat(nodes);
    var ck = findCk(nodes, 0);
    if (ck) {
      var ph = o.pseudo ? pseudo(o.pseudo[0], o.pseudo[1], o.pseudo[2], bytes.length) : [];
      var v = csum(ph.concat(bytes)), vb = uN(v, 2);
      ck.n.bytes = vb; bytes[ck.off] = vb[0]; bytes[ck.off + 1] = vb[1];
      ck.n.disp = hx(v, 4) + ' (correct)';
    }
    return { tag: tag, title: o.title || tag, cls: o.cls || 'app', nodes: nodes, bytes: bytes, virt: !!o.virt };
  }
  function textLayer(tag, lines, first, o) {
    var arr = Array.isArray(lines) ? lines.slice() : String(lines).split('\r\n');
    /* o.plain: a line-oriented protocol with no "headers, blank line, body" structure */
    if (o && o.plain) return layer(tag, arr.map(function (ln) { return [first || 'Line', 'str', ln + '\r\n', ln === '' ? '(blank line)' : ln]; }), o);
    var blank = arr.indexOf(''), bodyLen = 0;
    if (blank >= 0) for (var i = blank + 1; i < arr.length; i++) bodyLen += utf8(arr[i]).length + 2;
    var fields = arr.map(function (ln, i) {
      ln = ln.replace(/^(Content-Length|l): #$/i, '$1: ' + bodyLen);
      var raw = ln + '\r\n', k = ln.indexOf(': ');
      if (i === 0 && first) return [first, 'str', raw, ln];
      if (blank >= 0 && i === blank) return ['CRLF', 'str', raw, '(blank line: end of headers)'];
      if (blank >= 0 && i > blank) return ['Body', 'str', raw, ln];
      if (k > 0 && !/\s/.test(ln.slice(0, k))) return [ln.slice(0, k), 'str', raw, ln.slice(k + 2)];
      return [first || (i === 0 ? 'Start Line' : 'Line'), 'str', raw, ln];
    });
    return layer(tag, fields, o);
  }
  function virtLayer(tag, items, title) {
    var fields = items.map(function (it) {
      if (Array.isArray(it)) return [it[0], 'info', it[1], it[2]];
      if (typeof it === 'object') return [it.name, 'info', it.disp];
      var k = it.indexOf(': '); return k > 0 ? [it.slice(0, k), 'info', it.slice(k + 2)] : [it, 'info', ''];
    });
    return layer(tag, fields, { title: title || ('Decrypted ' + tag + ' — not visible on the wire'), cls: 'virt', virt: true });
  }

  /* ---------- offsets ---------- */
  function assign(nodes, off, parent) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.virt) { n.off = parent ? parent.off : off; n.len = parent ? parent.len : 0; }
      else { n.off = off; n.len = n.bytes.length; }
      if (n.kids) assign(n.kids, n.off, n);
      if (!n.virt) off += n.len;
    }
  }
  function assemble(makers) {
    var layers = [], payload = [], i, L;
    for (i = makers.length - 1; i >= 0; i--) {
      L = typeof makers[i] === 'function' ? makers[i](payload) : makers[i];
      layers.unshift(L);
      if (!L.virt) payload = L.bytes.concat(payload);
    }
    var off = 0, prev = null;
    for (i = 0; i < layers.length; i++) {
      L = layers[i];
      if (L.virt) { L.off = prev ? prev.off : 0; L.len = prev ? prev.len : 0; assign(L.nodes, L.off, L); }
      else { L.off = off; L.len = L.bytes.length; assign(L.nodes, off, null); off += L.len; prev = L; }
    }
    return { layers: layers, bytes: payload };
  }
  function hasCut(nodes) { return nodes.some(function (n) { return n.cut || (n.kids && hasCut(n.kids)); }); }

  /* ---------- lower-layer builders ---------- */
  var ETYPES = { 0x0800: 'IPv4', 0x0806: 'ARP', 0x86dd: 'IPv6', 0x8100: '802.1Q VLAN', 0x8863: 'PPPoE Discovery', 0x8864: 'PPPoE Session', 0x888e: 'EAPOL (802.1X)' };
  var PROTOS = { 1: 'ICMP', 2: 'IGMP', 6: 'TCP', 17: 'UDP', 50: 'ESP', 58: 'ICMPv6' };
  function ethL(smac, dmac, et) {
    return layer('Ethernet', [
      ['Destination MAC', 'mac', dmac, dmac + (dmac === 'ff:ff:ff:ff:ff:ff' ? ' (broadcast)' : '')],
      ['Source MAC', 'mac', smac],
      ['EtherType', 'x16', et, (ETYPES[et] || 'Unknown') + ' (' + hx(et, 4) + ')']
    ], { title: 'Ethernet II', cls: 'l2' });
  }
  var idc = 0;
  function ip4M(sip, dip, proto, o) {
    o = o || {};
    var id = o.id != null ? o.id : (idc = (idc + 1) & 0xffff);
    return function (payload) {
      var opts = o.ipopt ? hexb(o.ipopt) : [], ihl = 5 + opts.length / 4;
      function mk(ck) {
        var f = [
          ['Version / IHL', 'bits8', 0x40 | ihl, [['Version', 4, '4'], ['Header Length', 4, (ihl * 4) + ' bytes (' + ihl + ' × 4)']]],
          ['DSCP / ECN', 'x8', o.tos || 0],
          ['Total Length', 'u16', ihl * 4 + payload.length + (o.extraLen || 0)],
          ['Identification', 'x16', id],
          ['Flags / Fragment Offset', 'bits16', o.frag != null ? o.frag : 0x4000, [['Reserved', 1, '0'], ["Don't Fragment (DF)", 1], ['More Fragments (MF)', 1], ['Fragment Offset', 13]]],
          ['Time to Live', 'u8', o.ttl != null ? o.ttl : 64],
          ['Protocol', 'u8', proto, (PROTOS[proto] || 'Unknown') + ' (' + proto + ')'],
          ['Header Checksum', 'x16', ck, ck ? hx(ck, 4) + ' (correct)' : '0'],
          ['Source Address', 'ip', sip],
          ['Destination Address', 'ip', dip]
        ];
        if (opts.length) f.push(['Options', 'bytes', opts, o.ipoptName || preview(opts)]);
        return layer('IPv4', f, { title: 'Internet Protocol Version 4', cls: 'l3' });
      }
      return mk(csum(mk(0).bytes));
    };
  }
  function ip6M(sip, dip, next, o) {
    o = o || {};
    return function (payload) {
      return layer('IPv6', [
        ['Version / Traffic Class / Flow Label', 'bits32', 0x60000000 + (o.flow || 0), [['Version', 4, '6'], ['Traffic Class', 8], ['Flow Label', 20, hx(o.flow || 0, 5)]]],
        ['Payload Length', 'u16', payload.length],
        ['Next Header', 'u8', next, (PROTOS[next] || 'Unknown') + ' (' + next + ')'],
        ['Hop Limit', 'u8', o.hl != null ? o.hl : 64],
        ['Source Address', 'ip6', sip],
        ['Destination Address', 'ip6', dip]
      ], { title: 'Internet Protocol Version 6', cls: 'l3' });
    };
  }
  var FLAGN = [[0x02, 'SYN'], [0x01, 'FIN'], [0x04, 'RST'], [0x08, 'PSH'], [0x10, 'ACK']];
  function flagStr(f) { return FLAGN.filter(function (x) { return f & x[0]; }).map(function (x) { return x[1]; }).join(', '); }
  function tcpM(sip, dip, sp, dp, seq, ack, flags, o) {
    o = o || {};
    return function (payload) {
      var syn = !!(flags & 2), doff = syn ? 8 : 5;
      function mk(ck) {
        var f = [
          ['Source Port', 'u16', sp], ['Destination Port', 'u16', dp],
          ['Sequence Number', 'u32', seq, seq + '  (relative ' + (o.rseq || 0) + ')'],
          ['Acknowledgment Number', 'u32', ack, (flags & 0x10) ? ack + '  (relative ' + (o.rack || 0) + ')' : '0 (ACK flag not set)'],
          ['Data Offset / Flags', 'bits16', (doff << 12) | flags, [['Data Offset', 4, (doff * 4) + ' bytes'], ['Reserved', 4, '0'], ['CWR', 1], ['ECE', 1], ['URG', 1], ['ACK', 1], ['PSH', 1], ['RST', 1], ['SYN', 1], ['FIN', 1]]],
          ['Window', 'u16', o.win != null ? o.win : 64240],
          ['Checksum', 'x16', ck, ck ? hx(ck, 4) + ' (correct)' : '0'],
          ['Urgent Pointer', 'u16', 0]
        ];
        if (syn) f.push(['Options', 'group', [
          ['Maximum Segment Size', 'hex', '020405b4', '1460 bytes'], ['NOP', 'hex', '01', ''], ['NOP', 'hex', '01', ''],
          ['SACK Permitted', 'hex', '0402', 'yes'], ['NOP', 'hex', '01', ''], ['Window Scale', 'hex', '030307', 'shift 7 (multiply by 128)']
        ], '12 bytes']);
        return layer('TCP', f, { title: 'Transmission Control Protocol  [' + flagStr(flags) + ']' + (payload.length ? '  ·  ' + payload.length + ' B payload' : ''), cls: 'l4' });
      }
      var h0 = mk(0).bytes;
      return mk(csum(pseudo(sip, dip, 6, h0.length + payload.length).concat(h0, payload)));
    };
  }
  function udpM(sip, dip, sp, dp) {
    return function (payload) {
      function mk(ck) {
        return layer('UDP', [['Source Port', 'u16', sp], ['Destination Port', 'u16', dp], ['Length', 'u16', 8 + payload.length], ['Checksum', 'x16', ck, ck ? hx(ck, 4) + ' (correct)' : '0']], { title: 'User Datagram Protocol', cls: 'l4' });
      }
      var h0 = mk(0).bytes;
      return mk(csum(pseudo(sip, dip, 17, 8 + payload.length).concat(h0, payload)) || 0xffff);
    };
  }

  /* ---------- default explanations for steps many courses share ---------- */
  var D = PX.defaults = {
    syn: ['用戶端送出 SYN，提出連線請求，並告知自己的初始序號（ISN）。', 'The client sends a SYN to ask for a connection and announces its initial sequence number (ISN).'],
    synack: ['伺服器回 SYN, ACK：確認收到用戶端的 SYN，同時送出自己的初始序號。', "The server answers SYN, ACK: it acknowledges the client's SYN and sends its own initial sequence number."],
    ack: ['用戶端回 ACK，三向交握完成。雙方都確認對方「收得到、送得出」，可以開始傳資料。', 'The client replies with an ACK and the three-way handshake is complete. Both sides know the other can send and receive, so data can flow.'],
    fin1: ['資料傳完了，這一端送出 FIN，意思是「我沒有資料要送了」。', 'With nothing left to send, this side sends a FIN: "I have no more data."'],
    fin2: ['對方確認收到，並送出自己的 FIN 來關閉另一個方向。', 'The other side acknowledges it and sends its own FIN to close the opposite direction.'],
    fin3: ['回覆最後一個 ACK，連線完全關閉。', 'The final ACK is sent and the connection is fully closed.'],
    ch: ['TLS ClientHello：用戶端列出支援的加密套件，附上金鑰交換用的公鑰（key_share）和想連的主機名稱（SNI）。這個封包是明文，路上的人看得到主機名稱。', 'TLS ClientHello: the client lists the cipher suites it supports and includes its key-exchange public key (key_share) and the hostname it wants (SNI). It travels in the clear, so anyone on the path can read the hostname.'],
    sh: ['ServerHello：伺服器選定加密套件，回傳自己的公鑰。雙方現在能各自算出同一把交握金鑰，之後的交握訊息全部加密。', 'ServerHello: the server picks a cipher suite and returns its own public key. Both sides can now compute the same handshake keys, so every later handshake message is encrypted.'],
    cert: ['伺服器用交握金鑰加密送出憑證（Certificate）、簽章（CertificateVerify）與 Finished。用戶端會檢查憑證鏈能否追到信任的根憑證，以及主機名稱是否相符。', 'Encrypted under the handshake keys, the server sends its Certificate, a signature (CertificateVerify) and Finished. The client checks that the chain leads to a trusted root and that the hostname matches.'],
    fin: ['用戶端送出 Finished，證明整段交握沒被竄改。只花一個來回（1-RTT），加密通道就建立好了。', 'The client sends Finished, proving the handshake was not tampered with. After a single round trip (1-RTT) the encrypted channel is ready.']
  };

  /* ---------- notes for the header fields that appear in almost every packet ---------- */
  PX.fieldNotes = {
    'Destination MAC': ['下一站的實體位址。跨網段時這裡填的是閘道器（路由器）的 MAC，不是最終主機的。', 'Hardware address of the next hop. Across networks this is the gateway (router), not the final host.'],
    'Source MAC': ['送出這個訊框的網路卡位址。每經過一台路由器就會被改寫。', 'Address of the interface that sent this frame. It is rewritten at every router.'],
    'EtherType': ['告訴接收端裡面裝的是哪一種協定。', 'Tells the receiver which protocol is carried inside.'],
    'Version / IHL': ['版本 4，以及標頭長度（以 4 位元組為單位）。', 'Version 4, and the header length in 4-byte units.'],
    'Total Length': ['IP 標頭加上後面所有資料的總長度（位元組）。', 'Length of the IP header plus everything after it, in bytes.'],
    'Identification': ['同一個封包被分片時，各片段共用這個編號以便重組。', 'Fragments of the same packet share this number so they can be reassembled.'],
    'Flags / Fragment Offset': ['DF=1 代表不允許分片；太大過不去時路由器會丟棄並回 ICMP。', 'DF=1 forbids fragmentation; a router that cannot forward it drops it and replies with ICMP.'],
    'Time to Live': ['每經過一台路由器減 1，歸零就丟棄，避免封包無限繞圈。', 'Decremented by every router; at zero the packet is dropped, which stops routing loops.'],
    'Protocol': ['上層協定編號：1=ICMP、6=TCP、17=UDP。', 'Number of the next protocol: 1 = ICMP, 6 = TCP, 17 = UDP.'],
    'Header Checksum': ['只保護 IP 標頭。因為 TTL 每一跳都變，路由器每次都要重算。', 'Covers the IP header only. Because TTL changes at every hop, each router recomputes it.'],
    'Source Address': ['送出端的 IP 位址。', 'IP address of the sender.'],
    'Destination Address': ['最終目的地的 IP 位址，整段路程都不變（除非經過 NAT）。', 'IP address of the final destination; unchanged along the path unless NAT rewrites it.'],
    'Source Port': ['送出端的埠號。用戶端通常用作業系統隨機挑的暫時埠。', "Sender's port. Clients normally use an ephemeral port picked by the OS."],
    'Destination Port': ['指出要交給對方主機上的哪一個服務。', 'Selects which service on the destination host receives the data.'],
    'Sequence Number': ['這個區段第一個位元組在整條資料流中的編號。', 'Position of the first byte of this segment within the byte stream.'],
    'Acknowledgment Number': ['「我期待收到的下一個位元組編號」，代表之前的都收到了。', '"The next byte I expect", meaning everything before it has arrived.'],
    'Data Offset / Flags': ['標頭長度與控制旗標：SYN 建立連線、ACK 確認、PSH 立即交付、FIN 結束、RST 重置。', 'Header length and control flags: SYN opens, ACK acknowledges, PSH pushes data up, FIN closes, RST aborts.'],
    'Window': ['接收視窗：我還能再收多少位元組，用來做流量控制。', 'Receive window: how many more bytes I can accept. This is flow control.'],
    'Checksum': ['涵蓋標頭、資料與一段「虛擬標頭」（來源與目的 IP），用來偵測傳輸錯誤。', 'Covers the header, the data and a pseudo-header (source and destination IP) to detect corruption.'],
    'Payload Length': ['IPv6 標頭之後的資料長度。IPv6 標頭本身固定 40 位元組。', 'Length of the data after the IPv6 header. The header itself is always 40 bytes.'],
    'Next Header': ['下一個標頭的類型，作用等同 IPv4 的 Protocol 欄位。', "Type of the next header; the same role as IPv4's Protocol field."],
    'Hop Limit': ['等同 IPv4 的 TTL：每一跳減 1。', "IPv6's name for TTL: decremented at each hop."],
    'Length': ['後面這段內容的位元組數。', 'Number of bytes in the content that follows.']
  };

  /* ---------- build a course ---------- */
  var OUIS = ['3c:22:fb', 'a4:83:e7', '00:1b:21', 'f8:1a:67', 'dc:a6:32', '00:50:56', 'b8:27:eb', '44:d9:e7'];
  PX.build = function (def) {
    reseed(def.id); idc = 0x1c40;
    var N = {}, order = [];
    def.nodes.forEach(function (n, i) {
      var nd = { id: n[0], kind: n[1], name: n[2], ip: n[3] || '', gx: n[4], gy: n[5], i: i };
      if (n[6]) for (var k in n[6]) nd[k] = n[6][k];
      if (!nd.mac) nd.mac = OUIS[i % OUIS.length] + ':' + rnd(3).map(hex2).join(':');
      N[nd.id] = nd; order.push(nd.id);
    });
    var links = (def.links || []).map(function (l) { return { a: l[0], b: l[1], kind: l[2] || 'wire' }; });
    var adj = {};
    order.forEach(function (id) { adj[id] = []; });
    links.forEach(function (l) { adj[l.a].push(l.b); adj[l.b].push(l.a); });
    function path(a, b) {
      if (a === b) return [a];
      var prev = {}, q = [a]; prev[a] = null;
      while (q.length) {
        var c = q.shift();
        if (c === b) { var p = []; while (c != null) { p.unshift(c); c = prev[c]; } return p; }
        adj[c].forEach(function (x) { if (!(x in prev)) { prev[x] = c; q.push(x); } });
      }
      return [a, b];
    }
    function mkStep(from, to, label, makers, zh, en, x) {
      x = x || {};
      var r = assemble(makers.flat(Infinity).filter(Boolean)), layers = r.layers, bytes = r.bytes;
      if (x.fcs) {
        var c = crc32(bytes), fb = uN(c, 4).reverse();
        var T = layer('FCS', [['Frame Check Sequence', 'bytes', fb, '0x' + fb.map(hex2).join('') + ' (CRC-32, correct)']], { title: 'Ethernet Trailer', cls: 'l2' });
        T.trailer = true; T.off = bytes.length; T.len = 4; assign(T.nodes, T.off, null);
        layers.push(T); bytes = bytes.concat(fb);
      }
      var real = layers.filter(function (L) { return !L.virt && !L.trailer; });
      return { from: from, to: to, label: label, text: [zh, en], layers: layers, bytes: bytes, via: x.via,
        proto: x.proto || (real.length ? real[real.length - 1].tag : ''), enc: !!x.enc, lost: !!x.lost, bc: !!x.bc,
        cut: layers.some(function (L) { return hasCut(L.nodes); }) };
    }
    function addr(id, x, which) { return (x && x[which]) || (x && x.v6 ? N[id].ip6 : N[id].ip); }
    /* Frames are shown as captured at the vantage node (default: the first node, usually the client):
       outgoing frames go to the first hop; incoming frames arrive from the last hop. */
    var V = def.vantage || order[0];
    function inbound(p) { return p.length > 1 && p[p.length - 1] === V; }
    /* switches and access points forward frames without appearing in them */
    function l3(p) { return p.filter(function (id, i) { return i === 0 || i === p.length - 1 || !/^(switch|ap)$/.test(N[id].kind); }); }
    function eth(from, to, et, x) {
      x = x || {};
      var p = l3(x.via || path(from, to)), inb = inbound(p);
      return ethL(x.smac || N[inb ? p[p.length - 2] : from].mac, x.dmac || N[inb ? V : (p[1] || to)].mac, et);
    }
    function net(from, to, proto, x) {
      x = Object.assign({}, x);
      var s = addr(from, x, 'sip'), d = addr(to, x, 'dip'), p = l3(x.via || path(from, to));
      if (x.ttl == null && inbound(p)) { x.ttl = 64 - (p.length - 2); x.hl = x.ttl; }
      return x.v6 ? [eth(from, to, 0x86dd, x), ip6M(s, d, proto, x)] : [eth(from, to, 0x0800, x), ip4M(s, d, proto, x)];
    }

    var h = {
      N: N, rnd: rnd, hex: hexb, utf8: utf8, uN: uN, ip4: ip4,
      size: function (fields) { return cat(fields.map(F)).length; },
      bytes: function (makers) { return assemble(makers.flat(Infinity)).bytes; },
      L: { eth: ethL, ip4: ip4M, ip6: ip6M, tcp: tcpM, udp: udpM },
      bin: layer,
      text: textLayer,
      virt: virtLayer,
      note: function (node, label, zh, en) { return { note: true, from: node, to: node, label: label, text: [zh, en], layers: [], bytes: [], proto: '' }; },
      raw: function (from, to, label, layers, zh, en, x) { return mkStep(from, to, label, [].concat(layers), zh, en, x); },
      l2: function (from, to, et, label, layers, zh, en, x) { return mkStep(from, to, label, [eth(from, to, et, x)].concat(layers), zh, en, x); },
      ipk: function (from, to, proto, label, layers, zh, en, x) { return mkStep(from, to, label, net(from, to, proto, x).concat(layers), zh, en, x); }
    };

    /* UDP flow: u.c(...) goes a→b, u.s(...) goes b→a */
    h.udp = function (a, b, sp, dp, x0) {
      function dg(c, label, layers, zh, en, x) {
        x = Object.assign({}, x0, x);
        if (x.bip) { if (c) x.dip = x.dip || x.bip; else x.sip = x.sip || x.bip; }
        var f = c ? a : b, t = c ? b : a;
        return mkStep(f, t, label, net(f, t, 17, x).concat([udpM(addr(f, x, 'sip'), addr(t, x, 'dip'), c ? sp : dp, c ? dp : sp)], layers), zh, en, x);
      }
      return {
        c: function (label, layers, zh, en, x) { return dg(true, label, layers, zh, en, x); },
        s: function (label, layers, zh, en, x) { return dg(false, label, layers, zh, en, x); }
      };
    };

    /* TCP connection: tracks sequence and acknowledgment numbers for you.
       a is the side that opens the connection (the "client"), b the "server". */
    h.tcp = function (a, b, sp, dp, x0) {
      var ic = rnd32(), is = rnd32(), cs = ic, ss = is, pc = ic, ps = is;
      function seg(dir, flags, label, layers, zh, en, x) {
        x = Object.assign({}, x0, x);
        if (x.label) label = x.label;
        var c = dir === 'c', f = c ? a : b, t = c ? b : a;
        /* bip: node b answers on behalf of another address (interception, NAT) */
        if (x.bip) { if (c) x.dip = x.dip || x.bip; else x.sip = x.sip || x.bip; }
        if (x.rewind) { if (c) cs = pc; else ss = ps; }
        var seq = c ? cs : ss, ack = (flags & 0x10) ? (c ? ss : cs) : 0;
        var app = layers ? [].concat(layers).flat(Infinity) : [];
        var plen = app.reduce(function (n, L) { return n + (typeof L === 'function' || L.virt ? 0 : L.bytes.length); }, 0);
        var st = mkStep(f, t, label, net(f, t, 6, x).concat([tcpM(addr(f, x, 'sip'), addr(t, x, 'dip'), c ? sp : dp, c ? dp : sp, seq, ack, flags,
          { win: x.win, rseq: seq - (c ? ic : is), rack: ack ? ack - (c ? is : ic) : 0 })], app), zh, en, x);
        var adv = plen + ((flags & 2) ? 1 : 0) + ((flags & 1) ? 1 : 0);
        if (c) { pc = cs; cs += adv; } else { ps = ss; ss += adv; }
        return st;
      }
      var t = {
        syn: function (zh, en, x) { return seg('c', 0x02, 'SYN', null, zh || D.syn[0], en || D.syn[1], x); },
        synack: function (zh, en, x) { return seg('s', 0x12, 'SYN, ACK', null, zh || D.synack[0], en || D.synack[1], x); },
        ack: function (zh, en, x) { return seg('c', 0x10, 'ACK', null, zh || D.ack[0], en || D.ack[1], x); },
        open: function () { return [t.syn(), t.synack(), t.ack()]; },
        c: function (label, layers, zh, en, x) { return seg('c', 0x18, label, layers, zh, en, x); },
        s: function (label, layers, zh, en, x) { return seg('s', 0x18, label, layers, zh, en, x); },
        ca: function (zh, en, x) { return seg('c', 0x10, 'ACK', null, zh, en, x); },
        sa: function (zh, en, x) { return seg('s', 0x10, 'ACK', null, zh, en, x); },
        fin: function (dir, zh, en, x) { return seg(dir, 0x11, 'FIN, ACK', null, zh, en, x); },
        rst: function (dir, zh, en, x) { return seg(dir, 0x14, 'RST, ACK', null, zh, en, x); },
        close: function () { return [t.fin('c', D.fin1[0], D.fin1[1]), t.fin('s', D.fin2[0], D.fin2[1]), t.ca(D.fin3[0], D.fin3[1])]; }
      };
      return t;
    };

    /* ---------- DNS message ---------- */
    var RT = { A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28, OPT: 41, DS: 43, RRSIG: 46, DNSKEY: 48, HTTPS: 65 };
    var RCODE = ['No error (0)', 'Format error (1)', 'Server failure (2)', 'NXDOMAIN (3)'];
    h.dns = function (o) {
      var qn = o.q[0], qt = o.q[1];
      var flags = (o.qr ? 0x8000 : 0) | (o.aa ? 0x0400 : 0) | (o.rd === false ? 0 : 0x0100) | (o.ra ? 0x0080 : 0) | (o.ad ? 0x0020 : 0) | (o.cd ? 0x0010 : 0) | (o.rcode || 0);
      function rr(r) {
        var name = r[0], type = r[1], ttl = r[2], data = r[3], rd;
        if (Array.isArray(data)) rd = data;
        else if (type === 'A') rd = [['Address', 'ip', data]];
        else if (type === 'AAAA') rd = [['Address', 'ip6', data]];
        else if (type === 'NS' || type === 'CNAME') rd = [['Target', 'name', data]];
        else rd = [['Data', 'str', data]];
        return [name + '  ' + type, 'group', [
          name === qn ? ['Name', 'hex', 'c00c', name + '  (compression pointer to offset 12)'] : ['Name', 'name', name],
          ['Type', 'u16', RT[type], type + ' (' + RT[type] + ')'], ['Class', 'u16', 1, 'IN (1)'], ['TTL', 'u32', ttl, ttl + ' s'], ['RDATA', 'lp16', rd]
        ], typeof data === 'string' ? data : (r[4] || '')];
      }
      var ar = (o.ar || []).map(rr);
      if (o.edns) ar.push(['<Root>  OPT (EDNS0)', 'group', [
        ['Name', 'u8', 0, '<Root>'], ['Type', 'u16', 41, 'OPT (41)'], ['UDP Payload Size', 'u16', 1232], ['Extended RCODE', 'u8', 0], ['EDNS Version', 'u8', 0],
        ['Flags', 'bits16', o.do ? 0x8000 : 0, [['DO (DNSSEC OK)', 1], ['Reserved', 15, '0']]], ['RDATA Length', 'u16', 0]
      ], o.do ? 'DO = 1' : '']);
      var f = [
        ['Transaction ID', 'x16', o.id, null, ['回應會帶同一個 ID，用戶端靠它配對請求與回應。', 'The response carries the same ID so the client can match it to the query.']],
        ['Flags', 'bits16', flags, [['QR', 1, o.qr ? 'Response' : 'Query'], ['Opcode', 4, 'Standard query (0)'], ['AA (Authoritative Answer)', 1], ['TC (Truncated)', 1], ['RD (Recursion Desired)', 1], ['RA (Recursion Available)', 1], ['Z', 1, '0'], ['AD (Authentic Data)', 1], ['CD (Checking Disabled)', 1], ['RCODE', 4, RCODE[o.rcode || 0]]]],
        ['Questions', 'u16', 1], ['Answer RRs', 'u16', (o.an || []).length], ['Authority RRs', 'u16', (o.ns || []).length], ['Additional RRs', 'u16', ar.length],
        ['Question', 'group', [['Name', 'name', qn], ['Type', 'u16', RT[qt], qt + ' (' + RT[qt] + ')'], ['Class', 'u16', 1, 'IN (1)']], qn + '  ' + qt]
      ];
      if (o.an && o.an.length) f.push(['Answers', 'group', o.an.map(rr)]);
      if (o.ns && o.ns.length) f.push(['Authority', 'group', o.ns.map(rr)]);
      if (ar.length) f.push(['Additional', 'group', ar]);
      return layer('DNS', f, 'Domain Name System (' + (o.qr ? 'response' : 'query') + ')');
    };

    /* ---------- TLS 1.3 records ---------- */
    var sid = null;
    function ext(name, type, kids) { return ['Extension: ' + name, 'group', [['Type', 'u16', type, name + ' (' + type + ')'], ['Data', 'lp16', kids]]]; }
    h.tlsCH = function (sni, alpn) {
      sid = rnd(32);
      return layer('TLSv1.3', [
        ['Content Type', 'u8', 22, 'Handshake (22)'],
        ['Legacy Record Version', 'x16', 0x0301, 'TLS 1.0 (0x0301), kept for compatibility'],
        ['Handshake Message', 'lp16', [
          ['Handshake Type', 'u8', 1, 'ClientHello (1)'],
          ['ClientHello', 'lp24', [
            ['Legacy Version', 'x16', 0x0303, 'TLS 1.2 (0x0303): the real version is in supported_versions'],
            ['Random', 'rand', 32],
            ['Legacy Session ID', 'lp8', [['Session ID', 'bytes', sid]]],
            ['Cipher Suites', 'lp16', [['TLS_AES_128_GCM_SHA256', 'x16', 0x1301], ['TLS_AES_256_GCM_SHA384', 'x16', 0x1302], ['TLS_CHACHA20_POLY1305_SHA256', 'x16', 0x1303]], '3 suites'],
            ['Compression Methods', 'lp8', [['null', 'u8', 0]]],
            ['Extensions', 'lp16', [
              ext('server_name', 0, [['Server Name List', 'lp16', [['Name Type', 'u8', 0, 'host_name (0)'], ['Host Name', 'lp16', [['Name', 'str', sni]], sni]]]]),
              ext('supported_groups', 10, [['Groups', 'lp16', [['x25519', 'x16', 0x001d], ['secp256r1', 'x16', 0x0017]]]]),
              ext('signature_algorithms', 13, [['Algorithms', 'lp16', [['ecdsa_secp256r1_sha256', 'x16', 0x0403], ['rsa_pss_rsae_sha256', 'x16', 0x0804], ['rsa_pkcs1_sha256', 'x16', 0x0401]]]]),
              ext('application_layer_protocol_negotiation', 16, [['ALPN Protocols', 'lp16', (alpn || ['h2', 'http/1.1']).map(function (p) { return [p, 'lp8', [['Protocol', 'str', p]], p]; })]]),
              ext('supported_versions', 43, [['Versions', 'lp8', [['TLS 1.3', 'x16', 0x0304]]]]),
              ext('key_share', 51, [['Client Shares', 'lp16', [['Group', 'x16', 0x001d, 'x25519 (0x001d)'], ['Key Exchange', 'lp16', [['Public Key', 'rand', 32]]]]]])
            ]]
          ], sni]
        ]]
      ], { title: 'TLS 1.3 Record Layer: Handshake — ClientHello', cls: 'sec' });
    };
    h.tlsSH = function () {
      return layer('TLSv1.3', [
        ['Content Type', 'u8', 22, 'Handshake (22)'],
        ['Legacy Record Version', 'x16', 0x0303, 'TLS 1.2 (0x0303)'],
        ['Handshake Message', 'lp16', [
          ['Handshake Type', 'u8', 2, 'ServerHello (2)'],
          ['ServerHello', 'lp24', [
            ['Legacy Version', 'x16', 0x0303, 'TLS 1.2 (0x0303)'],
            ['Random', 'rand', 32],
            ['Legacy Session ID Echo', 'lp8', [['Session ID', 'bytes', sid || rnd(32)]]],
            ['Cipher Suite', 'x16', 0x1301, 'TLS_AES_128_GCM_SHA256 (0x1301)'],
            ['Compression Method', 'u8', 0, 'null (0)'],
            ['Extensions', 'lp16', [
              ext('supported_versions', 43, [['Selected Version', 'x16', 0x0304, 'TLS 1.3 (0x0304)']]),
              ext('key_share', 51, [['Group', 'x16', 0x001d, 'x25519 (0x001d)'], ['Key Exchange', 'lp16', [['Public Key', 'rand', 32]]]])
            ]]
          ]]
        ]]
      ], { title: 'TLS 1.3 Record Layer: Handshake — ServerHello', cls: 'sec' });
    };
    /* an encrypted record of n bytes; lines describe what is inside once decrypted */
    h.tlsEnc = function (what, n, lines) {
      var rec = layer('TLSv1.3', [
        ['Opaque Type', 'u8', 23, 'Application Data (23): the real type is hidden inside'],
        ['Legacy Record Version', 'x16', 0x0303, 'TLS 1.2 (0x0303)'],
        ['Encrypted Record', 'lp16', [n > 160 ? ['Ciphertext + 16-byte AEAD tag', 'cut', [n, 48]] : ['Ciphertext + 16-byte AEAD tag', 'rand', n]]]
      ], { title: 'TLS 1.3 Record Layer: ' + what + ' (encrypted)', cls: 'sec' });
      return lines ? [rec, virtLayer(what, lines)] : [rec];
    };
    h.tlsApp = function (tag, lines, first) {
      var T = textLayer(tag, lines, first);
      return h.tlsEnc(tag, T.bytes.length + 17, T.nodes.map(function (n) { return { name: n.name, disp: n.disp }; }));
    };
    /* the four packets of a full TLS 1.3 handshake on TCP connection t */
    h.tls = function (t, sni, alpn) {
      return [
        t.c('ClientHello', h.tlsCH(sni, alpn), D.ch[0], D.ch[1]),
        t.s('ServerHello', h.tlsSH(), D.sh[0], D.sh[1]),
        t.s('{Certificate … Finished}', h.tlsEnc('Handshake', 2710, ['EncryptedExtensions: ALPN = ' + ((alpn || ['http/1.1'])[alpn && alpn.length > 1 ? 1 : 0]), 'Certificate: CN=' + sni + ' + intermediate CA', 'CertificateVerify: ecdsa_secp256r1_sha256 signature', 'Finished: HMAC over the handshake transcript']), D.cert[0], D.cert[1], { enc: true }),
        t.c('{Finished}', h.tlsEnc('Handshake', 53, ['Finished: HMAC over the handshake transcript']), D.fin[0], D.fin[1], { enc: true })
      ];
    };

    var steps = def.build(h).flat(Infinity).filter(Boolean);
    steps.forEach(function (s, i) { s.n = i + 1; s.path = s.note ? [s.from] : (s.via || path(s.from, s.to)); });
    return { def: def, N: N, order: order, links: links, steps: steps };
  };
})(typeof window !== 'undefined' ? window : globalThis);
