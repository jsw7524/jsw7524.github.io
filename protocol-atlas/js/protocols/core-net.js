/*! Protocol Atlas — courses: core networking. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var BC = 'ff:ff:ff:ff:ff:ff';

  function echo(h, type, id, seq) {
    return h.bin('ICMP', [['Type', 'u8', type, type === 8 ? 'Echo Request (8)' : 'Echo Reply (0)'], ['Code', 'u8', 0], ['Checksum', 'ck16'], ['Identifier', 'x16', id], ['Sequence Number', 'u16', seq],
      ['Data', 'str', 'abcdefghijklmnopqrstuvwabcdefghi', '32 bytes of filler']], { title: 'Internet Control Message Protocol', cls: 'l3' });
  }
  function arp(h, op, sha, spa, tha, tpa) {
    return h.bin('ARP', [['Hardware Type', 'u16', 1, 'Ethernet (1)'], ['Protocol Type', 'x16', 0x0800, 'IPv4 (0x0800)'], ['Hardware Address Length', 'u8', 6], ['Protocol Address Length', 'u8', 4],
      ['Operation', 'u16', op, op === 1 ? 'Request (1)' : 'Reply (2)'], ['Sender MAC', 'mac', sha], ['Sender IP', 'ip', spa], ['Target MAC', 'mac', tha], ['Target IP', 'ip', tpa]], { title: 'Address Resolution Protocol', cls: 'l2' });
  }
  function icmpErr(h, type, code, name, rest, orig) {
    return h.bin('ICMP', [['Type', 'u8', type, name], ['Code', 'u8', code], ['Checksum', 'ck16'], rest, ['Original IP Header + First 8 Bytes', 'bytes', orig, null, ['路由器把「出問題的那個封包」的開頭附在裡面，這樣原本的送出端才知道是哪一條連線出事。', 'The router includes the start of the offending packet so the original sender can tell which conversation was affected.']]], { title: 'Internet Control Message Protocol', cls: 'l3' });
  }

  /* ------------------------------------------------------------------ Ethernet */
  add({
    id: 'ethernet', cat: 'core', layer: 'l2', name: 'Ethernet', full: ['乙太網路：區域網路裡的訊框與交換器', 'Frames and switches on the local network'], port: 'IEEE 802.3', rfc: 'IEEE 802.3 · 802.1Q',
    intro: ['乙太網路負責「同一個區域網路內」的傳遞：每張網卡有一個 MAC 位址，資料裝在訊框裡送出，交換器看 MAC 位址決定往哪個埠送。這門課看交換器怎麼從零開始學會誰在哪裡。',
      'Ethernet handles delivery within one local network: every interface has a MAC address, data travels in frames, and a switch reads MAC addresses to choose an output port. This course shows a switch learning who is where, starting from nothing.'],
    rows: 2,
    nodes: [['a', 'pc', ['電腦 A', 'Host A'], '192.168.1.10', 0, .5], ['w', 'switch', ['交換器', 'Switch'], '', .5, .5], ['b', 'pc', ['電腦 B', 'Host B'], '192.168.1.20', 1, .02], ['c', 'pc', ['電腦 C', 'Host C'], '192.168.1.30', 1, .98]],
    links: [['a', 'w'], ['w', 'b'], ['w', 'c']],
    build: function (h) {
      var A = h.N.a, Bn = h.N.b, F = { fcs: true };
      function fr(to, extra) { return Object.assign({ fcs: true, id: 0x1c41, dmac: Bn.mac, dip: Bn.ip }, extra); }
      return [
        h.note('w', ['MAC 表是空的', 'Empty MAC table'], '交換器剛開機，它的 MAC 位址表是空的：完全不知道哪個埠後面接著誰。', 'The switch has just powered on and its MAC address table is empty: it has no idea who is behind which port.'),
        h.ipk('a', 'b', 1, 'Frame A → B', echo(h, 8, 0x4a1c, 1), 'A 送一個訊框給 B。訊框最前面是目的 MAC、來源 MAC、類型（共 14 位元組），中間是資料，最後 4 位元組是 CRC 檢查碼（FCS）。交換器收到後做兩件事：記下「A 的 MAC 在 1 號埠」；查表找 B，找不到。', 'A sends a frame to B. A frame starts with destination MAC, source MAC and type (14 bytes), then the data, then a 4-byte CRC called the FCS. On receiving it the switch does two things: it records "A\'s MAC is on port 1", and it looks up B, finding nothing.', fr()),
        h.ipk('a', 'c', 1, 'Flooded copy → C', echo(h, 8, 0x4a1c, 1), '不知道 B 在哪，交換器只好「泛洪」：把訊框從來源埠以外的所有埠都送出去。C 也收到一份，但它的網卡看到目的 MAC 不是自己，直接丟掉。', 'Not knowing where B is, the switch floods: it sends the frame out of every port except the one it came in on. C receives a copy too, but its network card sees a destination MAC that is not its own and discards it.', fr()),
        h.ipk('b', 'a', 1, 'Frame B → A', echo(h, 0, 0x4a1c, 1), 'B 回覆。交換器看到來源 MAC，又學到一筆：「B 在 2 號埠」。目的地 A 已經在表裡，所以這次只從 1 號埠送出，C 什麼都不會收到。', 'B replies. From the source MAC the switch learns another entry, "B is on port 2." The destination A is already in the table, so this frame leaves through port 1 only and C sees nothing.', F),
        h.ipk('a', 'b', 1, 'Frame A → B  (known)', echo(h, 8, 0x4a1c, 2), 'A 再送一次。現在 B 也在表裡了，交換器精準地只轉給 2 號埠。這就是交換器和早期「集線器」（收到什麼都往所有埠送）最大的差別。', 'A sends again. B is in the table now, so the switch forwards precisely to port 2. This is the great difference between a switch and the old hub, which repeated everything to every port.', F),
        h.l2('a', 'c', 0x0806, 'Broadcast frame', [arp(h, 1, A.mac, A.ip, '00:00:00:00:00:00', '192.168.1.30'), h.bin('Padding', [['Padding', 'zero', 18]], { title: 'Padding to the 64-byte minimum', cls: 'l2' })],
          '目的 MAC 是 ff:ff:ff:ff:ff:ff 的訊框是「廣播」，交換器一律送往所有埠。這個訊框的內容只有 28 位元組，但乙太網路規定訊框至少要 64 位元組，所以後面補了 18 個零。', 'A frame addressed to ff:ff:ff:ff:ff:ff is a broadcast and the switch always sends it to every port. This frame\'s content is only 28 bytes, but Ethernet requires at least 64 bytes per frame, so 18 zero bytes are appended.', { fcs: true, dmac: BC, bc: true, proto: 'ARP' }),
        h.raw('a', 'b', 'VLAN-tagged frame  (VLAN 20)', [h.bin('Ethernet', [['Destination MAC', 'mac', Bn.mac], ['Source MAC', 'mac', A.mac],
          ['802.1Q Tag', 'group', [['Tag Protocol ID', 'x16', 0x8100, '802.1Q (0x8100)'], ['Tag Control', 'bits16', 20, [['Priority (PCP)', 3], ['Drop Eligible', 1], ['VLAN ID', 12, '20']]]], 'VLAN 20'],
          ['EtherType', 'x16', 0x0800, 'IPv4 (0x0800)']], { title: 'Ethernet II with 802.1Q VLAN tag', cls: 'l2' }), h.L.ip4(A.ip, Bn.ip, 1), echo(h, 8, 0x4a1c, 3)],
          '同一台交換器可以切成好幾個互不相通的虛擬區網（VLAN）。在交換器之間的幹線上，訊框會被多插入 4 個位元組的 802.1Q 標籤，裡面的 12 位元 VLAN ID 說明它屬於哪一個 VLAN。', 'One switch can be divided into several virtual LANs (VLANs) that cannot see each other. On trunk links between switches, a 4-byte 802.1Q tag is inserted into the frame, and its 12-bit VLAN ID says which VLAN the frame belongs to.', { fcs: true, proto: 'ICMP' })
      ];
    }
  });

  /* ------------------------------------------------------------------ ARP */
  add({
    id: 'arp', cat: 'core', layer: 'l2', name: 'ARP', full: ['位址解析協定：用 IP 找 MAC', 'Address Resolution Protocol'], port: 'EtherType 0x0806', rfc: 'RFC 826',
    intro: ['應用程式只知道對方的 IP 位址，但乙太網路訊框上要填的是 MAC 位址。ARP 就是中間的翻譯：對整個區網大喊「誰是這個 IP？」，由本人回答。',
      'Applications know only the peer\'s IP address, yet an Ethernet frame needs a MAC address. ARP is the translator in between: it shouts to the whole LAN "who has this IP?" and the owner answers.'],
    nodes: [['a', 'pc', ['電腦 A', 'Host A'], '192.168.1.10'], ['w', 'switch', ['交換器', 'Switch'], ''], ['b', 'pc', ['電腦 B', 'Host B'], '192.168.1.20']], links: [['a', 'w'], ['w', 'b']],
    build: function (h) {
      var A = h.N.a, Bn = h.N.b, Z = '00:00:00:00:00:00';
      return [
        h.note('a', ['ARP 快取沒有', 'ARP cache miss'], 'A 要送封包給 192.168.1.20。對方和自己在同一個子網，可以直接送，但需要對方的 MAC 位址。A 查了自己的 ARP 快取，沒有這筆。', 'A wants to send a packet to 192.168.1.20. The target is on the same subnet and can be reached directly, but A needs its MAC address. A checks its ARP cache and finds no entry.'),
        h.l2('a', 'b', 0x0806, 'Who has 192.168.1.20?', arp(h, 1, A.mac, A.ip, Z, Bn.ip), 'A 送出 ARP 請求。乙太網路的目的位址是廣播（ff:ff:ff:ff:ff:ff），所以區網內每一台都會收到。內容是：「我是 192.168.1.10（附上我的 MAC），請問誰是 192.168.1.20？」Target MAC 填全零，因為那正是要問的東西。', 'A sends an ARP request. The Ethernet destination is the broadcast address (ff:ff:ff:ff:ff:ff), so every machine on the LAN receives it. It says: "I am 192.168.1.10 (here is my MAC); who has 192.168.1.20?" Target MAC is all zeros because that is exactly what is being asked.', { dmac: BC, bc: true }),
        h.l2('b', 'a', 0x0806, '192.168.1.20 is at ' + Bn.mac, arp(h, 2, Bn.mac, Bn.ip, A.mac, A.ip), '其他電腦發現問的不是自己就不理會。只有 B 回覆，而且是直接單播給 A：「192.168.1.20 就是我，我的 MAC 在這裡」。B 也順手把 A 的對應記進自己的快取。', 'Other machines see the question is not for them and ignore it. Only B answers, by unicast straight to A: "192.168.1.20 is me, and here is my MAC." B also takes the opportunity to cache A\'s mapping.'),
        h.note('a', ['寫入快取', 'Cache the answer'], 'A 把「192.168.1.20 → B 的 MAC」存進 ARP 快取，通常保留幾分鐘。在電腦上執行 arp -a 或 ip neigh 就能看到這張表。', 'A stores "192.168.1.20 → B\'s MAC" in its ARP cache, typically for a few minutes. Run arp -a or ip neigh on your machine to see this table.'),
        h.ipk('a', 'b', 1, 'ICMP Echo Request', echo(h, 8, 0x4a1c, 1), '現在才真的把原本要送的封包送出去。看乙太網路標頭的目的 MAC，就是剛才問到的那個。如果目的地在別的網段，A 改問的會是「預設閘道的 MAC」，IP 目的位址則維持不變。', 'Only now does the original packet actually leave. The destination MAC in the Ethernet header is the one just learned. Had the destination been on another network, A would have asked for the default gateway\'s MAC instead, leaving the IP destination unchanged.'),
        h.l2('b', 'a', 0x0806, 'Gratuitous ARP', arp(h, 1, Bn.mac, Bn.ip, Z, Bn.ip), '還有一種沒人問就自己廣播的 ARP（Gratuitous ARP）：Sender IP 和 Target IP 都填自己。用途是開機時偵測 IP 衝突，或是備援切換後通知大家「這個 IP 現在換到這張網卡了」。', 'There is also an ARP that nobody asked for (gratuitous ARP), with sender IP and target IP both set to the sender\'s own. It detects address conflicts at boot and, after a failover, tells everyone "this IP has moved to this interface."', { dmac: BC, bc: true }),
        h.note('a', ['ARP 沒有任何驗證', 'ARP has no authentication'], 'A 完全沒辦法確認回覆的人說的是真話。區網裡的攻擊者只要搶先回答「閘道的 IP 是我」，所有流量就會先經過他，這叫 ARP 欺騙。企業級交換器用 Dynamic ARP Inspection 來擋。', 'A has no way to check that a reply is truthful. An attacker on the LAN who answers first with "the gateway\'s IP is me" gets all the traffic routed through them: ARP spoofing. Enterprise switches counter it with Dynamic ARP Inspection.')
      ];
    }
  });

  /* ------------------------------------------------------------------ IPv4 */
  add({
    id: 'ipv4', cat: 'core', layer: 'l3', name: 'IPv4', full: ['網際網路協定：一跳一跳把封包送到', 'Internet Protocol: hop by hop to the destination'], port: 'EtherType 0x0800', rfc: 'RFC 791',
    intro: ['IP 的工作是把封包從來源主機送到任何一個網路上的目的主機。沿途每台路由器只看目的 IP、查自己的路由表、交給下一台，不保證送達，也不記得任何連線。',
      'IP\'s job is to carry a packet from the source host to a destination on any network. Each router along the way looks only at the destination address, consults its own routing table and hands the packet on, promising nothing and remembering no connections.'],
    nodes: [['a', 'pc', ['主機 A', 'Host A'], '192.168.1.10'], ['r1', 'router', ['路由器 R1', 'Router R1'], '192.168.1.1'], ['r2', 'router', ['路由器 R2', 'Router R2'], '198.51.100.1'], ['b', 'server', ['主機 B', 'Host B'], '203.0.113.10']],
    links: [['a', 'r1'], ['r1', 'r2'], ['r2', 'b']],
    build: function (h) {
      var A = h.N.a.ip, Bi = h.N.b.ip;
      function pkt(from, to, ttl, zh, en) { return h.ipk(from, to, 17, 'IP packet  TTL=' + ttl, [h.L.udp(A, Bi, 40000, 9999), h.bin('Data', [['Payload', 'str', 'hello from A']])], zh, en, { sip: A, dip: Bi, ttl: ttl, id: 0x2b01, proto: 'IPv4' }); }
      var bigIp = { sip: A, dip: Bi, ttl: 64, id: 0x2b02, extraLen: 1448, proto: 'IPv4' };
      function big() { return h.bin('ICMP', [['Type', 'u8', 8, 'Echo Request (8)'], ['Code', 'u8', 0], ['Checksum', 'x16', 0x4d2a, '0x4d2a (not verifiable: data abridged)'], ['Identifier', 'x16', 0x4a1c], ['Sequence Number', 'u16', 1], ['Data', 'cut', [1472, 24]]], { title: 'Internet Control Message Protocol', cls: 'l3' }); }
      var orig = h.bytes([h.L.ip4(A, Bi, 1, { id: 0x2b02, ttl: 64, extraLen: 1448 }), big()]).slice(0, 28);
      return [
        h.note('a', ['同網段還是不同網段？', 'Same network or not?'], 'A（192.168.1.10，遮罩 255.255.255.0）要送資料給 203.0.113.10。A 先用遮罩比較兩個位址的網路部分：不一樣，表示對方不在本地網段，必須交給預設閘道 R1。', 'A (192.168.1.10, mask 255.255.255.0) wants to reach 203.0.113.10. A first compares the network parts of the two addresses using the mask: they differ, so the destination is not local and the packet must go to the default gateway, R1.'),
        pkt('a', 'r1', 64, '封包出發。注意兩層位址的分工：IP 標頭的目的位址是最終的 B，但乙太網路標頭的目的 MAC 是下一站 R1。TTL 從 64 開始。', 'The packet sets off. Notice the division of labour between the two layers of addressing: the IP destination is the final host B, while the Ethernet destination MAC is the next hop, R1. TTL starts at 64.'),
        h.note('r1', ['查路由表', 'Routing table lookup'], 'R1 拆掉乙太網路標頭，看目的 IP，在路由表裡找「最長前綴相符」的那一筆：203.0.113.0/24 比 0.0.0.0/0 更精確，所以選它，下一站是 R2。接著把 TTL 減 1，並因此重算標頭檢查碼。', 'R1 strips the Ethernet header, reads the destination IP and finds the longest matching prefix in its routing table: 203.0.113.0/24 is more specific than 0.0.0.0/0, so it wins, and the next hop is R2. Then R1 decrements TTL and, because of that, recomputes the header checksum.'),
        pkt('r1', 'r2', 63, 'R1 把同一個 IP 封包裝進新的訊框送給 R2。比較前後兩個封包：IP 位址完全沒變；變的是 TTL（63）、標頭檢查碼，以及整個乙太網路標頭。', 'R1 puts the same IP packet into a new frame for R2. Compare the two packets: the IP addresses are untouched; what changed is the TTL (63), the header checksum and the whole Ethernet header.'),
        pkt('r2', 'b', 62, 'R2 發現目的地就在自己直接連接的網段，用 ARP 問到 B 的 MAC 後直接送達。TTL 剩 62。沿途沒有任何一台設備替這個封包保留狀態。', 'R2 finds the destination on a directly connected network, resolves B\'s MAC with ARP and delivers the packet. TTL is down to 62. No device along the way kept any state for this packet.'),
        h.ipk('a', 'r1', 1, '1500-byte packet, DF=1', big(), '現在試一個大封包：總長 1500 位元組，而且設了 DF（不可分片）旗標。A 所在的乙太網路 MTU 是 1500，送出去沒問題。', 'Now a large packet: 1500 bytes in total, with the DF (Don\'t Fragment) flag set. The MTU of A\'s Ethernet is 1500, so sending it is fine.', bigIp),
        h.ipk('r1', 'a', 1, 'ICMP: Fragmentation Needed  (MTU 1400)', icmpErr(h, 3, 4, 'Destination Unreachable (3)', ['Unused / Next-Hop MTU', 'group', [['Unused', 'u16', 0], ['Next-Hop MTU', 'u16', 1400]], 'MTU 1400'], orig),
          '但 R1 往 R2 的鏈路 MTU 只有 1400（例如經過 VPN 通道）。封包太大又不准分片，R1 只能丟掉，並回一個 ICMP「需要分片」訊息，裡面寫著下一段鏈路的 MTU。', 'But the link from R1 to R2 has an MTU of only 1400 (a VPN tunnel, say). Too big and not allowed to be fragmented, the packet is dropped, and R1 sends back an ICMP "fragmentation needed" message stating the next link\'s MTU.'),
        h.note('a', ['路徑 MTU 探索', 'Path MTU discovery'], 'A 收到後把這條路徑的 MTU 記成 1400，之後改送小一點的封包。這個機制叫 Path MTU Discovery。如果防火牆把 ICMP 全擋掉，A 永遠收不到通知，大封包就會無聲無息地消失，這是「網頁開一半卡住」的經典原因。', 'A records the path MTU as 1400 and sends smaller packets from now on. This is Path MTU Discovery. If a firewall blocks all ICMP, A never hears about it and large packets vanish silently, a classic cause of pages that load halfway and hang.')
      ];
    }
  });

  /* ------------------------------------------------------------------ IPv6 */
  add({
    id: 'ipv6', cat: 'core', layer: 'l3', name: 'IPv6', full: ['128 位元位址與自動設定', '128-bit addresses and autoconfiguration'], port: 'EtherType 0x86DD', rfc: 'RFC 8200 · 4861 · 4862',
    intro: ['IPv4 的位址只有約 43 億個，早就不夠用。IPv6 把位址加長到 128 位元，順便把標頭簡化成固定 40 位元組，拿掉廣播與 ARP，改用 ICMPv6 的「鄰居探索」，並讓主機不需要 DHCP 就能自己產生位址。',
      'IPv4 has only about 4.3 billion addresses, long since exhausted. IPv6 widens addresses to 128 bits and takes the opportunity to simplify the header to a fixed 40 bytes, drop broadcast and ARP in favour of ICMPv6 Neighbor Discovery, and let hosts configure their own addresses without DHCP.'],
    nodes: [['h', 'laptop', ['主機', 'Host'], '', undefined, undefined, { ip6: '2001:db8:1::3e22:fbff:fe12:3456', mac: '3c:22:fb:12:34:56', label: '…fe12:3456' }],
      ['r', 'router', ['路由器', 'Router'], '', undefined, undefined, { ip6: 'fe80::1', mac: 'a4:83:e7:00:00:01', label: 'fe80::1' }],
      ['s', 'server', ['伺服器', 'Server'], '', undefined, undefined, { ip6: '2001:db8:2::20', label: '2001:db8:2::20' }]],
    links: [['h', 'r'], ['r', 's']],
    build: function (h) {
      var LL = 'fe80::3e22:fbff:fe12:3456', G = '2001:db8:1::3e22:fbff:fe12:3456', R = 'fe80::1', S = '2001:db8:2::20', HM = '3c:22:fb:12:34:56', RM = 'a4:83:e7:00:00:01';
      function nd(sip, dip, type, name, fields) { return h.bin('ICMPv6', [['Type', 'u8', type, name + ' (' + type + ')'], ['Code', 'u8', 0], ['Checksum', 'ck16']].concat(fields), { title: 'Internet Control Message Protocol v6: ' + name, cls: 'l3', pseudo: [sip, dip, 58] }); }
      function opt(type, name, fields, len) { return ['Option: ' + name, 'group', [['Type', 'u8', type], ['Length', 'u8', len || 1, (len || 1) * 8 + ' bytes']].concat(fields)]; }
      function send(from, to, label, sip, dip, dmac, L, zh, en, bc) { return h.ipk(from, to, 58, label, L, zh, en, { v6: true, sip: sip, dip: dip, dmac: dmac, hl: 255, bc: bc }); }
      return [
        h.note('h', ['產生連結本地位址', 'Make a link-local address'], '網路介面一啟用，主機立刻替自己產生一個 fe80:: 開頭的「連結本地位址」，不需要任何伺服器。後 64 位元可以由 MAC 位址推導（如這裡的 3e22:fbff:fe12:3456），現代系統為了隱私多半改用隨機值。', 'The moment an interface comes up, the host gives itself a link-local address starting with fe80::, with no server involved. The last 64 bits can be derived from the MAC address (as with 3e22:fbff:fe12:3456 here), though modern systems mostly use random values for privacy.'),
        send('h', 'r', 'Neighbor Solicitation (DAD)', '::', 'ff02::1:ff12:3456', '33:33:ff:12:34:56', nd('::', 'ff02::1:ff12:3456', 135, 'Neighbor Solicitation', [['Reserved', 'u32', 0], ['Target Address', 'ip6', LL]]),
          '使用之前先確認沒人撞號（重複位址偵測，DAD）：主機問「有人在用這個位址嗎？」來源位址是 ::（未指定），因為自己還沒有合法位址。目的地不是廣播，而是只有位址末 24 位元相同的主機才會收聽的群播位址，其他主機的網卡根本不會被吵到。', 'Before using the address the host checks nobody else has it (Duplicate Address Detection): "is anyone using this address?" The source is :: (unspecified) because the host has no valid address yet. The destination is not a broadcast but a multicast group heard only by hosts whose address ends in the same 24 bits, so other machines\' network cards are not even disturbed.', true),
        send('h', 'r', 'Router Solicitation', LL, 'ff02::2', '33:33:00:00:00:02', nd(LL, 'ff02::2', 133, 'Router Solicitation', [['Reserved', 'u32', 0], opt(1, 'Source Link-Layer Address', [['MAC Address', 'mac', HM]])]),
          '沒人回應，位址可用。接著主機對「所有路由器」群播位址 ff02::2 發問：「這個網段有路由器嗎？請告訴我網路設定。」', 'No reply, so the address is free. Next the host asks the all-routers multicast address ff02::2: "is there a router on this link? Please tell me the network settings."', true),
        send('r', 'h', 'Router Advertisement', R, 'ff02::1', '33:33:00:00:00:01', nd(R, 'ff02::1', 134, 'Router Advertisement', [['Current Hop Limit', 'u8', 64], ['Flags', 'bits8', 0, [['Managed (use DHCPv6 for addresses)', 1], ['Other Configuration', 1], ['Reserved', 6, '0']]], ['Router Lifetime', 'u16', 1800, '1800 s'], ['Reachable Time', 'u32', 0], ['Retransmit Timer', 'u32', 0],
          opt(1, 'Source Link-Layer Address', [['MAC Address', 'mac', RM]]), opt(5, 'MTU', [['Reserved', 'u16', 0], ['MTU', 'u32', 1500]]),
          opt(3, 'Prefix Information', [['Prefix Length', 'u8', 64], ['Flags', 'bits8', 0xc0, [['On-Link', 1], ['Autonomous (SLAAC allowed)', 1], ['Reserved', 6, '0']]], ['Valid Lifetime', 'u32', 2592000, '30 days'], ['Preferred Lifetime', 'u32', 604800, '7 days'], ['Reserved', 'u32', 0], ['Prefix', 'ip6', '2001:db8:1::', '2001:db8:1::/64']], 4)]),
          '路由器回覆（它也會定期主動廣告）：這個網段的前綴是 2001:db8:1::/64，MTU 1500，預設路由就是我。Autonomous 旗標為 1，表示允許主機自己組位址。', 'The router answers (it also advertises periodically unprompted): the prefix on this link is 2001:db8:1::/64, the MTU is 1500, and I am your default route. The Autonomous flag is set, permitting hosts to form their own addresses.', true),
        h.note('h', ['SLAAC：自己組出全域位址', 'SLAAC: build a global address'], '主機把路由器給的 64 位元前綴，接上自己的 64 位元介面識別碼，就得到全域位址 2001:db8:1::3e22:fbff:fe12:3456。全程沒有 DHCP 伺服器，也沒有人需要記錄誰用了哪個位址。這叫無狀態位址自動設定（SLAAC）。', 'The host joins the router\'s 64-bit prefix to its own 64-bit interface identifier and obtains the global address 2001:db8:1::3e22:fbff:fe12:3456. No DHCP server was involved and nobody has to track who uses which address. This is Stateless Address Autoconfiguration (SLAAC).'),
        send('h', 'r', 'Neighbor Solicitation', LL, 'ff02::1:ff00:1', '33:33:ff:00:00:01', nd(LL, 'ff02::1:ff00:1', 135, 'Neighbor Solicitation', [['Reserved', 'u32', 0], ['Target Address', 'ip6', R], opt(1, 'Source Link-Layer Address', [['MAC Address', 'mac', HM]])]),
          '要把封包交給路由器，還是得知道它的 MAC。IPv6 沒有 ARP，同一個 Neighbor Solicitation 訊息身兼此職：「fe80::1 的 MAC 是多少？」', 'Handing packets to the router still requires its MAC. IPv6 has no ARP; the same Neighbor Solicitation message does that job too: "what is the MAC of fe80::1?"', true),
        send('r', 'h', 'Neighbor Advertisement', R, LL, HM, nd(R, LL, 136, 'Neighbor Advertisement', [['Flags', 'bits32', 0xe0000000, [['Router', 1], ['Solicited', 1], ['Override', 1], ['Reserved', 29, '0']]], ['Target Address', 'ip6', R], opt(2, 'Target Link-Layer Address', [['MAC Address', 'mac', RM]])]),
          '路由器回覆自己的 MAC。Router 旗標為 1 表示「我是路由器」。', 'The router replies with its MAC. The Router flag says "I am a router."'),
        h.ipk('h', 's', 58, 'Echo Request', nd(G, S, 128, 'Echo Request', [['Identifier', 'x16', 0x4a1c], ['Sequence Number', 'u16', 1], ['Data', 'str', 'abcdefghijklmnopqrstuvwabcdefghi']]),
          '終於可以對外通訊。看 IPv6 標頭：固定 40 位元組，只有 8 個欄位，沒有檢查碼（交給上下層負責），沒有分片欄位（路由器不再分片，只有來源端可以）。兩個位址就佔了 32 位元組。', 'At last, traffic to the outside world. Look at the IPv6 header: a fixed 40 bytes, just 8 fields, no checksum (left to the layers above and below) and no fragmentation fields (routers never fragment; only the source may). The two addresses alone take 32 bytes.', { v6: true, sip: G, dip: S }),
        h.ipk('s', 'h', 58, 'Echo Reply', nd(S, G, 129, 'Echo Reply', [['Identifier', 'x16', 0x4a1c], ['Sequence Number', 'u16', 1], ['Data', 'str', 'abcdefghijklmnopqrstuvwabcdefghi']]),
          '伺服器回覆。因為每台裝置都有全球唯一的位址，中間不需要 NAT 改寫位址。這也表示防火牆變得更重要：位址都是公開可路由的。', 'The server replies. Every device has a globally unique address, so no NAT rewrites anything in between. It also makes the firewall more important: every address is publicly routable.', { v6: true, sip: S, dip: G })
      ];
    }
  });

  /* ------------------------------------------------------------------ ICMP */
  add({
    id: 'icmp', cat: 'core', layer: 'l3', name: 'ICMP', full: ['網際網路控制訊息協定：ping 與 traceroute', 'Internet Control Message Protocol: ping and traceroute'], port: 'IP protocol 1', rfc: 'RFC 792',
    intro: ['IP 本身不回報任何錯誤。ICMP 是它的搭檔，負責傳遞「網路層的訊息」：對方不存在、TTL 用完了、封包太大。最常用的兩個診斷工具 ping 和 traceroute 都建立在它上面。',
      'IP reports no errors by itself. ICMP is its companion, carrying network-layer messages: host unreachable, TTL expired, packet too big. The two most used diagnostic tools, ping and traceroute, are both built on it.'],
    nodes: [['a', 'laptop', ['你的電腦', 'Your laptop'], '192.168.1.10'], ['r1', 'router', ['路由器 R1', 'Router R1'], '192.168.1.1'], ['r2', 'router', ['路由器 R2', 'Router R2'], '198.51.100.1'], ['s', 'server', ['伺服器', 'Server'], '203.0.113.10']],
    links: [['a', 'r1'], ['r1', 'r2'], ['r2', 's']],
    build: function (h) {
      var A = h.N.a.ip, S = h.N.s.ip;
      function probe(to, ttl, zh, en) { return h.ipk('a', to, 17, 'UDP probe  TTL=' + ttl, [h.L.udp(A, S, 45000, 33433 + ttl), h.bin('Data', [['Payload', 'zero', 12]])], zh, en, { dip: S, ttl: ttl, id: 0x3000 + ttl, lost: to !== 's', proto: 'UDP' }); }
      function orig(ttl) { return h.bytes([h.L.ip4(A, S, 17, { ttl: 1, id: 0x3000 + ttl }), h.L.udp(A, S, 45000, 33433 + ttl), h.bin('Data', [['Payload', 'zero', 12]])]).slice(0, 28); }
      var unused = ['Unused', 'u32', 0];
      return [
        h.ipk('a', 's', 1, 'Echo Request  seq=1', echo(h, 8, 0x4a1c, 1), '先看 ping。它送出一個 ICMP Echo Request，裡面有識別碼、序號和一些填充資料。ICMP 直接放在 IP 封包裡，沒有埠號的概念。', 'Start with ping. It sends an ICMP Echo Request holding an identifier, a sequence number and some filler data. ICMP sits directly inside the IP packet and has no notion of ports.'),
        h.ipk('s', 'a', 1, 'Echo Reply  seq=1', echo(h, 0, 0x4a1c, 1), '伺服器把資料原封不動放進 Echo Reply 送回。ping 用序號配對，算出來回時間。看 IP 標頭的 TTL：伺服器送出時是 64，到你這裡剩 62，可見中間經過了 2 台路由器。', 'The server returns the data unchanged in an Echo Reply. ping pairs the two by sequence number and computes the round-trip time. Check the TTL in the IP header: it left the server as 64 and arrives as 62, revealing two routers in between.'),
        probe('r1', 1, '接著是 traceroute，它利用 TTL 耍了個聰明的把戲。先送一個 TTL 只有 1 的封包（這裡用 UDP，目的埠故意選一個沒人用的）。', 'Next, traceroute, which plays a clever trick with TTL. It first sends a packet whose TTL is just 1 (UDP here, to a port deliberately chosen to be unused).'),
        h.ipk('r1', 'a', 1, 'Time Exceeded  (from R1)', icmpErr(h, 11, 0, 'Time Exceeded (11)', unused, orig(1)), '第一台路由器 R1 把 TTL 減成 0，只能丟棄，並回報 ICMP Time Exceeded。這個回報的來源 IP 就是 R1 的位址。traceroute 於是知道了第一站是誰。', 'The first router, R1, decrements TTL to 0, must drop the packet and reports ICMP Time Exceeded. The source IP of that report is R1\'s address, so traceroute now knows the first hop.'),
        probe('r2', 2, 'TTL 改成 2 再送一次。這次 R1 放行（TTL 變 1），到 R2 才歸零。', 'Send again with TTL 2. This time R1 passes it on (TTL becomes 1) and it expires at R2.'),
        h.ipk('r2', 'a', 1, 'Time Exceeded  (from R2)', icmpErr(h, 11, 0, 'Time Exceeded (11)', unused, orig(2)), 'R2 回報，第二站現形。ICMP 錯誤訊息裡附帶了原始封包的 IP 標頭和前 8 個位元組（剛好含 UDP 的埠號），traceroute 靠它知道這是在回哪一個探測封包。', 'R2 reports, exposing the second hop. An ICMP error includes the original packet\'s IP header and first 8 bytes (just enough for the UDP ports), which is how traceroute knows which probe is being answered.'),
        probe('s', 3, 'TTL 設為 3，這次封包一路到了伺服器。', 'With TTL 3 the packet makes it all the way to the server.'),
        h.ipk('s', 'a', 1, 'Port Unreachable', icmpErr(h, 3, 3, 'Destination Unreachable (3)', unused, orig(3)), '伺服器上沒有程式在聽那個埠，於是回 ICMP Destination Unreachable（代碼 3：Port Unreachable）。traceroute 一看到這種訊息就知道：到終點了。', 'No program on the server listens on that port, so it returns ICMP Destination Unreachable (code 3: Port Unreachable). On seeing this, traceroute knows it has reached the end.'),
        h.note('a', ['別把 ICMP 全部擋掉', 'Do not block all ICMP'], '有些管理員為了「安全」把 ICMP 全部封鎖。結果是 ping 不通還算小事，真正的麻煩是路徑 MTU 探索失效（見 IPv4 課程），造成難以診斷的連線卡頓。正確做法是只限制速率，保留必要的類型。', 'Some administrators block all ICMP for "security." Losing ping is the small problem; the real trouble is that Path MTU Discovery breaks (see the IPv4 course), causing stalls that are hard to diagnose. The right approach is to rate-limit and keep the essential types.')
      ];
    }
  });

  /* ------------------------------------------------------------------ TCP */
  add({
    id: 'tcp', cat: 'core', layer: 'l4', name: 'TCP', full: ['傳輸控制協定：把不可靠的網路變可靠', 'Transmission Control Protocol'], port: 'IP protocol 6', rfc: 'RFC 9293',
    intro: ['IP 只會「盡力送」，封包可能遺失、重複、亂序。TCP 在上面蓋出一條可靠、有順序的位元組串流：靠序號知道順序，靠確認知道有沒有送到，靠重傳補回遺失的，靠視窗避免把對方塞爆。',
      'IP only makes a best effort: packets may be lost, duplicated or reordered. TCP builds a reliable, ordered byte stream on top: sequence numbers give order, acknowledgments confirm delivery, retransmission recovers losses and windows keep the sender from overwhelming the receiver.'],
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], ['r', 'router', ['路由器', 'Router'], '192.168.1.1'], ['s', 'server', ['伺服器', 'Server'], '203.0.113.10']], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 8080);
      function d(txt) { return h.bin('Data', [['Application Data', 'str', txt, txt.length + ' bytes']], 'Application data'); }
      var m1 = 'Hello, server! Here are 44 bytes of payload.', m2 = 'Hello, client! This reply is 38 bytes.', m3 = 'A second message of 34 bytes: lost';
      return [
        t.syn('第一步：用戶端送出 SYN（同步）。它挑了一個隨機的初始序號（ISN），並在 Options 裡提出幾項條件：我一次最多收 1460 位元組（MSS）、我支援選擇性確認（SACK）、視窗值請乘上 128（Window Scale）。SYN 不帶資料，但會佔用一個序號。', 'Step one: the client sends a SYN (synchronize). It picks a random initial sequence number (ISN) and proposes terms in the options: I can receive at most 1460 bytes at a time (MSS), I support selective acknowledgment (SACK), and multiply my window by 128 (Window Scale). A SYN carries no data yet consumes one sequence number.'),
        t.synack('第二步：伺服器回 SYN 加 ACK。ACK 號碼是用戶端的 ISN 加 1，表示「你的 SYN 我收到了，下一個我等的是這個號碼」。同時它也送出自己的 ISN。點開封包比較相對序號（relative）會比較好讀。', 'Step two: the server replies SYN plus ACK. The acknowledgment number is the client\'s ISN plus one: "I got your SYN and expect this number next." It also sends an ISN of its own. The relative sequence numbers in the packet are easier to read.'),
        t.ack('第三步：用戶端確認伺服器的 SYN。三向交握完成，雙方都確認了「我送的你收得到，你送的我也收得到」，而且各自知道對方的起始序號。', 'Step three: the client acknowledges the server\'s SYN. The three-way handshake is complete: each side has confirmed "you can hear me and I can hear you", and each knows the other\'s starting sequence number.'),
        t.c('PSH, ACK  ·  44 bytes', d(m1), '用戶端送出 44 位元組的資料，相對序號從 1 開始。PSH 旗標是請對方收到後立刻交給應用程式，不要等緩衝區滿。', 'The client sends 44 bytes of data, starting at relative sequence number 1. The PSH flag asks the receiver to hand the data to the application at once rather than wait for a full buffer.', { label: 'PSH, ACK  ·  44 bytes' }),
        t.sa('伺服器回一個不帶資料的 ACK，確認號是 45：「到 44 為止我都收到了，下一個請從 45 開始」。TCP 的確認是累積式的：確認的是「下一個期待的位元組」，而不是某一個封包。', 'The server answers with a data-less ACK whose number is 45: "I have everything up to 44; continue from 45." TCP acknowledgments are cumulative: they name the next byte expected, not a particular packet.', { label: 'ACK  ·  ack=45' }),
        t.s('PSH, ACK  ·  38 bytes', d(m2), '伺服器送出自己的 38 位元組。兩個方向的序號各自獨立計算。', 'The server sends 38 bytes of its own. Sequence numbers in the two directions are counted independently.'),
        t.ca('用戶端確認收到（確認號 39）。', 'The client acknowledges them (acknowledgment number 39).', { label: 'ACK  ·  ack=39' }),
        t.c('PSH, ACK  ·  34 bytes  (lost)', d(m3), '用戶端再送 34 位元組（序號 45 到 78）。這次不走運：封包在半路被丟了，可能是某台路由器的佇列滿了。網路不會通知任何人。', 'The client sends 34 more bytes (sequence 45 to 78). No luck this time: the packet is dropped on the way, perhaps by a router with a full queue. The network tells nobody.', { lost: true }),
        h.note('c', ['重傳計時器到期', 'Retransmission timeout'], '用戶端每送出資料就啟動計時器。等了一段時間（依過去的來回時間動態計算，稱為 RTO）還沒收到確認，就判定封包遺失。', 'The client starts a timer whenever it sends data. When no acknowledgment arrives within a period computed from past round-trip times (the RTO), it concludes the packet was lost.'),
        t.c('Retransmission  ·  34 bytes', d(m3), '用戶端重送同樣的 34 位元組。看序號：和遺失的那個封包一模一樣（相對 45）。接收端就是靠序號把資料放回正確的位置，也靠它丟掉重複收到的資料。', 'The client resends the same 34 bytes. Look at the sequence number: identical to the lost packet\'s (relative 45). The receiver uses sequence numbers to put data in the right place and to discard anything received twice.', { rewind: true }),
        t.sa('這次到了。伺服器確認到 79。對應用程式來說什麼事都沒發生過，只是稍微慢了一點。TCP 還會把掉包視為壅塞的訊號，暫時降低傳送速度。', 'It arrives this time and the server acknowledges up to 79. As far as the application knows nothing happened, just a short delay. TCP also treats loss as a sign of congestion and slows its sending rate for a while.', { label: 'ACK  ·  ack=79' }),
        t.sa('流量控制：每個 TCP 標頭都帶著 Window 欄位，告訴對方「我的接收緩衝區還有多少空間」。如果伺服器上的程式來不及讀，視窗會一路縮小到 0，意思是「先停，我滿了」。', 'Flow control: every TCP header carries a Window field telling the peer "this is how much room my receive buffer has left." If the program on the server reads too slowly the window shrinks all the way to 0, meaning "stop, I am full."', { win: 0, label: 'ACK  ·  Window = 0' }),
        t.sa('程式把資料讀走後，伺服器送出視窗更新，用戶端才能繼續送。這和壅塞控制是兩回事：流量控制保護的是接收端，壅塞控制保護的是網路。', 'Once the program has read the data, the server sends a window update and the client may continue. This is separate from congestion control: flow control protects the receiver, congestion control protects the network.', { win: 501, label: 'ACK  ·  Window update' }),
        t.fin('c', '結束連線要四個步驟，因為兩個方向是各自關閉的。用戶端先送 FIN：「我這邊沒有資料要送了」。FIN 和 SYN 一樣佔用一個序號。', 'Closing takes four steps because each direction closes separately. The client sends FIN first: "I have nothing more to send." Like SYN, a FIN consumes one sequence number.'),
        t.sa('伺服器先確認這個 FIN。此時連線處於「半關閉」：用戶端不再送，但伺服器還可以繼續送資料。', 'The server acknowledges the FIN. The connection is now half-closed: the client sends no more, but the server may still send data.', { label: 'ACK' }),
        t.fin('s', '伺服器也送完了，送出自己的 FIN。', 'The server has finished too and sends its own FIN.'),
        t.ca('用戶端回最後一個 ACK。它還會多等一小段時間（TIME_WAIT，約 1 到 4 分鐘）才真正釋放這條連線，以防這個 ACK 遺失、伺服器重送 FIN。', 'The client sends the final ACK. It then waits a little longer (TIME_WAIT, roughly one to four minutes) before truly releasing the connection, in case this ACK is lost and the server resends its FIN.', { label: 'ACK' })
      ];
    }
  });

  /* ------------------------------------------------------------------ UDP */
  add({
    id: 'udp', cat: 'core', layer: 'l4', name: 'UDP', full: ['使用者資料包協定：只有 8 個位元組的標頭', 'User Datagram Protocol'], port: 'IP protocol 17', rfc: 'RFC 768',
    intro: ['UDP 幾乎什麼都不做：在 IP 上加個埠號和檢查碼就送出去。沒有交握、不保證送達、不保證順序。聽起來很糟，但正因為簡單，它才是 DNS、網路電話、線上遊戲和 QUIC 的基礎。',
      'UDP does almost nothing: it adds port numbers and a checksum to IP and sends. No handshake, no delivery guarantee, no ordering. That sounds terrible, yet this simplicity is exactly why DNS, voice calls, online games and QUIC are built on it.'],
    nodes: [['c', 'chip', ['感測器', 'Sensor'], '192.168.1.40'], ['r', 'router', ['路由器', 'Router'], '192.168.1.1'], ['s', 'server', ['收集伺服器', 'Collector'], '203.0.113.10']], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var u = h.udp('c', 's', 50321, 9999), bad = h.udp('c', 's', 50321, 9998), C = h.N.c.ip, S = h.N.s.ip;
      function d(txt) { return h.bin('Data', [['Payload', 'str', txt]], 'Application data'); }
      var orig = h.bytes([h.L.ip4(C, S, 17, { ttl: 63, id: 0x1c50 }), h.L.udp(C, S, 50321, 9998), d('temp=21.7;seq=4')]).slice(0, 28);
      return [
        u.c('Datagram  seq=1', d('temp=21.5;seq=1'), '感測器直接送出第一筆資料，事前沒有任何交握。UDP 標頭只有四個欄位共 8 位元組：來源埠、目的埠、長度、檢查碼。TCP 的標頭至少 20 位元組。', 'The sensor simply sends its first reading with no handshake beforehand. The UDP header has four fields in 8 bytes: source port, destination port, length and checksum. TCP\'s header is at least 20 bytes.'),
        u.s('Reply  ok', d('ok;seq=1'), '伺服器的回覆也是獨立的一個資料包。UDP 沒有「連線」的概念，每個資料包各自獨立；「這是在回哪一筆」完全由應用程式自己處理（這裡是內容裡的 seq）。', 'The server\'s reply is an independent datagram too. UDP has no concept of a connection and each datagram stands alone; matching a reply to a request is entirely the application\'s job (here, the seq value in the payload).'),
        u.c('Datagram  seq=2  (lost)', d('temp=21.6;seq=2'), '第二筆在路上遺失了。UDP 不會發現，也不會重送。', 'The second reading is lost on the way. UDP neither notices nor resends.', { lost: true }),
        u.c('Datagram  seq=3', d('temp=21.6;seq=3'), '第三筆照常送達。伺服器從內容裡的 seq 發現少了 2，但 UDP 本身什麼都沒說。', 'The third arrives normally. The server can tell from the seq in the payload that number 2 is missing, but UDP itself said nothing.'),
        h.note('s', ['要不要補？應用程式決定', 'Recover or not? The application decides'], '對溫度感測器來說，少一筆無所謂，下一筆馬上就來。對語音通話來說，重送過期的聲音也沒有意義。如果真的需要可靠性，就在應用層自己做，QUIC 就是這樣：在 UDP 上重新實作了確認與重傳。', 'For a temperature sensor one missing reading does not matter; the next comes shortly. For a voice call, resending stale audio is pointless. Where reliability is truly needed, the application adds it, which is what QUIC does: it reimplements acknowledgment and retransmission on top of UDP.'),
        bad.c('Datagram to closed port 9998', d('temp=21.7;seq=4'), '如果送到一個沒有程式在聽的埠呢？', 'What if a datagram goes to a port where no program is listening?'),
        h.ipk('s', 'c', 1, 'ICMP Port Unreachable', icmpErr(h, 3, 3, 'Destination Unreachable (3)', ['Unused', 'u32', 0], orig), 'UDP 自己沒有「拒絕」的方式（TCP 會回 RST），所以由作業系統代為回一個 ICMP Port Unreachable。很多防火牆會把這個訊息擋掉，送出端就只能等到逾時。', 'UDP has no way to refuse (TCP would send RST), so the operating system answers on its behalf with ICMP Port Unreachable. Many firewalls drop this message, leaving the sender to wait for a timeout.'),
        h.note('c', ['沒有交握的代價', 'The price of no handshake'], 'UDP 不驗證來源位址，偽造很容易。攻擊者假冒受害者的 IP 向 DNS 或 NTP 伺服器發問，伺服器就會把比問題大很多倍的答案送給受害者，這就是「反射放大攻擊」。', 'UDP does not verify source addresses, so they are easy to forge. An attacker who sends questions to DNS or NTP servers with the victim\'s IP as the source makes those servers send answers many times larger to the victim: a reflection and amplification attack.')
      ];
    }
  });

  /* ------------------------------------------------------------------ DHCP */
  add({
    id: 'dhcp', cat: 'core', layer: 'app', name: 'DHCP', full: ['動態主機設定協定：自動取得 IP 位址', 'Dynamic Host Configuration Protocol'], port: 'UDP 67 · 68', rfc: 'RFC 2131',
    intro: ['手機一連上 Wi-Fi 就能上網，是因為 DHCP 在幾百毫秒內發給它四樣東西：IP 位址、子網路遮罩、預設閘道、DNS 伺服器。難題在於：一台還沒有 IP 位址的裝置，要怎麼用 IP 網路發問？',
      'A phone can use the internet the moment it joins Wi-Fi because DHCP hands it four things within a few hundred milliseconds: an IP address, a subnet mask, a default gateway and DNS servers. The puzzle is how a device with no IP address can ask a question over an IP network.'],
    nodes: [['c', 'phone', ['新裝置', 'New device'], '', undefined, undefined, { mac: '3c:22:fb:7a:10:c4', label: '0.0.0.0 → ?' }], ['w', 'switch', ['交換器', 'Switch'], ''], ['s', 'router', ['DHCP 伺服器', 'DHCP server'], '192.168.1.1']], links: [['c', 'w'], ['w', 's']],
    build: function (h) {
      var u = h.udp('c', 's', 68, 67), M = '3c:22:fb:7a:10:c4', IP = '192.168.1.100', XID = 0x3903f326;
      function opt(code, name, fields, disp) { return ['Option ' + code + ': ' + name, 'group', [['Code', 'u8', code], ['Value', 'lp8', fields]], disp]; }
      function msg(op, flags, ci, yi, opts, title) {
        return h.bin('DHCP', [['Message Type (op)', 'u8', op, op === 1 ? 'Boot Request (1)' : 'Boot Reply (2)'], ['Hardware Type', 'u8', 1, 'Ethernet'], ['Hardware Address Length', 'u8', 6], ['Hops', 'u8', 0],
          ['Transaction ID', 'x32', XID, null, ['四個訊息都帶同一個隨機值，裝置靠它認出哪些回覆是給自己的。', 'All four messages carry the same random value; the device uses it to recognise replies meant for itself.']],
          ['Seconds Elapsed', 'u16', 0], ['Flags', 'bits16', flags, [['Broadcast', 1], ['Reserved', 15, '0']]],
          ['Client IP (ciaddr)', 'ip', ci], ['Your IP (yiaddr)', 'ip', yi], ['Next Server IP (siaddr)', 'ip', '0.0.0.0'], ['Relay Agent IP (giaddr)', 'ip', '0.0.0.0'],
          ['Client MAC (chaddr)', 'mac', M], ['Hardware Address Padding', 'zero', 10], ['Server Host Name', 'cutz', [64, 4]], ['Boot File Name', 'cutz', [128, 4]],
          ['Magic Cookie', 'x32', 0x63825363, 'DHCP (0x63825363)']].concat(opts, [['Option 255: End', 'u8', 255]]), 'Dynamic Host Configuration Protocol: ' + title);
      }
      function type(n, name) { return opt(53, 'DHCP Message Type', [['Type', 'u8', n, name]], name); }
      var sid = opt(54, 'Server Identifier', [['Address', 'ip', '192.168.1.1']], '192.168.1.1');
      var lease = [opt(51, 'IP Address Lease Time', [['Seconds', 'u32', 86400]], '86400 s (1 day)'), opt(1, 'Subnet Mask', [['Mask', 'ip', '255.255.255.0']], '255.255.255.0'), opt(3, 'Router', [['Address', 'ip', '192.168.1.1']], '192.168.1.1'), opt(6, 'Domain Name Server', [['Address', 'ip', '192.168.1.1'], ['Address', 'ip', '1.1.1.1']], '192.168.1.1, 1.1.1.1')];
      var B = { sip: '0.0.0.0', dip: '255.255.255.255', dmac: BC, bc: true }, T = { dip: IP };
      return [
        u.c('DHCP Discover', msg(1, 0, '0.0.0.0', '0.0.0.0', [type(1, 'Discover'), opt(61, 'Client Identifier', [['Hardware Type', 'u8', 1], ['MAC', 'mac', M]]), opt(12, 'Host Name', [['Name', 'str', 'pixel-9']], 'pixel-9'), opt(55, 'Parameter Request List', [['Subnet Mask', 'u8', 1], ['Router', 'u8', 3], ['Domain Name Server', 'u8', 6], ['Domain Name', 'u8', 15]], '1, 3, 6, 15')], 'Discover'),
          '裝置還沒有位址，也不知道 DHCP 伺服器在哪，所以來源 IP 填 0.0.0.0，目的 IP 填 255.255.255.255，乙太網路也用廣播。內容是：「有 DHCP 伺服器嗎？我的 MAC 是這個。」選項 55 列出它想要的設定項目。',
          'The device has no address and no idea where the DHCP server is, so the source IP is 0.0.0.0, the destination 255.255.255.255, and the Ethernet frame is a broadcast. The message: "is there a DHCP server? This is my MAC." Option 55 lists the settings it would like.', B),
        u.s('DHCP Offer  192.168.1.100', msg(2, 0, '0.0.0.0', IP, [type(2, 'Offer'), sid].concat(lease), 'Offer'), '伺服器從位址池挑一個沒人用的位址，放在 yiaddr（Your IP）欄位提議給裝置，並附上租期（1 天）、遮罩、閘道、DNS。網段裡如果有多台 DHCP 伺服器，裝置可能收到好幾個 Offer。',
          'The server picks an unused address from its pool and proposes it in the yiaddr (Your IP) field, together with the lease time (one day), mask, gateway and DNS. With several DHCP servers on the network, the device may receive several offers.', T),
        u.c('DHCP Request  192.168.1.100', msg(1, 0, '0.0.0.0', '0.0.0.0', [type(3, 'Request'), opt(50, 'Requested IP Address', [['Address', 'ip', IP]], IP), sid, opt(12, 'Host Name', [['Name', 'str', 'pixel-9']], 'pixel-9')], 'Request'),
          '裝置選定一個 Offer，正式提出請求。為什麼還是用廣播？因為要順便讓其他 DHCP 伺服器知道「我選了別人」（看選項 54），它們才能把先前預留的位址收回。',
          'The device chooses one offer and formally requests it. Why broadcast again? So that the other DHCP servers learn "I picked someone else" (see option 54) and can release the addresses they had set aside.', B),
        u.s('DHCP ACK', msg(2, 0, '0.0.0.0', IP, [type(5, 'ACK'), sid].concat(lease, [opt(58, 'Renewal Time (T1)', [['Seconds', 'u32', 43200]], '43200 s'), opt(59, 'Rebinding Time (T2)', [['Seconds', 'u32', 75600]], '75600 s')]), 'ACK'),
          '伺服器確認並記錄這筆租約。四個步驟的英文字首合起來是 DORA：Discover、Offer、Request、ACK。', 'The server confirms and records the lease. The four steps spell DORA: Discover, Offer, Request, ACK.', T),
        h.note('c', ['套用設定', 'Apply the settings'], '裝置把位址設到介面上，通常還會先送一個 ARP 探測，確認真的沒有別人在用這個位址。到這裡才算「連上網路」。', 'The device assigns the address to its interface, usually after an ARP probe to make sure nobody else is really using it. Only now is it "on the network."'),
        u.c('DHCP Request  (renew)', msg(1, 0, IP, '0.0.0.0', [type(3, 'Request'), opt(12, 'Host Name', [['Name', 'str', 'pixel-9']], 'pixel-9')], 'Request (renewal)'),
          '位址是租的，不是送的。租期過了一半（T1，12 小時後），裝置會直接單播給原本的伺服器要求續租。這時它已經有位址了，所以 ciaddr 填自己的 IP，也不必再廣播。', 'The address is leased, not given. Halfway through the lease (T1, after 12 hours) the device asks the same server, by unicast, to renew. It has an address by now, so ciaddr holds its own IP and no broadcast is needed.', { sip: IP }),
        u.s('DHCP ACK  (renewed)', msg(2, 0, IP, IP, [type(5, 'ACK'), sid].concat(lease), 'ACK (renewal)'), '伺服器同意，租期重新計算。如果裝置離開網路不再續租，位址到期後就回到位址池給別人用。', 'The server agrees and the lease clock restarts. If the device leaves and never renews, the address returns to the pool when the lease expires.', T)
      ];
    }
  });

  /* ------------------------------------------------------------------ IGMP */
  add({
    id: 'igmp', cat: 'core', layer: 'l3', name: 'IGMP', full: ['網際網路群組管理協定：群播的訂閱機制', 'Internet Group Management Protocol (multicast)'], port: 'IP protocol 2', rfc: 'RFC 2236 · 3376',
    intro: ['MOD 電視直播同時有幾十萬人看同一個頻道。若一人送一份，網路撐不住；若廣播給所有人，沒在看的人也被淹沒。群播（multicast）的做法是：來源只送一份到一個「群組位址」，網路只複製給有訂閱的人。IGMP 就是主機用來說「我要訂閱」的協定。',
      'Hundreds of thousands of households watch the same live IPTV channel at once. One copy per viewer would crush the network; broadcasting to everyone would flood those not watching. Multicast sends one copy to a group address and lets the network replicate it only toward subscribers. IGMP is how a host says "I want to subscribe."'],
    vantage: 'h',
    nodes: [['src', 'server', ['影音來源', 'Video source'], '10.0.5.9'], ['r', 'router', ['群播路由器', 'Multicast router'], '192.168.1.1'], ['w', 'switch', ['交換器', 'Switch'], ''], ['h', 'chip', ['機上盒', 'Set-top box'], '192.168.1.50']],
    links: [['src', 'r'], ['r', 'w'], ['w', 'h']],
    build: function (h) {
      var G = '239.1.1.1', GM = '01:00:5e:01:01:01', RA = { ipopt: '94040000', ipoptName: 'Router Alert', ttl: 1, bc: true };
      function igmp(type, name, max, group) { return h.bin('IGMP', [['Type', 'x8', type, name + ' (' + '0x' + type.toString(16) + ')'], ['Max Response Time', 'u8', max, (max / 10) + ' s'], ['Checksum', 'ck16'], ['Group Address', 'ip', group]], { title: 'Internet Group Management Protocol v2', cls: 'l3' }); }
      function X(dip, dmac) { return Object.assign({ dip: dip, dmac: dmac }, RA); }
      var st = h.udp('src', 'h', 5004, 5004, { dip: G, dmac: GM, bc: true, ttl: 15 });
      return [
        h.ipk('h', 'r', 2, 'Membership Report  239.1.1.1', igmp(0x16, 'Membership Report', 0, G), '你在機上盒選了一個頻道。它送出 IGMP Membership Report：「我要加入群組 239.1.1.1」。封包的目的 IP 就是群組位址本身，TTL 是 1，因為這個訊息只給本地網段的路由器聽。', 'You pick a channel on the set-top box. It sends an IGMP Membership Report: "I want to join group 239.1.1.1." The destination IP is the group address itself and the TTL is 1, since the message is meant only for the router on the local network.', X(G, GM)),
        h.note('r', ['記錄並向上游加入', 'Record it and join upstream'], '路由器記下：「這個介面後面有人要 239.1.1.1」。如果它自己還沒在收這個群組，就用群播路由協定（通常是 PIM）一路往來源方向申請，形成一棵配送樹。', 'The router notes "someone behind this interface wants 239.1.1.1." If it is not yet receiving that group itself, it uses a multicast routing protocol (usually PIM) to request it hop by hop toward the source, forming a distribution tree.'),
        st.c('Multicast video → 239.1.1.1', h.bin('MPEG-TS', [['Transport Stream Packets', 'cut', [1316, 32], '7 × 188-byte MPEG-TS packets (1316 bytes), first 32 shown']], 'MPEG transport stream'), '影像開始流進來。看目的位址：IP 是 239.1.1.1，MAC 是 01:00:5e:01:01:01。群播 MAC 是把 IP 的後 23 位元直接填進 01:00:5e 開頭的位址，不需要 ARP。來源只送了一份，不管有一個人還是十萬人在看。', 'Video begins to arrive. Look at the destinations: the IP is 239.1.1.1 and the MAC is 01:00:5e:01:01:01. A multicast MAC is formed by copying the low 23 bits of the IP into an address starting 01:00:5e, so no ARP is needed. The source sent a single copy, whether one person or a hundred thousand are watching.'),
        h.ipk('r', 'h', 2, 'General Query', igmp(0x11, 'Membership Query', 100, '0.0.0.0'), '路由器不能永遠送下去，萬一機上盒被拔掉電源呢？所以它每隔約兩分鐘對所有主機（224.0.0.1）問一次：「還有人要收任何群組嗎？」', 'The router cannot keep sending forever; what if the set-top box was unplugged? So about every two minutes it asks all hosts (224.0.0.1): "does anyone still want any group?"', X('224.0.0.1', '01:00:5e:00:00:01')),
        h.ipk('h', 'r', 2, 'Membership Report  239.1.1.1', igmp(0x16, 'Membership Report', 0, G), '機上盒隨機等個幾秒後回報自己還在看。之所以要隨機延遲，是因為同一個群組只需要一個人回答就夠了，其他成員聽到有人答了就不必再答。', 'After a random delay of a few seconds the set-top box reports it is still watching. The delay is random because one answer per group suffices: other members who hear a report need not send their own.', X(G, GM)),
        h.ipk('h', 'r', 2, 'Leave Group  239.1.1.1', igmp(0x17, 'Leave Group', 0, G), '你轉台了。機上盒對所有路由器（224.0.0.2）送出 Leave Group，然後對新頻道的群組送 Report。轉台要等多久，主要就看這兩個動作多快完成。', 'You change channel. The box sends Leave Group to all routers (224.0.0.2), followed by a Report for the new channel\'s group. How long a channel change takes depends largely on how fast these two actions complete.', X('224.0.0.2', '01:00:5e:00:00:02')),
        h.ipk('r', 'h', 2, 'Group-Specific Query  239.1.1.1', igmp(0x11, 'Membership Query', 10, G), '路由器不能馬上停止，因為同一個網段可能還有別人在看。它針對這個群組再問一次，而且只等 1 秒。', 'The router cannot stop right away, since someone else on the same network may still be watching. It asks once more about this specific group and waits just one second.', X(G, GM)),
        h.note('r', ['沒人回應，停止轉送', 'No answer: stop forwarding'], '沒有人回答，路由器停止把這個群組送往這個介面。另外，交換器通常會開啟 IGMP Snooping：偷看這些 IGMP 訊息，只把群播流量送到有訂閱的埠，否則群播在區網裡就和廣播沒兩樣。', 'Nobody answers, so the router stops forwarding the group to this interface. Switches, meanwhile, usually enable IGMP snooping: they eavesdrop on these messages and deliver multicast only to subscribed ports, otherwise multicast on a LAN would behave just like broadcast.')
      ];
    }
  });

  /* ------------------------------------------------------------------ NTP */
  add({
    id: 'ntp', cat: 'core', layer: 'app', name: 'NTP', full: ['網路時間協定：隔著延遲對時', 'Network Time Protocol'], port: 'UDP 123', rfc: 'RFC 5905',
    intro: ['憑證有效期、交易紀錄、日誌比對，都要求電腦的時鐘夠準。但問伺服器「現在幾點」時，答案在路上花的時間是未知的。NTP 用四個時間戳，巧妙地同時算出時鐘誤差與網路延遲。',
      'Certificate validity, transaction records and log correlation all need accurate clocks. Yet when you ask a server the time, the answer spends an unknown while in transit. NTP uses four timestamps to work out both the clock error and the network delay at once.'],
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], ['i', 'cloud', ['網際網路', 'Internet'], ''], ['s', 'server', ['NTP 伺服器', 'NTP server'], '203.0.113.123']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var u = h.udp('c', 's', 49217, 123), base = Date.UTC(2026, 10, 15, 17, 24, 0) / 1000 + 2208988800;
      function ts(name, ms, label) { return ms == null ? [name, 'group', [['Seconds', 'u32', 0], ['Fraction', 'x32', 0]], '0 (not set)'] : [name, 'group', [['Seconds', 'u32', base + Math.floor(ms / 1000), (base + Math.floor(ms / 1000)) + ' s since 1900-01-01'], ['Fraction', 'x32', Math.round((ms % 1000) / 1000 * 4294967296)]], label]; }
      function pkt(first, mode, stratum, sname, ref, t0, t1, t2, t3) {
        return h.bin('NTP', [['Leap Indicator / Version / Mode', 'bits8', first, [['Leap Indicator', 2, 'no warning (0)'], ['Version', 3, '4'], ['Mode', 3, mode]]], ['Stratum', 'u8', stratum, sname], ['Poll Interval', 'u8', 6, '2^6 = 64 s'], ['Precision', 'x8', 0xe9, '2^-23 s'],
          ['Root Delay', 'x32', stratum ? 0x00000a3d : 0], ['Root Dispersion', 'x32', stratum ? 0x000004c1 : 0], ref, t0, t1, t2, t3], 'Network Time Protocol version 4');
      }
      return [
        u.c('NTP request  (T1)', pkt(0x23, 'Client (3)', 0, 'unspecified (0)', ['Reference ID', 'x32', 0], ts('Reference Timestamp'), ts('Origin Timestamp'), ts('Receive Timestamp'), ts('Transmit Timestamp (T1)', 0, '17:24:00.000 by the client clock')),
          '用戶端送出請求，在 Transmit Timestamp 填入自己時鐘的現在時間，稱為 T1。NTP 時間戳是 64 位元：前 32 位元是從 1900 年起算的秒數，後 32 位元是秒的小數部分，解析度約 0.2 奈秒。', 'The client sends a request with its own clock\'s current time in the Transmit Timestamp: call it T1. An NTP timestamp is 64 bits: 32 bits of seconds since 1900 and 32 bits of fraction, a resolution of about 0.2 nanoseconds.'),
        h.note('s', ['記下收到的時間 T2', 'Note the arrival time T2'], '封包抵達的瞬間，伺服器用自己的時鐘記下 T2 = 17:24:00.130。這 130 毫秒裡混著兩樣東西：網路延遲，加上兩邊時鐘的差距。光看這個數字分不出來。', 'The instant the packet arrives, the server records T2 = 17:24:00.130 by its own clock. Those 130 ms mix two things: network delay plus the difference between the two clocks. From this number alone they cannot be separated.'),
        u.s('NTP response  (T1, T2, T3)', pkt(0x24, 'Server (4)', 2, 'secondary reference (2)', ['Reference ID', 'ip', '192.0.2.123', '192.0.2.123 (its upstream stratum-1 server)'], ts('Reference Timestamp', -512000, 'last synchronised 512 s ago'), ts('Origin Timestamp (T1)', 0, '17:24:00.000, copied from the request'), ts('Receive Timestamp (T2)', 130, '17:24:00.130 by the server clock'), ts('Transmit Timestamp (T3)', 131, '17:24:00.131 by the server clock')),
          '伺服器回覆三個時間戳：把 T1 原樣抄回（Origin）、收到請求的時間 T2（Receive）、送出回覆的時間 T3（Transmit）。Stratum 2 表示它和原子鐘之間隔了一層：Stratum 1 的伺服器直接接著 GPS 或原子鐘。', 'The server returns three timestamps: T1 copied back (Origin), the time the request arrived, T2 (Receive), and the time the reply left, T3 (Transmit). Stratum 2 means one level separates it from an atomic clock: stratum 1 servers are wired directly to GPS or atomic clocks.'),
        h.note('c', ['四個時間戳，兩個答案', 'Four timestamps, two answers'], '用戶端在 T4 = 17:24:00.061（自己的時鐘）收到回覆。來回延遲 = (T4 − T1) − (T3 − T2) = 61 − 1 = 60 毫秒。時鐘誤差 = ((T2 − T1) + (T3 − T4)) ÷ 2 = (130 + 70) ÷ 2 = 100 毫秒。結論：我的時鐘慢了 100 毫秒，單程延遲約 30 毫秒。唯一的假設是去程和回程一樣久。', 'The reply arrives at T4 = 17:24:00.061 by the client\'s clock. Round-trip delay = (T4 − T1) − (T3 − T2) = 61 − 1 = 60 ms. Clock offset = ((T2 − T1) + (T3 − T4)) ÷ 2 = (130 + 70) ÷ 2 = 100 ms. Conclusion: my clock is 100 ms slow and the one-way delay is about 30 ms. The only assumption is that the outbound and return trips take equally long.'),
        h.note('c', ['慢慢調，不要跳', 'Slew, do not jump'], '用戶端不會直接把時鐘撥快 100 毫秒，而是稍微加快時鐘的速度，慢慢追上。時間突然跳動（尤其是往回跳）會讓很多程式出錯。之後每 64 秒到 17 分鐘再問一次，持續修正石英振盪器的漂移。', 'The client does not jump its clock forward by 100 ms. It runs the clock slightly fast until it catches up, because sudden jumps (especially backwards) break many programs. It then asks again every 64 seconds to 17 minutes, continually correcting the drift of its quartz oscillator.')
      ];
    }
  });

  /* ------------------------------------------------------------------ BGP */
  add({
    id: 'bgp', cat: 'core', layer: 'app', name: 'BGP', full: ['邊界閘道協定：把網際網路黏在一起', 'Border Gateway Protocol'], port: 'TCP 179', rfc: 'RFC 4271',
    intro: ['網際網路是七萬多個各自獨立的網路（自治系統，AS）互相連接而成的。BGP 是它們之間交換「我能到哪些位址」的協定。沒有中央機構，每個網路只是把自己知道的路徑告訴鄰居。',
      'The internet is more than seventy thousand independent networks (autonomous systems, or ASes) connected to one another. BGP is how they tell each other which addresses they can reach. There is no central authority: each network simply tells its neighbours the paths it knows.'],
    nodes: [['a', 'router', ['AS 65001 路由器', 'Router, AS 65001'], '10.0.0.1'], ['b', 'router', ['AS 65002 路由器', 'Router, AS 65002'], '10.0.0.2']], links: [['a', 'b']],
    build: function (h) {
      var t = h.tcp('a', 'b', 49152, 179, { ttl: 1 });
      function bgp(type, name, body) { return h.bin('BGP', [['Marker', 'hex', 'ff'.repeat(16), '16 bytes of 0xFF'], ['Length', 'u16', 19 + h.size(body)], ['Type', 'u8', type, name + ' (' + type + ')']].concat(body), 'Border Gateway Protocol: ' + name); }
      function open(as, id) {
        return bgp(1, 'OPEN', [['Version', 'u8', 4], ['My Autonomous System', 'u16', as], ['Hold Time', 'u16', 180, '180 s'], ['BGP Identifier', 'ip', id], ['Optional Parameters', 'lp8', [['Capabilities', 'group', [['Parameter Type', 'u8', 2, 'Capability (2)'], ['Parameter Value', 'lp8', [
          ['Multiprotocol Extensions', 'group', [['Code', 'u8', 1], ['Value', 'lp8', [['Address Family', 'u16', 1, 'IPv4'], ['Reserved', 'u8', 0], ['Subsequent Address Family', 'u8', 1, 'Unicast']]]], 'IPv4 unicast'],
          ['Route Refresh', 'group', [['Code', 'u8', 2], ['Value', 'lp8', []]]]]]]]]]]);
      }
      function attr(name, code, val, disp) { return [name, 'group', [['Flags', 'x8', 0x40, 'well-known, transitive'], ['Type Code', 'u8', code], ['Value', 'lp8', val]], disp]; }
      function update(as, hop, pfx, pname) {
        return bgp(2, 'UPDATE', [['Withdrawn Routes', 'lp16', []], ['Path Attributes', 'lp16', [attr('ORIGIN', 1, [['Origin', 'u8', 0, 'IGP (0)']], 'IGP'), attr('AS_PATH', 2, [['Segment Type', 'u8', 2, 'AS_SEQUENCE (2)'], ['Segment Length', 'u8', 1], ['AS Number', 'u16', as]], String(as)), attr('NEXT_HOP', 3, [['Next Hop', 'ip', hop]], hop)]],
          ['Network Layer Reachability Information', 'group', [['Prefix Length', 'u8', 24], ['Prefix', 'hex', pfx, pname]], pname + '/24']]);
      }
      var ka = function () { return bgp(4, 'KEEPALIVE', []); };
      return [
        t.open(),
        t.c('OPEN  (AS 65001)', open(65001, '10.0.0.1'), 'BGP 跑在 TCP 上，可靠傳輸交給 TCP 處理。連線建立後雙方先自我介紹：我的 AS 號碼、我的識別碼、多久沒消息就視為斷線（Hold Time 180 秒）、我支援哪些擴充能力。兩台路由器之間的 BGP 連線是管理員手動設定的，不會自動發現。順帶一提，看 IP 標頭的 TTL 是 1：直連的 BGP 鄰居預設不允許經過其他路由器。', 'BGP runs over TCP and leaves reliable delivery to it. Once connected, each side introduces itself: my AS number, my identifier, how long silence may last before the session is considered dead (hold time 180 s) and which capabilities I support. BGP sessions are configured by hand, never discovered. Incidentally, the TTL in the IP header is 1: directly connected BGP neighbours are by default not allowed to be more than one hop apart.'),
        t.s('OPEN  (AS 65002)', open(65002, '10.0.0.2'), '對方也送出 OPEN。兩邊的 AS 號碼不同，所以這是一條外部 BGP（eBGP）連線，也就是兩個獨立網路之間的對接。', 'The peer sends its own OPEN. The AS numbers differ, so this is an external BGP (eBGP) session, a link between two independent networks.'),
        t.c('KEEPALIVE', ka(), '雙方用 KEEPALIVE 確認接受對方的 OPEN。整個訊息只有 19 位元組的標頭。', 'Each side confirms the other\'s OPEN with a KEEPALIVE. The entire message is just the 19-byte header.'),
        t.s('KEEPALIVE', ka(), '連線進入 Established 狀態，可以開始交換路由了。', 'The session reaches the Established state and routes can now be exchanged.'),
        t.c('UPDATE  203.0.113.0/24', update(65001, '10.0.0.1', 'cb0071', '203.0.113.0'), 'AS 65001 宣告：「203.0.113.0/24 這段位址在我這裡」。重點是路徑屬性：AS_PATH 記錄這條路由經過了哪些 AS（目前只有 65001 自己），NEXT_HOP 是封包該送往的下一站。', 'AS 65001 announces "the block 203.0.113.0/24 is here." The path attributes are what matter: AS_PATH records the ASes the route has passed through (so far just 65001 itself) and NEXT_HOP is where packets should be sent.'),
        t.s('UPDATE  198.51.100.0/24', update(65002, '10.0.0.2', 'c63364', '198.51.100.0'), 'AS 65002 也宣告自己的位址段。BGP 不像其他路由協定那樣定期重送整張表：每條路由只講一次，之後只在有變動時才更新。全球路由表目前有一百萬筆以上的 IPv4 路由。', 'AS 65002 announces its own block. Unlike other routing protocols, BGP does not resend its table periodically: each route is announced once and updated only when something changes. The global table now holds more than a million IPv4 routes.'),
        h.note('b', ['選路並轉告鄰居', 'Choose a path and tell the neighbours'], 'AS 65002 把這條路由再告訴它的其他鄰居，並在 AS_PATH 前面加上自己，變成「65002 65001」。任何 AS 如果在收到的路徑裡看到自己的號碼，就知道這是迴圈而丟棄。同一個目的地有多條路徑時，通常選 AS_PATH 最短的，但各家的商業政策優先。', 'AS 65002 passes the route on to its other neighbours, prepending itself so the AS_PATH becomes "65002 65001". Any AS that sees its own number in a received path knows it is a loop and discards it. With several paths to one destination the shortest AS_PATH usually wins, though each network\'s business policy comes first.'),
        t.c('KEEPALIVE', ka(), '沒有變動的時候，雙方每 60 秒互送一次 KEEPALIVE 證明自己還活著。', 'While nothing changes, each side sends a KEEPALIVE every 60 seconds to prove it is alive.'),
        t.c('UPDATE  (withdraw 203.0.113.0/24)', bgp(2, 'UPDATE', [['Withdrawn Routes', 'lp16', [['Prefix Length', 'u8', 24], ['Prefix', 'hex', 'cb0071', '203.0.113.0']], '203.0.113.0/24'], ['Path Attributes', 'lp16', []]]), '如果 AS 65001 內部的線路斷了，它會送出撤回訊息。這個消息會像漣漪一樣擴散到全世界的路由器，通常幾十秒到幾分鐘內收斂。', 'If a link inside AS 65001 fails, it sends a withdrawal. The news ripples out to routers around the world and typically converges within tens of seconds to a few minutes.'),
        h.note('b', ['BGP 靠的是信任', 'BGP runs on trust'], 'BGP 原本的設計完全相信鄰居說的話。如果某個網路宣告了不屬於它的位址段（不論是設定錯誤還是惡意），流量就會被吸過去，這叫路由劫持，歷史上曾讓大型網站在全球斷線。現在用 RPKI 對「誰有權宣告哪段位址」做數位簽章來防範。', 'BGP was designed to believe whatever a neighbour says. If a network announces a block it does not own, whether by mistake or malice, traffic is drawn toward it: a route hijack, which has taken major sites offline worldwide. RPKI now counters this by digitally signing who may announce which block.'),
        t.s('NOTIFICATION  (Cease)', bgp(3, 'NOTIFICATION', [['Error Code', 'u8', 6, 'Cease (6)'], ['Error Subcode', 'u8', 2, 'Administrative Shutdown (2)']]), '要中斷連線（或發生錯誤）時送出 NOTIFICATION 並關閉 TCP。對方會立刻把從這個鄰居學到的所有路由全部撤掉。', 'To end the session (or on an error) a NOTIFICATION is sent and TCP is closed. The peer immediately withdraws every route it had learned from this neighbour.')
      ];
    }
  });

  /* ------------------------------------------------------------------ PPPoE */
  add({
    id: 'pppoe', cat: 'core', layer: 'l2', name: 'PPPoE', full: ['乙太網路上的點對點協定：寬頻撥接', 'PPP over Ethernet (broadband dial-up)'], port: 'EtherType 0x8863 · 0x8864', rfc: 'RFC 2516 · 1661',
    intro: ['在家用路由器裡輸入電信業者給的帳號密碼來「撥接」上網，用的就是 PPPoE。它把撥接時代的 PPP（負責驗證帳號、分配 IP）搬到乙太網路上，讓業者能一戶一戶地認證與計費。',
      'Entering the account name and password from your ISP into a home router to "dial up" is PPPoE. It carries PPP, the dial-up-era protocol that authenticates accounts and assigns IP addresses, over Ethernet, so the ISP can authenticate and bill each household.'],
    nodes: [['c', 'router', ['家用路由器', 'Home router'], '', undefined, undefined, { label: '→ 100.64.23.7' }], ['s', 'server', ['電信機房', 'ISP access server'], '', undefined, undefined, { label: 'BRAS' }]], links: [['c', 's']],
    build: function (h) {
      var SID = 0x1a2b, D = 0x8863, SS = 0x8864, hu = h.rnd(4), ck = h.rnd(16);
      function tag(type, name, v, disp) { return [name, 'group', [['Tag Type', 'x16', type], ['Tag Value', 'lp16', v]], disp]; }
      var svc = tag(0x0101, 'Service-Name', [], '(any)'), uniq = tag(0x0103, 'Host-Uniq', [['Value', 'bytes', hu]]), acn = tag(0x0102, 'AC-Name', [['Name', 'str', 'BRAS-TPE-01']], 'BRAS-TPE-01'), cookie = tag(0x0104, 'AC-Cookie', [['Value', 'bytes', ck]]);
      function disc(code, name, sid, tags) { return h.bin('PPPoE', [['Version / Type', 'x8', 0x11, 'version 1, type 1'], ['Code', 'x8', code, name], ['Session ID', 'x16', sid], ['Payload', 'lp16', tags]], { title: 'PPPoE Discovery: ' + name, cls: 'l2' }); }
      function sess(proto, pname) { return function (payload) { return h.bin('PPPoE', [['Version / Type', 'x8', 0x11, 'version 1, type 1'], ['Code', 'x8', 0, 'Session Data'], ['Session ID', 'x16', SID], ['Payload Length', 'u16', payload.length + 2], ['PPP Protocol', 'x16', proto, pname]], { title: 'PPPoE Session + PPP', cls: 'l2' }); }; }
      function ctl(tagName, title, code, cname, id, body) { return h.bin(tagName, [['Code', 'u8', code, cname], ['Identifier', 'u8', id], ['Length', 'u16', 4 + h.size(body)]].concat(body), { title: title + ': ' + cname, cls: 'l2' }); }
      function o(type, name, v, disp) { return [name, 'group', [['Type', 'u8', type], ['Length', 'u8', 2 + h.size(v)]].concat(v), disp]; }
      function S(dir, proto, pname, label, L, zh, en, x) { return h.l2(dir ? 'c' : 's', dir ? 's' : 'c', SS, label, [sess(proto, pname), L], zh, en, x); }
      var mru = o(1, 'Maximum Receive Unit', [['MRU', 'u16', 1492]], '1492'), ipo = function (a) { return o(3, 'IP Address', [['Address', 'ip', a]], a); }, dns = function (a) { return o(129, 'Primary DNS', [['Address', 'ip', a]], a); };
      var LCP = 'PPP Link Control Protocol', IPCP = 'PPP IP Control Protocol', CHAP = 'PPP Challenge Handshake Authentication';
      return [
        h.l2('c', 's', D, 'PADI', disc(0x09, 'PADI (Active Discovery Initiation)', 0, [svc, uniq]), '路由器開機後先廣播 PADI：「有沒有 PPPoE 伺服器？」乙太網路是多點共用的環境，而 PPP 需要一對一的連線，所以第一階段要先找到對方並約好一個工作階段編號。', 'After booting, the router broadcasts a PADI: "is there a PPPoE server out there?" Ethernet is a shared multi-access medium while PPP expects a one-to-one link, so the first phase is finding the peer and agreeing on a session number.', { dmac: BC, bc: true }),
        h.l2('s', 'c', D, 'PADO', disc(0x07, 'PADO (Active Discovery Offer)', 0, [acn, svc, uniq, cookie]), '機房設備回覆 PADO，報上自己的名稱（AC-Name）。裡面的 AC-Cookie 是防止有人灌爆伺服器用的：用戶端必須原樣帶回，證明它真的收得到回覆。', 'The access server answers with a PADO giving its name (AC-Name). The AC-Cookie guards the server against floods: the client must return it unchanged, proving it can really receive replies.'),
        h.l2('c', 's', D, 'PADR', disc(0x19, 'PADR (Active Discovery Request)', 0, [svc, uniq, cookie]), '路由器選定這台伺服器，用單播送出 PADR 正式請求。', 'The router selects this server and formally requests a session with a unicast PADR.'),
        h.l2('s', 'c', D, 'PADS  (session 0x1a2b)', disc(0x65, 'PADS (Active Discovery Session-confirmation)', SID, [svc, uniq]), '伺服器發給 Session ID 0x1a2b。探索階段結束。之後的訊框改用 EtherType 0x8864，並帶著這個編號，等於在乙太網路上拉出一條專屬的虛擬線路。', 'The server issues Session ID 0x1a2b and the discovery phase ends. Later frames use EtherType 0x8864 and carry this number, in effect a private virtual wire across the Ethernet.'),
        S(1, 0xc021, 'LCP', 'LCP Configure-Request', ctl('LCP', LCP, 1, 'Configure-Request (1)', 1, [mru, o(5, 'Magic Number', [['Value', 'rand', 4]])]), '現在開始 PPP 本身的三個階段。第一階段是 LCP：協商鏈路參數。路由器提出 MRU 1492，因為乙太網路最大 1500，扣掉 PPPoE 的 6 位元組和 PPP 的 2 位元組就剩 1492。這就是 PPPoE 上網 MTU 比較小的由來。', 'PPP itself now runs through three phases. First is LCP, negotiating link parameters. The router proposes an MRU of 1492: Ethernet\'s maximum of 1500 less 6 bytes of PPPoE and 2 of PPP. This is why PPPoE connections have a smaller MTU.'),
        S(0, 0xc021, 'LCP', 'LCP Configure-Ack', ctl('LCP', LCP, 2, 'Configure-Ack (2)', 1, [mru, o(5, 'Magic Number', [['Value', 'rand', 4]])]), '伺服器全部接受，回 Configure-Ack。', 'The server accepts everything with a Configure-Ack.'),
        S(0, 0xc021, 'LCP', 'LCP Configure-Request  (auth: CHAP)', ctl('LCP', LCP, 1, 'Configure-Request (1)', 1, [mru, o(3, 'Authentication Protocol', [['Protocol', 'x16', 0xc223, 'CHAP (0xc223)'], ['Algorithm', 'u8', 5, 'MD5 (5)']], 'CHAP with MD5'), o(5, 'Magic Number', [['Value', 'rand', 4]])]), '協商是雙向的，伺服器也提出自己的條件，其中一項是：「你必須用 CHAP 向我證明身分」。', 'Negotiation runs both ways, and the server states its own terms, one of which is: "you must authenticate to me using CHAP."'),
        S(1, 0xc021, 'LCP', 'LCP Configure-Ack', ctl('LCP', LCP, 2, 'Configure-Ack (2)', 1, [mru, o(3, 'Authentication Protocol', [['Protocol', 'x16', 0xc223, 'CHAP (0xc223)'], ['Algorithm', 'u8', 5, 'MD5 (5)']], 'CHAP with MD5'), o(5, 'Magic Number', [['Value', 'rand', 4]])]), '路由器同意。鏈路建立完成。', 'The router agrees and the link is established.'),
        S(0, 0xc223, 'CHAP', 'CHAP Challenge', ctl('CHAP', CHAP, 1, 'Challenge (1)', 1, [['Value Size', 'u8', 16], ['Challenge Value', 'rand', 16], ['Name', 'str', 'BRAS-TPE-01']]), '第二階段是驗證。伺服器送出一個 16 位元組的隨機挑戰值。', 'The second phase is authentication. The server sends a 16-byte random challenge.'),
        S(1, 0xc223, 'CHAP', 'CHAP Response', ctl('CHAP', CHAP, 2, 'Response (2)', 1, [['Value Size', 'u8', 16], ['Response Value', 'rand', 16, 'MD5(identifier + password + challenge)'], ['Name', 'str', '87654321@isp.example']]), '路由器把「挑戰值加上密碼」做雜湊後送回，並附上帳號名稱。密碼本身不在線路上傳送。這就是你在路由器設定頁填的那組帳號密碼的用途。', 'The router hashes the challenge together with the password and returns the result along with the account name. The password itself never crosses the line. This is where the credentials you typed into the router\'s settings page get used.'),
        S(0, 0xc223, 'CHAP', 'CHAP Success', ctl('CHAP', CHAP, 3, 'Success (3)', 1, [['Message', 'str', 'Welcome']]), '伺服器向後端的 RADIUS 伺服器確認帳號有效（而且沒欠費），回覆成功。', 'The server checks with its RADIUS backend that the account is valid (and paid up) and replies with success.'),
        S(1, 0x8021, 'IPCP', 'IPCP Configure-Request  0.0.0.0', ctl('IPCP', IPCP, 1, 'Configure-Request (1)', 1, [ipo('0.0.0.0'), dns('0.0.0.0')]), '第三階段是 IPCP：設定 IP。路由器故意要求位址 0.0.0.0，意思是「我沒有位址，請你指定」。', 'The third phase is IPCP, configuring IP. The router deliberately requests the address 0.0.0.0, meaning "I have none; please assign one."'),
        S(0, 0x8021, 'IPCP', 'IPCP Configure-Nak  100.64.23.7', ctl('IPCP', IPCP, 3, 'Configure-Nak (3)', 1, [ipo('100.64.23.7'), dns('198.51.100.53')]), '伺服器用 Configure-Nak 回覆：「0.0.0.0 不行，請改用這個」，裡面就是分配給你的 IP 和 DNS。PPP 沒有用 DHCP，位址是靠這種「拒絕並建議」的方式給的。', 'The server answers with a Configure-Nak: "not 0.0.0.0; use these instead", which carries your assigned IP and DNS. PPP does not use DHCP here; addresses are handed out through this reject-and-suggest exchange.'),
        S(1, 0x8021, 'IPCP', 'IPCP Configure-Request  100.64.23.7', ctl('IPCP', IPCP, 1, 'Configure-Request (1)', 2, [ipo('100.64.23.7'), dns('198.51.100.53')]), '路由器照著建議的值重新請求一次。', 'The router asks again using the suggested values.'),
        S(0, 0x8021, 'IPCP', 'IPCP Configure-Ack', ctl('IPCP', IPCP, 2, 'Configure-Ack (2)', 2, [ipo('100.64.23.7'), dns('198.51.100.53')]), '伺服器確認。路由器上的「網際網路」燈亮了。', 'The server confirms. The "Internet" light on the router comes on.'),
        h.l2('c', 's', SS, 'IPv4 packet inside PPPoE', [sess(0x0021, 'IPv4 (0x0021)'), h.L.ip4('100.64.23.7', '203.0.113.10', 1), echo(h, 8, 0x4a1c, 1)], '撥接完成後，你上網的每一個 IP 封包都長這樣：乙太網路標頭、8 位元組的 PPPoE 與 PPP 標頭，然後才是 IP 封包。', 'Once the connection is up, every IP packet you send looks like this: an Ethernet header, 8 bytes of PPPoE and PPP header, and only then the IP packet.', { proto: 'ICMP' }),
        h.l2('c', 's', D, 'PADT', disc(0xa7, 'PADT (Active Discovery Terminate)', SID, []), '任何一方都可以送 PADT 結束工作階段，例如你在路由器上按下「中斷連線」。下次重新撥接時，通常會拿到不同的 IP 位址。', 'Either side may end the session with a PADT, for instance when you press "disconnect" on the router. Dialling again usually yields a different IP address.')
      ];
    }
  });
})();
