# Contributing · 貢獻指南

歡迎補充協定、修正錯誤或新增語言。送出 PR 前請執行 `node tools/check.js`，它會建構每一門課並驗證欄位位移、翻譯是否齊全，以及 IPv4／TCP／UDP 檢查碼。

New protocols, corrections and translations are welcome. Before opening a pull request run `node tools/check.js`: it builds every course and verifies field offsets, complete translations and the IPv4, TCP and UDP checksums.

## Add a protocol · 新增協定

A course is one `PX.add({...})` call in a file under `js/protocols/`. Bilingual text is always written as `[zh, en]`.

```js
PX.add({
  id: 'echo',                       // also the URL hash: letters, digits, hyphens
  cat: 'apps',                      // one of PX.cats in js/core.js
  layer: 'app',                     // colour: l2 | l3 | l4 | sec | app
  name: 'Echo',                     // or ['中文名', 'English name']
  full: ['回聲協定', 'Echo Protocol'],
  port: 'TCP 7', rfc: 'RFC 862',
  intro: ['一段中文簡介。', 'A short English introduction.'],
  // [id, icon, name, IPv4, x?, y?, {mac, ip6, label}?]  — x and y are 0..1 for custom layouts (set rows: 2 or 3)
  nodes: [['c', 'laptop', ['用戶端', 'Client'], '192.168.1.10'], ['s', 'server', ['伺服器', 'Server'], '203.0.113.7']],
  links: [['c', 's']],              // optional third item: 'wifi' or 'tunnel'
  build: function (h) {
    var t = h.tcp('c', 's', 51514, 7);          // tracks sequence numbers for you
    return [
      t.open(),                                  // SYN, SYN-ACK, ACK with default explanations
      t.c('hello', h.text('Echo', ['hello'], 'Data', { plain: true }), '用戶端送出一行字。', 'The client sends a line.'),
      t.s('hello', h.text('Echo', ['hello'], 'Data', { plain: true }), '伺服器原樣送回。', 'The server sends it straight back.'),
      t.close()
    ];
  }
});
```

Icons: `laptop pc phone server router switch ap cloud dns shield chip camera mail`.

### Step builders (`h`)

| Call | Result |
| --- | --- |
| `h.tcp(a, b, sport, dport)` | TCP connection. `.open()`, `.syn() .synack() .ack()`, `.c(label, layers, zh, en, x)` client→server data, `.s(...)` server→client, `.ca() .sa()` bare ACKs, `.fin(dir)`, `.close()` |
| `h.udp(a, b, sport, dport)` | UDP flow with `.c(...)` and `.s(...)` |
| `h.ipk(from, to, proto, label, layers, zh, en, x)` | Ethernet + IP + your layers |
| `h.l2(from, to, ethertype, label, layers, zh, en, x)` | Ethernet + your layers |
| `h.raw(from, to, label, layers, zh, en, x)` | only your layers (for example 802.11 frames) |
| `h.note(node, label, zh, en)` | something that happens inside a device; no packet |

Options `x`: `sip dip smac dmac ttl` override addresses, `v6` uses IPv6, `enc` marks the step encrypted, `lost` drops the packet mid-path, `bc` marks broadcast or multicast, `fcs` appends a real Ethernet FCS, `proto` overrides the protocol tag, `rewind` retransmits the previous TCP segment.

### Layer builders

- `h.text(tag, lines, firstLineName)` for HTTP-like text. `Content-Length: #` is filled in for you. Pass `{ plain: true }` as a fourth argument for line protocols without headers.
- `h.bin(tag, fields, title)` for binary protocols. A field is `[name, type, value, display?, note?]`.
- `h.virt(tag, lines)` describes decrypted content that is not on the wire.
- Ready-made: `h.dns({...})`, `h.tlsCH(sni)`, `h.tlsSH()`, `h.tlsEnc(what, size, lines)`, `h.tlsApp('HTTP', lines)`, `h.tls(t, sni)`.

Field types: `u8 u16 u24 u32 u64` (decimal) and `x8 x16 x32 x64` (hex), with an `le` suffix for little-endian; `bits8 bits16 bits32` with a list of `[name, width, meaning?]`; `lp8 lp16 lp24 lp32` for a length-prefixed group (the length is computed); `group`; `hex str utf16 ip ip6 mac name bytes`; `rand zero` for N bytes; `cut cutz` for abridged long fields; `ck16` for an Internet checksum computed over the layer.

Use `h.size(fields)` when a header must state its own length.

## Add a language · 新增語言

1. Add the code to `PX.LANGS` in `js/core.js` and a button in `drawTop()` in `js/app.js`.
2. Append a third string to every `[zh, en]` pair: the interface strings in `js/app.js`, the defaults and field notes in `js/core.js`, and the courses in `js/protocols/`.

Missing strings fall back to the first language, so a translation can land one course at a time. `tools/check.js` reports what is still missing.

## Style · 寫作原則

- 一個步驟講一件事，說明控制在兩三句。先講「發生了什麼」，再講「為什麼這樣設計」。
- 中文用台灣慣用詞（封包、位元組、伺服器、連接埠）。
- One idea per step, two or three sentences. Say what happened first, then why it was designed that way.
- Prefer the documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32).
- Be honest about simplifications: abridge with `cut`, and say so in the text when a real exchange has more messages.
