/*! Protocol Atlas — courses: mail, files & remote access. MIT License. */
(function () {
  'use strict';
  var add = PX.add;
  var NET = ['i', 'cloud', ['網際網路', 'Internet'], ''];
  var P = { plain: true };

  /* ------------------------------------------------------------------ SMTP */
  add({
    id: 'smtp', cat: 'apps', layer: 'app', name: 'SMTP', full: ['簡易郵件傳輸協定：把信寄出去', 'Simple Mail Transfer Protocol'], port: 'TCP 25 · 587', rfc: 'RFC 5321',
    intro: ['SMTP 負責「寄信」：把一封信從一台郵件伺服器交給下一台。它是 1982 年的設計，整段對話都是看得懂的英文指令與三位數回覆碼，像兩個人在講電話。',
      'SMTP handles sending mail: passing a message from one mail server to the next. Designed in 1982, the whole conversation is readable English commands and three-digit reply codes, like two people on the phone.'],
    nodes: [['c', 'mail', ['寄件伺服器', 'Sending server'], '198.51.100.25'], NET, ['s', 'mail', ['收件伺服器', 'Receiving server'], '203.0.113.25']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 40122, 25);
      function C(l, zh, en) { return t.c(l, h.text('SMTP', [l], 'Command', P), zh, en); }
      function S(lines, zh, en) { return t.s(lines[lines.length - 1], h.text('SMTP', lines, 'Reply', P), zh, en); }
      return [
        t.open(),
        S(['220 mx.example.net ESMTP Postfix'], '和 HTTP 不同，SMTP 是伺服器先開口。220 表示「服務就緒」。回覆碼的第一位數最重要：2 成功、3 請繼續、4 暫時失敗（晚點再試）、5 永久失敗。', 'Unlike HTTP, in SMTP the server speaks first. 220 means "service ready." The first digit of a reply code matters most: 2 success, 3 go on, 4 temporary failure (retry later), 5 permanent failure.'),
        C('EHLO mail.example.org', '寄件端報上自己的名字。EHLO（Extended HELLO）同時是在問：「你支援哪些擴充功能？」', 'The sender introduces itself. EHLO (Extended HELLO) also asks: "which extensions do you support?"'),
        S(['250-mx.example.net', '250-SIZE 35882577', '250-STARTTLS', '250 8BITMIME'], '伺服器列出支援的擴充，每行一項，最後一行用空格取代連字號表示結束。看到 STARTTLS 時，現實中的伺服器會立刻把連線升級成 TLS；這裡為了讓你看得到內容，維持明文。', 'The server lists its extensions one per line; the last line uses a space instead of a hyphen. On seeing STARTTLS a real server would upgrade to TLS right away; we stay in plaintext here so you can read what follows.'),
        C('MAIL FROM:<alice@example.org>', '開始一筆郵件交易，先聲明「信封上的寄件人」，退信會寄到這裡。', 'A mail transaction begins by declaring the envelope sender, where bounces will go.'),
        S(['250 2.1.0 Ok'], '伺服器接受這個寄件人。', 'The server accepts the sender.'),
        C('RCPT TO:<bob@example.net>', '再聲明「信封上的收件人」。有多位收件人就重複送多次 RCPT TO。', 'Next comes the envelope recipient. Several recipients mean several RCPT TO commands.'),
        S(['250 2.1.5 Ok'], '伺服器確認這個信箱歸它管。如果信箱不存在，會回 550。', 'The server confirms the mailbox is one of its own. A missing mailbox would get 550.'),
        C('DATA', '信封寫好了，寄件端表示接下來要送信件內容。', 'The envelope is complete; the sender announces that the message content comes next.'),
        S(['354 End data with <CR><LF>.<CR><LF>'], '354 是「請繼續」：開始傳吧，用單獨一行的句點表示結束。', '354 means "go ahead": send the content and finish with a line containing only a dot.'),
        t.c('Message + "."', h.text('SMTP', ['From: Alice <alice@example.org>', 'To: Bob <bob@example.net>', 'Subject: Lunch on Friday?', 'Date: Mon, 16 Nov 2026 09:24:00 +0800', 'Message-ID: <20261116.4f1b22@mail.example.org>', '', 'Hi Bob,', 'Are you free for lunch on Friday?', '.']),
          '這才是信件本身：標頭、空行、內文。注意這裡的 From: 和剛才的 MAIL FROM 是兩回事，SMTP 並不檢查兩者是否一致，所以偽造寄件人非常容易。SPF、DKIM、DMARC 就是後來為了補這個洞而加上的。',
          'This is the message itself: headers, a blank line, then the body. Notice that this From: and the earlier MAIL FROM are separate things, and SMTP never checks that they agree, which is why forging a sender is so easy. SPF, DKIM and DMARC were added later to close that gap.'),
        S(['250 2.0.0 Ok: queued as 4F1B22C0A3'], '伺服器回 250 的那一刻，這封信的責任就正式移交給收件伺服器了。它給了一個佇列編號方便日後追查。', 'The moment the server says 250, responsibility for the message passes to the receiving server. It returns a queue ID for later tracing.'),
        C('QUIT', '沒有其他信要寄，禮貌地道別。', 'With no more mail to send, a polite goodbye.'),
        S(['221 2.0.0 Bye'], '伺服器回 221，接著關閉連線。', 'The server replies 221 and then closes the connection.'),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ POP3 */
  add({
    id: 'pop3', cat: 'apps', layer: 'app', name: 'POP3', full: ['郵局協定：把信下載回來', 'Post Office Protocol version 3'], port: 'TCP 110 · 995', rfc: 'RFC 1939',
    intro: ['POP3 的想法很單純：連上郵局、把信全部領回家、從郵局刪掉。信只存在你的電腦上，適合單一裝置，但手機和電腦之間不會同步。',
      'POP3 is a simple idea: connect to the post office, take all your mail home, delete it from the server. Mail then lives on your computer only, which suits a single device but never syncs between phone and laptop.'],
    nodes: [['c', 'laptop', ['郵件程式', 'Mail app'], '192.168.1.10'], NET, ['s', 'mail', ['POP3 伺服器', 'POP3 server'], '203.0.113.110']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 110);
      function C(l, zh, en) { return t.c(l.replace(/^PASS .*/, 'PASS ••••••••'), h.text('POP3', [l], 'Command', P), zh, en); }
      function S(lines, zh, en) { return t.s(lines[0], h.text('POP3', lines, 'Response', P), zh, en); }
      return [
        t.open(),
        S(['+OK POP3 server ready <1896.697170952@pop.example.net>'], '伺服器先打招呼。POP3 的回應只有兩種開頭：+OK 或 -ERR。', 'The server greets first. POP3 responses start with one of only two things: +OK or -ERR.'),
        C('USER bob', '先送帳號。', 'The account name goes first.'),
        S(['+OK'], '伺服器要你接著送密碼。', 'The server waits for the password.'),
        C('PASS correct-horse-battery', '密碼以明文傳送。點開封包看看位元組，密碼就直接躺在裡面。所以現在一律用 995 埠的 POP3S，把整段對話包進 TLS。', 'The password crosses the network in plaintext. Open the packet and look at the bytes: it is right there. That is why POP3S on port 995, which wraps the whole dialogue in TLS, is the norm today.'),
        S(["+OK bob's maildrop has 2 messages (840 octets)"], '登入成功，進入「交易狀態」。伺服器同時把信箱鎖住，避免別的連線同時更動。', 'Login succeeds and the session enters the transaction state. The server also locks the mailbox so no other session can change it.'),
        C('STAT', '問信箱裡有幾封信、總共多大。', 'Ask how many messages there are and their total size.'),
        S(['+OK 2 840'], '兩封信，共 840 位元組。', 'Two messages, 840 bytes in total.'),
        C('RETR 1', '下載第 1 封。', 'Download message 1.'),
        S(['+OK 172 octets', 'From: Alice <alice@example.org>', 'To: Bob <bob@example.net>', 'Subject: Lunch on Friday?', '', 'Hi Bob,', 'Are you free for lunch on Friday?', '.'], '伺服器把整封信原樣送回，最後用單獨一行句點表示結束，和 SMTP 的 DATA 是同一個慣例。', 'The server returns the whole message verbatim and ends with a line containing only a dot, the same convention as SMTP DATA.'),
        C('DELE 1', '領回家了，就把伺服器上的那份標記為刪除。', 'Now that it is home, mark the server copy for deletion.'),
        S(['+OK message 1 deleted'], '此時只是「標記」，還沒真的刪。如果連線在這裡意外中斷，信還會留著。', 'This is only a mark; nothing is removed yet. If the connection dropped here the message would survive.'),
        C('QUIT', '結束對話。', 'End the session.'),
        S(['+OK POP3 server signing off (1 message left)'], '收到 QUIT 才進入「更新狀態」：真正刪除被標記的信、釋放信箱鎖。', 'Only on QUIT does the server enter the update state: marked messages are really deleted and the mailbox lock is released.'),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ IMAP */
  add({
    id: 'imap', cat: 'apps', layer: 'app', name: 'IMAP', full: ['網際網路訊息存取協定：信留在伺服器上', 'Internet Message Access Protocol'], port: 'TCP 143 · 993', rfc: 'RFC 9051',
    intro: ['IMAP 和 POP3 相反：信一直留在伺服器上，用戶端只是「遙控」信箱。已讀、資料夾、旗標都存在伺服器，所以手機讀過的信，電腦上也顯示已讀。',
      'IMAP is the opposite of POP3: mail stays on the server and the client merely operates the mailbox remotely. Read status, folders and flags live on the server, so a message read on the phone shows as read on the laptop.'],
    nodes: [['c', 'phone', ['郵件 App', 'Mail app'], '192.168.1.23'], NET, ['s', 'mail', ['IMAP 伺服器', 'IMAP server'], '203.0.113.143']], links: [['c', 'i', 'wifi'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 143);
      function C(l, zh, en) { return t.c(l.replace(/LOGIN bob .*/, 'LOGIN bob ••••••••'), h.text('IMAP', [l], 'Command', P), zh, en); }
      function S(lines, lab, zh, en) { return t.s(lab || lines[lines.length - 1], h.text('IMAP', lines, 'Response', P), zh, en); }
      return [
        t.open(),
        S(['* OK [CAPABILITY IMAP4rev2 STARTTLS IDLE AUTH=PLAIN] Dovecot ready.'], null, '伺服器的問候。星號開頭代表「未標記回應」：不是在回答某個特定指令，而是伺服器主動告知的資訊。', 'The server\'s greeting. A leading asterisk marks an untagged response: not the answer to any particular command but information the server volunteers.'),
        C('a1 LOGIN bob correct-horse-battery', '每個指令前面都有一個用戶端自訂的標籤（a1）。因為 IMAP 允許同時送出好幾個指令，回應要靠標籤來配對。', 'Every command starts with a tag chosen by the client (a1). IMAP allows several commands to be in flight at once, and the tag is how replies are matched to them.'),
        S(['a1 OK [CAPABILITY IMAP4rev2 IDLE MOVE UIDPLUS] Logged in'], null, '帶著同一個標籤 a1 的 OK，代表那個指令完成了。', 'An OK carrying the same tag, a1, means that command has completed.'),
        C('a2 SELECT INBOX', '打開收件匣。', 'Open the inbox.'),
        S(['* FLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft)', '* 2 EXISTS', '* OK [UIDVALIDITY 1700000000] UIDs valid', '* OK [UIDNEXT 3] Predicted next UID', 'a2 OK [READ-WRITE] SELECT completed'], 'a2 OK  (2 EXISTS)', '伺服器先用一串未標記回應描述這個信箱的狀態（有 2 封信、可用的旗標、下一個 UID），最後才用 a2 OK 收尾。', 'The server first describes the mailbox in a run of untagged responses (2 messages, the available flags, the next UID) and only then closes with a2 OK.'),
        C('a3 FETCH 2 (FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT)])', 'IMAP 最大的優點：可以只抓需要的部分。這裡只要第 2 封信的旗標、寄件人和主旨，用來顯示列表，不必下載整封信和附件。', 'IMAP\'s great strength: fetch only what you need. Here that is just the flags, sender and subject of message 2, enough to draw the list without downloading the whole message and its attachments.'),
        S(['* 2 FETCH (FLAGS () BODY[HEADER.FIELDS (FROM SUBJECT)] {62}', 'From: Alice <alice@example.org>', 'Subject: Lunch on Friday?', '', ')', 'a3 OK Fetch completed.'], 'a3 OK  (FETCH data)', '{62} 是「接下來有 62 個位元組的原始資料」的意思，這樣內容裡就算有引號或換行也不會搞混。FLAGS () 是空的，代表這封信還沒讀過。', '{62} announces "62 bytes of raw data follow", so quotes or line breaks inside the content cause no confusion. FLAGS () is empty, meaning the message is unread.'),
        C('a4 STORE 2 +FLAGS (\\Seen)', '使用者點開了這封信，App 請伺服器把它標成已讀。', 'The user opens the message, so the app asks the server to mark it as read.'),
        S(['* 2 FETCH (FLAGS (\\Seen))', 'a4 OK Store completed.'], null, '已讀狀態存在伺服器上。你的其他裝置下次同步時就會看到。', 'The read status now lives on the server; your other devices will see it at their next sync.'),
        C('a5 IDLE', '沒事做了。與其每隔幾分鐘來問一次有沒有新信，App 送出 IDLE：「我在這裡等，有事請叫我」。', 'Nothing more to do. Rather than polling every few minutes, the app sends IDLE: "I will wait here; tell me if anything happens."'),
        S(['+ idling'], null, '加號開頭是「請繼續」的回應。連線保持開啟、安靜等待。', 'A leading plus sign is a continuation response. The connection stays open and silent.'),
        S(['* 3 EXISTS'], null, '幾分鐘後有新信進來，伺服器主動推一行：現在有 3 封了。手機上的新信通知就是這樣來的。', 'Minutes later new mail arrives and the server pushes one line: there are now 3 messages. This is where the notification on your phone comes from.'),
        C('DONE', 'App 結束等待（注意 DONE 沒有標籤，因為它是 a5 的延續）。接著就可以去抓新信了。', 'The app stops waiting (DONE has no tag, since it continues command a5) and may now fetch the new message.'),
        S(['a5 OK Idle terminated'], null, 'IDLE 指令到此才算完成。', 'Only now is the IDLE command complete.'),
        C('a6 LOGOUT', '登出。', 'Log out.'),
        S(['* BYE Logging out', 'a6 OK Logout completed.'], null, '伺服器道別。信都還好好地留在伺服器上。', 'The server says goodbye. All the mail remains safely on the server.'),
        t.close()
      ];
    }
  });

  /* ------------------------------------------------------------------ FTP */
  add({
    id: 'ftp', cat: 'apps', layer: 'app', name: 'FTP', full: ['檔案傳輸協定：兩條連線各司其職', 'File Transfer Protocol'], port: 'TCP 21 + data', rfc: 'RFC 959',
    intro: ['FTP 最特別的地方是用兩條 TCP 連線：一條「控制連線」下指令，另一條「資料連線」專門傳檔案內容。這個設計在 1971 年很合理，遇上後來的防火牆和 NAT 卻處處碰壁。',
      'FTP\'s peculiarity is that it uses two TCP connections: a control connection for commands and a separate data connection for file contents. Sensible in 1971, the design has fought firewalls and NAT ever since.'],
    nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], NET, ['s', 'server', ['FTP 伺服器', 'FTP server'], '203.0.113.21']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 21), d = h.tcp('c', 's', 51600, 50000);
      function C(l, zh, en) { return t.c(l.replace(/^PASS .*/, 'PASS ••••••••'), h.text('FTP', [l], 'Command', P), zh, en); }
      function S(l, zh, en) { return t.s(l, h.text('FTP', [l], 'Reply', P), zh, en); }
      return [
        t.open(),
        S('220 FTP server ready', '控制連線（21 埠）建立後，伺服器先回 220。FTP 的回覆碼體系和 SMTP 是同一套。', 'Once the control connection (port 21) is up the server replies 220. FTP uses the same reply-code scheme as SMTP.'),
        C('USER alice', '送出帳號。', 'Send the user name.'),
        S('331 Please specify the password', '3 開頭表示「還需要更多資訊」。', 'A leading 3 means "more information needed."'),
        C('PASS correct-horse-battery', '密碼同樣是明文。FTP 完全沒有加密，要安全請改用 SFTP（走 SSH）或 FTPS（走 TLS）。', 'The password is plaintext again. FTP has no encryption at all; for safety use SFTP (over SSH) or FTPS (over TLS).'),
        S('230 Login successful', '登入成功。', 'Logged in.'),
        C('PASV', '要傳檔案之前，得先約好資料連線怎麼建。PASV 是「被動模式」：請伺服器開一個埠等我，由我連過去。這是今天的主流，因為用戶端通常躲在 NAT 後面，伺服器連不進來。', 'Before any file moves, the two sides must agree how to build the data connection. PASV is passive mode: "open a port and wait; I will connect to you." It is the norm today because clients usually sit behind NAT where the server cannot reach them.'),
        S('227 Entering Passive Mode (203,0,113,21,195,80)', '伺服器回覆六個數字：前四個是 IP，後兩個是埠號，要自己算：195 × 256 + 80 = 50000。把 IP 位址寫在應用層內容裡，正是 FTP 難以穿越 NAT 的原因。', 'The server answers with six numbers: four for the IP and two for the port, which you must compute yourself: 195 × 256 + 80 = 50000. Putting an IP address inside the application data is precisely why FTP struggles with NAT.'),
        d.syn('用戶端另外開一條 TCP 連線到伺服器的 50000 埠。看封包裡的埠號：這是全新的連線，和控制連線無關。', 'The client opens a second TCP connection, to port 50000 on the server. Check the ports in the packet: this is a brand-new connection, separate from the control one.'),
        d.synack('伺服器接受資料連線。', 'The server accepts the data connection.'),
        d.ack('資料連線就緒，但還是空的，等控制連線下指令。', 'The data connection is ready but idle, waiting for a command on the control connection.'),
        C('RETR readme.txt', '回到控制連線，下達「取回檔案」的指令。', 'Back on the control connection, the client gives the retrieve command.'),
        S('150 Opening BINARY mode data connection for readme.txt (44 bytes)', '1 開頭是「初步回覆」：動作開始了，但還沒結束，稍後會有另一個回覆。', 'A leading 1 is a preliminary reply: the action has started but is not finished, and another reply will follow.'),
        d.s('File data (44 bytes)', h.bin('FTP-DATA', [['File Contents', 'str', 'Protocol Atlas test file.\nHave a nice day.\n\n', 'readme.txt, 44 bytes']], 'FTP Data: raw file bytes, no framing'), '檔案內容走資料連線，而且沒有任何標頭或格式，就是原始位元組。', 'The file contents travel on the data connection with no header or framing whatsoever: just raw bytes.'),
        d.fin('s', '那用戶端怎麼知道檔案傳完了？伺服器直接關閉資料連線，「連線結束」就等於「檔案結束」。每傳一個檔案（或列一次目錄）都要重新開一條資料連線。', 'How does the client know the file is complete? The server simply closes the data connection: end of connection means end of file. Every file transfer, and every directory listing, needs a fresh data connection.'),
        S('226 Transfer complete', '控制連線上再補一個最終回覆，確認傳輸成功。', 'A final reply on the control connection confirms the transfer succeeded.'),
        C('QUIT', '結束。', 'Finish.'),
        S('221 Goodbye', '伺服器道別並關閉控制連線。', 'The server says goodbye and closes the control connection.')
      ];
    }
  });

  /* ------------------------------------------------------------------ SSH */
  add({
    id: 'ssh', cat: 'apps', layer: 'sec', name: 'SSH', full: ['安全外殼協定：加密的遠端登入', 'Secure Shell'], port: 'TCP 22', rfc: 'RFC 4251–4254',
    intro: ['SSH 讓你在不安全的網路上安全地登入遠端主機。它自己完成金鑰交換與加密，不依賴 TLS，也不依賴憑證機構：伺服器的身分是靠你第一次連線時記下的「主機金鑰」來確認。',
      'SSH lets you log in to a remote machine safely across an unsafe network. It performs its own key exchange and encryption, relying on neither TLS nor certificate authorities: the server is identified by the host key you remembered on first contact.'],
    nodes: [['c', 'laptop', ['你的電腦', 'Your laptop'], '192.168.1.10'], NET, ['s', 'server', ['遠端主機', 'Remote host'], '203.0.113.22']], links: [['c', 'i'], ['i', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 51514, 22);
      function pkt(name, payload) {
        var n = h.size(payload), pad = 8 - ((5 + n) % 8); if (pad < 4) pad += 8;
        return h.bin('SSH', [['Packet Length', 'u32', 1 + n + pad], ['Padding Length', 'u8', pad], ['Payload', 'group', payload, name], ['Random Padding', 'rand', pad]], { title: 'SSH Binary Packet: ' + name, cls: 'sec' });
      }
      function nl(name, v) { return [name, 'lp32', [['Names', 'str', v]], v || '(none)']; }
      function kexinit(kex) {
        var e = 'chacha20-poly1305@openssh.com,aes256-gcm@openssh.com', m = 'hmac-sha2-256-etm@openssh.com', z = 'none,zlib@openssh.com';
        return pkt('SSH_MSG_KEXINIT', [['Message Type', 'u8', 20, 'SSH_MSG_KEXINIT (20)'], ['Cookie', 'rand', 16],
          nl('Key Exchange Algorithms', kex), nl('Server Host Key Algorithms', 'ssh-ed25519,rsa-sha2-512,rsa-sha2-256'),
          nl('Encryption (client to server)', e), nl('Encryption (server to client)', e), nl('MAC (client to server)', m), nl('MAC (server to client)', m),
          nl('Compression (client to server)', z), nl('Compression (server to client)', z), nl('Languages (client to server)', ''), nl('Languages (server to client)', ''),
          ['First KEX Packet Follows', 'u8', 0], ['Reserved', 'u32', 0]]);
      }
      function enc(n, lines) { return [h.bin('SSH', [['Encrypted Packet Length', 'rand', 4], ['Encrypted Payload', 'rand', n], ['Poly1305 Authentication Tag', 'rand', 16]], { title: 'SSH Encrypted Packet (chacha20-poly1305)', cls: 'sec' }), h.virt('SSH', lines)]; }
      var E = { enc: true };
      return [
        t.open(),
        t.c('SSH-2.0-OpenSSH_9.9', h.text('SSH', ['SSH-2.0-OpenSSH_9.9'], 'Identification String', { plain: true, cls: 'sec' }), '雙方先各送一行純文字，說明協定版本與軟體版本。這一行之後，所有內容都改用二進位封包。', 'Each side first sends one line of plain text naming its protocol and software version. After this line everything is binary packets.'),
        t.s('SSH-2.0-OpenSSH_9.6p1', h.text('SSH', ['SSH-2.0-OpenSSH_9.6p1 Ubuntu-3ubuntu13'], 'Identification String', { plain: true, cls: 'sec' }), '伺服器的版本字串。這兩行會被納入之後的金鑰交換雜湊，所以沒辦法被人偷偷改掉。', 'The server\'s version string. Both lines are fed into the key-exchange hash later, so they cannot be altered unnoticed.'),
        t.c('KEXINIT', kexinit('mlkem768x25519-sha256,curve25519-sha256,ecdh-sha2-nistp256'), '用戶端列出自己支援的每一類演算法，依偏好排序：金鑰交換、主機金鑰、加密、訊息驗證、壓縮。展開 Payload 可以看到十個清單。', 'The client lists the algorithms it supports in each category, in order of preference: key exchange, host key, encryption, message authentication, compression. Expand Payload to see all ten lists.'),
        t.s('KEXINIT', kexinit('sntrup761x25519-sha512@openssh.com,curve25519-sha256,ecdh-sha2-nistp256'), '伺服器也送出自己的清單。規則很簡單：每一類都選「用戶端清單中第一個、伺服器也支援的」。這裡會選到 curve25519-sha256 與 chacha20-poly1305。', 'The server sends its own lists. The rule is simple: in each category, pick the first entry on the client\'s list that the server also supports. Here that yields curve25519-sha256 and chacha20-poly1305.'),
        t.c('KEX_ECDH_INIT', pkt('SSH_MSG_KEX_ECDH_INIT', [['Message Type', 'u8', 30, 'SSH_MSG_KEX_ECDH_INIT (30)'], ['Client Ephemeral Public Key (Q_C)', 'lp32', [['Key', 'rand', 32]]]]), '用戶端送出這次連線專用的臨時公鑰。', 'The client sends an ephemeral public key made just for this connection.'),
        t.s('KEX_ECDH_REPLY + NEWKEYS', [pkt('SSH_MSG_KEX_ECDH_REPLY', [['Message Type', 'u8', 31, 'SSH_MSG_KEX_ECDH_REPLY (31)'],
          ['Server Host Key (K_S)', 'lp32', [['Key Type', 'lp32', [['Name', 'str', 'ssh-ed25519']]], ['Public Key', 'lp32', [['Key', 'rand', 32]]]], 'ssh-ed25519'],
          ['Server Ephemeral Public Key (Q_S)', 'lp32', [['Key', 'rand', 32]]],
          ['Signature of Exchange Hash', 'lp32', [['Signature Type', 'lp32', [['Name', 'str', 'ssh-ed25519']]], ['Signature', 'lp32', [['Bytes', 'rand', 64]]]]]]),
          pkt('SSH_MSG_NEWKEYS', [['Message Type', 'u8', 21, 'SSH_MSG_NEWKEYS (21)']])],
          '伺服器一次回三樣東西：它的長期「主機金鑰」、它的臨時公鑰，以及用主機私鑰對整段交換過程做的簽章。同一個 TCP 區段裡還跟著一個 NEWKEYS 封包，表示「我這邊之後都加密了」。', 'The server returns three things at once: its long-term host key, its ephemeral public key, and a signature over the whole exchange made with the host private key. A NEWKEYS packet rides in the same TCP segment, meaning "everything I send from now on is encrypted."'),
        h.note('c', ['核對主機金鑰', 'Check the host key'], '用戶端驗證簽章，並比對這把主機金鑰和 ~/.ssh/known_hosts 裡記的是否相同。第一次連線時沒得比，只能問你「確定要繼續嗎？」（Trust On First Use）。之後如果金鑰變了，SSH 會大聲警告，因為那可能代表有人在中間攔截。', 'The client verifies the signature and compares the host key with the one stored in ~/.ssh/known_hosts. On a first connection there is nothing to compare, so it asks "are you sure you want to continue?" (trust on first use). If the key ever changes, SSH warns loudly, because that may mean someone is intercepting.'),
        t.c('NEWKEYS', pkt('SSH_MSG_NEWKEYS', [['Message Type', 'u8', 21, 'SSH_MSG_NEWKEYS (21)']]), '用戶端也宣布啟用新金鑰。這是最後一個看得懂的封包。', 'The client also switches to the new keys. This is the last readable packet.'),
        t.c('USERAUTH_REQUEST (publickey)', enc(308, ['SSH_MSG_USERAUTH_REQUEST (50)', 'User Name: alice', 'Service: ssh-connection', 'Method: publickey', 'Algorithm: ssh-ed25519', 'Public Key: the key from ~/.ssh/id_ed25519.pub', 'Signature: over the session ID and this request']), '現在輪到用戶端證明自己是誰。用公鑰登入時，用戶端用私鑰對「這次連線的 Session ID」簽名。私鑰和密碼都不會離開你的電腦，簽章也無法拿到別的連線重放。', 'Now the client must prove who it is. With public-key login it signs this connection\'s session ID using its private key. Neither the private key nor any password leaves your machine, and the signature cannot be replayed on another connection.', E),
        t.s('USERAUTH_SUCCESS', enc(12, ['SSH_MSG_USERAUTH_SUCCESS (52)']), '伺服器在 ~/.ssh/authorized_keys 找到這把公鑰，簽章也正確，登入成功。', 'The server finds the public key in ~/.ssh/authorized_keys, the signature checks out, and login succeeds.', E),
        t.c('CHANNEL_OPEN + exec "uptime"', enc(92, ['SSH_MSG_CHANNEL_OPEN (90): channel type "session"', 'SSH_MSG_CHANNEL_REQUEST (98): request type "exec"', 'Command: uptime']), 'SSH 連線裡可以開很多條「頻道」：一個終端機、一個指令、一條埠轉送，各佔一條，彼此獨立。這裡開一條 session 頻道來執行 uptime。', 'One SSH connection can carry many channels: a terminal, a command or a port forward each gets its own, all independent. Here a session channel is opened to run uptime.', E),
        t.s('CHANNEL_DATA', enc(108, ['SSH_MSG_CHANNEL_DATA (94)', 'Data:  09:24:01 up 41 days,  3:12,  1 user,  load average: 0.08, 0.03, 0.01', 'SSH_MSG_CHANNEL_REQUEST (98): exit-status 0', 'SSH_MSG_CHANNEL_CLOSE (97)']), '指令的輸出經由頻道送回，接著是結束狀態碼與頻道關閉。旁觀者只看得到一些大小不一的加密封包。', 'The command\'s output returns over the channel, followed by the exit status and the channel close. An observer sees only encrypted packets of various sizes.', E),
        t.c('DISCONNECT', enc(44, ['SSH_MSG_DISCONNECT (1)', 'Reason: disconnected by user (11)']), '工作完成，用戶端送出 DISCONNECT 後關閉 TCP。', 'Job done: the client sends DISCONNECT and closes TCP.', E)
      ];
    }
  });

  /* ------------------------------------------------------------------ SMB */
  add({
    id: 'smb', cat: 'apps', layer: 'app', name: 'SMB', full: ['伺服器訊息區塊：Windows 網路芳鄰', 'Server Message Block (Windows file sharing)'], port: 'TCP 445', rfc: 'MS-SMB2',
    intro: ['在檔案總管輸入 \\\\fileserver\\projects 打開共用資料夾，背後就是 SMB。它把「開檔、讀、寫、關檔」這些本機檔案操作，一對一地搬到網路上。',
      'Typing \\\\fileserver\\projects into Explorer to open a shared folder is SMB at work. It carries local file operations (open, read, write, close) across the network almost one for one.'],
    nodes: [['c', 'pc', ['Windows 電腦', 'Windows PC'], '192.168.1.10'], ['w', 'switch', ['交換器', 'Switch'], ''], ['s', 'server', ['檔案伺服器', 'File server'], '192.168.1.50']], links: [['c', 'w'], ['w', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 49720, 445), mid = -1, fid = [['Persistent File ID', 'bytes', h.rnd(8)], ['Volatile File ID', 'bytes', h.rnd(8)]];
      var SID = 0x40000000041, ft = BigInt(Math.floor(Date.UTC(2026, 10, 15, 17, 24) / 1000) + 11644473600) * 10000000n;
      function msg(cmd, cname, resp, st, tid, sid, body) {
        if (!resp) mid++;   /* a response reuses the Message ID of its request */
        return h.bin('SMB2', [['Transport Marker', 'u8', 0, 'Direct TCP transport'], ['SMB2 Message', 'lp24', [
          ['Protocol ID', 'hex', 'fe534d42', '0xFE "SMB"'], ['Header Length', 'u16le', 64], ['Credit Charge', 'u16le', 1],
          [resp ? 'NT Status' : 'Channel Sequence', 'x32le', st ? st[0] : 0, st ? st[1] : (resp ? 'STATUS_SUCCESS' : '0')],
          ['Command', 'u16le', cmd, cname + ' (' + cmd + ')'], [resp ? 'Credits Granted' : 'Credits Requested', 'u16le', 1],
          ['Flags', 'x32le', resp ? 1 : 0, resp ? 'Response' : 'Request'], ['Next Command', 'u32le', 0], ['Message ID', 'u64le', mid],
          ['Reserved (Process ID)', 'x32le', 0xfeff], ['Tree ID', 'u32le', tid], ['Session ID', 'x64le', sid], ['Signature', 'zero', 16, 'not signed']
        ].concat(body)]], 'SMB2 ' + cname + (resp ? ' Response' : ' Request'));
      }
      function tok(n, what) { return ['Security Buffer', 'rand', n, what]; }
      var MORE = [0xc0000016, 'STATUS_MORE_PROCESSING_REQUIRED'];
      var steps = [
        t.open(),
        t.c('Negotiate Request', msg(0, 'Negotiate', 0, null, 0, 0, [['Structure Size', 'u16le', 36], ['Dialect Count', 'u16le', 5], ['Security Mode', 'x16le', 1, 'Signing enabled'], ['Reserved', 'u16le', 0], ['Capabilities', 'x32le', 0x7f], ['Client GUID', 'rand', 16],
          ['Negotiate Context Offset', 'u32le', 112], ['Negotiate Context Count', 'u16le', 2], ['Reserved', 'u16le', 0],
          ['Dialects', 'group', [['SMB 2.0.2', 'x16le', 0x0202], ['SMB 2.1', 'x16le', 0x0210], ['SMB 3.0', 'x16le', 0x0300], ['SMB 3.0.2', 'x16le', 0x0302], ['SMB 3.1.1', 'x16le', 0x0311]]], ['Padding', 'zero', 2],
          ['Context: Pre-auth Integrity', 'group', [['Type', 'x16le', 1], ['Data Length', 'u16le', 38], ['Reserved', 'u32le', 0], ['Hash Algorithm Count', 'u16le', 1], ['Salt Length', 'u16le', 32], ['Hash Algorithm', 'x16le', 1, 'SHA-512'], ['Salt', 'rand', 32]]], ['Padding', 'zero', 2],
          ['Context: Encryption', 'group', [['Type', 'x16le', 2], ['Data Length', 'u16le', 6], ['Reserved', 'u32le', 0], ['Cipher Count', 'u16le', 2], ['Cipher', 'x16le', 2, 'AES-128-GCM'], ['Cipher', 'x16le', 1, 'AES-128-CCM']]]]),
          '第一步是協商版本。用戶端列出它會講的所有 SMB「方言」，從 2.0.2 到 3.1.1。SMB 是少數採用小端序（little-endian）的網路協定：看 Header Length 欄位，數值 64 在線路上是 40 00。', 'The first step is agreeing on a version. The client lists every SMB dialect it speaks, from 2.0.2 to 3.1.1. SMB is one of the few network protocols that is little-endian: look at Header Length, where the value 64 appears on the wire as 40 00.'),
        t.s('Negotiate Response  (3.1.1)', msg(0, 'Negotiate', 1, null, 0, 0, [['Structure Size', 'u16le', 65], ['Security Mode', 'x16le', 1, 'Signing enabled'], ['Dialect Revision', 'x16le', 0x0311, 'SMB 3.1.1'], ['Negotiate Context Count', 'u16le', 2], ['Server GUID', 'rand', 16], ['Capabilities', 'x32le', 0x2f],
          ['Max Transact Size', 'u32le', 8388608], ['Max Read Size', 'u32le', 8388608], ['Max Write Size', 'u32le', 8388608], ['System Time', 'x64le', ft, '2026-11-15 17:24:00 UTC (FILETIME)'], ['Server Start Time', 'x64le', 0],
          ['Security Buffer Offset', 'u16le', 128], ['Security Buffer Length', 'u16le', 74], ['Negotiate Context Offset', 'u32le', 208], tok(74, 'SPNEGO token: mechanisms offered (Kerberos, NTLMSSP)'), ['Padding', 'zero', 6],
          ['Context: Pre-auth Integrity', 'group', [['Type', 'x16le', 1], ['Data Length', 'u16le', 38], ['Reserved', 'u32le', 0], ['Hash Algorithm Count', 'u16le', 1], ['Salt Length', 'u16le', 32], ['Hash Algorithm', 'x16le', 1, 'SHA-512'], ['Salt', 'rand', 32]]], ['Padding', 'zero', 2],
          ['Context: Encryption', 'group', [['Type', 'x16le', 2], ['Data Length', 'u16le', 4], ['Reserved', 'u32le', 0], ['Cipher Count', 'u16le', 1], ['Cipher', 'x16le', 2, 'AES-128-GCM']]]]),
          '伺服器選定雙方都支援的最高版本 3.1.1，並告知單次讀寫的大小上限（8 MB）。3.1.1 會把整段協商過程做雜湊，防止有人從中把版本降級到有漏洞的舊版。', 'The server picks the highest dialect both support, 3.1.1, and states the maximum size of a single read or write (8 MB). Dialect 3.1.1 hashes the entire negotiation so nobody in the middle can downgrade it to a vulnerable old version.'),
        t.c('Session Setup Request', msg(1, 'Session Setup', 0, null, 0, 0, [['Structure Size', 'u16le', 25], ['Flags', 'u8', 0], ['Security Mode', 'u8', 1], ['Capabilities', 'x32le', 1], ['Channel', 'u32le', 0], ['Security Buffer Offset', 'u16le', 88], ['Security Buffer Length', 'u16le', 74], ['Previous Session ID', 'u64le', 0], tok(74, 'SPNEGO token → NTLMSSP_NEGOTIATE')]),
          '接著是身分驗證。SMB 自己不做驗證，而是把 Kerberos 或 NTLM 的訊息裝在 Security Buffer 裡傳。這裡用 NTLM 示範，需要來回兩趟。', 'Authentication is next. SMB does not authenticate by itself; it ferries Kerberos or NTLM messages inside the Security Buffer. This example uses NTLM, which takes two round trips.'),
        t.s('Session Setup Response  (more…)', msg(1, 'Session Setup', 1, MORE, 0, SID, [['Structure Size', 'u16le', 9], ['Session Flags', 'x16le', 0], ['Security Buffer Offset', 'u16le', 72], ['Security Buffer Length', 'u16le', 182], tok(182, 'SPNEGO token → NTLMSSP_CHALLENGE (server nonce)')]),
          '伺服器回 STATUS_MORE_PROCESSING_REQUIRED，這不是錯誤，意思是「還沒完」。裡面是一個隨機的挑戰值，同時也分配了 Session ID。', 'The server answers STATUS_MORE_PROCESSING_REQUIRED, which is not an error but "not finished yet." Inside is a random challenge, and a Session ID has been assigned.'),
        t.c('Session Setup Request  (auth)', msg(1, 'Session Setup', 0, null, 0, SID, [['Structure Size', 'u16le', 25], ['Flags', 'u8', 0], ['Security Mode', 'u8', 1], ['Capabilities', 'x32le', 1], ['Channel', 'u32le', 0], ['Security Buffer Offset', 'u16le', 88], ['Security Buffer Length', 'u16le', 420], ['Previous Session ID', 'u64le', 0], ['Security Buffer', 'cut', [420, 48], 'SPNEGO token → NTLMSSP_AUTH (user CORP\\alice, response to challenge), 420 bytes, first 48 shown']]),
          '用戶端用密碼的雜湊對挑戰值做運算後送回。密碼本身不會出現在網路上。', 'The client combines the challenge with a hash of the password and sends back the result. The password itself never appears on the network.'),
        t.s('Session Setup Response  (success)', msg(1, 'Session Setup', 1, null, 0, SID, [['Structure Size', 'u16le', 9], ['Session Flags', 'x16le', 0], ['Security Buffer Offset', 'u16le', 72], ['Security Buffer Length', 'u16le', 29], tok(29, 'SPNEGO token → accept-completed')]),
          '驗證通過，工作階段建立。從這裡開始，3.x 的訊息都會簽章（也可以加密），這裡為了能看到內容而保持明文。', 'Authentication passes and the session exists. From here SMB 3.x signs every message (and can encrypt them); they are left in the clear in this example so you can read them.'),
        t.c('Tree Connect  \\\\fileserver\\projects', msg(3, 'Tree Connect', 0, null, 0, SID, [['Structure Size', 'u16le', 9], ['Flags', 'u16le', 0], ['Path Offset', 'u16le', 72], ['Path Length', 'u16le', 42], ['Path', 'utf16', '\\\\fileserver\\projects']]),
          '登入之後要先「連上」某個共用資料夾，SMB 稱為 Tree Connect。路徑用 UTF-16 編碼，看十六進位區，每個字母後面都跟著一個 00。', 'After logging in the client must connect to a particular share, which SMB calls Tree Connect. The path is UTF-16: in the hex dump every letter is followed by 00.'),
        t.s('Tree Connect Response', msg(3, 'Tree Connect', 1, null, 5, SID, [['Structure Size', 'u16le', 16], ['Share Type', 'u8', 1, 'Disk'], ['Reserved', 'u8', 0], ['Share Flags', 'x32le', 0], ['Capabilities', 'x32le', 0], ['Maximal Access', 'x32le', 0x001f01ff, 'Full control']]),
          '伺服器檢查權限後回覆 Tree ID = 5。之後對這個共用資料夾的所有操作，標頭裡都要帶 Session ID 和 Tree ID。', 'After checking permissions the server returns Tree ID 5. Every later operation on this share carries both the Session ID and the Tree ID in its header.'),
        t.c('Create  report.docx', msg(5, 'Create', 0, null, 5, SID, [['Structure Size', 'u16le', 57], ['Security Flags', 'u8', 0], ['Requested Oplock Level', 'u8', 0], ['Impersonation Level', 'u32le', 2], ['Create Flags', 'u64le', 0], ['Reserved', 'u64le', 0],
          ['Desired Access', 'x32le', 0x00120089, 'Read data, read attributes'], ['File Attributes', 'x32le', 0], ['Share Access', 'x32le', 7, 'Read, write, delete'], ['Create Disposition', 'u32le', 1, 'FILE_OPEN: fail if it does not exist'], ['Create Options', 'x32le', 0x40, 'Non-directory file'],
          ['Name Offset', 'u16le', 120], ['Name Length', 'u16le', 22], ['Create Contexts Offset', 'u32le', 0], ['Create Contexts Length', 'u32le', 0], ['Name', 'utf16', 'report.docx']]),
          '名稱雖然叫 Create，其實就是「開檔」，新建或打開既有檔案都用它。請求裡要說明想要的存取權限，以及願意和別人怎麼共用。', 'Despite the name, Create simply means "open": it is used both to create files and to open existing ones. The request states the access wanted and how the client is willing to share the file with others.'),
        t.s('Create Response  (File ID)', msg(5, 'Create', 1, null, 5, SID, [['Structure Size', 'u16le', 89], ['Oplock Level', 'u8', 0], ['Flags', 'u8', 0], ['Create Action', 'u32le', 1, 'FILE_OPENED'], ['Creation Time', 'x64le', ft], ['Last Access Time', 'x64le', ft], ['Last Write Time', 'x64le', ft], ['Change Time', 'x64le', ft],
          ['Allocation Size', 'u64le', 24576], ['End of File', 'u64le', 21504, '21504 bytes'], ['File Attributes', 'x32le', 0x20, 'Archive'], ['Reserved', 'u32le', 0]].concat(fid, [['Create Contexts Offset', 'u32le', 0], ['Create Contexts Length', 'u32le', 0]])),
          '伺服器回覆檔案的大小與時間，以及一個 16 位元組的 File ID，相當於本機程式拿到的檔案代碼（handle）。', 'The server returns the file\'s size and timestamps along with a 16-byte File ID, the network equivalent of a local file handle.'),
        t.c('Read  21504 bytes @ 0', msg(8, 'Read', 0, null, 5, SID, [['Structure Size', 'u16le', 49], ['Padding', 'u8', 0x50], ['Flags', 'u8', 0], ['Length', 'u32le', 21504], ['Offset', 'u64le', 0]].concat(fid, [['Minimum Count', 'u32le', 0], ['Channel', 'u32le', 0], ['Remaining Bytes', 'u32le', 0], ['Read Channel Info', 'u32le', 0], ['Buffer', 'u8', 0]])),
          '拿著 File ID 讀檔：從位移 0 開始讀 21504 個位元組。', 'With the File ID in hand, read: 21504 bytes starting at offset 0.'),
        t.s('Read Response  (data)', msg(8, 'Read', 1, null, 5, SID, [['Structure Size', 'u16le', 17], ['Data Offset', 'u8', 80], ['Reserved', 'u8', 0], ['Data Length', 'u32le', 21504], ['Data Remaining', 'u32le', 0], ['Reserved', 'u32le', 0], ['File Data', 'cut', [21504, 32]]]),
          '檔案內容回來了。實際上這 21 KB 會被 TCP 切成十幾個區段傳送，這裡只顯示開頭。', 'The file contents arrive. In reality TCP splits these 21 KB across more than a dozen segments; only the start is shown here.'),
        t.c('Close', msg(6, 'Close', 0, null, 5, SID, [['Structure Size', 'u16le', 24], ['Flags', 'u16le', 0], ['Reserved', 'u32le', 0]].concat(fid)), '用完了要關檔，釋放伺服器上的檔案鎖，別人才能改這個檔案。', 'When finished, close the file to release the server-side lock so others may modify it.'),
        t.s('Close Response', msg(6, 'Close', 1, null, 5, SID, [['Structure Size', 'u16le', 60], ['Flags', 'u16le', 0], ['Reserved', 'u32le', 0], ['Timestamps and Sizes', 'zero', 52, 'not requested']]), '關檔完成。在網路上的檔案總管裡點兩下開一個檔案，背後就是這十幾個封包。', 'The file is closed. Double-clicking a file on a network share comes down to these dozen or so packets.')
      ];
      return steps;
    }
  });

  /* ------------------------------------------------------------------ Modbus */
  add({
    id: 'modbus', cat: 'apps', layer: 'app', name: 'Modbus TCP', full: ['工業控制的共通語言', 'The common language of industrial control'], port: 'TCP 502', rfc: 'Modbus.org',
    intro: ['Modbus 誕生於 1979 年，用來讓電腦讀寫 PLC（可程式控制器）裡的數值，至今仍遍布工廠、水廠與大樓機房。它極度簡單：一個功能碼加上位址，沒有登入、沒有加密。',
      'Born in 1979 to let computers read and write values inside PLCs (programmable logic controllers), Modbus is still everywhere in factories, water plants and building plant rooms. It is radically simple: a function code and an address, with no login and no encryption.'],
    nodes: [['c', 'pc', ['監控電腦', 'SCADA station'], '10.20.0.5'], ['w', 'switch', ['交換器', 'Switch'], ''], ['s', 'chip', ['PLC 控制器', 'PLC'], '10.20.0.40']], links: [['c', 'w'], ['w', 's']],
    build: function (h) {
      var t = h.tcp('c', 's', 49811, 502);
      function mb(tid, title, pdu) { return h.bin('Modbus/TCP', [['Transaction ID', 'u16', tid], ['Protocol ID', 'u16', 0, '0 (Modbus)'], ['Remaining Length', 'lp16', [['Unit ID', 'u8', 1]].concat(pdu)]], 'Modbus/TCP: ' + title); }
      return [
        t.open(),
        t.c('Read Holding Registers  40108–40110', mb(1, 'Read Holding Registers (request)', [['Function Code', 'u8', 3, 'Read Holding Registers (3)'], ['Starting Address', 'u16', 107, '107 (register 40108)'], ['Quantity', 'u16', 3]]),
          '監控電腦想讀 3 個「保持暫存器」。前 7 個位元組是 Modbus TCP 的標頭（MBAP），後面的功能碼 03 加上起始位址與數量才是指令本體，總共 12 個位元組。至於 40108 代表水溫還是壓力，協定不知道，那是寫在設備手冊裡的。', 'The SCADA station wants to read 3 holding registers. The first 7 bytes are the Modbus TCP header (MBAP); the command proper is function code 03 plus a starting address and a quantity, 12 bytes in all. Whether register 40108 means temperature or pressure the protocol has no idea: that is in the device manual.'),
        t.s('Response  555, 0, 100', mb(1, 'Read Holding Registers (response)', [['Function Code', 'u8', 3, 'Read Holding Registers (3)'], ['Byte Count', 'u8', 6], ['Register 40108', 'u16', 555, '555 (e.g. 55.5 °C)'], ['Register 40109', 'u16', 0], ['Register 40110', 'u16', 100, '100 (e.g. valve 100 % open)']]),
          'PLC 回覆三個 16 位元的數值。Transaction ID 與請求相同，用來配對。', 'The PLC returns three 16-bit values. The Transaction ID matches the request so the two can be paired.'),
        t.c('Write Single Coil  #173 = ON', mb(2, 'Write Single Coil (request)', [['Function Code', 'u8', 5, 'Write Single Coil (5)'], ['Coil Address', 'u16', 172, '172 (coil 173)'], ['Value', 'x16', 0xff00, '0xFF00 = ON']]),
          '這次是寫入：把第 173 號「線圈」（一個開關量）設為 ON，也許是啟動一台泵浦。ON 規定寫成 0xFF00，OFF 是 0x0000。', 'This time a write: set coil 173 (an on/off output) to ON, perhaps starting a pump. ON is defined as 0xFF00 and OFF as 0x0000.'),
        t.s('Write Single Coil  (echo)', mb(2, 'Write Single Coil (response)', [['Function Code', 'u8', 5, 'Write Single Coil (5)'], ['Coil Address', 'u16', 172, '172 (coil 173)'], ['Value', 'x16', 0xff00, '0xFF00 = ON']]),
          '寫入成功時，PLC 把請求原封不動送回來當作確認。泵浦已經在轉了。', 'On success the PLC echoes the request unchanged as confirmation. The pump is now running.'),
        t.c('Read Input Registers  @10000', mb(3, 'Read Input Registers (request)', [['Function Code', 'u8', 4, 'Read Input Registers (4)'], ['Starting Address', 'u16', 10000], ['Quantity', 'u16', 1]]),
          '如果讀一個不存在的位址會怎樣？', 'What happens when you read an address that does not exist?'),
        t.s('Exception  02 Illegal Data Address', mb(3, 'Exception response', [['Function Code', 'x8', 0x84, '0x84 = 0x04 + 0x80 (error)'], ['Exception Code', 'u8', 2, 'Illegal Data Address (2)']]),
          '錯誤回應的做法很巧：把功能碼的最高位元設為 1（04 變成 84），後面接一個例外碼。', 'The error convention is neat: set the top bit of the function code (04 becomes 84) and follow it with an exception code.'),
        h.note('s', ['沒有任何驗證', 'No authentication at all'], '回頭看剛才那個啟動泵浦的封包：裡面沒有帳號、密碼或簽章。任何連得到 502 埠的人都能下同樣的指令。所以 Modbus 設備絕對不能直接接上網際網路，必須用網段隔離、防火牆或 VPN 保護。', 'Look back at the packet that started the pump: it contains no user name, password or signature. Anyone who can reach port 502 can issue the same command. Modbus devices must therefore never face the internet directly and need network segmentation, firewalls or a VPN around them.')
      ];
    }
  });
})();
