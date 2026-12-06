/*! Protocol Atlas — courses: Web & naming. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var UA = 'User-Agent: Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0';
  var HTML = '<!doctype html><html><head><title>Example</title><link rel="stylesheet" href="/style.css"></head><body><h1>Hello</h1></body></html>';
  var CLIENT = ['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'];
  var ROUTER = ['r', 'router', ['路由器', 'Router'], '192.168.1.1'];
  var SERVER = ['s', 'server', ['網站伺服器', 'Web server'], '203.0.113.10'];

  /* ------------------------------------------------------------------ the whole journey */
  add({
    id: 'web', cat: 'web', layer: 'app', name: ['打開一個網頁', 'Loading a web page'],
    full: ['從按下 Enter 到畫面出現', 'From pressing Enter to pixels on screen'], port: 'DNS → TCP → TLS → HTTP', rfc: '',
    intro: ['在網址列按下 Enter 之後，其實依序跑了四種協定：DNS 查位址、TCP 建連線、TLS 加密、HTTP 拿網頁。這門課把它們串成一條線，其他課程再各自深入。',
      'Pressing Enter in the address bar sets four protocols in motion: DNS finds the address, TCP opens a connection, TLS encrypts it and HTTP fetches the page. This course strings them together; the others go deep on each one.'],
    rows: 2,
    nodes: [['c', 'laptop', ['你的電腦', 'Your laptop'], '192.168.1.10', 0, .5], ['r', 'router', ['家用路由器', 'Home router'], '192.168.1.1', .4, .5],
      ['d', 'dns', ['DNS 解析器', 'DNS resolver'], '1.1.1.1', 1, .02], ['s', 'server', ['網站伺服器', 'Web server'], '203.0.113.10', 1, .98]],
    links: [['c', 'r', 'wifi'], ['r', 'd'], ['r', 's']],
    build: function (h) {
      var u = h.udp('c', 'd', 53124, 53), t = h.tcp('c', 's', 51514, 443), q = ['www.example.com', 'A'];
      return [
        h.note('c', ['輸入網址', 'Type the URL'], '你輸入 https://www.example.com 按下 Enter。瀏覽器只認得 IP 位址，查過自己和作業系統的快取都沒有這個名字，所以第一件事是問 DNS。', 'You type https://www.example.com and press Enter. Browsers connect to IP addresses, and neither the browser nor the OS has this name cached, so the first job is to ask DNS.'),
        u.c('DNS query  www.example.com A', h.dns({ id: 0x8c1f, q: q }), '電腦用 UDP 送一個小封包給 DNS 解析器：「www.example.com 的 IPv4 位址是多少？」', 'The laptop sends a small UDP packet to its DNS resolver: "What is the IPv4 address of www.example.com?"'),
        u.s('DNS response  203.0.113.10', h.dns({ id: 0x8c1f, qr: 1, ra: 1, q: q, an: [['www.example.com', 'A', 300, '203.0.113.10']] }), '解析器回覆位址 203.0.113.10，並附上 TTL 300 秒，表示這個答案可以快取 5 分鐘。', 'The resolver answers 203.0.113.10 with a TTL of 300 seconds, meaning the answer may be cached for five minutes.'),
        t.syn('知道 IP 了。因為網址是 https，瀏覽器向伺服器的 443 埠發起 TCP 連線，第一步是 SYN。', 'Now it has an IP. Because the URL is https, the browser opens a TCP connection to port 443, starting with a SYN.'),
        t.synack(), t.ack(),
        h.tls(t, 'www.example.com'),
        t.c('GET / HTTP/1.1', h.tlsApp('HTTP', ['GET / HTTP/1.1', 'Host: www.example.com', UA, 'Accept: text/html', 'Accept-Encoding: gzip, br', '']), '加密通道好了，瀏覽器終於送出真正的請求：GET /。線路上只看得到一段密文；下方「解密後」那一層是只有兩端看得到的內容。', 'With the encrypted channel up, the browser finally sends the real request: GET /. On the wire it is just ciphertext; the "decrypted" layer below is what only the two endpoints can read.', { enc: true }),
        t.s('200 OK  (HTML)', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', 'Cache-Control: max-age=3600', '', HTML]), '伺服器回覆 200 OK 和 HTML 內容。', 'The server replies 200 OK with the HTML document.', { enc: true }),
        h.note('c', ['解析 HTML', 'Parse the HTML'], '瀏覽器邊收邊解析 HTML，發現還需要 /style.css。它不必重新連線，直接在同一條 TCP＋TLS 連線上再送請求（HTTP/2 之後還能同時送很多個）。', 'The browser parses the HTML as it arrives and discovers it also needs /style.css. No new connection is needed: it reuses the same TCP + TLS connection (and with HTTP/2 or later, many requests can be in flight at once).'),
        t.c('GET /style.css', h.tlsApp('HTTP', ['GET /style.css HTTP/1.1', 'Host: www.example.com', UA, 'Accept: text/css', '']), '同一條連線，第二個請求：樣式表。', 'Same connection, second request: the stylesheet.', { enc: true }),
        t.s('200 OK  (CSS)', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/css', 'Content-Length: #', '', 'h1{font:700 2rem system-ui}']), '樣式表回來了。', 'The stylesheet arrives.', { enc: true }),
        h.note('c', ['排版與繪製', 'Layout and paint'], '有了 HTML 和 CSS，瀏覽器建立 DOM 與樣式樹、計算版面、把像素畫到螢幕上。從按下 Enter 到這裡，通常只花零點幾秒。', 'With HTML and CSS in hand the browser builds the DOM and style tree, computes layout and paints pixels. From Enter to here usually takes a few tenths of a second.')
      ];
    }
  });

  /* ------------------------------------------------------------------ HTTP */
  add({
    id: 'http', cat: 'web', layer: 'app', name: 'HTTP', full: ['超文字傳輸協定', 'Hypertext Transfer Protocol'], port: 'TCP 80', rfc: 'RFC 9110 · 9112',
    intro: ['HTTP 是 Web 的語言：用戶端送出「請求」，伺服器回一個「回應」，一問一答。HTTP/1.1 的訊息是純文字，所以在這裡可以直接讀出每一行。',
      'HTTP is the language of the web: the client sends a request and the server returns a response, one question and one answer. HTTP/1.1 messages are plain text, so you can read every line here.'],
    nodes: [CLIENT, ROUTER, SERVER], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 80);
      return [
        t.open(),
        t.c('GET /index.html HTTP/1.1', h.text('HTTP', ['GET /index.html HTTP/1.1', 'Host: www.example.com', UA, 'Accept: text/html,application/xhtml+xml', 'Accept-Language: zh-TW,zh;q=0.9,en;q=0.8', 'Connection: keep-alive', ''], 'Request Line'),
          '請求的第一行有三個部分：方法（GET）、路徑（/index.html）、版本。接著是標頭，每行一個「名稱: 值」。Host 是必填的，因為同一個 IP 上可能有很多網站。最後用一個空行表示標頭結束。',
          'The first line has three parts: method (GET), path (/index.html) and version. Headers follow, one "Name: value" per line. Host is mandatory because many sites can share one IP address. A blank line ends the headers.'),
        t.s('HTTP/1.1 200 OK', h.text('HTTP', ['HTTP/1.1 200 OK', 'Date: Mon, 16 Nov 2026 01:24:00 GMT', 'Server: nginx', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', 'ETag: "5e8f-61a2b3"', 'Cache-Control: max-age=3600', '', HTML], 'Status Line'),
          '回應的第一行是狀態碼：2xx 成功、3xx 轉址、4xx 用戶端的問題、5xx 伺服器的問題。Content-Type 說明內容是什麼格式，Content-Length 說明內容有多長，空行之後就是 HTML 本體。',
          'The response starts with a status code: 2xx success, 3xx redirection, 4xx client error, 5xx server error. Content-Type says what the body is, Content-Length says how long it is, and after the blank line comes the HTML itself.'),
        t.ca('用戶端的 TCP 回一個 ACK 確認收到這些資料。這是 TCP 層的事，HTTP 本身不知道也不關心。', "The client's TCP acknowledges the data. That is TCP's business; HTTP neither knows nor cares."),
        t.c('GET /style.css HTTP/1.1', h.text('HTTP', ['GET /style.css HTTP/1.1', 'Host: www.example.com', UA, 'Accept: text/css', 'If-None-Match: "3c1-5f0d"', 'Connection: keep-alive', ''], 'Request Line'),
          'HTML 裡提到了樣式表，瀏覽器沿用同一條連線（keep-alive）再送一個請求。它手上其實有舊的快取，所以附上 If-None-Match：「如果內容還是這個版本，就不用再傳了」。',
          'The HTML references a stylesheet, so the browser reuses the same connection (keep-alive) for another request. It already holds a cached copy, so it adds If-None-Match: "if it is still this version, do not send it again."'),
        t.s('HTTP/1.1 304 Not Modified', h.text('HTTP', ['HTTP/1.1 304 Not Modified', 'Date: Mon, 16 Nov 2026 01:24:00 GMT', 'ETag: "3c1-5f0d"', 'Cache-Control: max-age=86400', ''], 'Status Line'),
          '版本沒變，伺服器只回 304 而且沒有內容，瀏覽器直接用快取。少傳一整個檔案，這就是條件式請求省頻寬的方式。',
          'The version is unchanged, so the server returns 304 with no body and the browser uses its cache. A whole file is saved; this is how conditional requests cut bandwidth.'),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ HTTPS */
  add({
    id: 'https', cat: 'web', layer: 'sec', name: 'HTTPS', full: ['HTTP over TLS：加密的 HTTP', 'HTTP over TLS'], port: 'TCP 443', rfc: 'RFC 9110 · 8446',
    intro: ['HTTPS 不是新的協定，而是把一模一樣的 HTTP 訊息放進 TLS 加密通道裡傳。重點是比較：加密之後，路上的人還看得到什麼、看不到什麼。',
      'HTTPS is not a new protocol: it is the very same HTTP carried inside a TLS tunnel. The point of this course is the comparison: once encrypted, what can an observer still see, and what is hidden?'],
    nodes: [CLIENT, ROUTER, SERVER], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 443);
      return [
        t.open(),
        h.tls(t, 'www.example.com'),
        t.c('GET /account HTTP/1.1', h.tlsApp('HTTP', ['GET /account HTTP/1.1', 'Host: www.example.com', UA, 'Cookie: session=8f3a1c9e', 'Accept: text/html', '']),
          '和 HTTP 課程裡一樣的請求，但整段被加密成一筆 TLS 紀錄。路徑 /account 和 Cookie 都在密文裡，路上的人看不到。',
          'The same kind of request as in the HTTP course, but encrypted into one TLS record. The path /account and the cookie are inside the ciphertext, invisible to anyone on the path.', { enc: true }),
        t.s('HTTP/1.1 200 OK', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: #', 'Strict-Transport-Security: max-age=31536000', 'Set-Cookie: session=8f3a1c9e; Secure; HttpOnly', '', HTML]),
          '回應同樣加密。Strict-Transport-Security（HSTS）告訴瀏覽器：接下來一年連這個網站一律用 HTTPS，就算使用者輸入 http:// 也一樣。',
          'The response is encrypted too. Strict-Transport-Security (HSTS) tells the browser to use HTTPS for this site for the next year, even if the user types http://.', { enc: true }),
        h.note('r', ['旁觀者看得到什麼', 'What an observer sees'], '站在路由器的位置，看得到的只有：雙方 IP、埠號 443、ClientHello 裡的主機名稱（SNI）、封包大小與時間。看不到的有：網址路徑、標頭、Cookie、網頁內容。', 'From the router\'s position the visible facts are the two IP addresses, port 443, the hostname in the ClientHello (SNI), and packet sizes and timing. Hidden are the URL path, headers, cookies and page content.'),
        t.c('Alert: close_notify', h.tlsEnc('Alert', 19, ['Alert Level: warning (1)', 'Description: close_notify (0)']), '結束前，用戶端先送一個加密的 close_notify。這樣對方才能分辨「正常結束」和「連線被人從中截斷」。', 'Before finishing, the client sends an encrypted close_notify so the peer can tell a clean ending from a connection cut by an attacker.', { enc: true }),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ TLS 1.3 */
  add({
    id: 'tls', cat: 'web', layer: 'sec', name: 'TLS 1.3', full: ['傳輸層安全協定', 'Transport Layer Security'], port: 'TCP 443', rfc: 'RFC 8446',
    intro: ['TLS 要在一條任何人都能竊聽的線路上做到三件事：確認對方身分、協商出只有雙方知道的金鑰、之後的資料加密且防竄改。TLS 1.3 只用一個來回就完成。這門課把交握的每一則訊息拆開來看（TCP 連線已先建立）。',
      'TLS must achieve three things over a wire anyone can tap: prove who the server is, agree on keys only the two sides know, and then encrypt and authenticate all data. TLS 1.3 does it in one round trip. This course takes the handshake apart message by message (the TCP connection is already open).'],
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], ['s', 'server', ['伺服器', 'Server'], '203.0.113.10']], links: [['c', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 443); t.open();
      return [
        h.note('c', ['產生臨時金鑰', 'Generate an ephemeral key'], '用戶端先產生一組用完即丟的 X25519 金鑰對。私鑰留著，公鑰等一下放進 ClientHello。每次連線都換新的，所以就算伺服器的長期私鑰日後外洩，過去的連線也解不開（前向保密）。', 'The client first creates a throwaway X25519 key pair. The private half stays put; the public half goes into the ClientHello. A fresh pair per connection means that even if the server\'s long-term key leaks later, past sessions stay sealed (forward secrecy).'),
        t.c('ClientHello', h.tlsCH('www.example.com'), '用戶端一次把所有東西攤開：支援的加密套件、支援的版本（supported_versions 裡的 TLS 1.3）、想連的主機（server_name，即 SNI）、應用層協定（ALPN）以及金鑰交換公鑰（key_share）。展開下方的 Extensions 可以逐一看到。', 'The client lays everything out at once: cipher suites, supported versions (TLS 1.3 inside supported_versions), the hostname it wants (server_name, the SNI), application protocols (ALPN) and its key-exchange public key (key_share). Expand Extensions below to see each one.'),
        h.note('s', ['計算共同金鑰', 'Compute the shared secret'], '伺服器挑定加密套件，產生自己的臨時金鑰對，再用「自己的私鑰＋對方的公鑰」算出共同密值（ECDHE）。用戶端等一下會用相反的組合算出同一個值，旁觀者只看到兩把公鑰，算不出來。', 'The server picks a cipher suite, creates its own ephemeral key pair and combines its private key with the client\'s public key into a shared secret (ECDHE). The client will reach the same value from the opposite pair; an observer who sees only the two public keys cannot.'),
        t.s('ServerHello', h.tlsSH(), 'ServerHello 帶回選定的加密套件（TLS_AES_128_GCM_SHA256）和伺服器的公鑰。這是最後一則明文訊息。雙方接著用 HKDF 從共同密值推導出「交握金鑰」。', 'ServerHello returns the chosen cipher suite (TLS_AES_128_GCM_SHA256) and the server\'s public key. It is the last message sent in the clear. Both sides now run HKDF over the shared secret to derive the handshake keys.'),
        t.s('ChangeCipherSpec', h.bin('TLSv1.3', [['Content Type', 'u8', 20, 'ChangeCipherSpec (20)'], ['Legacy Record Version', 'x16', 0x0303, 'TLS 1.2 (0x0303)'], ['Record', 'lp16', [['Message', 'u8', 1]]]], { title: 'TLS Record Layer: ChangeCipherSpec (compatibility only)', cls: 'sec' }), '這一個位元組在 TLS 1.3 裡沒有任何作用，純粹是為了讓舊的防火牆和中介設備以為這是 TLS 1.2 而不擋下連線。協定為了相容現實世界而留下的痕跡。', 'This single byte does nothing in TLS 1.3. It exists so that old firewalls and middleboxes mistake the connection for TLS 1.2 and let it through: a scar left by real-world compatibility.'),
        t.s('{EncryptedExtensions}', h.tlsEnc('Handshake', 40, ['Handshake Type: EncryptedExtensions (8)', 'ALPN: http/1.1', 'server_name: acknowledged']), '從這裡開始全部加密。EncryptedExtensions 放的是不需要用來算金鑰的協商結果，例如選定的 ALPN。TLS 1.2 時這些都是明文。', 'Everything from here on is encrypted. EncryptedExtensions carries negotiation results that are not needed for key computation, such as the chosen ALPN. In TLS 1.2 these were sent in the clear.', { enc: true }),
        t.s('{Certificate}', h.tlsEnc('Handshake', 2580, ['Handshake Type: Certificate (11)', 'Certificate 1: CN=www.example.com (leaf, ECDSA P-256)', 'Certificate 2: intermediate CA', 'Subject Alternative Name: www.example.com, example.com']), '伺服器送出憑證鏈：自己的憑證加上中繼 CA 的憑證。憑證裡有伺服器的長期公鑰，並由 CA 簽名擔保「這把公鑰屬於 www.example.com」。在 TLS 1.3 裡連憑證都加密，旁觀者看不到。', 'The server sends its certificate chain: its own certificate plus the intermediate CA\'s. The certificate holds the server\'s long-term public key, vouched for by a CA signature saying "this key belongs to www.example.com." In TLS 1.3 even the certificate is encrypted.', { enc: true }),
        t.s('{CertificateVerify}', h.tlsEnc('Handshake', 96, ['Handshake Type: CertificateVerify (15)', 'Algorithm: ecdsa_secp256r1_sha256', 'Signature: over the hash of every handshake message so far']), '光有憑證不夠，憑證是公開的，誰都能拿來貼。伺服器必須用憑證對應的私鑰，對「到目前為止所有交握訊息的雜湊」簽名，證明自己真的持有私鑰。', 'A certificate alone proves nothing: it is public and anyone could replay it. The server must sign the hash of every handshake message so far with the matching private key, proving it really holds that key.', { enc: true }),
        t.s('{Finished}', h.tlsEnc('Handshake', 53, ['Handshake Type: Finished (20)', 'Verify Data: HMAC over the handshake transcript']), 'Finished 是對整段交握紀錄算出的 HMAC。只要中間有任何一個位元被改過（例如有人偷偷刪掉較強的加密套件），這個值就會對不上。', 'Finished is an HMAC over the whole handshake transcript. If a single bit was altered along the way, say an attacker removing the stronger cipher suites, the value will not match.', { enc: true }),
        h.note('c', ['驗證伺服器', 'Verify the server'], '用戶端依序檢查：憑證鏈能否一路追到系統內建信任的根 CA、憑證是否在有效期內、主機名稱是否相符、CertificateVerify 的簽章與 Finished 的 HMAC 是否正確。任何一項失敗就中斷連線。', 'The client checks, in order: that the chain leads to a root CA it trusts, that the certificate is within its validity period, that the hostname matches, and that the CertificateVerify signature and the Finished HMAC are correct. Any failure aborts the connection.'),
        t.c('{Finished}', h.tlsEnc('Handshake', 53, ['Handshake Type: Finished (20)', 'Verify Data: HMAC over the handshake transcript']), '用戶端也送出自己的 Finished。交握結束，雙方改用另一組「應用資料金鑰」。整個過程只花一個來回。', 'The client sends its own Finished. The handshake is over and both sides switch to a separate set of application keys. The whole thing took one round trip.', { enc: true }),
        t.s('{NewSessionTicket}', h.tlsEnc('Handshake', 250, ['Handshake Type: NewSessionTicket (4)', 'Ticket Lifetime: 7200 s', 'Ticket: opaque, encrypted by the server']), '伺服器順便發一張「票」。下次再連時出示這張票，就能跳過憑證驗證，甚至在第一個封包就帶上資料（0-RTT）。', 'The server also hands out a ticket. Presenting it on the next visit skips certificate validation and can even carry data in the very first packet (0-RTT).', { enc: true }),
        t.c('Application Data', h.tlsApp('HTTP', ['GET / HTTP/1.1', 'Host: www.example.com', '']), '真正的應用資料。每筆紀錄都用 AEAD 加密：同時保密又防竄改，結尾的 16 位元組就是驗證標籤。', 'Real application data. Each record is sealed with an AEAD cipher, giving secrecy and tamper detection together; the last 16 bytes are the authentication tag.', { enc: true }),
        t.s('Application Data', h.tlsApp('HTTP', ['HTTP/1.1 200 OK', 'Content-Type: text/plain', 'Content-Length: #', '', 'Hello over TLS 1.3']), '伺服器的加密回應。', 'The server\'s encrypted response.', { enc: true }),
        t.c('Alert: close_notify', h.tlsEnc('Alert', 19, ['Alert Level: warning (1)', 'Description: close_notify (0)']), '要結束時先送 close_notify，避免被人用偽造的 TCP FIN 截斷內容而不自知。', 'To finish, close_notify goes first, so a forged TCP FIN cannot silently truncate the data.', { enc: true })
      ];
    }
  });

  /* ------------------------------------------------------------------ DNS */
  add({
    id: 'dns', cat: 'web', layer: 'app', name: 'DNS', full: ['網域名稱系統', 'Domain Name System'], port: 'UDP 53', rfc: 'RFC 1034 · 1035',
    intro: ['DNS 把人記得住的名稱（www.example.com）換成機器用的 IP 位址。沒有任何一台伺服器知道全部答案：遞迴解析器從根開始一層一層問下去，再把結果快取起來。',
      'DNS turns names people remember (www.example.com) into the IP addresses machines use. No single server knows every answer: a recursive resolver asks its way down from the root, level by level, and caches what it learns.'],
    rows: 3,
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10', 0, .5], ['res', 'dns', ['遞迴解析器', 'Resolver'], '8.8.8.8', .46, .5],
      ['root', 'server', ['根伺服器', 'Root server'], '198.41.0.4', 1, 0], ['tld', 'server', ['.com 伺服器', '.com TLD'], '192.5.6.30', 1, .5], ['auth', 'server', ['權威伺服器', 'Authoritative'], '199.43.135.53', 1, 1]],
    links: [['c', 'res'], ['res', 'root'], ['res', 'tld'], ['res', 'auth']],
    build: function (h) {
      var q = ['www.example.com', 'A'];
      var u = h.udp('c', 'res', 53124, 53), a = h.udp('res', 'root', 41000, 53), b = h.udp('res', 'tld', 41001, 53), c = h.udp('res', 'auth', 41002, 53);
      return [
        u.c('Query  www.example.com A', h.dns({ id: 0x8c1f, q: q }), '用戶端問解析器：www.example.com 的 A 紀錄（IPv4 位址）是什麼？旗標 RD=1 的意思是「請你幫我查到底」。整個問題只有幾十個位元組，用 UDP 送出。', 'The client asks its resolver for the A record (IPv4 address) of www.example.com. The RD=1 flag means "please chase this to the end for me." The whole question is a few dozen bytes, sent over UDP.'),
        h.note('res', ['快取沒有', 'Cache miss'], '解析器先查快取。這次什麼都沒有，只好從頭開始。它唯一預先知道的是 13 組根伺服器的位址，那是寫在軟體裡的。', 'The resolver checks its cache first. This time it has nothing and must start from scratch. All it knows in advance are the addresses of the 13 root server identities, which ship with the software.'),
        a.c('Query  www.example.com A', h.dns({ id: 0x21a7, rd: false, q: q }), '解析器問根伺服器同一個問題。注意 RD=0：對上層伺服器只問「你知道什麼」，不要求對方代查。', 'The resolver puts the same question to a root server. Note RD=0: it asks upstream servers only what they know, not to look things up on its behalf.'),
        a.s('Referral → .com servers', h.dns({ id: 0x21a7, qr: 1, rd: false, q: q, ns: [['com', 'NS', 172800, 'a.gtld-servers.net']], ar: [['a.gtld-servers.net', 'A', 172800, '192.5.6.30']] }), '根伺服器不知道答案，但知道誰負責 .com。它回一個「轉介」：Authority 區是 .com 的名稱伺服器，Additional 區附上那台伺服器的 IP（稱為 glue）。Answer 區是空的。', 'The root does not know the answer but knows who runs .com. It returns a referral: the Authority section names the .com servers and the Additional section adds their IP (called glue). The Answer section is empty.'),
        b.c('Query  www.example.com A', h.dns({ id: 0x5d02, rd: false, q: q }), '解析器照著轉介，改問 .com 的伺服器。', 'Following the referral, the resolver asks a .com server.'),
        b.s('Referral → example.com NS', h.dns({ id: 0x5d02, qr: 1, rd: false, q: q, ns: [['example.com', 'NS', 172800, 'a.iana-servers.net']], ar: [['a.iana-servers.net', 'A', 172800, '199.43.135.53']] }), '.com 伺服器也不知道最終答案，但知道 example.com 這個網域是哪一台名稱伺服器在管，再轉介一次。', 'The .com server does not know the final answer either, but knows which name server is responsible for example.com, and refers the resolver once more.'),
        c.c('Query  www.example.com A', h.dns({ id: 0x77b3, rd: false, q: q }), '第三次發問，這次問的是 example.com 的權威伺服器。', 'The third query, this time to the authoritative server for example.com.'),
        c.s('Answer  203.0.113.10', h.dns({ id: 0x77b3, qr: 1, aa: 1, rd: false, q: q, an: [['www.example.com', 'A', 300, '203.0.113.10']] }), '權威伺服器給出真正的答案，並把 AA（Authoritative Answer）旗標設為 1：「這是我自己的資料，不是聽來的」。TTL 300 代表可以快取 300 秒。', 'The authoritative server gives the real answer and sets the AA (Authoritative Answer) flag: "this is my own data, not hearsay." TTL 300 allows caching for 300 seconds.'),
        u.s('Answer  203.0.113.10', h.dns({ id: 0x8c1f, qr: 1, ra: 1, q: q, an: [['www.example.com', 'A', 300, '203.0.113.10']] }), '解析器把答案交還給用戶端，Transaction ID 和當初的問題相同。用戶端只送出一個問題、收到一個答案，中間那三趟它完全不知道。', 'The resolver hands the answer back with the same Transaction ID as the original question. The client sent one question and got one answer; it never saw the three trips in between.'),
        h.note('res', ['寫入快取', 'Cache the answer'], '解析器把這三層結果都記下來。接下來 300 秒內任何人再問 www.example.com，它直接回答；兩天內問任何 .com 網域，也不用再打擾根伺服器。DNS 能撐起整個網際網路，靠的就是快取。', 'The resolver remembers all three layers. For the next 300 seconds anyone asking for www.example.com gets an instant reply, and for two days no .com lookup needs to bother the root. Caching is what lets DNS serve the whole internet.')
      ];
    }
  });

  /* ------------------------------------------------------------------ QUIC + HTTP/3 */
  add({
    id: 'quic', cat: 'web', layer: 'l4', name: 'QUIC · HTTP/3', full: ['建在 UDP 上的加密傳輸協定', 'Encrypted transport built on UDP'], port: 'UDP 443', rfc: 'RFC 9000 · 9001 · 9114',
    intro: ['QUIC 把 TCP 的可靠傳輸和 TLS 1.3 的加密合併成一個協定，跑在 UDP 上。連線建立與加密交握同時完成，各資料流互不阻塞，換網路也不斷線。HTTP/3 就是跑在 QUIC 上的 HTTP。',
      'QUIC merges TCP\'s reliability and TLS 1.3\'s encryption into one protocol on top of UDP. Connection setup and the crypto handshake happen together, streams do not block one another, and connections survive a change of network. HTTP/3 is HTTP running over QUIC.'],
    nodes: [CLIENT, ROUTER, SERVER], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var u = h.udp('c', 's', 50123, 443), dc = h.rnd(8), sc = h.rnd(8), sv = h.rnd(8);
      function long(type, tname, d, s, n, real) {
        var body = real ? ['Protected Payload', 'cut', [real, n]] : ['Protected Payload', 'rand', n];
        return h.bin('QUIC', [
          ['Header Byte', 'bits8', type, [['Header Form', 1, 'Long header (1)'], ['Fixed Bit', 1], ['Packet Type', 2, tname], ['Reserved', 2, 'masked by header protection'], ['Packet Number Length', 2, 'masked by header protection']]],
          ['Version', 'x32', 1, 'QUIC version 1 (0x00000001)'],
          ['Destination Connection ID', 'lp8', [['DCID', 'bytes', d]]], ['Source Connection ID', 'lp8', [['SCID', 'bytes', s]]]
        ].concat(type === 0xc0 ? [['Token Length', 'u8', 0]] : [], [['Length', 'x16', 0x4000 + (real || n) + 1, ((real || n) + 1) + ' (2-byte variable-length integer)'], ['Packet Number', 'u8', 0, 'encrypted on the wire'], body]),
          { title: 'QUIC ' + tname + ' packet (long header)', cls: 'l4' });
      }
      function short(n, dcid) {
        return h.bin('QUIC', [
          ['Header Byte', 'bits8', 0x40, [['Header Form', 1, 'Short header (0)'], ['Fixed Bit', 1], ['Spin Bit', 1], ['Reserved', 2, 'masked'], ['Key Phase', 1, 'masked'], ['Packet Number Length', 2, 'masked']]],
          ['Destination Connection ID', 'bytes', dcid], ['Packet Number', 'u8', 0, 'encrypted on the wire'], ['Protected Payload', 'rand', n]
        ], { title: 'QUIC 1-RTT packet (short header)', cls: 'l4' });
      }
      return [
        u.c('Initial: ClientHello', [long(0xc0, 'Initial', dc, sc, 48, 1162), h.virt('QUIC frames', ['CRYPTO frame: TLS 1.3 ClientHello', 'ClientHello extensions: SNI = www.example.com, ALPN = h3, key_share (x25519)', 'ClientHello extension: quic_transport_parameters', 'PADDING frames: datagram padded to 1200 bytes'])],
          '第一個封包就同時做兩件事：建立連線、開始 TLS 交握。TLS 的 ClientHello 放在 CRYPTO 訊框裡。Initial 封包必須填充到至少 1200 位元組，避免被拿來做放大攻擊。它雖然有加密，但金鑰是從封包上看得到的 Connection ID 推導的，只能防止中介設備亂改，不算保密。',
          'The very first packet does two jobs at once: it opens the connection and starts the TLS handshake. The TLS ClientHello rides in a CRYPTO frame. Initial packets must be padded to at least 1200 bytes so they cannot be used for amplification attacks. They are encrypted, but with keys derived from the visible Connection ID, which stops middleboxes meddling rather than providing secrecy.'),
        u.s('Initial + Handshake', [long(0xc0, 'Initial', sc, sv, 120), h.virt('QUIC frames', ['ACK frame: acknowledges packet 0', 'CRYPTO frame: TLS 1.3 ServerHello (key_share)']), long(0xe0, 'Handshake', sc, sv, 48, 1050), h.virt('QUIC frames', ['CRYPTO frame: EncryptedExtensions (ALPN = h3, transport parameters)', 'CRYPTO frame: Certificate, CertificateVerify, Finished'])],
          '伺服器把兩個 QUIC 封包塞進同一個 UDP 資料包（稱為 coalescing）：Initial 封包帶 ServerHello，Handshake 封包帶憑證與 Finished，後者已用交握金鑰加密。點下方色條可以看到兩個 QUIC 標頭。',
          'The server packs two QUIC packets into one UDP datagram (coalescing): an Initial packet with ServerHello and a Handshake packet with the certificate and Finished, the latter encrypted under the handshake keys. Tap the coloured bar below to see both QUIC headers.', { enc: true }),
        u.c('Handshake: Finished', [long(0xe0, 'Handshake', sv, sc, 60), h.virt('QUIC frames', ['ACK frame', 'CRYPTO frame: TLS 1.3 Finished'])], '用戶端驗證憑證後送出 Finished。一個來回，連線和加密都好了；用 TCP＋TLS 則需要兩個來回。', 'After validating the certificate the client sends Finished. One round trip and both the connection and the encryption are ready; TCP plus TLS needs two.', { enc: true }),
        u.c('HTTP/3  GET /', [short(118, sv), h.virt('QUIC frames', ['STREAM frame, stream 2 (control): HTTP/3 SETTINGS', 'STREAM frame, stream 0 (request): HTTP/3 HEADERS', ':method: GET', ':scheme: https', ':authority: www.example.com', ':path: /', 'user-agent: Mozilla/5.0 … Firefox/131.0'])],
          '用戶端不必等對方回覆，馬上用 1-RTT 封包（短標頭）送出請求。短標頭幾乎什麼都不露：沒有版本、沒有長度，連封包編號都加密。HTTP/3 的每個請求各用一條 QUIC 資料流，標頭以 QPACK 壓縮。',
          'Without waiting for a reply, the client sends its request in a 1-RTT packet (short header). The short header reveals almost nothing: no version, no length, and even the packet number is encrypted. Each HTTP/3 request gets its own QUIC stream, with headers compressed by QPACK.', { enc: true, proto: 'HTTP/3' }),
        u.s('HANDSHAKE_DONE', [short(64, sc), h.virt('QUIC frames', ['ACK frame', 'HANDSHAKE_DONE frame', 'NEW_CONNECTION_ID frame: spare connection IDs for migration', 'STREAM frame, stream 3 (control): HTTP/3 SETTINGS'])], '伺服器確認交握完成，並多發幾個備用的 Connection ID，之後換網路時會用到。', 'The server confirms the handshake and issues spare Connection IDs, which will matter if the client changes network.', { enc: true }),
        u.s('HTTP/3  200 OK', [short(210, sc), h.virt('QUIC frames', ['STREAM frame, stream 0, FIN: HTTP/3 HEADERS + DATA', ':status: 200', 'content-type: text/html; charset=utf-8', 'DATA: ' + HTML])], '回應走同一條資料流（stream 0），最後帶 FIN 表示這條流結束。若同時有多個請求，其中一條流掉了封包只會卡住那一條；TCP 上的 HTTP/2 則會全部一起卡住（隊頭阻塞）。', 'The response comes back on the same stream (stream 0) and ends with FIN. With many requests in flight, a lost packet stalls only its own stream; under HTTP/2 over TCP everything stalls together (head-of-line blocking).', { enc: true, proto: 'HTTP/3' }),
        u.c('ACK', [short(26, sv), h.virt('QUIC frames', ['ACK frame: ranges of packet numbers received'])], 'QUIC 自己做確認與重傳。封包編號永不重複使用，重傳的資料會放進新編號的封包，所以不會有 TCP 那種「這個 ACK 是在回哪一次傳送」的模糊問題。', 'QUIC does its own acknowledgment and retransmission. Packet numbers are never reused: retransmitted data goes into a packet with a new number, removing TCP\'s ambiguity about which transmission an ACK refers to.', { enc: true }),
        h.note('c', ['Wi-Fi 換成行動網路', 'Wi-Fi to mobile data'], '你走出家門，手機從 Wi-Fi 換到行動網路，IP 位址變了。TCP 連線是用「IP＋埠號」辨識的，一定會斷。QUIC 用 Connection ID 辨識連線，所以可以繼續。', 'You walk out the door and the phone moves from Wi-Fi to mobile data; its IP address changes. A TCP connection is identified by IP and port, so it would break. QUIC identifies connections by Connection ID, so this one carries on.'),
        u.c('PATH_CHALLENGE', [short(40, h.rnd(8)), h.virt('QUIC frames', ['PATH_CHALLENGE frame: 8 random bytes', 'Sent from the new IP address using a fresh Connection ID'])], '用戶端從新位址送出 PATH_CHALLENGE，並換用一個新的 Connection ID，免得旁觀者把新舊兩條路徑連在一起。', 'From the new address the client sends PATH_CHALLENGE, switching to a fresh Connection ID so observers cannot link the old path to the new one.', { enc: true, sip: '100.72.14.9' }),
        u.s('PATH_RESPONSE', [short(40, sc), h.virt('QUIC frames', ['PATH_RESPONSE frame: echoes the 8 bytes'])], '伺服器把那 8 個位元組原樣送回，證明新路徑是通的。連線遷移完成，下載沒有中斷。', 'The server echoes the 8 bytes, proving the new path works. Migration is complete and the download never stopped.', { enc: true, dip: '100.72.14.9' }),
        u.c('CONNECTION_CLOSE', [short(30, sv), h.virt('QUIC frames', ['CONNECTION_CLOSE frame: error code 0x0 (NO_ERROR)'])], '結束連線只要一個封包，不需要 TCP 那樣的四次揮手。', 'Closing takes a single packet; there is no four-way goodbye as in TCP.', { enc: true })
      ];
    }
  });

  /* ------------------------------------------------------------------ WebSocket */
  add({
    id: 'websocket', cat: 'web', layer: 'app', name: 'WebSocket', full: ['瀏覽器的雙向即時通道', 'Two-way real-time channel for browsers'], port: 'TCP 80 · 443', rfc: 'RFC 6455',
    intro: ['HTTP 只能由用戶端發問。聊天室、即時報價、多人協作需要伺服器隨時主動推送，WebSocket 的做法是：先用一個 HTTP 請求「升級」連線，之後這條 TCP 連線就變成雙向的訊息通道。',
      'In HTTP only the client may speak first. Chat, live prices and collaborative editing need the server to push at any moment. WebSocket starts with one HTTP request that upgrades the connection; from then on the TCP connection is a two-way message channel.'],
    nodes: [['c', 'laptop', ['瀏覽器', 'Browser'], '192.168.1.10'], ROUTER, ['s', 'server', ['聊天伺服器', 'Chat server'], '203.0.113.10']], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 80);
      function frame(op, opname, text, key) {
        var p = h.utf8(text), f = [
          ['FIN / Opcode', 'bits8', 0x80 | op, [['FIN', 1, 'Final fragment'], ['RSV1-3', 3, '0'], ['Opcode', 4, opname]]],
          ['MASK / Payload Length', 'bits8', (key ? 0x80 : 0) | p.length, [['MASK', 1, key ? 'Masked (client → server)' : 'Not masked (server → client)'], ['Payload Length', 7, p.length + ' bytes']]]
        ];
        if (key) { f.push(['Masking Key', 'bytes', key]); p = p.map(function (b, i) { return b ^ key[i % 4]; }); }
        if (p.length) f.push([key ? 'Masked Payload' : 'Payload', 'bytes', p, key ? '"' + text + '" XOR masking key' : '"' + text + '"']);
        return h.bin('WebSocket', f, 'WebSocket frame: ' + opname);
      }
      return [
        t.open(),
        t.c('GET /chat  Upgrade: websocket', h.text('HTTP', ['GET /chat HTTP/1.1', 'Host: chat.example.com', 'Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version: 13', 'Origin: https://chat.example.com', ''], 'Request Line'),
          '開頭是一個普通的 HTTP GET，但多了 Upgrade: websocket，意思是「我想把這條連線換成 WebSocket」。Sec-WebSocket-Key 是一段隨機值，用來確認對方真的懂 WebSocket，而不是一台把請求原封不動存起來的快取。',
          'It begins as an ordinary HTTP GET with one addition, Upgrade: websocket, meaning "I would like to switch this connection to WebSocket." Sec-WebSocket-Key is a random value that proves the other end truly speaks WebSocket and is not a cache replaying stored responses.'),
        t.s('101 Switching Protocols', h.text('HTTP', ['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=', ''], 'Status Line'),
          '伺服器回 101 表示同意。Sec-WebSocket-Accept 是把剛才的 Key 接上一段固定字串、做 SHA-1 再轉 Base64 的結果。這是 HTTP 的最後一句話，從下一個位元組開始，這條連線講的就是 WebSocket 訊框。',
          'The server agrees with 101. Sec-WebSocket-Accept is the key from before, joined to a fixed string, hashed with SHA-1 and Base64-encoded. That is the last HTTP spoken here: from the next byte on, the connection carries WebSocket frames.'),
        t.c('Text: "Hello"', frame(1, 'Text (1)', 'Hello', [0x37, 0xfa, 0x21, 0x3d]), '一個文字訊框只有 2 個位元組的標頭。用戶端送出的訊框必須用 4 位元組的隨機金鑰做 XOR 遮罩，目的不是加密，而是防止惡意網頁拼湊出像 HTTP 的位元組去毒害中間的快取代理。', 'A text frame has just a 2-byte header. Frames from the client must be XOR-masked with a random 4-byte key. This is not encryption: it stops a malicious page from crafting bytes that look like HTTP and poisoning caching proxies in between.'),
        t.s('Text: "Hi there"', frame(1, 'Text (1)', 'Hi there'), '伺服器送的訊框不需要遮罩，標頭 2 位元組加上內容就結束了。跟每則訊息都要帶幾百位元組標頭的 HTTP 相比，負擔小非常多。', 'Server frames are not masked: a 2-byte header plus the payload and nothing else. Compared with HTTP, which adds hundreds of header bytes to every message, the overhead is tiny.'),
        t.s('Text: "Bob joined"', frame(1, 'Text (1)', 'Bob joined'), '重點來了：伺服器可以在沒有任何請求的情況下主動推送。這正是 HTTP 做不到、WebSocket 存在的理由。', 'Here is the point: the server may push with no request at all. This is exactly what HTTP cannot do, and why WebSocket exists.'),
        t.s('Ping', frame(9, 'Ping (9)', ''), '連線閒置時，任一方可以送 Ping 確認對方還在，也順便讓 NAT 和防火牆不要把這條連線當成死的清掉。', 'When the connection is idle, either side can send a Ping to check the peer is alive, which also keeps NATs and firewalls from expiring the connection.'),
        t.c('Pong', frame(10, 'Pong (10)', '', [0x1c, 0x88, 0xa3, 0x5e]), '收到 Ping 必須回 Pong。這些控制訊框由瀏覽器自動處理，網頁上的 JavaScript 看不到。', 'A Ping must be answered with a Pong. Browsers handle these control frames automatically; page JavaScript never sees them.'),
        t.c('Close  1000', h.bin('WebSocket', [['FIN / Opcode', 'bits8', 0x88, [['FIN', 1], ['RSV1-3', 3, '0'], ['Opcode', 4, 'Close (8)']]], ['MASK / Payload Length', 'bits8', 0x82, [['MASK', 1], ['Payload Length', 7, '2 bytes']]], ['Masking Key', 'hex', '5a1b9c33'], ['Masked Payload', 'hex', '59f3', 'status 1000 (0x03e8) XOR masking key']], 'WebSocket frame: Close (8)'), '要關閉時送 Close 訊框，內含狀態碼 1000（正常關閉）。', 'To close, a Close frame is sent carrying status code 1000 (normal closure).'),
        t.s('Close  1000', h.bin('WebSocket', [['FIN / Opcode', 'bits8', 0x88, [['FIN', 1], ['RSV1-3', 3, '0'], ['Opcode', 4, 'Close (8)']]], ['MASK / Payload Length', 'bits8', 0x02, [['MASK', 1], ['Payload Length', 7, '2 bytes']]], ['Status Code', 'u16', 1000, '1000 (normal closure)']], 'WebSocket frame: Close (8)'), '對方回一個 Close 表示收到。雙方都送過 Close 之後，才關閉底下的 TCP 連線。', 'The peer answers with its own Close. Only after both have sent Close is the TCP connection underneath shut down.'),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ DNS over HTTPS */
  add({
    id: 'doh', cat: 'web', layer: 'sec', name: 'DNS over HTTPS', full: ['把 DNS 查詢藏進 HTTPS', 'DNS queries hidden inside HTTPS'], port: 'TCP 443', rfc: 'RFC 8484',
    intro: ['傳統 DNS 是明文的 UDP：咖啡廳的 Wi-Fi、你的電信業者，都看得到你查了哪些網域，甚至能竄改答案。DoH 把同樣的 DNS 訊息放進 HTTPS 裡傳，從外面看起來和一般上網沒有兩樣。',
      'Classic DNS is plaintext UDP: the café Wi-Fi and your ISP can see every domain you look up, and can even alter the answers. DoH carries the same DNS messages inside HTTPS, so from the outside it looks like any other web traffic.'],
    nodes: [CLIENT, ['r', 'router', ['電信業者', 'ISP'], '192.168.1.1'], ['s', 'dns', ['DoH 解析器', 'DoH resolver'], '1.1.1.1']], links: [['c', 'r'], ['r', 's']],
    build: function (h) {
      var u = h.udp('c', 's', 53124, 53), t = h.tcp('c', 's', 51514, 443), q = ['www.example.com', 'A'];
      return [
        u.c('Query  www.example.com A  (plain)', h.dns({ id: 0x8c1f, q: q }), '先看對照組：傳統 DNS。點開封包，網域名稱就明明白白寫在位元組裡，路上每一台設備都讀得到，也都能假冒回應。', 'First, the baseline: classic DNS. Open the packet and the domain name sits right there in the bytes, readable by every device on the path, any of which could also forge a reply.'),
        h.note('c', ['改用 DoH', 'Switch to DoH'], '現在改用 DoH。瀏覽器不再對 53 埠送 UDP，而是像連一般 HTTPS 網站一樣，連到解析器的 443 埠。', 'Now with DoH. Instead of UDP to port 53, the browser connects to the resolver\'s port 443 exactly as it would to any HTTPS website.'),
        t.open(),
        h.tls(t, 'cloudflare-dns.com', ['h2']),
        t.c('POST /dns-query', h.tlsEnc('HTTP/2', 126, ['HEADERS frame, stream 1', ':method: POST', ':scheme: https', ':authority: cloudflare-dns.com', ':path: /dns-query', 'accept: application/dns-message', 'content-type: application/dns-message', 'content-length: 33', 'DATA frame: DNS query in wire format', 'DNS Transaction ID: 0x0000 (zero, so responses cache well)', 'DNS Question: www.example.com  A']),
          'DNS 查詢被放在 HTTP POST 的本體裡，格式和 UDP 版本完全相同（application/dns-message），只是外面包了 HTTP/2 和 TLS。電信業者只看得到你連了某個 DoH 服務，看不到你查什麼。',
          'The DNS query travels in the body of an HTTP POST, in exactly the same wire format as the UDP version (application/dns-message), merely wrapped in HTTP/2 and TLS. The ISP sees a connection to a DoH service but not what you asked.', { enc: true }),
        t.s('200 OK  (DNS answer)', h.tlsEnc('HTTP/2', 112, ['HEADERS frame, stream 1', ':status: 200', 'content-type: application/dns-message', 'cache-control: max-age=300', 'DATA frame: DNS response in wire format', 'DNS Answer: www.example.com  A  203.0.113.10  (TTL 300)']),
          '答案放在 HTTP 回應裡。HTTP 的 cache-control 會對應 DNS 的 TTL。TLS 同時保證了答案沒被竄改，而且確實來自你選的那個解析器。',
          'The answer returns in the HTTP response; HTTP cache-control mirrors the DNS TTL. TLS also guarantees the answer was not altered and really came from the resolver you chose.', { enc: true }),
        h.note('r', ['代價與爭議', 'Costs and controversy'], '隱私提高了，但「看得到你所有查詢的人」只是從電信業者換成 DoH 業者。公司與家長監護用 DNS 做的過濾也會被繞過。多了 TCP 與 TLS 交握，第一次查詢比較慢，之後重用連線就還好。', 'Privacy improves, yet the party who sees all your lookups has merely moved from the ISP to the DoH provider. DNS-based filtering by companies and parents is bypassed too. The extra TCP and TLS handshakes slow the first lookup, though later ones reuse the connection.')
      ];
    }
  });

  /* ------------------------------------------------------------------ DNSSEC */
  add({
    id: 'dnssec', cat: 'web', layer: 'sec', name: 'DNSSEC', full: ['DNS 安全擴充：替答案加上數位簽章', 'DNS Security Extensions: signed answers'], port: 'UDP 53', rfc: 'RFC 4033–4035',
    intro: ['一般的 DNS 回應沒有任何防偽，誰搶先回答就信誰。DNSSEC 不加密，而是讓每個區域用私鑰替紀錄簽名，並由上一層為下一層的金鑰背書，形成一條一路通到根的信任鏈。',
      'An ordinary DNS reply has no protection against forgery: whoever answers first is believed. DNSSEC does not encrypt. Instead each zone signs its records with a private key, and each parent vouches for its child\'s key, forming a chain of trust all the way to the root.'],
    rows: 2,
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10', 0, .5], ['res', 'dns', ['驗證解析器', 'Validating resolver'], '8.8.8.8', .46, .5],
      ['tld', 'server', ['.com 伺服器', '.com TLD'], '192.5.6.30', 1, .02], ['auth', 'server', ['example.com', 'example.com'], '199.43.135.53', 1, .98]],
    links: [['c', 'res'], ['res', 'tld'], ['res', 'auth']],
    build: function (h) {
      var u = h.udp('c', 'res', 53124, 53), a = h.udp('res', 'auth', 41002, 53), b = h.udp('res', 'tld', 41001, 53);
      var q = ['www.example.com', 'A'], qk = ['example.com', 'DNSKEY'], qd = ['example.com', 'DS'];
      var inc = Date.UTC(2026, 10, 1) / 1000, exp = Date.UTC(2026, 11, 1) / 1000;
      function rrsig(owner, covered, tnum, labels, tag, signer) {
        return [owner, 'RRSIG', 300, [['Type Covered', 'u16', tnum, covered], ['Algorithm', 'u8', 13, 'ECDSAP256SHA256 (13)'], ['Labels', 'u8', labels], ['Original TTL', 'u32', 300],
          ['Signature Expiration', 'u32', exp, '2026-12-01 00:00 UTC'], ['Signature Inception', 'u32', inc, '2026-11-01 00:00 UTC'], ['Key Tag', 'u16', tag], ["Signer's Name", 'name', signer], ['Signature', 'rand', 64]], 'covers ' + covered + ', key tag ' + tag];
      }
      function dnskey(flags, role) { return ['example.com', 'DNSKEY', 3600, [['Flags', 'u16', flags, flags + ' (' + role + ')'], ['Protocol', 'u8', 3], ['Algorithm', 'u8', 13, 'ECDSAP256SHA256 (13)'], ['Public Key', 'rand', 64]], role]; }
      return [
        u.c('Query  www.example.com A', h.dns({ id: 0x8c1f, q: q }), '用戶端照常發問。驗證的苦工由解析器負責。', 'The client asks as usual. The validating resolver does the hard work.'),
        a.c('Query  A  (DO=1)', h.dns({ id: 0x77b3, rd: false, q: q, edns: 1, do: 1 }), '解析器向權威伺服器發問時，在 EDNS 選項裡把 DO（DNSSEC OK）設為 1：「請把簽章一起給我」。（為了聚焦，這裡省略了從根一路轉介下來的過程，可參考 DNS 課程。）', 'When the resolver asks the authoritative server it sets DO (DNSSEC OK) in the EDNS option: "send the signatures too." (The referrals down from the root are omitted here to stay focused; see the DNS course.)'),
        a.s('A + RRSIG', h.dns({ id: 0x77b3, qr: 1, aa: 1, rd: false, q: q, edns: 1, do: 1, an: [['www.example.com', 'A', 300, '203.0.113.10'], rrsig('www.example.com', 'A', 1, 3, 31406, 'example.com')] }), '回應除了 A 紀錄，多了一筆 RRSIG：這是 example.com 用它的區域簽署金鑰（ZSK）對 A 紀錄做的數位簽章，上面寫明有效期間和用的是哪一把金鑰（Key Tag 31406）。', 'Besides the A record the reply now carries an RRSIG: a digital signature over the A record made with example.com\'s zone signing key (ZSK), stating its validity window and which key made it (key tag 31406).'),
        a.c('Query  DNSKEY', h.dns({ id: 0x77b4, rd: false, q: qk, edns: 1, do: 1 }), '要驗簽章就需要公鑰，於是解析器再問 example.com 的 DNSKEY。', 'Checking a signature requires the public key, so the resolver asks for example.com\'s DNSKEY records.'),
        a.s('DNSKEY ×2 + RRSIG', h.dns({ id: 0x77b4, qr: 1, aa: 1, rd: false, q: qk, edns: 1, do: 1, an: [dnskey(256, 'Zone Signing Key'), dnskey(257, 'Key Signing Key'), rrsig('example.com', 'DNSKEY', 48, 2, 45620, 'example.com')] }), '回來兩把公鑰：ZSK（旗標 256）用來簽一般紀錄；KSK（旗標 257）只用來簽這組金鑰本身。分成兩把，是為了讓常用的 ZSK 可以經常更換，而不必每次都驚動上層。', 'Two public keys come back: the ZSK (flags 256) signs ordinary records, and the KSK (flags 257) signs only this key set. Splitting them lets the busy ZSK be rotated often without involving the parent zone each time.'),
        h.note('res', ['驗章，但還不夠', 'Verified, but not enough'], '解析器用 ZSK 驗過 A 紀錄的簽章，沒問題。但攻擊者也可以自己生一組金鑰、自己簽名、一起偽造。所以關鍵問題是：憑什麼相信這把 KSK 真的是 example.com 的？', 'The resolver verifies the A record\'s signature with the ZSK, and it checks out. But an attacker could generate their own keys, sign with them and forge the lot. The real question is: why believe this KSK truly belongs to example.com?'),
        b.c('Query  example.com DS', h.dns({ id: 0x5d02, rd: false, q: qd, edns: 1, do: 1 }), '答案在上一層。解析器向 .com 詢問 example.com 的 DS 紀錄。', 'The answer lives one level up. The resolver asks .com for example.com\'s DS record.'),
        b.s('DS + RRSIG', h.dns({ id: 0x5d02, qr: 1, aa: 1, rd: false, q: qd, edns: 1, do: 1, an: [['example.com', 'DS', 86400, [['Key Tag', 'u16', 45620], ['Algorithm', 'u8', 13, 'ECDSAP256SHA256 (13)'], ['Digest Type', 'u8', 2, 'SHA-256 (2)'], ['Digest', 'rand', 32]], 'digest of the KSK'], ['example.com', 'RRSIG', 86400, [['Type Covered', 'u16', 43, 'DS'], ['Algorithm', 'u8', 13, 'ECDSAP256SHA256 (13)'], ['Labels', 'u8', 2], ['Original TTL', 'u32', 86400], ['Signature Expiration', 'u32', exp, '2026-12-01 00:00 UTC'], ['Signature Inception', 'u32', inc, '2026-11-01 00:00 UTC'], ['Key Tag', 'u16', 19718], ["Signer's Name", 'name', 'com'], ['Signature', 'rand', 64]], 'covers DS, signed by com']] }), 'DS 紀錄是 example.com 那把 KSK 的雜湊值，存放在 .com 區域裡，並由 .com 簽名。也就是說，是 .com 在替 example.com 的金鑰背書。', 'The DS record is a hash of example.com\'s KSK, stored in the .com zone and signed by .com. In other words, .com vouches for example.com\'s key.'),
        h.note('res', ['信任鏈接上了', 'The chain of trust closes'], '解析器把 KSK 做雜湊，和 DS 比對，一致。接著用同樣的方法驗證 .com 的金鑰（根區域裡有 .com 的 DS），一路往上到根。根的公鑰是預先裝在解析器裡的「信任錨」，鏈條到此為止。', 'The resolver hashes the KSK and compares it with the DS: they match. It validates .com\'s key the same way (the root zone holds a DS for .com), and so on upward. The root\'s public key is the trust anchor pre-installed in the resolver, where the chain ends.'),
        u.s('Answer  (AD=1)', h.dns({ id: 0x8c1f, qr: 1, ra: 1, ad: 1, q: q, an: [['www.example.com', 'A', 300, '203.0.113.10']] }), '全部驗過，解析器回覆用戶端並把 AD（Authentic Data）旗標設為 1。如果中間任何一個簽章對不上，解析器會回 SERVFAIL，寧可查不到也不給假答案。', 'Everything validated, so the resolver replies with the AD (Authentic Data) flag set. Had any signature failed, it would return SERVFAIL: better no answer than a forged one.')
      ];
    }
  });
})();
