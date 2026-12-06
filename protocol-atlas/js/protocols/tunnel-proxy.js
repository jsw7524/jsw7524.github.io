/*! Protocol Atlas — courses: secure tunnels and proxies. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var UA = 'User-Agent: Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0';
  var NET = ['i', 'cloud', ['網際網路', 'Internet'], ''];

  function echo(h, type, seq) {
    return h.bin('ICMP', [['Type', 'u8', type, type === 8 ? 'Echo Request (8)' : 'Echo Reply (0)'], ['Code', 'u8', 0], ['Checksum', 'ck16'], ['Identifier', 'x16', 0x4a1c], ['Sequence Number', 'u16', seq],
      ['Data', 'str', 'abcdefghijklmnopqrstuvwabcdefghi', '32 bytes of filler']], { title: 'Internet Control Message Protocol', cls: 'l3' });
  }

  /* ------------------------------------------------------------------ WireGuard */
  add({
    id: 'wireguard', cat: 'tunnel', layer: 'sec', name: 'WireGuard', full: ['極簡的現代 VPN', 'A minimal, modern VPN'], port: 'UDP 51820', rfc: 'wireguard.com · Noise IK',
    intro: ['WireGuard 的設計哲學是「少」：程式碼只有幾千行，加密演算法固定不可協商，交握只要一個來回。它把整個 IP 封包加密後放進 UDP 裡送給對方，對外看起來只是一些看不懂的 UDP 資料包。',
      'WireGuard\'s design philosophy is "less": a few thousand lines of code, a fixed set of ciphers with nothing to negotiate, and a handshake of one round trip. It encrypts whole IP packets and sends them to the peer inside UDP, where they look like nothing but unintelligible datagrams.'],
    nodes: [['a', 'laptop', ['你的筆電', 'Your laptop'], '192.168.1.10'], NET, ['b', 'shield', ['VPN 伺服器', 'VPN server'], '203.0.113.51']], links: [['a', 'i'], ['i', 'b', 'tunnel']],
    build: function (h) {
      var u = h.udp('a', 'b', 51820, 51820), ia = 0x9a3b17c4, ib = 0x2e60d1f8, E = { enc: true }, n = 0;
      function wg(type, name, fields) { return h.bin('WireGuard', [['Message Type', 'u8', type, name + ' (' + type + ')'], ['Reserved', 'zero', 3]].concat(fields), { title: 'WireGuard: ' + name, cls: 'sec' }); }
      function data(idx, len, lines) { return [wg(4, 'Transport Data', [['Receiver Index', 'x32le', idx], ['Counter', 'u64le', n++, null, ['每個封包加 1，同時當作加密用的 nonce 與防重放的依據。', 'Increases with every packet; it serves both as the encryption nonce and as replay protection.']], ['Encrypted Packet', 'rand', len, len === 16 ? 'empty payload + 16-byte tag' : (len - 16) + ' bytes of ciphertext + 16-byte tag']]), h.virt('Inner packet', lines, 'Decrypted contents: the original IP packet')]; }
      return [
        h.note('a', ['設定檔就是全部', 'The config file is everything'], '沒有帳號密碼，也沒有憑證。雙方的設定檔裡只有幾樣東西：自己的私鑰、對方的公鑰、對方的位址，以及 AllowedIPs（哪些內部 IP 屬於這個對端）。WireGuard 把「公鑰」和「允許的 IP」綁在一起，稱為 cryptokey routing。', 'No user names, no passwords, no certificates. Each side\'s config holds just a few things: its own private key, the peer\'s public key, the peer\'s address and AllowedIPs (which inner addresses belong to that peer). WireGuard binds a public key to its allowed IPs, an idea it calls cryptokey routing.'),
        u.c('Handshake Initiation', wg(1, 'Handshake Initiation', [['Sender Index', 'x32le', ia], ['Unencrypted Ephemeral', 'rand', 32, 'ephemeral Curve25519 public key'], ['Encrypted Static', 'rand', 48, "initiator's static public key (32) + tag (16)"], ['Encrypted Timestamp', 'rand', 28, 'TAI64N timestamp (12) + tag (16)'], ['MAC1', 'rand', 16], ['MAC2', 'zero', 16, 'unused unless under load']]),
          '筆電要送第一個封包時才發起交握，固定 148 位元組。裡面有一把臨時公鑰（明文）、自己的長期公鑰（已加密，旁觀者看不出你是誰）、一個加密的時間戳（防止舊封包被重放）。MAC1 是用伺服器的公鑰算出來的。', 'The laptop starts a handshake only when it has a first packet to send. The message is always 148 bytes: an ephemeral public key (in the clear), its own long-term public key (encrypted, so an observer cannot tell who you are) and an encrypted timestamp (so old packets cannot be replayed). MAC1 is computed from the server\'s public key.'),
        u.s('Handshake Response', wg(2, 'Handshake Response', [['Sender Index', 'x32le', ib], ['Receiver Index', 'x32le', ia], ['Unencrypted Ephemeral', 'rand', 32, 'ephemeral Curve25519 public key'], ['Encrypted Nothing', 'rand', 16, 'empty payload + 16-byte tag'], ['MAC1', 'rand', 16], ['MAC2', 'zero', 16, 'unused unless under load']]),
          '伺服器解開後，確認這把公鑰在它的設定檔裡，回覆 92 位元組的回應，帶著自己的臨時公鑰。如果 MAC1 不對或公鑰不認識，伺服器完全不回應：對掃描者來說，這個埠就像不存在一樣。', 'The server decrypts it, confirms the public key is in its config and answers with a 92-byte response carrying its own ephemeral key. If MAC1 is wrong or the key is unknown the server stays completely silent: to a port scanner the port might as well not exist.'),
        h.note('a', ['一個來回，金鑰就緒', 'One round trip and the keys are ready'], '雙方把四把金鑰（兩把長期的、兩把臨時的）做四次 Diffie-Hellman 運算，推導出兩把傳輸金鑰，一個方向一把。因為有臨時金鑰參與，日後就算長期私鑰外洩，過去的流量也解不開。', 'The two sides run four Diffie-Hellman computations over four keys (two long-term, two ephemeral) and derive two transport keys, one per direction. Because ephemeral keys take part, past traffic stays sealed even if a long-term private key leaks later.'),
        u.c('Transport Data  (inner: ping 10.8.0.1)', data(ib, 80, ['Inner IPv4: 10.8.0.2 → 10.8.0.1, protocol ICMP, 60 bytes', 'ICMP: Echo Request, sequence 1', 'Padding: 4 bytes (to a multiple of 16)']),
          '現在可以送資料了。你原本要送的整個 IP 封包（來源 10.8.0.2 是 VPN 內部的位址）被 ChaCha20-Poly1305 加密，前面只加 16 位元組的 WireGuard 標頭。外層的 IP 與 UDP 標頭寫的是真實的對外位址。',
          'Data can flow now. The entire IP packet you meant to send (its source, 10.8.0.2, is an address inside the VPN) is encrypted with ChaCha20-Poly1305 and prefixed with just a 16-byte WireGuard header. The outer IP and UDP headers carry the real public addresses.', E),
        u.s('Transport Data  (inner: reply)', data(ia, 80, ['Inner IPv4: 10.8.0.1 → 10.8.0.2, protocol ICMP, 60 bytes', 'ICMP: Echo Reply, sequence 1', 'Padding: 4 bytes']), '回程也一樣。伺服器解密後會檢查：內層封包的來源 IP 是否在這把公鑰的 AllowedIPs 裡？不是就丟棄。所以對端沒辦法假冒別人的內部位址。', 'The return trip works the same way. After decrypting, the receiver checks that the inner source IP falls within the AllowedIPs of the key that sent it, and drops the packet otherwise. A peer therefore cannot spoof someone else\'s inner address.', E),
        u.c('Keepalive', data(ib, 16, ['(no inner packet: a keepalive is an empty encrypted payload)']), 'WireGuard 平常非常安靜，沒有資料就什麼都不送。如果你在 NAT 後面，可以設定每 25 秒送一個空的 keepalive（總共 32 位元組），維持 NAT 上的對應。', 'WireGuard is normally very quiet: with no data it sends nothing at all. Behind NAT you can have it send an empty keepalive (32 bytes in all) every 25 seconds to hold the NAT mapping open.', E),
        h.note('a', ['從 Wi-Fi 換到行動網路', 'From Wi-Fi to mobile data'], '你帶著筆電離開，改用手機熱點，對外 IP 變了。', 'You leave with the laptop and switch to a phone hotspot; your public IP changes.'),
        u.c('Transport Data  (new source IP)', data(ib, 80, ['Inner IPv4: 10.8.0.2 → 10.8.0.1, protocol ICMP, 60 bytes', 'ICMP: Echo Request, sequence 2', 'Padding: 4 bytes']), '筆電照常從新的位址送出加密封包。伺服器只要驗證成功，就把「這個對端現在的位址」更新成封包的來源位址。不需要重新連線，這叫漫遊（roaming）。', 'The laptop simply sends encrypted packets from its new address. As soon as one authenticates correctly, the server updates "where this peer currently is" to the packet\'s source address. No reconnection is needed; this is roaming.', { enc: true, sip: '100.72.14.9' }),
        h.note('b', ['每兩分鐘換金鑰', 'New keys every two minutes'], '只要還有流量，雙方每隔約 2 分鐘就重做一次交握換新金鑰，舊金鑰隨即銷毀。整個協定就只有四種訊息（交握發起、交握回應、Cookie 回覆、傳輸資料），沒有任何需要協商的選項。', 'While traffic continues, the two sides redo the handshake about every two minutes for fresh keys and destroy the old ones. The whole protocol has just four message types (initiation, response, cookie reply and transport data) and no options to negotiate.')
      ];
    }
  });

  /* ------------------------------------------------------------------ IPsec */
  add({
    id: 'ipsec', cat: 'tunnel', layer: 'sec', name: 'IPsec', full: ['IKEv2 與 ESP：站對站的加密通道', 'IKEv2 and ESP: site-to-site encrypted tunnels'], port: 'UDP 500 · 4500 · ESP', rfc: 'RFC 7296 · 4303',
    intro: ['IPsec 是企業把兩個辦公室的內部網路接在一起最常用的方式。它分成兩部分：IKE 負責驗證對方身分並協商金鑰；ESP 負責把真正的封包加密。兩邊的電腦完全不知道中間有加密通道。',
      'IPsec is the most common way for companies to join the internal networks of two offices. It has two parts: IKE authenticates the peer and negotiates keys, and ESP encrypts the actual packets. The computers at either end have no idea a tunnel exists in between.'],
    nodes: [['h1', 'pc', ['分公司電腦', 'Branch PC'], '10.1.0.10'], ['g1', 'shield', ['分公司閘道', 'Branch gateway'], '198.51.100.1'], ['g2', 'shield', ['總部閘道', 'HQ gateway'], '203.0.113.1'], ['h2', 'server', ['總部伺服器', 'HQ server'], '10.2.0.20']],
    links: [['h1', 'g1'], ['g1', 'g2', 'tunnel'], ['g2', 'h2']],
    build: function (h) {
      var H1 = '10.1.0.10', H2 = '10.2.0.20', ike = h.udp('g1', 'g2', 500, 500), si = h.rnd(8), sr = h.rnd(8), Z8 = [0, 0, 0, 0, 0, 0, 0, 0], E = { enc: true };
      function pay(name, next, body, disp) { return [name, 'group', [['Next Payload', 'u8', next], ['Critical / Reserved', 'u8', 0], ['Payload Length', 'u16', 4 + h.size(body)]].concat(body), disp]; }
      function tr(last, type, tname, id, idname, keyed) { return ['Transform: ' + tname, 'group', [['More Transforms', 'u8', last ? 0 : 3], ['Reserved', 'u8', 0], ['Transform Length', 'u16', keyed ? 12 : 8], ['Transform Type', 'u8', type, tname], ['Reserved', 'u8', 0], ['Transform ID', 'u16', id, idname]].concat(keyed ? [['Attribute: Key Length', 'hex', '800e0100', '256 bits']] : []), idname]; }
      function msg(rspi, next, xchg, xname, resp, mid, pays) {
        return h.bin('IKEv2', [['Initiator SPI', 'bytes', si], ['Responder SPI', 'bytes', rspi], ['Next Payload', 'u8', next], ['Version', 'x8', 0x20, '2.0'], ['Exchange Type', 'u8', xchg, xname + ' (' + xchg + ')'], ['Flags', 'x8', resp ? 0x20 : 0x08, resp ? 'Response' : 'Initiator'], ['Message ID', 'u32', mid], ['Length', 'u32', 28 + h.size(pays)]].concat(pays), { title: 'Internet Key Exchange v2: ' + xname + (resp ? ' response' : ' request'), cls: 'sec' });
      }
      function init() {
        return [pay('Security Association', 34, [['Proposal 1', 'group', [['Last Proposal', 'u8', 0], ['Reserved', 'u8', 0], ['Proposal Length', 'u16', 36], ['Proposal Number', 'u8', 1], ['Protocol ID', 'u8', 1, 'IKE (1)'], ['SPI Size', 'u8', 0], ['Transform Count', 'u8', 3],
          tr(false, 1, 'Encryption', 20, 'AES-GCM with 16-byte tag', true), tr(false, 2, 'Pseudo-random Function', 5, 'HMAC-SHA2-256'), tr(true, 4, 'Key Exchange', 31, 'Curve25519')]]], 'AES-256-GCM, SHA-256, Curve25519'),
          pay('Key Exchange', 40, [['Group', 'u16', 31, 'Curve25519 (31)'], ['Reserved', 'u16', 0], ['Public Key', 'rand', 32]]),
          pay('Nonce', 0, [['Nonce Data', 'rand', 32]])];
      }
      function auth(n, lines) { return [msg(sr, 46, 35, 'IKE_AUTH', lines.resp, 1, [pay('Encrypted and Authenticated', lines.resp ? 36 : 35, [['Initialization Vector', 'rand', 8], ['Encrypted Payloads', 'rand', n], ['Integrity Checksum', 'rand', 16]])]), h.virt('IKE payloads', lines.l)]; }
      function esp(spi, seq, lines) { return [h.bin('ESP', [['Security Parameters Index', 'x32', spi, null, ['接收端靠這個編號查出該用哪一把金鑰解密。', 'The receiver uses this number to look up which key decrypts the packet.']], ['Sequence Number', 'u32', seq, null, ['每個封包加 1，接收端用它丟棄重複（重放）的封包。', 'Increases with every packet; the receiver uses it to discard replayed packets.']], ['Initialization Vector', 'rand', 8], ['Encrypted Payload', 'rand', 64], ['Integrity Check Value', 'rand', 16]], { title: 'Encapsulating Security Payload (tunnel mode)', cls: 'sec' }), h.virt('Inner packet', lines, 'Decrypted contents: the original IP packet')]; }
      return [
        h.ipk('h1', 'g1', 1, 'Plain packet  10.1.0.10 → 10.2.0.20', echo(h, 8, 1), '分公司的電腦要連總部的伺服器 10.2.0.20。它完全不知道 VPN 的存在，就像平常一樣把封包交給預設閘道。', 'A PC in the branch office wants to reach the HQ server at 10.2.0.20. It knows nothing about any VPN and hands the packet to its default gateway as usual.', { dip: H2 }),
        h.note('g1', ['符合加密政策，但還沒有通道', 'Policy matches, but no tunnel yet'], '閘道器查自己的安全政策：「10.1.0.0/24 到 10.2.0.0/24 的流量必須加密」。但目前還沒有和總部建立任何金鑰，所以先把封包擱著，啟動 IKE。', 'The gateway consults its security policy: "traffic from 10.1.0.0/24 to 10.2.0.0/24 must be encrypted." No keys have been agreed with HQ yet, so it holds the packet and starts IKE.'),
        ike.c('IKE_SA_INIT request', msg(Z8, 33, 34, 'IKE_SA_INIT', false, 0, init()), '第一個來回是明文。分公司閘道提出它支援的演算法組合（SA 酬載）、一把 Diffie-Hellman 公鑰（KE 酬載）和一個隨機數（Nonce）。Responder SPI 還是全零，因為對方還沒回應。', 'The first round trip is in the clear. The branch gateway proposes the algorithms it supports (SA payload), a Diffie-Hellman public key (KE payload) and a random nonce. The Responder SPI is still all zeros because the other side has not answered yet.'),
        ike.s('IKE_SA_INIT response', msg(sr, 33, 34, 'IKE_SA_INIT', true, 0, init()), '總部閘道選定演算法，回覆自己的公鑰與隨機數。雙方現在可以算出共同金鑰，接下來的 IKE 訊息全部加密。到這一步只是「有了一條安全的線」，還不知道對方是誰。', 'The HQ gateway selects the algorithms and returns its own public key and nonce. Both can now compute shared keys, and every later IKE message is encrypted. At this point there is merely a secure line; neither side yet knows who the other is.'),
        ike.c('IKE_AUTH request', auth(180, { resp: false, l: ['IDi: branch-gw.corp.example', 'AUTH: signature over the first message, made with the gateway certificate key (or a pre-shared key)', 'SA: proposal for the ESP tunnel (AES-256-GCM)', 'TSi (traffic selector): 10.1.0.0/24', 'TSr (traffic selector): 10.2.0.0/24'] }), '第二個來回在加密保護下互相驗證身分。分公司閘道送出自己的身分與一個證明（憑證簽章或預先共享的密鑰），同時直接提出要建立的 ESP 通道：加密演算法，以及哪些網段的流量要走這條通道。', 'The second round trip, now encrypted, authenticates both sides. The branch gateway sends its identity and a proof (a certificate signature or a pre-shared key) and at the same time proposes the ESP tunnel itself: the cipher and which subnets\' traffic should use it.', E),
        ike.s('IKE_AUTH response', auth(164, { resp: true, l: ['IDr: hq-gw.corp.example', 'AUTH: signature over the second message', 'SA: ESP proposal accepted, SPI 0x7d41a9c2', 'TSi: 10.1.0.0/24', 'TSr: 10.2.0.0/24'] }), '總部閘道驗證通過，回覆自己的身分與證明，並接受通道設定。只花兩個來回、四個訊息，身分驗證和第一條通道就一起完成了。', 'The HQ gateway verifies the proof, returns its own identity and proof and accepts the tunnel settings. In two round trips, four messages, both authentication and the first tunnel are done.', E),
        h.note('g1', ['兩條單向的安全關聯', 'Two one-way security associations'], '現在雙方各有兩筆「安全關聯」（SA），一個方向一筆，各有自己的金鑰和一個稱為 SPI 的編號。這些金鑰由核心裡的 ESP 使用，IKE 的工作暫時結束。', 'Each side now holds two security associations (SAs), one per direction, each with its own key and an identifier called the SPI. The kernel\'s ESP code uses these keys; IKE\'s job is finished for now.'),
        h.ipk('g1', 'g2', 50, 'ESP  (inner: 10.1.0.10 → 10.2.0.20)', esp(0x7d41a9c2, 1, ['Inner IPv4: 10.1.0.10 → 10.2.0.20, protocol ICMP, 60 bytes', 'ICMP: Echo Request, sequence 1', 'ESP trailer: 2 bytes padding, pad length, next header = 4 (IPv4)']),
          '剛才擱著的封包現在可以送了。通道模式會把整個原始 IP 封包（包含內部位址）加密，前面加上 ESP 標頭，最外面再包一個新的 IP 標頭：來源和目的是兩台閘道的對外位址，協定號碼 50。網際網路上的人只看得到兩個閘道在互傳密文，連內部用了哪些 IP 都不知道。',
          'The packet that was held can go now. Tunnel mode encrypts the entire original IP packet, inner addresses included, puts an ESP header in front and wraps it all in a new IP header whose source and destination are the two gateways\' public addresses, with protocol number 50. The internet sees two gateways exchanging ciphertext and learns nothing about the inner addressing.', E),
        h.ipk('g2', 'h2', 1, 'Plain packet  (decrypted)', echo(h, 8, 1), '總部閘道用 SPI 找到金鑰，驗證完整性、檢查序號沒有重複、解密，拿出原始封包，照一般路由送給伺服器。伺服器看到的來源就是 10.1.0.10。', 'The HQ gateway finds the key by SPI, verifies integrity, checks the sequence number is not a repeat, decrypts, and forwards the original packet to the server by ordinary routing. The server sees the source as 10.1.0.10.', { sip: H1, ttl: 62 }),
        h.ipk('h2', 'g2', 1, 'Plain reply', echo(h, 0, 1), '伺服器回覆，同樣不知道有通道。', 'The server replies, equally unaware of any tunnel.', { dip: H1 }),
        h.ipk('g2', 'g1', 50, 'ESP  (inner: reply)', esp(0xc3e80b15, 1, ['Inner IPv4: 10.2.0.20 → 10.1.0.10, protocol ICMP, 60 bytes', 'ICMP: Echo Reply, sequence 1', 'ESP trailer: 2 bytes padding, pad length, next header = 4 (IPv4)']), '回程用的是另一筆 SA，SPI 不同、金鑰也不同。', 'The return direction uses the other SA, with a different SPI and a different key.', E),
        h.ipk('g1', 'h1', 1, 'Plain reply  (decrypted)', echo(h, 0, 1), '分公司閘道解密後交給電腦。對兩端的使用者來說，兩個辦公室就像接在同一個內部網路上。', 'The branch gateway decrypts it and hands it to the PC. To the users at each end the two offices appear to share one internal network.', { sip: H2, ttl: 62 }),
        h.note('g1', ['NAT 與金鑰更新', 'NAT and rekeying'], 'ESP 沒有埠號，NAT 設備不知道怎麼處理它。所以只要 IKE 偵測到路徑上有 NAT，就會改把 ESP 包在 UDP 4500 裡（NAT-T）。另外，SA 用了一段時間或傳了一定資料量後會自動換新金鑰，閘道之間也會定期互相探測對方是否還活著。', 'ESP has no port numbers, and NAT devices do not know what to do with it. So whenever IKE detects NAT on the path, ESP is wrapped in UDP port 4500 instead (NAT-T). SAs are also rekeyed automatically after some time or volume of data, and the gateways periodically probe each other to check the peer is still alive.')
      ];
    }
  });

  /* ------------------------------------------------------------------ Forward proxy */
  add({
    id: 'proxy', cat: 'proxy', layer: 'app', name: ['HTTP 代理伺服器', 'HTTP proxy'], full: ['正向代理：替用戶端出面的中間人', 'Forward proxy: the go-between acting for the client'], port: 'TCP 3128 · 8080', rfc: 'RFC 9110 · 9112',
    intro: ['公司網路常規定上網要經過代理伺服器。用戶端不直接連網站，而是請代理「幫我去拿」。代理可以做存取控制、紀錄和快取。重點在比較兩種情況：代理看得懂的 HTTP，以及只能原封不動轉送的 HTTPS。',
      'Corporate networks often require web access to go through a proxy. The client does not contact the site directly but asks the proxy to "fetch this for me." The proxy can enforce access rules, log and cache. The interesting part is the contrast between HTTP, which the proxy understands, and HTTPS, which it can only relay blindly.'],
    nodes: [['c', 'pc', ['公司電腦', 'Office PC'], '10.0.0.23'], ['p', 'server', ['代理伺服器', 'Proxy'], '10.0.0.5'], ['s', 'server', ['網站伺服器', 'Web server'], '203.0.113.10']], links: [['c', 'p'], ['p', 's']],
    build: function (h) {
      var t1 = h.tcp('c', 'p', 51514, 3128), t2 = h.tcp('p', 's', 38211, 80), t3 = h.tcp('p', 's', 38212, 443); t3.open();
      var body = '<!doctype html><title>Example</title><h1>Hello</h1>', ch = h.tlsCH('www.example.com');
      return [
        t1.open(),
        t1.c('GET http://www.example.com/', h.text('HTTP', ['GET http://www.example.com/ HTTP/1.1', 'Host: www.example.com', UA, 'Proxy-Authorization: Basic YWxpY2U6czNjcmV0', 'Proxy-Connection: keep-alive', ''], 'Request Line'),
          '用戶端的 TCP 連線對象是代理（3128 埠），不是網站。請求行也不一樣：寫的是完整網址而不是只有路徑，因為代理需要知道要去哪一台主機。Proxy-Authorization 是給代理看的帳號密碼。',
          'The client\'s TCP connection goes to the proxy (port 3128), not to the website. The request line differs too: it holds the full URL instead of just a path, because the proxy needs to know which host to contact. Proxy-Authorization carries credentials meant for the proxy.'),
        h.note('p', ['檢查、紀錄、查快取', 'Check, log, consult the cache'], '代理驗證帳號、檢查這個網址是否在黑名單、寫一筆存取紀錄，再看快取裡有沒有還沒過期的副本。這次沒有，所以要自己去拿。', 'The proxy verifies the account, checks the URL against its block list, writes an access log entry and looks in its cache for a fresh copy. There is none this time, so it must fetch the page itself.'),
        t2.syn('代理以自己的名義向網站發起另一條 TCP 連線。看來源 IP：是代理的位址，不是用戶端的。', 'The proxy opens a separate TCP connection to the website in its own name. Look at the source IP: it is the proxy\'s address, not the client\'s.'),
        t2.synack('網站伺服器回應。在它看來，訪客就是這台代理。', 'The web server responds. As far as it can tell, the visitor is the proxy.'),
        t2.ack('第二條連線建立。', 'The second connection is established.'),
        t2.c('GET /', h.text('HTTP', ['GET / HTTP/1.1', 'Host: www.example.com', UA, 'Via: 1.1 proxy.corp.example', 'X-Forwarded-For: 10.0.0.23', ''], 'Request Line'), '代理把請求改寫成一般格式（只有路徑）、拿掉給自己看的 Proxy- 標頭、加上 Via 表明經過了代理。有些代理還會加 X-Forwarded-For 透露原始用戶端的 IP；注重匿名的代理則不會加。', 'The proxy rewrites the request into the ordinary form (path only), strips the Proxy- headers meant for itself and adds Via to show a proxy was involved. Some proxies add X-Forwarded-For to reveal the original client IP; anonymising proxies do not.'),
        t2.s('200 OK', h.text('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', 'Cache-Control: max-age=3600', '', body], 'Status Line'), '網站回覆。Cache-Control 允許快取一小時，代理會存一份。', 'The website replies. Cache-Control permits caching for an hour, so the proxy keeps a copy.'),
        t1.s('200 OK  (via proxy)', h.text('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', 'Cache-Control: max-age=3600', 'Via: 1.1 proxy.corp.example', '', body], 'Status Line'), '代理把回應交給用戶端。接下來一小時內，公司裡任何人再要這個網頁，代理直接從快取回覆，不必再連出去。', 'The proxy passes the response to the client. For the next hour anyone in the company asking for this page gets it straight from the cache with no outbound connection.'),
        t1.c('CONNECT www.example.com:443', h.text('HTTP', ['CONNECT www.example.com:443 HTTP/1.1', 'Host: www.example.com:443', UA, 'Proxy-Authorization: Basic YWxpY2U6czNjcmV0', ''], 'Request Line'), '如果是 HTTPS 網站呢？內容是端對端加密的，代理無法代為請求。所以用戶端改用 CONNECT 方法：「請幫我接一條到 www.example.com:443 的通道，之後的位元組原樣轉送就好」。', 'What about an HTTPS site? The content is encrypted end to end, so the proxy cannot make requests on the client\'s behalf. The client uses the CONNECT method instead: "open a tunnel to www.example.com:443 for me and then just relay the bytes."'),
        t1.s('200 Connection Established', h.text('HTTP', ['HTTP/1.1 200 Connection Established', ''], 'Status Line'), '代理連上網站的 443 埠後回覆 200。從這一刻起，這條連線不再是 HTTP 對話，代理變成一條單純的管子。', 'Having connected to port 443 on the website, the proxy answers 200. From this moment the connection is no longer an HTTP conversation: the proxy has become a plain pipe.'),
        t1.c('TLS ClientHello  (through tunnel)', ch, '用戶端直接透過這條管子和網站做 TLS 交握。', 'Through this pipe the client performs its TLS handshake directly with the website.'),
        t3.c('TLS ClientHello  (relayed)', ch, '代理把收到的位元組一個不改地轉給網站。比較這兩個封包：TLS 的內容完全相同，只有下層的 IP 位址與埠號不同。', 'The proxy forwards the bytes it received without changing a single one. Compare the two packets: the TLS content is identical, and only the IP addresses and ports beneath differ.'),
        h.note('p', ['代理看得到什麼', 'What the proxy can see'], '對 HTTPS，代理只知道你連了哪個主機名稱（來自 CONNECT 和 ClientHello 裡的 SNI）以及傳了多少資料，看不到網址路徑和內容。有些公司會在員工電腦裡安裝自己的根憑證，讓代理能拆開 TLS 檢查內容；沒有那張憑證，瀏覽器就會跳出憑證錯誤。', 'With HTTPS the proxy knows only which hostname you contacted (from CONNECT and the SNI in the ClientHello) and how much data moved, not the URL path or the content. Some companies install their own root certificate on staff computers so the proxy can open up TLS and inspect it; without that certificate the browser would show a certificate error.')
      ];
    }
  });

  /* ------------------------------------------------------------------ SOCKS5 */
  add({
    id: 'socks5', cat: 'proxy', layer: 'app', name: 'SOCKS5', full: ['不管你傳什麼的通用代理', 'A general-purpose proxy that does not care what you send'], port: 'TCP 1080', rfc: 'RFC 1928 · 1929',
    intro: ['HTTP 代理只懂 HTTP。SOCKS5 位在更低的層次：它只負責「幫你連到某個位址的某個埠」，之後傳什麼它一概不管，所以任何 TCP 應用都能用。ssh -D 和 Tor 對外提供的就是 SOCKS5 介面。',
      'An HTTP proxy understands only HTTP. SOCKS5 sits lower: its sole job is to connect you to a given address and port, after which it does not care what flows, so any TCP application can use it. The interface offered by ssh -D and by Tor is SOCKS5.'],
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], ['p', 'server', ['SOCKS5 代理', 'SOCKS5 proxy'], '198.51.100.7'], ['s', 'server', ['目的伺服器', 'Destination'], '203.0.113.10']], links: [['c', 'p'], ['p', 's']],
    build: function (h) {
      var t1 = h.tcp('c', 'p', 51514, 1080), t2 = h.tcp('p', 's', 42100, 443), ch = h.tlsCH('www.example.com');
      function S(title, f) { return h.bin('SOCKS5', f, 'SOCKS Protocol Version 5: ' + title); }
      return [
        t1.open(),
        t1.c('Greeting  (methods: none, password)', S('client greeting', [['Version', 'u8', 5], ['Number of Methods', 'u8', 2], ['Method', 'u8', 0, 'No authentication (0)'], ['Method', 'u8', 2, 'Username / password (2)']]), 'SOCKS5 是二進位協定，訊息都很短。用戶端先說：「我講第 5 版，我支援這兩種驗證方式」。整個訊息只有 4 個位元組。', 'SOCKS5 is a binary protocol with very short messages. The client begins: "I speak version 5 and support these two authentication methods." The entire message is 4 bytes.'),
        t1.s('Method selected: password', S('method selection', [['Version', 'u8', 5], ['Chosen Method', 'u8', 2, 'Username / password (2)']]), '代理從中挑一種。如果都不接受，會回 0xFF 然後斷線。', 'The proxy chooses one. If none were acceptable it would answer 0xFF and disconnect.'),
        t1.c('Username / password', S('authentication request', [['Subnegotiation Version', 'u8', 1], ['Username', 'lp8', [['Text', 'str', 'alice']], 'alice'], ['Password', 'lp8', [['Text', 'str', 's3cret']], 's3cret']]), '用戶端送出帳號密碼。看十六進位區：是明文。SOCKS5 本身不提供任何加密，所以這段只適合在可信任的網路上，或是包在 SSH、TLS 裡面使用。', 'The client sends its user name and password. Look at the hex dump: plaintext. SOCKS5 provides no encryption of its own, so this is suitable only on a trusted network or wrapped inside SSH or TLS.'),
        t1.s('Authentication OK', S('authentication response', [['Subnegotiation Version', 'u8', 1], ['Status', 'u8', 0, 'Success (0)']]), '驗證通過。', 'Authentication succeeds.'),
        t1.c('CONNECT www.example.com:443', S('request', [['Version', 'u8', 5], ['Command', 'u8', 1, 'CONNECT (1)'], ['Reserved', 'u8', 0], ['Address Type', 'u8', 3, 'Domain name (3)'], ['Destination Address', 'lp8', [['Name', 'str', 'www.example.com']], 'www.example.com'], ['Destination Port', 'u16', 443]]),
          '真正的請求：「請幫我連到 www.example.com 的 443 埠」。位址類型選的是「網域名稱」，表示交給代理去查 DNS。這一點很重要：如果用戶端自己先查 DNS 再把 IP 交給代理，本地網路就會從 DNS 查詢看出你要去哪裡（稱為 DNS 洩漏）。', 'The real request: "connect me to port 443 on www.example.com." The address type is "domain name", leaving the DNS lookup to the proxy. This matters: if the client resolved the name itself and passed an IP, the local network would learn your destination from the DNS query (a DNS leak).'),
        h.note('p', ['代理代為查詢 DNS', 'The proxy resolves the name'], '代理自己查 DNS 得到 203.0.113.10，然後向它發起連線。', 'The proxy looks the name up itself, obtains 203.0.113.10 and connects to it.'),
        t2.syn('代理到目的伺服器的 TCP 連線。來源 IP 是代理的，目的伺服器看不到用戶端的真實位址。', 'The proxy\'s TCP connection to the destination. The source IP is the proxy\'s; the destination never sees the client\'s real address.'),
        t2.synack('目的伺服器接受連線。', 'The destination accepts the connection.'),
        t2.ack('連線建立。', 'The connection is established.'),
        t1.s('Reply: succeeded', S('reply', [['Version', 'u8', 5], ['Reply', 'u8', 0, 'Succeeded (0)'], ['Reserved', 'u8', 0], ['Address Type', 'u8', 1, 'IPv4 (1)'], ['Bound Address', 'ip', '198.51.100.7'], ['Bound Port', 'u16', 42100]]), '代理回報成功，並告知它對外使用的位址與埠號。SOCKS5 自己的對話到此結束，總共只用了十幾個位元組。', 'The proxy reports success, along with the address and port it is using on the outside. That is the end of the SOCKS5 dialogue itself: a dozen or so bytes in total.'),
        t1.c('TLS ClientHello  (application data)', ch, '從下一個位元組開始，這條連線上傳的就是應用程式自己的資料。這裡是 TLS ClientHello，但也可以是 SSH、資料庫連線或任何東西，SOCKS5 不在乎。', 'From the next byte on, the connection carries the application\'s own data. Here it is a TLS ClientHello, but it could as easily be SSH, a database connection or anything else; SOCKS5 does not care.'),
        t2.c('TLS ClientHello  (relayed)', ch, '代理原樣轉送。因為內容本身用 TLS 加密，代理看不到，但它知道你連了誰。除了 CONNECT，SOCKS5 還有 UDP ASSOCIATE 指令可以轉送 UDP，這是 HTTP 代理做不到的。', 'The proxy relays it unchanged. The content is protected by TLS and unreadable to the proxy, though it does know whom you contacted. Besides CONNECT, SOCKS5 has a UDP ASSOCIATE command for relaying UDP, something an HTTP proxy cannot do.')
      ];
    }
  });

  /* ------------------------------------------------------------------ Reverse proxy */
  add({
    id: 'revproxy', cat: 'proxy', layer: 'app', name: ['反向代理', 'Reverse proxy'], full: ['站在伺服器前面的門面：負載平衡與 TLS 終結', 'The front door for servers: load balancing and TLS termination'], port: 'TCP 443 → 8080', rfc: 'RFC 9110 · 7239',
    intro: ['正向代理替用戶端出面，反向代理則替伺服器出面。使用者以為自己連的是網站本身，其實連到的是 Nginx、HAProxy 或 CDN，它再把請求分給後面的多台伺服器。幾乎所有大型網站都是這個架構。',
      'A forward proxy stands in for clients; a reverse proxy stands in for servers. Users believe they are talking to the website itself but have in fact reached Nginx, HAProxy or a CDN, which distributes requests among several servers behind it. Nearly every large website is built this way.'],
    rows: 2,
    nodes: [['c', 'laptop', ['使用者', 'User'], '192.0.2.44', 0, .5], ['p', 'shield', ['反向代理', 'Reverse proxy'], '203.0.113.10', .5, .5], ['a', 'server', ['後端 A', 'Backend A'], '10.0.1.11', 1, .02], ['b', 'server', ['後端 B', 'Backend B'], '10.0.1.12', 1, .98]],
    links: [['c', 'p'], ['p', 'a'], ['p', 'b']],
    build: function (h) {
      var t = h.tcp('c', 'p', 51514, 443), ta = h.tcp('p', 'a', 33012, 8080), tb = h.tcp('p', 'b', 33013, 8080), E = { enc: true }; ta.open(); tb.open();
      function req(path, id) { return h.text('HTTP', ['GET ' + path + ' HTTP/1.1', 'Host: shop.example.com', 'X-Forwarded-For: 192.0.2.44', 'X-Forwarded-Proto: https', 'X-Request-ID: ' + id, 'Connection: keep-alive', ''], 'Request Line'); }
      function res(json, who) { return h.text('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: application/json', 'Content-Length: #', 'X-Served-By: ' + who, '', json], 'Status Line'); }
      function out(json) { return h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: application/json', 'Content-Length: #', 'Strict-Transport-Security: max-age=31536000', '', json]); }
      var j1 = '{"order":42,"status":"shipped"}', j2 = '{"order":43,"status":"processing"}';
      return [
        t.open(),
        h.tls(t, 'shop.example.com'),
        t.c('GET /api/orders/42', h.tlsApp('HTTP', ['GET /api/orders/42 HTTP/1.1', 'Host: shop.example.com', 'Cookie: session=8f3a1c9e', 'Accept: application/json', '']), '使用者的瀏覽器連到 shop.example.com。DNS 給的位址其實是反向代理的，TLS 憑證也裝在它身上。瀏覽器分辨不出來，也不需要分辨。', 'The user\'s browser connects to shop.example.com. The address DNS returned actually belongs to the reverse proxy, which also holds the TLS certificate. The browser cannot tell and has no need to.', E),
        h.note('p', ['TLS 終結與選擇後端', 'Terminate TLS, choose a backend'], '反向代理解密請求（這叫 TLS 終結），加解密的負擔和憑證管理因此集中在一處。接著依規則決定交給誰：路徑 /api 開頭的走 API 伺服器群，目前輪到後端 A。', 'The reverse proxy decrypts the request (TLS termination), concentrating the cost of encryption and the management of certificates in one place. Then its rules decide where the request goes: paths starting with /api belong to the API pool, and it is backend A\'s turn.'),
        ta.c('GET /api/orders/42  → A', req('/api/orders/42', '7f3c9a'), '反向代理用預先建立好、可重複使用的連線把請求轉給後端 A。因為是在機房內部網路，這裡用的是沒有加密的 HTTP。後端看到的連線來源是代理，所以代理用 X-Forwarded-For 告知真實用戶端的 IP，用 X-Forwarded-Proto 告知原本是 HTTPS。', 'The reverse proxy forwards the request to backend A over a pre-opened, reusable connection. On the internal data-centre network this is plain, unencrypted HTTP. The backend sees the proxy as the source of the connection, so the proxy uses X-Forwarded-For to pass along the real client IP and X-Forwarded-Proto to say the original request was HTTPS.'),
        ta.s('200 OK  (from A)', res(j1, 'backend-a'), '後端 A 處理完畢並回覆。', 'Backend A processes the request and replies.'),
        t.s('200 OK', out(j1), '反向代理把回應重新加密送給使用者，順便拿掉透露內部架構的標頭（如 X-Served-By）、加上安全標頭。它還可以在這裡做壓縮、快取、限流。', 'The reverse proxy re-encrypts the response for the user, removing headers that expose internal structure (such as X-Served-By) and adding security headers. Compression, caching and rate limiting can happen here too.', E),
        t.c('GET /api/orders/43', h.tlsApp('HTTP', ['GET /api/orders/43 HTTP/1.1', 'Host: shop.example.com', 'Cookie: session=8f3a1c9e', 'Accept: application/json', '']), '同一位使用者、同一條連線，送出第二個請求。', 'The same user sends a second request on the same connection.', E),
        tb.c('GET /api/orders/43  → B', req('/api/orders/43', '7f3c9b'), '這次輪到後端 B，這就是負載平衡。因此後端伺服器不能把登入狀態只存在自己的記憶體裡：下一個請求很可能落在另一台機器上。', 'This time it is backend B\'s turn: load balancing. It follows that backends must not keep login state only in their own memory, since the next request may well land on a different machine.'),
        tb.s('200 OK  (from B)', res(j2, 'backend-b'), '後端 B 回覆。', 'Backend B replies.'),
        t.s('200 OK', out(j2), '使用者完全感覺不到兩個請求是由不同的機器處理的。', 'The user has no idea two different machines handled the two requests.', E),
        ta.c('GET /healthz  (health check)', h.text('HTTP', ['GET /healthz HTTP/1.1', 'Host: 10.0.1.11:8080', 'User-Agent: proxy-health-check', ''], 'Request Line'), '反向代理每隔幾秒主動檢查每台後端的健康狀態。', 'Every few seconds the reverse proxy actively checks the health of each backend.'),
        ta.s('200 OK  (healthy)', h.text('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/plain', 'Content-Length: #', '', 'ok'], 'Status Line'), '回 200 表示健康。如果某台後端連續幾次沒回應，代理就把它從輪替名單中拿掉，使用者只會覺得稍微慢了一下，而不是看到錯誤。更新程式版本時也是靠這個機制一台一台輪流換，做到不停機。', 'A 200 means healthy. If a backend fails several checks in a row the proxy takes it out of rotation, and users notice a brief slowdown at most instead of an error. Rolling out a new version without downtime relies on the same mechanism, replacing machines one at a time.')
      ];
    }
  });
})();
