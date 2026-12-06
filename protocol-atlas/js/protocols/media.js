/*! Protocol Atlas — courses: real-time & streaming. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var P = { plain: true };

  function rtp(h, pt, ptName, marker, seq, ts, ssrc, payload) {
    return h.bin('RTP', [
      ['Version / Padding / Extension / CSRC Count', 'bits8', 0x80, [['Version', 2, '2'], ['Padding', 1], ['Extension', 1], ['CSRC Count', 4]]],
      ['Marker / Payload Type', 'bits8', (marker ? 0x80 : 0) | pt, [['Marker', 1], ['Payload Type', 7, ptName]]],
      ['Sequence Number', 'u16', seq, null, ['每個封包加 1，接收端靠它發現掉包與亂序。', 'Increases by one per packet; the receiver uses it to spot loss and reordering.']],
      ['Timestamp', 'u32', ts, null, ['取樣時間，單位是取樣點而不是毫秒，用來決定什麼時候播放。', 'Sampling instant in sample units, not milliseconds; it decides when to play the data.']],
      ['SSRC', 'x32', ssrc, null, ['隨機挑選的來源識別碼，用來區分同一場通話裡的不同媒體流。', 'A randomly chosen source identifier that tells apart the streams in one session.']],
      payload
    ], 'Real-time Transport Protocol');
  }

  /* ------------------------------------------------------------------ SIP */
  add({
    id: 'sip', cat: 'media', layer: 'app', name: 'SIP', full: ['工作階段啟動協定：網路電話怎麼響鈴', 'Session Initiation Protocol'], port: 'UDP 5060 + RTP', rfc: 'RFC 3261',
    intro: ['SIP 只負責「撥號、響鈴、接聽、掛斷」，長得很像 HTTP。真正的聲音不走 SIP，而是由雙方在 SIP 訊息裡用 SDP 互相告知位址後，直接用 RTP 傳。',
      'SIP handles only dialling, ringing, answering and hanging up, and it looks a lot like HTTP. The voice itself does not travel in SIP: the two sides exchange addresses via SDP inside SIP messages and then send audio directly over RTP.'],
    rows: 2,
    nodes: [['a', 'phone', ['Alice 的話機', "Alice's phone"], '192.168.1.20', 0, .95], ['p', 'server', ['SIP 代理伺服器', 'SIP proxy'], '203.0.113.60', .5, 0], ['b', 'phone', ['Bob 的話機', "Bob's phone"], '198.51.100.44', 1, .95]],
    links: [['a', 'p'], ['p', 'b'], ['a', 'b', 'tunnel']],
    build: function (h) {
      var ap = h.udp('a', 'p', 5060, 5060), pb = h.udp('p', 'b', 5060, 5060), ab = h.udp('a', 'b', 5060, 5060), m = h.udp('a', 'b', 49170, 3456);
      var viaA = 'Via: SIP/2.0/UDP 192.168.1.20:5060;branch=z9hG4bK776asdhds', viaP = 'Via: SIP/2.0/UDP 203.0.113.60:5060;branch=z9hG4bK4b43c2ff8.1';
      var from = 'From: Alice <sip:alice@example.org>;tag=1928301774', to = 'To: Bob <sip:bob@example.net>', toT = to + ';tag=a6c85cf';
      var cid = 'Call-ID: a84b4c76e66710@192.168.1.20', cseq = 'CSeq: 314159 INVITE', cA = 'Contact: <sip:alice@192.168.1.20:5060>', cB = 'Contact: <sip:bob@198.51.100.44:5060>';
      var sdpA = ['v=0', 'o=alice 2890844526 2890844526 IN IP4 192.168.1.20', 's=-', 'c=IN IP4 192.168.1.20', 't=0 0', 'm=audio 49170 RTP/AVP 0', 'a=rtpmap:0 PCMU/8000'];
      var sdpB = ['v=0', 'o=bob 2808844564 2808844564 IN IP4 198.51.100.44', 's=-', 'c=IN IP4 198.51.100.44', 't=0 0', 'm=audio 3456 RTP/AVP 0', 'a=rtpmap:0 PCMU/8000'];
      function sip(start, hdrs, sdp) {
        var lines = [start].concat(hdrs, sdp ? ['Content-Type: application/sdp', 'Content-Length: #', ''].concat(sdp) : ['Content-Length: 0', '']);
        return h.text('SIP', lines, /^SIP/.test(start) ? 'Status Line' : 'Request Line');
      }
      function audio(seq) { return ['G.711 Audio', 'rand', 160, '160 bytes = 20 ms of sound']; }
      return [
        ap.c('INVITE sip:bob@example.net', sip('INVITE sip:bob@example.net SIP/2.0', [viaA, 'Max-Forwards: 70', from, to, cid, cseq, cA], sdpA),
          'Alice 撥號。話機送出 INVITE 給自己所屬的代理伺服器。格式幾乎就是 HTTP：請求行、標頭、空行、內容。內容是 SDP，描述 Alice 想怎麼通話：用 G.711（PCMU）編碼，請把聲音送到 192.168.1.20 的 49170 埠。',
          'Alice dials. Her phone sends an INVITE to its proxy. The format is nearly HTTP: request line, headers, blank line, body. The body is SDP describing how Alice wants to talk: G.711 (PCMU) audio, to be sent to 192.168.1.20 port 49170.'),
        ap.s('100 Trying', sip('SIP/2.0 100 Trying', [viaA, from, to, cid, cseq]), 'SIP 通常跑在不保證送達的 UDP 上，所以代理伺服器馬上回 100 Trying：「收到了，正在處理，別再重送」。', 'SIP usually runs over UDP, which guarantees nothing, so the proxy answers 100 Trying at once: "got it, working on it, stop retransmitting."'),
        pb.c('INVITE (forwarded)', sip('INVITE sip:bob@198.51.100.44 SIP/2.0', [viaP, viaA, 'Max-Forwards: 69', from, to, cid, cseq, cA], sdpA),
          '代理伺服器查到 Bob 目前登記的位址，把 INVITE 轉過去。它在最上面多加了一行自己的 Via，回應會照著 Via 堆疊原路返回；Max-Forwards 則減 1，作用就像 IP 的 TTL。',
          'The proxy looks up where Bob is currently registered and forwards the INVITE. It adds its own Via line on top, and responses retrace the Via stack; Max-Forwards drops by one, playing the role of IP\'s TTL.'),
        pb.s('180 Ringing', sip('SIP/2.0 180 Ringing', [viaP, viaA, from, toT, cid, cseq, cB]), 'Bob 的話機開始響鈴，回報 180 Ringing。注意 To 標頭多了一個 tag：Call-ID 加上雙方的 tag，三者合起來唯一識別這通電話。', 'Bob\'s phone starts ringing and reports 180 Ringing. Note the new tag on the To header: Call-ID plus the two tags together uniquely identify this call.'),
        ap.s('180 Ringing', sip('SIP/2.0 180 Ringing', [viaA, from, toT, cid, cseq, cB]), '代理伺服器拿掉自己的 Via 再轉給 Alice。她的話機收到後開始播放回鈴音。', 'The proxy strips its own Via and passes the response on. Alice\'s phone now plays the ringback tone.'),
        pb.s('200 OK  (SDP answer)', sip('SIP/2.0 200 OK', [viaP, viaA, from, toT, cid, cseq, cB], sdpB), 'Bob 接起電話。200 OK 帶著 Bob 的 SDP：同意用 PCMU，聲音請送到 198.51.100.44 的 3456 埠。一來一回的 SDP 稱為 offer/answer。', 'Bob picks up. The 200 OK carries Bob\'s SDP: PCMU agreed, send audio to 198.51.100.44 port 3456. This exchange of SDP is called offer/answer.'),
        ap.s('200 OK  (SDP answer)', sip('SIP/2.0 200 OK', [viaA, from, toT, cid, cseq, cB], sdpB), '200 OK 回到 Alice。現在雙方都知道對方的媒體位址了。', 'The 200 OK reaches Alice. Both sides now know where to send media.'),
        ab.c('ACK', sip('ACK sip:bob@198.51.100.44:5060 SIP/2.0', ['Via: SIP/2.0/UDP 192.168.1.20:5060;branch=z9hG4bK74bd5', 'Max-Forwards: 70', from, toT, cid, 'CSeq: 314159 ACK']), 'Alice 回 ACK，完成 INVITE 的三向交握。因為已經從 Contact 標頭得知 Bob 的實際位址，這個 ACK 不必再經過代理伺服器，直接送給 Bob。', 'Alice answers with ACK, completing the INVITE three-way handshake. Knowing Bob\'s real address from the Contact header, she sends it straight to Bob, bypassing the proxy.'),
        m.c('RTP audio →', rtp(h, 0, 'PCMU / G.711 µ-law (0)', 1, 4711, 160, 0x3fa9c1d2, audio()), '通話開始。聲音每 20 毫秒切成一包，用 RTP 經 UDP 直接送給對方，一秒 50 包。RTP 不重傳：遲到的聲音沒有意義，掉一包頂多聽到一點點破音。', 'The call is live. Sound is cut into 20 ms packets and sent directly peer to peer in RTP over UDP, 50 packets a second. RTP never retransmits: late audio is useless, and one lost packet is at worst a tiny glitch.'),
        m.s('← RTP audio', rtp(h, 0, 'PCMU / G.711 µ-law (0)', 1, 902, 160, 0x7c11e05a, audio()), 'Bob 的聲音走反方向。順帶一提：Alice 在 SDP 裡寫的是私有位址 192.168.1.20，Bob 在網際網路上其實送不到。這就是 VoIP 著名的 NAT 問題，要靠 STUN、ICE 或業者的邊界控制器解決。', 'Bob\'s voice flows the other way. By the way, Alice put the private address 192.168.1.20 in her SDP, which Bob cannot actually reach across the internet. This is VoIP\'s notorious NAT problem, solved with STUN, ICE or a provider\'s border controller.'),
        ab.s('BYE', sip('BYE sip:alice@192.168.1.20:5060 SIP/2.0', ['Via: SIP/2.0/UDP 198.51.100.44:5060;branch=z9hG4bKnashds10', 'Max-Forwards: 70', 'From: Bob <sip:bob@example.net>;tag=a6c85cf', 'To: Alice <sip:alice@example.org>;tag=1928301774', cid, 'CSeq: 231 BYE']), 'Bob 掛斷，送出 BYE。這次 Bob 是請求方，所以 From 和 To 對調了。', 'Bob hangs up and sends BYE. Bob is the requester this time, so From and To are swapped.'),
        ab.c('200 OK', sip('SIP/2.0 200 OK', ['Via: SIP/2.0/UDP 198.51.100.44:5060;branch=z9hG4bKnashds10', 'From: Bob <sip:bob@example.net>;tag=a6c85cf', 'To: Alice <sip:alice@example.org>;tag=1928301774', cid, 'CSeq: 231 BYE']), 'Alice 的話機確認，雙方停止送 RTP，通話結束。', 'Alice\'s phone confirms, both sides stop sending RTP, and the call is over.')
      ];
    }
  });

  /* ------------------------------------------------------------------ RTSP */
  add({
    id: 'rtsp', cat: 'media', layer: 'app', name: 'RTSP', full: ['即時串流協定：影音的遙控器', 'Real Time Streaming Protocol'], port: 'TCP 554 + RTP', rfc: 'RFC 2326',
    intro: ['RTSP 是串流的「遙控器」：播放、暫停、停止。網路攝影機幾乎都用它。和 SIP 一樣，RTSP 只負責控制，影像本身用 RTP 另外傳。',
      'RTSP is the remote control for a stream: play, pause, stop. Nearly every IP camera speaks it. Like SIP, RTSP only controls; the video itself is delivered separately over RTP.'],
    nodes: [['c', 'laptop', ['播放器', 'Player'], '192.168.1.10'], ['w', 'switch', ['交換器', 'Switch'], ''], ['s', 'camera', ['網路攝影機', 'IP camera'], '192.168.1.64']], links: [['c', 'w'], ['w', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 554), v = h.udp('s', 'c', 6970, 50000), r = h.udp('s', 'c', 6971, 50001), U = 'rtsp://192.168.1.64/stream1';
      function Q(lines) { return h.text('RTSP', lines.concat(['']), 'Request Line'); }
      function R(lines, body) { return h.text('RTSP', ['RTSP/1.0 200 OK'].concat(lines, body ? ['Content-Type: application/sdp', 'Content-Length: #', ''].concat(body) : ['']), 'Status Line'); }
      return [
        t.open(),
        t.c('OPTIONS', Q(['OPTIONS ' + U + ' RTSP/1.0', 'CSeq: 1', 'User-Agent: LibVLC/3.0.21']), '播放器先問攝影機支援哪些指令。語法和 HTTP 一模一樣，只是版本寫 RTSP/1.0，而且每個請求都帶 CSeq 序號。', 'The player first asks which commands the camera supports. The syntax is HTTP\'s exactly, except the version says RTSP/1.0 and every request carries a CSeq number.'),
        t.s('200 OK  (Public: …)', R(['CSeq: 1', 'Public: OPTIONS, DESCRIBE, SETUP, PLAY, PAUSE, TEARDOWN']), '攝影機列出它懂的方法。', 'The camera lists the methods it understands.'),
        t.c('DESCRIBE', Q(['DESCRIBE ' + U + ' RTSP/1.0', 'CSeq: 2', 'Accept: application/sdp']), 'DESCRIBE 是在問：「這個串流裡有什麼？」（真實的攝影機通常會先回 401 要求帳號密碼，這裡省略。）', 'DESCRIBE asks "what is in this stream?" (A real camera would usually answer 401 first and demand credentials; that is skipped here.)'),
        t.s('200 OK  (SDP)', R(['CSeq: 2', 'Content-Base: ' + U + '/'], ['v=0', 'o=- 1763256240 1 IN IP4 192.168.1.64', 's=Camera stream', 't=0 0', 'm=video 0 RTP/AVP 96', 'a=rtpmap:96 H264/90000', 'a=control:track1']), '回覆是一份 SDP：有一條視訊軌，H.264 編碼，RTP 的 payload type 是 96，時脈 90000 Hz。', 'The reply is an SDP document: one video track, H.264, RTP payload type 96, clock rate 90000 Hz.'),
        t.c('SETUP  track1', Q(['SETUP ' + U + '/track1 RTSP/1.0', 'CSeq: 3', 'Transport: RTP/AVP;unicast;client_port=50000-50001']), 'SETUP 用來約定影像怎麼送。播放器說：請用 UDP 把 RTP 送到我的 50000 埠，RTCP 送到 50001 埠。', 'SETUP agrees how the video will travel. The player says: send RTP over UDP to my port 50000 and RTCP to 50001.'),
        t.s('200 OK  (Session)', R(['CSeq: 3', 'Transport: RTP/AVP;unicast;client_port=50000-50001;server_port=6970-6971', 'Session: 6B8B4567;timeout=60']), '攝影機同意，告知它會從 6970 埠送出，並發給一個 Session 編號。之後的指令都要帶這個編號；60 秒沒有任何訊息的話，攝影機就會自動停止。', 'The camera agrees, says it will send from port 6970 and issues a Session ID. Later commands must carry it, and after 60 seconds of silence the camera stops by itself.'),
        t.c('PLAY', Q(['PLAY ' + U + ' RTSP/1.0', 'CSeq: 4', 'Session: 6B8B4567', 'Range: npt=0.000-']), '按下播放。', 'Press play.'),
        t.s('200 OK  (RTP-Info)', R(['CSeq: 4', 'Session: 6B8B4567', 'RTP-Info: url=' + U + '/track1;seq=1;rtptime=0']), '攝影機回覆第一個 RTP 封包的序號與時間戳，影像隨即開始送出。', 'The camera reports the sequence number and timestamp of the first RTP packet, and video starts flowing.'),
        v.c('RTP video  (H.264)', rtp(h, 96, 'Dynamic: H.264 (96)', 0, 1, 0, 0x5d2e9a10, ['H.264 Payload', 'cut', [1400, 32], 'FU-A fragment of a key frame: 1400 bytes, first 32 shown']), '影像走另一條路：UDP，從攝影機的 6970 埠到播放器的 50000 埠。一張關鍵畫面可能有幾十 KB，要切成很多個 RTP 封包，最後一包的 Marker 位元會設為 1，表示這張畫面結束。', 'Video takes a different road: UDP from the camera\'s port 6970 to the player\'s port 50000. One key frame may be tens of kilobytes and is split across many RTP packets; the last one has the Marker bit set to signal the end of the frame.'),
        r.c('RTCP Sender Report', h.bin('RTCP', [['Version / Padding / Report Count', 'bits8', 0x80, [['Version', 2, '2'], ['Padding', 1], ['Report Count', 5]]], ['Packet Type', 'u8', 200, 'Sender Report (200)'], ['Length', 'u16', 6, '6 (in 32-bit words, minus one)'], ['SSRC', 'x32', 0x5d2e9a10],
          ['NTP Timestamp', 'x64', '0xedc3a4f000000000', 'wall-clock time of this report'], ['RTP Timestamp', 'u32', 450000], ["Sender's Packet Count", 'u32', 4210], ["Sender's Octet Count", 'u32', 5712400]], 'RTP Control Protocol'),
          '每隔幾秒，攝影機另外送一個 RTCP 報告：把 RTP 時間戳對應到真實時間（用來做影音同步），並統計送出的封包數，讓接收端算出掉包率。', 'Every few seconds the camera also sends an RTCP report: it maps the RTP timestamp to wall-clock time (for audio/video sync) and counts packets sent, so the receiver can work out the loss rate.'),
        t.c('TEARDOWN', Q(['TEARDOWN ' + U + ' RTSP/1.0', 'CSeq: 5', 'Session: 6B8B4567']), '不看了。播放器送 TEARDOWN 結束工作階段。', 'Done watching: the player sends TEARDOWN to end the session.'),
        t.s('200 OK', R(['CSeq: 5']), '攝影機停止送 RTP 並釋放資源。', 'The camera stops sending RTP and frees its resources.')
      ];
    }
  });

  /* ------------------------------------------------------------------ RTMP */
  add({
    id: 'rtmp', cat: 'media', layer: 'app', name: 'RTMP', full: ['即時訊息協定：直播推流', 'Real-Time Messaging Protocol (live ingest)'], port: 'TCP 1935', rfc: 'Adobe RTMP 1.0',
    intro: ['RTMP 原本是 Flash 播放器的協定。Flash 早已消失，但「OBS 推流到直播平台」這一段至今仍幾乎都用 RTMP。它在一條 TCP 連線上，把指令、聲音、影像切成小塊（chunk）交錯傳送。',
      'RTMP began as the Flash Player protocol. Flash is long gone, yet pushing a stream from OBS to a live platform still almost always uses RTMP. Over one TCP connection it interleaves commands, audio and video as small chunks.'],
    nodes: [['c', 'pc', ['OBS 推流端', 'OBS encoder'], '192.168.1.10'], ['i', 'cloud', ['網際網路', 'Internet'], ''], ['s', 'server', ['直播伺服器', 'Ingest server'], '203.0.113.35']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 1935);
      function f64(n) { var dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, n); var o = []; for (var i = 0; i < 8; i++) o.push(dv.getUint8(i)); return o; }
      function val(v) { return typeof v === 'number' ? [['Type Marker', 'u8', 0, 'Number (0)'], ['Value', 'bytes', f64(v), v + ' (IEEE 754 double)']] : [['Type Marker', 'u8', 2, 'String (2)'], ['Value', 'lp16', [['Text', 'str', v]], '"' + v + '"']]; }
      function S(name, v) { return [name, 'group', val(v), typeof v === 'number' ? String(v) : '"' + v + '"']; }
      function O(name, props) { return [name, 'group', [['Type Marker', 'u8', 3, 'Object (3)']].concat(props.map(function (p) { return [p[0], 'group', [['Key', 'lp16', [['Text', 'str', p[0]]], p[0]]].concat(val(p[1])), String(p[1])]; }), [['Object End', 'hex', '000009', 'empty key + end marker (9)']])]; }
      var NUL = ['Null', 'u8', 5, 'Null (5)'];
      function chunk(csid, type, tname, msid, body, title) {
        return h.bin('RTMP', [['Basic Header', 'bits8', csid, [['Format', 2, '0 (full message header)'], ['Chunk Stream ID', 6]]], ['Timestamp', 'u24', 0], ['Message Length', 'u24', h.size(body)], ['Message Type ID', 'u8', type, tname + ' (' + type + ')'], ['Message Stream ID', 'u32le', msid], ['Message Body', 'group', body]], 'RTMP chunk: ' + (title || tname));
      }
      function cmd(csid, msid, parts, title) { return chunk(csid, 20, 'AMF0 Command', msid, parts, title); }
      var chunkSize = function () { return chunk(2, 1, 'Set Chunk Size', 0, [['Chunk Size', 'u32', 4096]]); };
      return [
        t.open(),
        t.c('Handshake C0 + C1', h.bin('RTMP', [['C0: Version', 'u8', 3], ['C1: Time', 'u32', 0], ['C1: Zero', 'u32', 0], ['C1: Random Data', 'cut', [1528, 24]]], 'RTMP Handshake: C0 + C1'), 'RTMP 自己還有一段交握。用戶端送出 C0（一個位元組的版本號 3）加上 C1（1536 位元組，幾乎全是隨機資料）。', 'RTMP has a handshake of its own. The client sends C0 (a single version byte, 3) followed by C1 (1536 bytes, almost all random).'),
        t.s('Handshake S0 + S1 + S2', h.bin('RTMP', [['S0: Version', 'u8', 3], ['S1: Time', 'u32', 0], ['S1: Zero', 'u32', 0], ['S1: Random Data', 'cut', [1528, 24]], ['S2: Echo of C1', 'cut', [1536, 24]]], 'RTMP Handshake: S0 + S1 + S2'), '伺服器回 S0、自己的隨機資料 S1，以及把 C1 原樣送回的 S2。', 'The server answers with S0, its own random block S1, and S2, which echoes C1 back.'),
        t.c('Handshake C2', h.bin('RTMP', [['C2: Echo of S1', 'cut', [1536, 24]]], 'RTMP Handshake: C2'), '用戶端把 S1 也原樣送回。這段交握沒有任何安全作用，只是確認雙方都活著、頻寬大致堪用。', 'The client echoes S1 in turn. The handshake provides no security whatsoever; it merely confirms both ends are alive and the link roughly works.'),
        t.c('connect("live")', [chunkSize(), cmd(3, 0, [S('Command Name', 'connect'), S('Transaction ID', 1), O('Command Object', [['app', 'live'], ['type', 'nonprivate'], ['flashVer', 'FMLE/3.0 (compatible; FMSc/1.0)'], ['tcUrl', 'rtmp://live.example.com/live']])], 'connect')],
          '這個 TCP 區段裡有兩個 chunk。第一個把 chunk 大小從預設的 128 位元組調到 4096。第二個是 connect 指令，參數用 AMF0 編碼（Flash 的序列化格式），說明要連到名為 live 的應用。展開可以看到字串、數字、物件各自的型別標記。',
          'This TCP segment holds two chunks. The first raises the chunk size from the default 128 bytes to 4096. The second is the connect command, its arguments encoded in AMF0 (Flash\'s serialization format), asking for the application named live. Expand it to see the type markers for strings, numbers and objects.'),
        t.s('_result  (Connect.Success)', [chunk(2, 5, 'Window Acknowledgement Size', 0, [['Window Size', 'u32', 5000000]]), chunk(2, 6, 'Set Peer Bandwidth', 0, [['Window Size', 'u32', 5000000], ['Limit Type', 'u8', 2, 'Dynamic (2)']]), chunkSize(),
          cmd(3, 0, [S('Command Name', '_result'), S('Transaction ID', 1), O('Properties', [['fmsVer', 'FMS/3,0,1,123'], ['capabilities', 31]]), O('Information', [['level', 'status'], ['code', 'NetConnection.Connect.Success'], ['description', 'Connection succeeded.']])], '_result')],
          '伺服器先送幾個流量控制訊息，再用 _result 回覆。Transaction ID 同樣是 1，表示這是在回答剛才的 connect。', 'The server sends a few flow-control messages and then replies with _result. The Transaction ID is again 1, tying it to the earlier connect.'),
        t.c('createStream', cmd(3, 0, [S('Command Name', 'createStream'), S('Transaction ID', 2), NUL]), '連上應用之後，請伺服器開一條「訊息流」，用來承載接下來的影音。', 'Connected to the application, the client asks the server to create a message stream to carry the audio and video.'),
        t.s('_result  (stream ID 1)', cmd(3, 0, [S('Command Name', '_result'), S('Transaction ID', 2), NUL, S('Stream ID', 1)]), '伺服器配發訊息流編號 1。', 'The server allocates message stream ID 1.'),
        t.c('publish("sk_live_…")', cmd(4, 1, [S('Command Name', 'publish'), S('Transaction ID', 0), NUL, S('Publishing Name', 'sk_live_8f3a1c9e7b24'), S('Publishing Type', 'live')], 'publish'),
          'publish 是宣告「我要開始推流」，帶上串流金鑰。注意這把金鑰是明文傳送的，誰拿到就能用你的頻道開播，所以實務上應該用 RTMPS（外面包一層 TLS）。', 'publish announces "I am about to stream" and carries the stream key. Notice the key is sent in plaintext; anyone who captures it can broadcast on your channel, which is why RTMPS (RTMP inside TLS) should be used in practice.'),
        t.s('onStatus  (Publish.Start)', cmd(5, 1, [S('Command Name', 'onStatus'), S('Transaction ID', 0), NUL, O('Information', [['level', 'status'], ['code', 'NetStream.Publish.Start'], ['description', 'Publishing started.']])], 'onStatus'), '伺服器確認金鑰有效，回覆 Publish.Start。OBS 上的燈號這時才會變綠。', 'The server validates the key and replies Publish.Start. Only now does the indicator in OBS turn green.'),
        t.c('@setDataFrame  onMetaData', chunk(4, 18, 'AMF0 Data', 1, [S('Handler', '@setDataFrame'), S('Event', 'onMetaData'), O('Metadata', [['width', 1920], ['height', 1080], ['framerate', 30], ['videocodecid', 7], ['videodatarate', 6000], ['audiocodecid', 10], ['audiosamplerate', 48000]])], 'stream metadata'),
          '送影音之前先送中繼資料：1920×1080、每秒 30 張、H.264（代號 7）加 AAC（代號 10）。', 'Before any media comes the metadata: 1920×1080 at 30 frames per second, H.264 (codec 7) with AAC (codec 10).'),
        t.c('Video  (key frame)', chunk(6, 9, 'Video', 1, [['Frame Type / Codec', 'bits8', 0x17, [['Frame Type', 4, 'Key frame (1)'], ['Codec ID', 4, 'AVC / H.264 (7)']]], ['AVC Packet Type', 'u8', 1, 'NALU (1)'], ['Composition Time', 'u24', 0], ['H.264 Data', 'cut', [48213, 32]]], 'video data'),
          '影像資料。第一個位元組的高 4 位元說明這是不是關鍵畫面，低 4 位元是編碼器代號。一張 48 KB 的關鍵畫面會被切成十幾個 4096 位元組的 chunk，中間可以穿插聲音，這樣聲音才不會被大畫面卡住。', 'Video data. The top four bits of the first byte say whether this is a key frame and the low four give the codec. A 48 KB key frame is split into a dozen 4096-byte chunks with audio interleaved between them, so sound is never stuck behind a large picture.'),
        t.c('Audio  (AAC)', chunk(4, 8, 'Audio', 1, [['Sound Format', 'bits8', 0xaf, [['Format', 4, 'AAC (10)'], ['Rate', 2, '44 kHz (3)'], ['Size', 1, '16-bit'], ['Type', 1, 'Stereo']]], ['AAC Packet Type', 'u8', 1, 'Raw (1)'], ['AAC Data', 'rand', 96]], 'audio data'), '聲音資料。影像和聲音就這樣交錯著持續送出，直到直播結束。', 'Audio data. Video and audio keep alternating like this until the broadcast ends.'),
        t.s('Acknowledgement', chunk(2, 3, 'Acknowledgement', 0, [['Bytes Received So Far', 'u32', 5000000]]), '每收滿 5,000,000 位元組，伺服器回報一次。這是 RTMP 應用層自己的確認機制，和 TCP 的 ACK 無關。', 'Each time 5,000,000 bytes have arrived, the server says so. This is RTMP\'s own application-level acknowledgement, unrelated to TCP ACKs.'),
        t.c('deleteStream', cmd(3, 0, [S('Command Name', 'deleteStream'), S('Transaction ID', 5), NUL, S('Stream ID', 1)]), '按下停止直播。用戶端刪除訊息流，接著關閉 TCP 連線。', 'Stop streaming. The client deletes the message stream and then closes the TCP connection.')
      ];
    }
  });

  /* ------------------------------------------------------------------ WebRTC */
  add({
    id: 'webrtc', cat: 'media', layer: 'sec', name: 'WebRTC', full: ['瀏覽器之間的點對點即時通訊', 'Peer-to-peer real-time communication between browsers'], port: 'UDP (ICE)', rfc: 'RFC 8825 · 8445 · 5389',
    intro: ['視訊會議的畫面如果都經過伺服器轉送，既慢又貴。WebRTC 讓兩個瀏覽器直接互傳，但雙方都躲在 NAT 後面、互不知道位址。它不是一個協定，而是一整組：信令交換 SDP、STUN 找出對外位址、ICE 打洞、DTLS 交換金鑰、SRTP 傳加密影音。',
      'Relaying every video-call frame through a server is slow and costly. WebRTC lets two browsers talk directly, even though both hide behind NAT and neither knows the other\'s address. It is not one protocol but a set: signaling swaps SDP, STUN discovers public addresses, ICE punches holes, DTLS exchanges keys and SRTP carries the encrypted media.'],
    rows: 2,
    nodes: [['a', 'laptop', ['瀏覽器 A', 'Browser A'], '192.168.1.10', 0, .95], ['g', 'server', ['信令伺服器', 'Signaling server'], '203.0.113.80', .33, 0], ['n', 'server', ['STUN 伺服器', 'STUN server'], '198.51.100.3', .67, 0], ['b', 'laptop', ['瀏覽器 B', 'Browser B'], '198.51.100.201', 1, .95]],
    links: [['a', 'g'], ['g', 'b'], ['a', 'n'], ['b', 'n'], ['a', 'b', 'tunnel']],
    build: function (h) {
      var st = h.udp('a', 'n', 61002, 3478), p = h.udp('a', 'b', 61002, 52144), X = { proto: 'Signaling' };
      function sig(lines) { return h.text('Signaling', lines, 'Line', P); }
      function attr(name, type, v) { var n = h.size(v), pad = (4 - n % 4) % 4; return [name, 'group', [['Type', 'x16', type], ['Value', 'lp16', v]].concat(pad ? [['Padding', 'zero', pad]] : [])]; }
      function stun(type, tname, tid, attrs) { return h.bin('STUN', [['Message Type', 'x16', type, tname], ['Message Length', 'u16', h.size(attrs)], ['Magic Cookie', 'x32', 0x2112a442, '0x2112a442 (always this value)'], ['Transaction ID', 'bytes', tid]].concat(attrs), 'Session Traversal Utilities for NAT: ' + tname); }
      function xma(ip, port) { var c = [0x21, 0x12, 0xa4, 0x42]; return attr('XOR-MAPPED-ADDRESS', 0x0020, [['Reserved', 'u8', 0], ['Family', 'u8', 1, 'IPv4'], ['X-Port', 'x16', port ^ 0x2112, port + ' (XORed with the magic cookie)'], ['X-Address', 'bytes', h.ip4(ip).map(function (b, i) { return b ^ c[i]; }), ip + ' (XORed with the magic cookie)']]); }
      function dtls(what, n, lines) { return [h.bin('DTLSv1.2', [['Content Type', 'u8', 22, 'Handshake (22)'], ['Version', 'x16', 0xfefd, 'DTLS 1.2 (0xfefd)'], ['Epoch', 'u16', 0], ['Sequence Number', 'hex', '000000000000', '0'], ['Record', 'lp16', [['Handshake Fragment', n > 200 ? 'cut' : 'rand', n > 200 ? [n, 48] : n]]]], { title: 'Datagram TLS: ' + what, cls: 'sec' }), h.virt('DTLS', lines, 'Contents of the handshake message')]; }
      var offer = ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:F7gI', 'a=ice-pwd:x9cml/YzichV2+XlhiMu8g', 'a=fingerprint:sha-256 4A:AD:B9:B1:3F:82:18:3B:54:02:12:DF:3E:5D:49:6B:19:E5:7C:AB', 'a=setup:actpass', 'a=mid:0', 'a=sendrecv', 'a=rtcp-mux', 'a=rtpmap:111 opus/48000/2'];
      var answer = offer.slice(); answer[1] = 'o=- 1791883390132219140 2 IN IP4 127.0.0.1'; answer[7] = 'a=ice-ufrag:k3Jd'; answer[8] = 'a=ice-pwd:pQ8Zb0nG4mWr1tYc7uVx2A'; answer[9] = 'a=fingerprint:sha-256 6B:8B:F0:65:5F:78:E2:51:3B:AC:6F:F3:3F:46:1B:35:DC:B8:5F:64'; answer[10] = 'a=setup:active';
      var tid1 = h.rnd(12), tid2 = h.rnd(12);
      var check = [attr('USERNAME', 0x0006, [['Username', 'str', 'k3Jd:F7gI']]), attr('PRIORITY', 0x0024, [['Priority', 'u32', 1853824767]]), attr('ICE-CONTROLLING', 0x802a, [['Tie Breaker', 'rand', 8]]), attr('USE-CANDIDATE', 0x0025, []), attr('MESSAGE-INTEGRITY', 0x0008, [['HMAC-SHA1', 'rand', 20, 'keyed with the ICE password from the SDP']]), attr('FINGERPRINT', 0x8028, [['CRC-32', 'rand', 4]])];
      function srtp(seq, ssrc) { return h.bin('SRTP', [['Version / Padding / Extension / CSRC Count', 'bits8', 0x80, [['Version', 2, '2'], ['Padding', 1], ['Extension', 1], ['CSRC Count', 4]]], ['Marker / Payload Type', 'bits8', 111, [['Marker', 1], ['Payload Type', 7, 'Opus (111)']]], ['Sequence Number', 'u16', seq], ['Timestamp', 'u32', seq * 960], ['SSRC', 'x32', ssrc], ['Encrypted Opus Audio', 'rand', 78], ['Authentication Tag', 'rand', 10]], { title: 'Secure RTP: header readable, payload encrypted', cls: 'sec' }); }
      return [
        h.note('a', ['建立 offer', 'Create the offer'], 'A 的網頁呼叫 createOffer()。瀏覽器產生一份 SDP，描述自己能收發什麼（Opus 語音）、這次 ICE 用的帳號密碼，以及一張自簽憑證的指紋。', 'A\'s page calls createOffer(). The browser produces an SDP document describing what it can send and receive (Opus audio), the ICE credentials for this session and the fingerprint of a self-signed certificate.'),
        h.raw('a', 'g', 'Offer (SDP)', sig(offer), 'offer 要怎麼交給對方？WebRTC 刻意不規定，這一段叫「信令」，由網站自己決定，通常走 WebSocket 或 HTTPS。這裡只顯示內容，不顯示下層封包。注意 a=fingerprint：這張憑證的指紋透過信令傳遞，等一下會用來驗證 DTLS。', 'How does the offer reach the other side? WebRTC deliberately does not say. This part is called signaling and is up to the website, typically WebSocket or HTTPS. Only the content is shown here, not the packets beneath. Note a=fingerprint: the certificate fingerprint travels through signaling and will authenticate DTLS shortly.', X),
        h.raw('g', 'b', 'Offer (SDP)', sig(offer), '信令伺服器把 offer 轉給 B。伺服器只在這個階段幫忙牽線，之後的影音完全不經過它。', 'The signaling server relays the offer to B. The server helps only with this introduction; none of the media will pass through it.', X),
        h.raw('b', 'g', 'Answer (SDP)', sig(answer), 'B 產生 answer：同意用 Opus，附上自己的 ICE 帳密與憑證指紋。a=setup:active 表示等一下由 B 主動發起 DTLS。', 'B produces its answer: Opus accepted, with its own ICE credentials and certificate fingerprint. a=setup:active means B will initiate DTLS.', X),
        h.raw('g', 'a', 'Answer (SDP)', sig(answer), 'answer 回到 A。雙方對「傳什麼」達成共識了，但還不知道封包要送去哪裡：SDP 裡的位址是 0.0.0.0。', 'The answer reaches A. The two agree on what to send but still not where to send it: the address in the SDP is 0.0.0.0.', X),
        st.c('STUN Binding Request', stun(0x0001, 'Binding Request', tid1, []), 'A 只知道自己的私有位址 192.168.1.10，從外面是連不到的。它送一個只有 20 位元組的 STUN 請求給公開的 STUN 伺服器，問一個簡單的問題：「你看到我是從哪個位址來的？」', 'A knows only its private address, 192.168.1.10, which is unreachable from outside. It sends a 20-byte STUN request to a public STUN server with one simple question: "what address do you see me coming from?"'),
        st.s('Binding Success  203.0.113.77:61002', stun(0x0101, 'Binding Success Response', tid1, [xma('203.0.113.77', 61002)]), 'STUN 伺服器把它看到的來源位址寫在回應裡：203.0.113.77:61002，這就是 NAT 替 A 開的對外位址。位址之所以要和固定值做 XOR，是因為有些 NAT 設備會自作聰明，把封包內容裡長得像 IP 的位元組改掉。', 'The STUN server writes the source address it saw into the reply: 203.0.113.77:61002, the public mapping the NAT created for A. The address is XORed with a constant because some NAT devices helpfully rewrite anything in a payload that looks like an IP address.'),
        h.raw('a', 'g', 'ICE candidates', sig(['candidate:1 1 udp 2122260223 192.168.1.10 61002 typ host', 'candidate:2 1 udp 1686052607 203.0.113.77 61002 typ srflx raddr 192.168.1.10 rport 61002']), 'A 把所有可能連得到自己的位址（稱為候選位址）透過信令告訴 B：一個是區網位址（host），一個是剛從 STUN 得知的對外位址（srflx）。B 也做同樣的事。', 'A tells B, via signaling, every address at which it might be reachable (its candidates): the LAN address (host) and the public one just learned from STUN (srflx). B does the same.', X),
        p.c('ICE connectivity check', stun(0x0001, 'Binding Request', tid2, check), '現在雙方把彼此的候選位址兩兩配對，同時互送 STUN 請求測試哪一條通。A 往外送的封包會在自己的 NAT 上「打一個洞」，讓 B 的封包進得來；B 也一樣。兩邊同時打，洞就通了。請求裡帶有用 ICE 密碼算的驗證碼，防止別人亂入。', 'Both sides now pair up each other\'s candidates and fire STUN requests at once to find a pair that works. A\'s outgoing packet punches a hole in its own NAT that lets B\'s packets in, and B does likewise; punched from both sides, the path opens. The request carries an integrity code keyed with the ICE password so strangers cannot join in.'),
        p.s('Binding Success', stun(0x0101, 'Binding Success Response', tid2, [xma('203.0.113.77', 61002), attr('MESSAGE-INTEGRITY', 0x0008, [['HMAC-SHA1', 'rand', 20]]), attr('FINGERPRINT', 0x8028, [['CRC-32', 'rand', 4]])]), 'B 的回應順利抵達，這條路徑確認可用，點對點通道建立。如果雙方的 NAT 太嚴格、怎麼打都不通，就只能改由 TURN 伺服器中繼，那會是最後的退路。', 'B\'s reply gets through, the pair is confirmed and the peer-to-peer path exists. If both NATs were too strict for any pair to work, traffic would fall back to relaying through a TURN server as the last resort.'),
        p.s('DTLS ClientHello', dtls('ClientHello', 152, ['Handshake Type: ClientHello', 'Cipher Suites: TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256, …', 'Extension use_srtp: SRTP_AEAD_AES_128_GCM', 'Extension supported_groups: x25519, secp256r1']), '通道通了，接著要加密。DTLS 就是能跑在 UDP 上的 TLS：多了序號與重傳機制來應付掉包。B 在 SDP 裡是 active，所以由它發起。use_srtp 擴充表示這次交握的目的是替 SRTP 產生金鑰。', 'With a path open, encryption comes next. DTLS is TLS adapted to UDP, with added sequence numbers and retransmission to cope with loss. B declared itself active in the SDP, so it starts. The use_srtp extension says the purpose of this handshake is to produce keys for SRTP.'),
        p.c('ServerHello, Certificate …', dtls('ServerHello, Certificate, ServerKeyExchange, CertificateRequest, ServerHelloDone', 780, ['ServerHello: cipher suite and use_srtp profile chosen', 'Certificate: self-signed, generated by the browser', 'ServerKeyExchange: ephemeral ECDH public key', 'CertificateRequest: both sides present a certificate']), 'A 回覆並送出憑證。這張憑證是瀏覽器自己簽的，沒有任何憑證機構背書。那要怎麼信任它？B 會算出憑證的指紋，和先前在 SDP 裡收到的 a=fingerprint 比對。信令通道有多安全，這通電話就有多安全。', 'A responds and presents its certificate. The browser signed it itself; no certificate authority vouches for it. So why trust it? B computes the certificate\'s fingerprint and compares it with the a=fingerprint received earlier in the SDP. The call is exactly as secure as the signaling channel.'),
        p.s('Certificate … Finished', dtls('Certificate, ClientKeyExchange, CertificateVerify, Finished', 640, ['Certificate: self-signed, checked against a=fingerprint', 'ClientKeyExchange: ephemeral ECDH public key', 'CertificateVerify + Finished']), '交握完成。雙方從 DTLS 的主密鑰匯出 SRTP 用的加密金鑰。金鑰是兩個瀏覽器直接協商出來的，信令伺服器和任何中繼伺服器都拿不到。', 'The handshake completes. Both sides export SRTP keys from the DTLS master secret. The keys were negotiated directly between the two browsers; neither the signaling server nor any relay ever holds them.', { enc: true }),
        p.c('SRTP audio →', srtp(1, 0x3fa9c1d2), '聲音開始傳了。SRTP 只加密內容，RTP 標頭維持明文（序號、時間戳都看得到），結尾多一段驗證標籤防止竄改。', 'Audio flows. SRTP encrypts only the payload and leaves the RTP header readable (sequence number and timestamp are visible), appending an authentication tag against tampering.', { enc: true }),
        p.s('← SRTP audio', srtp(1, 0x7c11e05a), '反方向也是。兩個瀏覽器直接對傳，延遲通常只有幾十毫秒。', 'And the same in the other direction. The two browsers exchange media directly, typically with a delay of just tens of milliseconds.', { enc: true }),
        p.c('Data channel message', [h.bin('DTLSv1.2', [['Content Type', 'u8', 23, 'Application Data (23)'], ['Version', 'x16', 0xfefd, 'DTLS 1.2 (0xfefd)'], ['Epoch', 'u16', 1], ['Sequence Number', 'hex', '000000000004', '4'], ['Record', 'lp16', [['Encrypted SCTP Packet', 'rand', 61]]]], { title: 'Datagram TLS: Application Data', cls: 'sec' }), h.virt('SCTP', ['SCTP DATA chunk: stream 0, PPID 51 (WebRTC String)', 'Payload: {"cursor":[412,96]}'], 'Decrypted data channel message')],
          '除了影音，WebRTC 還能傳任意資料（例如協作工具裡的游標位置、遊戲狀態）。資料頻道用 SCTP 協定，包在同一條 DTLS 通道裡，和影音共用同一個 UDP 埠。', 'Besides media, WebRTC can carry arbitrary data, such as cursor positions in a collaboration tool or game state. Data channels use SCTP inside the same DTLS association, sharing one UDP port with the media.', { enc: true })
      ];
    }
  });
})();
