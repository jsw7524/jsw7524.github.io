# Protocol Atlas 協定圖鑑

開源、免費、互動式的網路協定視覺化教學網站。一步一步播放每個封包：誰送給誰、每個位元組代表什麼、為什麼這樣設計。

An open-source, free, interactive site that explains network protocols visually, one packet at a time. [English below](#english).

- **41 門課程、535 個步驟**，涵蓋 Web、郵件與檔案、即時串流、核心網路、無線接取、VPN 與代理
- **繁體中文與英文**，可隨時切換，架構上可再加入其他語言
- 每個步驟都有：網路拓撲動畫、白話說明、時序圖、封包列表、**逐欄位的封包解析與同步的十六進位檢視**
- 封包位元組是程式實際組出來的：IPv4／TCP／UDP／ICMP 檢查碼與乙太網路 FCS 都是真的算出來的
- 小測驗（「接下來會發生什麼？」）、學習進度（存在瀏覽器本機）、鍵盤操作、深色模式
- **零相依、零建置**：純 HTML／CSS／JavaScript，不需要 Node、不需要打包工具

## 課程清單

| 分類 | 課程 |
| --- | --- |
| Web 與名稱解析 | 打開一個網頁、HTTP、HTTPS、TLS 1.3、DNS、QUIC · HTTP/3、WebSocket、DNS over HTTPS、DNSSEC |
| 郵件、檔案與遠端 | SMTP、POP3、IMAP、FTP、SSH、SMB、Modbus TCP |
| 即時通訊與串流 | SIP、RTSP、RTMP、WebRTC |
| 核心網路 | Ethernet、ARP、IPv4、IPv6、ICMP、TCP、UDP、DHCP、IGMP、NTP、BGP、PPPoE |
| 無線與接取認證 | Wi-Fi、WPA3、RADIUS · 802.1X、Captive Portal |
| 安全通道 | WireGuard、IPsec |
| 代理 | HTTP 代理、SOCKS5、反向代理 |

## 使用方式

直接用瀏覽器開啟 `index.html` 即可，或用任何靜態伺服器：

```bash
python3 -m http.server 8000     # 然後開啟 http://localhost:8000
```

部署到 GitHub Pages：把整個資料夾推到 repo，在 Settings → Pages 選擇分支即可，不需要任何建置步驟。

網址參數：`index.html#dns` 直接開啟某門課；`?lang=en` 或 `?lang=zh` 指定語言。

## 專案結構

```
index.html              進入點，依序載入下列檔案
css/app.css             樣式（色彩與字體都定義在最上方的 :root）
js/core.js              引擎：課程註冊、雙語、封包與欄位建構器、檢查碼
js/app.js               介面：首頁、拓撲動畫、時序圖、封包檢視、測驗
js/protocols/*.js       課程內容，一個分類一個檔案
tools/check.js          檢查所有課程：node tools/check.js
```

想新增協定或語言，請看 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 準確性聲明

課程中的封包是**為教學而建構的範例，不是真實擷取檔**。為了聚焦，部分流程經過簡化（例如省略部分 ACK、把很長的欄位節錄顯示），加密內容以亂數位元組表示並另外附上「解密後」的說明。位址多採用 RFC 5737／RFC 3849 的文件保留範圍。內容依據各協定的 RFC 與標準文件撰寫，但未經逐一與實機擷取比對；如果發現錯誤，非常歡迎開 issue 或送 PR。

## 緣起與授權

本專案的構想受到 [Protocol Explorer](https://protocolexplorer.org/) 這類互動式協定教學網站的啟發，但程式碼與課程內容皆為獨立撰寫，未使用該網站的任何程式碼或內容，兩者也沒有任何關係。

採用 [MIT 授權](LICENSE)。

---

<a id="english"></a>

## English

Protocol Atlas explains common network protocols by playing them back one packet at a time: who sends what to whom, what every byte means, and why the protocol was designed that way.

- **41 courses, 535 steps** across the web, mail and files, real-time media, core networking, wireless access, VPNs and proxies
- **Traditional Chinese and English**, switchable at any time; more languages can be added
- Each step has an animated network diagram, a plain-language explanation, a sequence diagram, a packet list, and a **field-by-field packet view synchronised with a hex dump**
- Packet bytes are really assembled by code: IPv4, TCP, UDP and ICMP checksums and the Ethernet FCS are computed, not invented
- A "what happens next?" quiz, progress saved in the browser, keyboard controls and a dark theme
- **No dependencies and no build step**: plain HTML, CSS and JavaScript

### Run it

Open `index.html` in a browser, or serve the folder with any static server (`python3 -m http.server 8000`). To publish on GitHub Pages, push the folder and enable Pages; nothing needs building.

`index.html#dns` opens a course directly, and `?lang=en` or `?lang=zh` selects the language.

### Accuracy

The packets are **constructed teaching examples, not real captures**. Some flows are simplified (certain ACKs are omitted and very long fields are abridged), and encrypted content is shown as random bytes with a separate "decrypted" description. Most addresses come from the RFC 5737 / RFC 3849 documentation ranges. The content follows the relevant RFCs and standards but has not been compared packet by packet against live captures, so corrections by issue or pull request are very welcome.

### Credits and licence

The idea was inspired by interactive protocol sites such as [Protocol Explorer](https://protocolexplorer.org/). All code and course content here were written independently; nothing was taken from that site and the two projects are unrelated.

Released under the [MIT License](LICENSE). See [CONTRIBUTING.md](CONTRIBUTING.md) to add a protocol or a language.
