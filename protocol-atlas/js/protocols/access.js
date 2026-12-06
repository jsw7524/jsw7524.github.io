/*! Protocol Atlas — courses: wireless & access. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var BC = 'ff:ff:ff:ff:ff:ff', STA = 'a4:83:e7:5b:21:9c', AP = 'f8:1a:67:3d:90:10';
  var W = { cls: 'l2' };

  /* 802.11 helpers shared by the Wi-Fi and WPA3 courses */
  function hdr(fc, name, a1, a2, a3, seq) {
    return [['Frame Control', 'hex', fc, name], ['Duration', 'u16le', fc === '8000' ? 0 : 44, null, ['告訴其他裝置「接下來這段時間頻道有人用」，單位是微秒。', 'Tells other stations how long the channel will be busy, in microseconds.']],
      ['Address 1 (receiver)', 'mac', a1, a1 + (a1 === BC ? ' (broadcast)' : '')], ['Address 2 (transmitter)', 'mac', a2], ['Address 3', 'mac', a3], ['Sequence Control', 'u16le', seq << 4, 'sequence ' + seq + ', fragment 0']];
  }
  function ie(id, name, fields, disp) { return [name, 'group', [['Element ID', 'u8', id], ['Value', 'lp8', fields]], disp]; }
  function ssid(s) { return ie(0, 'SSID', s ? [['Name', 'str', s]] : [], s || '(wildcard)'); }
  var rates = ie(1, 'Supported Rates', [['Rates', 'hex', '82848b960c121824', '1, 2, 5.5, 11, 6, 9, 12, 18 Mbit/s']], '1 to 18 Mbit/s');
  function rsn(akm, akmName, caps, capName) {
    return ie(48, 'RSN Information', [['Version', 'u16le', 1], ['Group Cipher', 'hex', '000fac04', 'CCMP-128 (AES)'], ['Pairwise Cipher Count', 'u16le', 1], ['Pairwise Cipher', 'hex', '000fac04', 'CCMP-128 (AES)'],
      ['AKM Count', 'u16le', 1], ['Authentication and Key Management', 'hex', akm, akmName], ['RSN Capabilities', 'x16le', caps, capName]], akmName);
  }
  function mgmt(h, title, fields) { return h.bin('802.11', fields, { title: 'IEEE 802.11 ' + title, cls: 'l2' }); }
  function nodes(apName) { return [['sta', 'phone', ['手機', 'Phone'], '', undefined, undefined, { mac: STA, label: STA.slice(9) }], ['ap', 'ap', apName || ['無線基地台', 'Access point'], '', undefined, undefined, { mac: AP, label: AP.slice(9) }]]; }
  function dataHdr(fromAp, seq) {
    var f = hdr(fromAp ? '8842' : '8841', 'QoS Data, protected, ' + (fromAp ? 'from AP' : 'to AP'), fromAp ? STA : AP, fromAp ? AP : STA, 'dc:a6:32:11:22:33', seq);
    f[4][0] = fromAp ? 'Address 3 (original source)' : 'Address 3 (final destination)';
    return f.concat([['QoS Control', 'x16le', 0]]);
  }

  /* ------------------------------------------------------------------ Wi-Fi */
  add({
    id: 'wifi', cat: 'access', layer: 'l2', name: 'Wi-Fi', full: ['IEEE 802.11：手機怎麼找到並連上基地台', 'IEEE 802.11: finding and joining an access point'], port: 'IEEE 802.11', rfc: 'IEEE 802.11',
    intro: ['有線網路插上線就通了。無線網路沒有線，裝置得先「聽」出附近有哪些網路、選一個、再向基地台報到，才能開始傳資料。而且空氣是共用的，每一個訊框都要對方回覆確認。',
      'A wired network works the moment you plug in. Wireless has no cable: a device must first hear which networks are nearby, choose one and register with the access point before any data can flow. And because the air is shared, every single frame has to be acknowledged.'],
    nodes: nodes(), links: [['sta', 'ap', 'wifi']],
    build: function (h) {
      var cap = ['Capability Information', 'x16le', 0x0411, 'ESS, Privacy, Short Slot Time'], WPA2 = rsn('000fac02', 'PSK (WPA2-Personal)', 0, 'none');
      function st(dir, label, L, zh, en, x) { return h.raw(dir ? 'sta' : 'ap', dir ? 'ap' : 'sta', label, L, zh, en, x); }
      return [
        st(0, 'Beacon  "CoffeeHouse"', mgmt(h, 'Beacon', hdr('8000', 'Management: Beacon', BC, AP, AP, 2047).concat([['Timestamp', 'u64le', 1987654321000], ['Beacon Interval', 'u16le', 100, '100 TU (102.4 ms)'], cap, ssid('CoffeeHouse'), rates, ie(3, 'DS Parameter Set', [['Current Channel', 'u8', 6]], 'channel 6'), WPA2])),
          '基地台每秒大約廣播 10 次 Beacon：「我在這裡，我叫 CoffeeHouse，在第 6 頻道，要用 WPA2 加密」。你手機上的 Wi-Fi 清單就是聽這些 Beacon 聽來的。802.11 的多位元組欄位都是小端序。', 'About ten times a second the access point broadcasts a Beacon: "I am here, my name is CoffeeHouse, I am on channel 6 and I require WPA2." The Wi-Fi list on your phone is built by listening to these beacons. Multi-byte fields in 802.11 are little-endian.', { bc: true }),
        st(1, 'Probe Request', mgmt(h, 'Probe Request', hdr('4000', 'Management: Probe Request', BC, STA, BC, 1).concat([ssid(''), rates])), '手機也可以不等 Beacon，自己在每個頻道上主動發問：「這裡有哪些網路？」這樣掃描比較快。SSID 留空表示任何網路都請回答。', 'A phone need not wait for beacons: it can actively ask on each channel "what networks are here?", which makes scanning faster. An empty SSID means any network should answer.', { bc: true }),
        st(0, 'Probe Response', mgmt(h, 'Probe Response', hdr('5000', 'Management: Probe Response', STA, AP, AP, 2048).concat([['Timestamp', 'u64le', 1987654400000], ['Beacon Interval', 'u16le', 100, '100 TU (102.4 ms)'], cap, ssid('CoffeeHouse'), rates, ie(3, 'DS Parameter Set', [['Current Channel', 'u8', 6]], 'channel 6'), WPA2])), '基地台直接回覆給這支手機，內容和 Beacon 幾乎一樣。', 'The access point replies directly to this phone with nearly the same content as a beacon.'),
        st(1, 'Authentication  (seq 1)', mgmt(h, 'Authentication', hdr('b000', 'Management: Authentication', AP, STA, AP, 2).concat([['Authentication Algorithm', 'u16le', 0, 'Open System (0)'], ['Authentication Sequence', 'u16le', 1], ['Status Code', 'u16le', 0]])), '你選了 CoffeeHouse。第一步叫「認證」，但這是歷史遺留的名稱：Open System 認證其實什麼都沒驗，只是走個形式。真正的密碼驗證在後面的四向交握。', 'You pick CoffeeHouse. The first step is called authentication, but the name is a historical leftover: Open System authentication verifies nothing and is a mere formality. The real password check comes later, in the four-way handshake.'),
        st(0, 'Authentication  (seq 2, success)', mgmt(h, 'Authentication', hdr('b000', 'Management: Authentication', STA, AP, AP, 2049).concat([['Authentication Algorithm', 'u16le', 0, 'Open System (0)'], ['Authentication Sequence', 'u16le', 2], ['Status Code', 'u16le', 0, 'Successful (0)']])), '基地台回覆成功。', 'The access point reports success.'),
        st(1, 'Association Request', mgmt(h, 'Association Request', hdr('0000', 'Management: Association Request', AP, STA, AP, 3).concat([cap, ['Listen Interval', 'u16le', 10], ssid('CoffeeHouse'), rates, WPA2])), '第二步是「關聯」：手機正式向基地台報到，說明自己支援的速率與加密方式。', 'The second step is association: the phone formally registers with the access point, stating the rates and security it supports.'),
        st(0, 'Association Response  (AID 1)', mgmt(h, 'Association Response', hdr('1000', 'Management: Association Response', STA, AP, AP, 2050).concat([cap, ['Status Code', 'u16le', 0, 'Successful (0)'], ['Association ID', 'x16le', 0xc001, '1'], rates])), '基地台接受，並發給一個關聯編號（AID）。從這一刻起，基地台會替這支手機轉送訊框，相當於有線網路的「網路線插上了」。', 'The access point accepts and issues an association ID (AID). From this moment it will bridge frames for the phone: the wireless equivalent of plugging in the cable.'),
        h.note('sta', ['接著：四向交握', 'Next: the four-way handshake'], '在有加密的網路上，這時還不能傳資料。手機和基地台要先做四向交握，證明彼此都知道密碼，並產生這次連線專用的加密金鑰。細節在 WPA3 課程。', 'On a secured network no data may flow yet. The phone and access point first run the four-way handshake, proving both know the password and producing encryption keys for this session. The WPA3 course has the details.'),
        st(1, 'QoS Data  (encrypted)', mgmt(h, 'QoS Data', dataHdr(false, 4).concat([['CCMP Header', 'hex', '0100002000000000', 'packet number 1, key ID 0'], ['Encrypted Data', 'rand', 84], ['Message Integrity Code', 'rand', 8]])),
          '終於是資料訊框。它有三個位址，比乙太網路多一個：接收者（基地台）、傳送者（手機）、最終目的地（路由器的 MAC）。因為在無線網路裡，「這一跳送給誰」和「最終要給誰」是兩回事。內容已經用 AES-CCMP 加密。', 'A data frame at last. It has three addresses, one more than Ethernet: the receiver (the access point), the transmitter (the phone) and the final destination (the router\'s MAC). In wireless, "who gets this hop" and "who it is ultimately for" are different questions. The payload is encrypted with AES-CCMP.', { enc: true }),
        st(0, 'ACK', h.bin('802.11', [['Frame Control', 'hex', 'd400', 'Control: Acknowledgment'], ['Duration', 'u16le', 0], ['Receiver Address', 'mac', STA]], { title: 'IEEE 802.11 Acknowledgment', cls: 'l2' }), '無線電很容易受干擾，所以每個單播訊框都要對方立刻回一個 ACK，只有 10 位元組。沒等到 ACK 就重送。這是鏈路層自己的確認，和 TCP 的 ACK 無關。', 'Radio is easily disturbed, so every unicast frame must be answered at once with an ACK of just 10 bytes. No ACK means retransmit. This is the link layer\'s own acknowledgment and has nothing to do with TCP ACKs.'),
        st(1, 'Deauthentication', mgmt(h, 'Deauthentication', hdr('c000', 'Management: Deauthentication', AP, STA, AP, 5).concat([['Reason Code', 'u16le', 3, 'Station is leaving (3)']])), '離開時送出 Deauthentication。傳統上這個訊框沒有任何保護，任何人都能假冒基地台送給你，把你踢下線，這是很常見的攻擊手法。WPA3 強制開啟「管理訊框保護」（802.11w）來解決。', 'On leaving, the phone sends a Deauthentication frame. Traditionally this frame had no protection at all: anyone could forge one from the access point and knock you offline, a very common attack. WPA3 fixes it by making Protected Management Frames (802.11w) mandatory.')
      ];
    }
  });

  /* ------------------------------------------------------------------ WPA3 */
  add({
    id: 'wpa3', cat: 'access', layer: 'sec', name: 'WPA3', full: ['SAE 與四向交握：Wi-Fi 密碼如何變成金鑰', 'SAE and the four-way handshake'], port: 'IEEE 802.11', rfc: 'IEEE 802.11-2020 · RFC 7664',
    intro: ['Wi-Fi 密碼從來不會在空中傳送。WPA2 的問題是：攻擊者只要錄下一次連線過程，就能回家慢慢猜密碼。WPA3 改用 SAE（又叫 Dragonfly）交握，讓錄到的內容無法用來離線猜密碼。',
      'A Wi-Fi password is never sent over the air. WPA2\'s weakness is that an attacker who records a single connection can take it home and guess passwords at leisure. WPA3 replaces that exchange with SAE (also called Dragonfly), so a recording is useless for offline guessing.'],
    nodes: nodes(), links: [['sta', 'ap', 'wifi']],
    build: function (h) {
      var SAE = rsn('000fac08', 'SAE (WPA3-Personal)', 0x00c0, 'Management Frame Protection required'), cap = ['Capability Information', 'x16le', 0x0411, 'ESS, Privacy, Short Slot Time'];
      function st(dir, label, L, zh, en, x) { return h.raw(dir ? 'sta' : 'ap', dir ? 'ap' : 'sta', label, L, zh, en, x); }
      function sae(dir, seq, n, fields) { return mgmt(h, 'Authentication (SAE)', hdr('b000', 'Management: Authentication', dir ? AP : STA, dir ? STA : AP, AP, n).concat([['Authentication Algorithm', 'u16le', 3, 'SAE (3)'], ['Authentication Sequence', 'u16le', seq, seq === 1 ? 'Commit (1)' : 'Confirm (2)'], ['Status Code', 'u16le', 0]], fields)); }
      var commit = function () { return [['Finite Cyclic Group', 'u16le', 19, 'NIST P-256 (19)'], ['Scalar', 'rand', 32], ['Element', 'rand', 64, 'a point on the curve (x, y)']]; };
      var confirm = function () { return [['Send-Confirm', 'u16le', 1], ['Confirm', 'rand', 32, 'hash proving knowledge of the shared secret']]; };
      function key(dir, n, info, infoBits, replay, nonce, mic, data) {
        var KI = [['Reserved', 2, '0'], ['SMK Message', 1], ['Encrypted Key Data', 1], ['Request', 1], ['Error', 1], ['Secure', 1], ['Key MIC', 1], ['Key Ack', 1], ['Install', 1], ['Key Index', 2], ['Key Type', 1, 'Pairwise'], ['Descriptor Version', 3, '0 (defined by the AKM)']];
        return [h.bin('802.11', dataHdr(!dir, n).slice(0, 7).map(function (f, i) { return i === 0 ? ['Frame Control', 'hex', dir ? '8801' : '8802', 'QoS Data, ' + (dir ? 'to AP' : 'from AP')] : f; }), { title: 'IEEE 802.11 QoS Data', cls: 'l2' }),
          h.bin('LLC', [['DSAP / SSAP / Control', 'hex', 'aaaa03', 'SNAP'], ['Organization Code', 'hex', '000000'], ['Type', 'x16', 0x888e, '802.1X Authentication (0x888e)']], { title: 'Logical Link Control (SNAP)', cls: 'l2' }),
          h.bin('EAPOL', [['Version', 'u8', 2, '802.1X-2004'], ['Packet Type', 'u8', 3, 'Key (3)'], ['Body', 'lp16', [['Descriptor Type', 'u8', 2, 'RSN Key (2)'], ['Key Information', 'bits16', info, KI],
            ['Key Length', 'u16', 16], ['Replay Counter', 'u64', replay], nonce ? ['Key Nonce', 'rand', 32] : ['Key Nonce', 'zero', 32, 'not used'], ['Key IV', 'zero', 16], ['Key RSC', 'zero', 8], ['Reserved', 'zero', 8],
            mic ? ['Key MIC', 'rand', 16] : ['Key MIC', 'zero', 16, 'not present'], ['Key Data', 'lp16', data || []]]]], { title: 'EAPOL-Key: message ' + infoBits + ' of 4', cls: 'sec' })];
      }
      return [
        h.note('sta', ['從密碼算出一個「點」', 'Turn the password into a point'], '手機和基地台各自把 Wi-Fi 密碼、雙方的 MAC 位址一起做運算，得到橢圓曲線上的同一個秘密的點。這一步完全在裝置內部進行，沒有任何東西送出去。', 'The phone and the access point each combine the Wi-Fi password with both MAC addresses to arrive at the same secret point on an elliptic curve. All of this happens inside each device; nothing is transmitted.'),
        st(1, 'SAE Commit', sae(1, 1, 2, commit()), '手機挑兩個隨機數，和那個秘密的點混合後，送出一個純量（Scalar）和一個曲線上的點（Element）。這兩個值看起來完全是亂數，本身不洩漏密碼的任何資訊。', 'The phone picks two random numbers, blends them with the secret point and sends a scalar and a curve point (the Element). Both look entirely random and by themselves reveal nothing about the password.'),
        st(0, 'SAE Commit', sae(0, 1, 2051, commit()), '基地台也送出自己的 Scalar 和 Element。SAE 是對等的（Simultaneous Authentication of Equals），兩邊做的事一模一樣，沒有主從之分。', 'The access point sends its own scalar and Element. SAE stands for Simultaneous Authentication of Equals: both sides do exactly the same thing and neither is the master.'),
        h.note('ap', ['算出共同金鑰', 'Derive the shared key'], '雙方用自己的隨機數加上對方送來的值，算出同一把金鑰（PMK）。重點是：旁觀者錄下這兩個 Commit 也沒用。想驗證一個猜測的密碼，就必須親自和基地台互動一次，每次只能試一個，基地台可以限制嘗試速度。而且即使日後密碼外洩，過去錄到的流量也解不開。', 'Each side combines its own random numbers with the values received and reaches the same key (the PMK). The crucial point: recording these two Commits gains an eavesdropper nothing. To test one guessed password they must interact live with the access point, one guess per attempt, and the access point can throttle attempts. And even if the password leaks later, traffic recorded in the past stays sealed.'),
        st(1, 'SAE Confirm', sae(1, 2, 3, confirm()), '手機送出一個雜湊值，證明自己真的算出了那把金鑰，也就是真的知道密碼。', 'The phone sends a hash proving it really derived the key, and therefore really knows the password.'),
        st(0, 'SAE Confirm', sae(0, 2, 2052, confirm()), '基地台也證明自己知道密碼。這是雙向的驗證：假冒的基地台不知道密碼，就過不了這一關。', 'The access point proves the same. Authentication is mutual: a fake access point that does not know the password cannot get past this step.'),
        st(1, 'Association Request', mgmt(h, 'Association Request', hdr('0000', 'Management: Association Request', AP, STA, AP, 4).concat([cap, ['Listen Interval', 'u16le', 10], ssid('CoffeeHouse'), rates, SAE])), '接著照常關聯。RSN 資訊裡註明使用 SAE，並要求管理訊框保護。', 'Association follows as usual. The RSN element states that SAE is in use and that management frame protection is required.'),
        st(0, 'Association Response', mgmt(h, 'Association Response', hdr('1000', 'Management: Association Response', STA, AP, AP, 2053).concat([cap, ['Status Code', 'u16le', 0, 'Successful (0)'], ['Association ID', 'x16le', 0xc001, '1'], rates])), '關聯成功。現在雙方都有 PMK 了，但還不會直接拿它來加密資料。', 'Association succeeds. Both sides hold the PMK now, but it will not be used to encrypt data directly.'),
        st(0, 'EAPOL-Key 1/4  (ANonce)', key(0, 2054, 0x0088, 1, 1, true, false), '四向交握開始，這部分 WPA2 和 WPA3 相同。目的是從 PMK 再衍生出一把這次連線專用的臨時金鑰（PTK）。訊息一：基地台送出一個隨機數 ANonce，明文、沒有保護。', 'The four-way handshake begins; this part is the same in WPA2 and WPA3. Its purpose is to derive from the PMK a temporary key for this session only (the PTK). Message 1: the access point sends a random number, ANonce, unprotected and in the clear.'),
        st(1, 'EAPOL-Key 2/4  (SNonce + MIC)', key(1, 5, 0x0108, 2, 1, true, true, [['RSN Information (copy)', 'rand', 22, 'must match the Association Request']]), '手機產生自己的隨機數 SNonce。現在它有 PMK、兩個隨機數、兩個 MAC 位址，足以算出 PTK。它送出 SNonce，並用新金鑰算一個驗證碼（MIC）附在後面。', 'The phone creates its own random number, SNonce. With the PMK, both nonces and both MAC addresses it can now compute the PTK. It sends SNonce along with an integrity code (MIC) computed with the new key.'),
        st(0, 'EAPOL-Key 3/4  (GTK, install)', key(0, 2055, 0x13c8, 3, 2, true, true, [['Encrypted Key Data', 'rand', 56, 'group key (GTK) and RSN element, encrypted']]), '基地台拿到 SNonce 後也算出同一把 PTK，並檢查 MIC：對得上，就表示手機真的有 PMK。訊息三把廣播用的群組金鑰（GTK）加密後送給手機，並指示「可以安裝金鑰了」。', 'With SNonce the access point computes the same PTK and checks the MIC: a match proves the phone truly holds the PMK. Message 3 delivers the group key used for broadcasts (the GTK), encrypted, and says "install the keys now."'),
        st(1, 'EAPOL-Key 4/4', key(1, 6, 0x0308, 4, 2, false, true), '手機確認收到。雙方安裝金鑰，從下一個訊框開始加密。每次連線的 PTK 都不同，所以同一個 Wi-Fi 上的其他使用者就算知道密碼，也看不到你的流量。', 'The phone confirms. Both sides install the keys and encrypt from the next frame onward. The PTK differs for every session, so other users of the same Wi-Fi, even though they know the password, cannot read your traffic.'),
        st(1, 'QoS Data  (encrypted)', mgmt(h, 'QoS Data', dataHdr(false, 7).concat([['CCMP Header', 'hex', '0100002000000000', 'packet number 1, key ID 0'], ['Encrypted Data', 'rand', 84], ['Message Integrity Code', 'rand', 8]])), '加密的資料開始傳輸。標頭裡的 MAC 位址仍是明文（不然基地台不知道要給誰），但內容以及在 WPA3 中的管理訊框都受到保護。', 'Encrypted data starts to flow. The MAC addresses in the header remain readable (the access point must know whom the frame is for), but the payload, and under WPA3 the management frames too, are protected.', { enc: true })
      ];
    }
  });

  /* ------------------------------------------------------------------ RADIUS / 802.1X */
  add({
    id: 'radius', cat: 'access', layer: 'app', name: 'RADIUS · 802.1X', full: ['企業網路的「先驗身分，才給網路」', 'Enterprise network access control'], port: 'UDP 1812 · EAPOL', rfc: 'RFC 2865 · 3748 · IEEE 802.1X',
    intro: ['公司不會讓所有員工共用一組 Wi-Fi 密碼。802.1X 讓每個人用自己的帳號（或憑證）登入網路：交換器或基地台只當守門員，真正的驗證交給後端的 RADIUS 伺服器。',
      'A company does not have every employee share one Wi-Fi password. With 802.1X each person logs in to the network with their own account or certificate: the switch or access point acts only as a gatekeeper and passes the real decision to a RADIUS server behind it.'],
    nodes: [['u', 'laptop', ['員工筆電', 'Employee laptop'], '', undefined, undefined, { label: 'supplicant' }], ['w', 'switch', ['交換器', 'Switch'], '10.1.0.2'], ['r', 'shield', ['RADIUS 伺服器', 'RADIUS server'], '10.1.0.10']],
    links: [['u', 'w'], ['w', 'r']],
    build: function (h) {
      var PAE = '01:80:c2:00:00:03', ra = h.udp('w', 'r', 49200, 1812);
      function eap(code, cname, id, type, tname, data) { var body = type == null ? [] : [['Type', 'u8', type, tname]].concat(data || []); return [['Code', 'u8', code, cname], ['Identifier', 'u8', id], ['Length', 'u16', 4 + h.size(body)]].concat(body); }
      function eapol(ptype, pname, body) { return h.bin('EAPOL', [['Version', 'u8', 2, '802.1X-2004'], ['Packet Type', 'u8', ptype, pname], ['Body', 'lp16', body]], { title: '802.1X Authentication (EAP over LAN)', cls: 'l2' }); }
      function L(dir, label, layer, zh, en) { return h.l2(dir ? 'u' : 'w', dir ? 'w' : 'u', 0x888e, label, layer, zh, en, dir ? { dmac: PAE } : {}); }
      function avp(type, name, v, disp) { return [name, 'group', [['Type', 'u8', type], ['Length', 'u8', 2 + h.size(v)]].concat(v), disp]; }
      function rad(code, cname, id, avps) { return h.bin('RADIUS', [['Code', 'u8', code, cname], ['Identifier', 'u8', id], ['Length', 'u16', 20 + h.size(avps)], ['Authenticator', 'rand', 16]].concat(avps), 'RADIUS: ' + cname); }
      var ident = [['Identity', 'str', 'alice@corp.example']], mauth = function () { return avp(80, 'Message-Authenticator', [['HMAC-MD5', 'rand', 16]]); }, state = h.rnd(16);
      return [
        h.note('w', ['連接埠未授權', 'Port unauthorized'], '筆電的網路線剛插上交換器。這個埠目前處於「未授權」狀態：除了 802.1X 的驗證訊框，其他一律丟棄。連 DHCP 都過不去，所以筆電此時還沒有 IP 位址。', 'The laptop has just been plugged into the switch. The port is unauthorized: everything except 802.1X authentication frames is dropped. Not even DHCP gets through, so the laptop has no IP address yet.'),
        L(1, 'EAPOL-Start', eapol(1, 'Start (1)', []), '筆電上的驗證程式（稱為 supplicant）送出 EAPOL-Start。因為還沒有 IP，這些訊息直接放在乙太網路訊框裡（EtherType 0x888E），目的位址是一個交換器不會轉送出去的特殊群播位址。', 'The authentication software on the laptop (the supplicant) sends EAPOL-Start. With no IP yet, these messages sit directly in Ethernet frames (EtherType 0x888E), addressed to a special multicast address that switches never forward.'),
        L(0, 'EAP-Request / Identity', eapol(0, 'EAP Packet (0)', eap(1, 'Request (1)', 1, 1, 'Identity (1)')), '交換器問：「你是誰？」', 'The switch asks: "who are you?"'),
        L(1, 'EAP-Response / Identity', eapol(0, 'EAP Packet (0)', eap(2, 'Response (2)', 1, 1, 'Identity (1)', ident)), '筆電回報帳號。這一段是明文，所以實務上常在這裡填匿名的身分（例如 anonymous@corp.example），真正的帳號留到加密通道建立後才送。', 'The laptop gives an account name. This part is in the clear, so in practice an anonymous identity is often used here (anonymous@corp.example, say) and the real one is sent only once an encrypted tunnel exists.'),
        ra.c('Access-Request', rad(1, 'Access-Request (1)', 21, [avp(1, 'User-Name', ident, 'alice@corp.example'), avp(4, 'NAS-IP-Address', [['Address', 'ip', '10.1.0.2']], '10.1.0.2'), avp(5, 'NAS-Port', [['Port', 'u32', 14]], '14'), avp(79, 'EAP-Message', eap(2, 'Response (2)', 1, 1, 'Identity (1)', ident), 'EAP-Response / Identity'), mauth()]),
          '交換器自己不做判斷。它把收到的 EAP 訊息原封不動裝進 RADIUS 的 Access-Request（放在 EAP-Message 屬性裡），用 UDP 送給 RADIUS 伺服器，並附上「是哪台設備的哪個埠在問」。RADIUS 的內容是一連串「類型、長度、值」的屬性。', 'The switch makes no decision by itself. It places the EAP message unchanged into a RADIUS Access-Request (inside the EAP-Message attribute) and sends it over UDP to the RADIUS server, adding which device and which port is asking. A RADIUS packet is a series of type-length-value attributes.'),
        ra.s('Access-Challenge', rad(11, 'Access-Challenge (11)', 21, [avp(79, 'EAP-Message', eap(1, 'Request (1)', 2, 25, 'PEAP (25)', [['Flags', 'x8', 0x20, 'Start']]), 'EAP-Request / PEAP Start'), avp(24, 'State', [['Value', 'bytes', state]]), mauth()]),
          'RADIUS 伺服器回 Access-Challenge：還不能決定，請用 PEAP 這種方法繼續驗證。State 屬性讓伺服器在多次來回之間認得這是同一場對話。', 'The RADIUS server answers Access-Challenge: no decision yet, please continue using the PEAP method. The State attribute lets the server recognise the same conversation across several round trips.'),
        L(0, 'EAP-Request / PEAP Start', eapol(0, 'EAP Packet (0)', eap(1, 'Request (1)', 2, 25, 'PEAP (25)', [['Flags', 'x8', 0x20, 'Start']])), '交換器把 EAP 訊息從 RADIUS 封包裡拿出來，轉成 EAPOL 送給筆電。它從頭到尾只是在兩種包裝之間搬運。', 'The switch takes the EAP message out of the RADIUS packet and passes it to the laptop as EAPOL. From start to finish it merely carries messages between two kinds of wrapping.'),
        h.note('u', ['在 TLS 通道裡驗證', 'Authenticate inside a TLS tunnel'], '接下來的好幾個來回（這裡省略）：筆電和 RADIUS 伺服器隔著交換器建立一條 TLS 通道。筆電先驗證伺服器的憑證，確認不是假冒的；然後才在通道裡送出真正的帳號密碼（MSCHAPv2），或者改用用戶端憑證（EAP-TLS）。交換器只看到密文。', 'Several round trips follow (omitted here): the laptop and the RADIUS server build a TLS tunnel through the switch. The laptop first validates the server\'s certificate to be sure it is genuine, and only then sends the real user name and password inside the tunnel (MSCHAPv2), or uses a client certificate instead (EAP-TLS). The switch sees only ciphertext.'),
        ra.s('Access-Accept  (VLAN 20)', rad(2, 'Access-Accept (2)', 27, [avp(79, 'EAP-Message', eap(3, 'Success (3)', 9), 'EAP-Success'), avp(64, 'Tunnel-Type', [['Tag', 'u8', 0], ['Value', 'u24', 13, 'VLAN (13)']], 'VLAN'), avp(65, 'Tunnel-Medium-Type', [['Tag', 'u8', 0], ['Value', 'u24', 6, 'IEEE 802 (6)']], 'IEEE 802'), avp(81, 'Tunnel-Private-Group-ID', [['VLAN', 'str', '20']], '20'),
          avp(26, 'Vendor-Specific (MS-MPPE-Recv-Key)', [['Vendor ID', 'u32', 311, 'Microsoft (311)'], ['Encrypted Key', 'rand', 52]], 'session key material'), mauth()]),
          '驗證通過，RADIUS 伺服器回 Access-Accept。它不只說「可以」，還能下達指示：把這個人放進 VLAN 20。所以同一個牆上的網路孔，工程師插上去進研發網段，訪客插上去只能上網。', 'Authentication passes and the RADIUS server returns Access-Accept. It says more than "yes": it can give instructions, here "put this user in VLAN 20." So the same wall socket lands an engineer on the engineering network and a visitor on internet-only access.'),
        L(0, 'EAP-Success', eapol(0, 'EAP Packet (0)', eap(3, 'Success (3)', 9)), '交換器把成功訊息轉給筆電。', 'The switch relays the success message to the laptop.'),
        h.note('w', ['連接埠開通', 'Port authorized'], '交換器把這個埠改為「已授權」並劃入 VLAN 20。筆電現在才能送 DHCP 取得 IP。在 Wi-Fi 上流程相同，只是守門員換成基地台，而且 RADIUS 給的金鑰會用來做四向交握（這就是 WPA2/WPA3-Enterprise）。', 'The switch marks the port authorized and assigns it to VLAN 20. Only now can the laptop use DHCP to obtain an IP address. On Wi-Fi the flow is identical with the access point as gatekeeper, and the key supplied by RADIUS feeds the four-way handshake: that is WPA2/WPA3-Enterprise.')
      ];
    }
  });

  /* ------------------------------------------------------------------ Captive portal */
  add({
    id: 'captive', cat: 'access', layer: 'app', name: ['Captive Portal', 'Captive portal'], full: ['公共 Wi-Fi 的強制登入頁是怎麼跳出來的', 'How public Wi-Fi forces a login page on you'], port: 'DNS · HTTP 80 · 443', rfc: 'RFC 8910 · 8908',
    intro: ['在咖啡廳、機場連上 Wi-Fi 後，手機會自動跳出登入頁。這不是什麼正式的協定，而是一套行之有年的把戲：閘道器攔截你的第一個 HTTP 請求，假冒目的網站回一個轉址。',
      'Join the Wi-Fi in a café or airport and your phone pops up a login page by itself. No formal protocol is behind it, just a long-standing trick: the gateway intercepts your first HTTP request and, impersonating the site you asked for, answers with a redirect.'],
    rows: 2,
    nodes: [['p', 'phone', ['手機', 'Phone'], '10.10.0.57', 0, .5], ['g', 'router', ['Wi-Fi 閘道', 'Wi-Fi gateway'], '10.10.0.1', .42, .5], ['w', 'server', ['登入頁伺服器', 'Portal server'], '198.51.100.80', 1, .02], ['k', 'server', ['連線檢查伺服器', 'Connectivity check'], '203.0.113.204', 1, .98]],
    links: [['p', 'g', 'wifi'], ['g', 'w'], ['g', 'k']],
    build: function (h) {
      var K = '203.0.113.204', q = ['connectivitycheck.gstatic.com', 'A'], dns = h.udp('p', 'g', 41733, 53);
      var hij = h.tcp('p', 'g', 40212, 80, { bip: K }), pt = h.tcp('p', 'w', 40213, 443), ok = h.tcp('p', 'k', 40214, 80);
      pt.open(); h.tls(pt, 'portal.cafe.example'); ok.open();
      var E = { enc: true }, GET = ['GET /generate_204 HTTP/1.1', 'Host: connectivitycheck.gstatic.com', 'User-Agent: Mozilla/5.0 (Linux; Android 16) CaptivePortalLogin', 'Connection: close', ''];
      return [
        h.note('p', ['「這個網路真的能上網嗎？」', '"Does this network really reach the internet?"'], '手機連上了沒有密碼的 Wi-Fi，也用 DHCP 拿到了 IP。但作業系統不會就這樣相信網路是通的，它會立刻去抓一個預先約定好的網址來測試。Android 用的是 /generate_204，正常情況下應該得到一個空白的 204 回應。', 'The phone has joined an open Wi-Fi and obtained an IP by DHCP. The operating system does not simply trust that the network works: it at once fetches a pre-arranged URL as a test. Android uses /generate_204, which should normally return an empty 204 response.'),
        dns.c('DNS query  connectivitycheck…', h.dns({ id: 0x51c2, q: q }), '第一步是查 DNS。尚未登入的裝置通常還是可以查 DNS，不然連登入頁的網域都解析不出來。', 'The first step is a DNS lookup. Devices that have not logged in can usually still use DNS, otherwise not even the login page\'s domain could be resolved.'),
        dns.s('DNS response  203.0.113.204', h.dns({ id: 0x51c2, qr: 1, ra: 1, q: q, an: [['connectivitycheck.gstatic.com', 'A', 60, K]] }), '拿到檢查伺服器的真實位址。', 'The real address of the check server comes back.'),
        hij.syn('手機向 203.0.113.204 的 80 埠發起 TCP 連線。看封包的目的 IP：確實是那台檢查伺服器。但這個 SYN 走不出閘道器。', 'The phone opens a TCP connection to port 80 on 203.0.113.204. Look at the destination IP in the packet: it really is the check server. But this SYN never gets past the gateway.'),
        hij.synack('閘道器的防火牆發現這支手機還沒登入，就自己冒充 203.0.113.204 回覆 SYN, ACK。看來源 IP 是檢查伺服器的，但來源 MAC 其實是閘道器的。手機完全分辨不出來。', 'The gateway\'s firewall sees this phone has not logged in and answers SYN, ACK itself, posing as 203.0.113.204. The source IP says check server, but the source MAC is really the gateway\'s. The phone cannot tell the difference.'),
        hij.ack('手機以為自己連上了檢查伺服器。', 'The phone believes it has reached the check server.'),
        hij.c('GET /generate_204', h.text('HTTP', GET, 'Request Line'), '手機送出測試請求。注意這是沒有加密的 HTTP，這正是這套把戲能成立的原因。', 'The phone sends its test request. Note that it is unencrypted HTTP, which is exactly what makes the trick possible.'),
        hij.s('302 Found  → portal', h.text('HTTP', ['HTTP/1.1 302 Found', 'Location: https://portal.cafe.example/login?mac=a4-83-e7-5b-21-9c&url=http%3A%2F%2Fconnectivitycheck.gstatic.com%2Fgenerate_204', 'Content-Length: 0', 'Connection: close', ''], 'Status Line'), '閘道器冒名回覆 302，把手機導向登入頁，並在網址裡夾帶這支手機的 MAC 位址。', 'Posing as the server, the gateway answers 302, redirecting the phone to the login page and embedding the phone\'s MAC address in the URL.'),
        h.note('p', ['偵測到強制登入頁', 'Captive portal detected'], '手機預期收到 204，卻收到 302，於是判定「這個網路需要登入」，跳出通知並開啟一個簡易瀏覽器載入登入頁。如果被攔截的是 HTTPS 請求，閘道器拿不出正確的憑證，你只會看到憑證錯誤的警告，所以作業系統才特地用 HTTP 來探測。', 'Expecting 204 and receiving 302, the phone concludes "this network needs a login", shows a notification and opens a mini-browser on the login page. Had the intercepted request been HTTPS, the gateway could not present a valid certificate and you would see only a certificate warning, which is why operating systems deliberately probe with HTTP.'),
        pt.c('GET /login', h.tlsApp('HTTP', ['GET /login?mac=a4-83-e7-5b-21-9c HTTP/1.1', 'Host: portal.cafe.example', 'Accept: text/html', '']), '登入頁伺服器在閘道器的「白名單」裡，未登入也連得到。這條連線是正常的 HTTPS（TCP 與 TLS 交握已省略）。', 'The portal server is on the gateway\'s allow-list and reachable without logging in. This connection is ordinary HTTPS (the TCP and TLS handshakes are omitted).', E),
        pt.s('200 OK  (login page)', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', '', '<form method="post" action="/accept"><label><input type="checkbox" name="terms"> I accept the terms of use</label><button>Connect</button></form>']), '你看到的那個「同意使用條款」的頁面。', 'The "accept the terms of use" page you see.', E),
        pt.c('POST /accept', h.tlsApp('HTTP', ['POST /accept HTTP/1.1', 'Host: portal.cafe.example', 'Content-Type: application/x-www-form-urlencoded', 'Content-Length: #', '', 'terms=on&mac=a4-83-e7-5b-21-9c']), '你勾選同意並按下連線。', 'You tick the box and press Connect.', E),
        pt.s('200 OK  (connected)', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', '', '<h1>You are connected</h1>']), '登入頁伺服器在背後通知閘道器：「放行這個 MAC 位址」。閘道器在防火牆加一條規則，通常幾小時後失效。', 'Behind the scenes the portal server tells the gateway "allow this MAC address." The gateway adds a firewall rule, usually valid for a few hours.', E),
        ok.c('GET /generate_204  (retry)', h.text('HTTP', GET, 'Request Line'), '手機再測一次。這次閘道器不攔了，請求真的送到檢查伺服器。', 'The phone tests again. This time the gateway does not intercept and the request truly reaches the check server.'),
        ok.s('204 No Content', h.text('HTTP', ['HTTP/1.1 204 No Content', 'Content-Length: 0', 'Date: Mon, 16 Nov 2026 01:24:09 GMT', ''], 'Status Line'), '收到預期的 204。手機關掉登入視窗，Wi-Fi 圖示上的驚嘆號消失。因為放行只認 MAC 位址，而 MAC 很容易偽造，這類網路的安全性很有限，連上後請當作不可信任的網路。', 'The expected 204 arrives. The phone closes the login window and the exclamation mark on the Wi-Fi icon disappears. Access is granted by MAC address alone, and MAC addresses are easy to forge, so such networks offer little security: treat them as untrusted.')
      ];
    }
  });
})();
