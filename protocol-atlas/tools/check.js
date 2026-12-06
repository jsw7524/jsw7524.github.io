#!/usr/bin/env node
/* Builds every course and verifies structure and checksums. Usage: node tools/check.js [courseId] */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !/app\.js$/.test(f));
const ctx = vm.createContext({ console, TextEncoder, BigInt, Date, Math, DataView, ArrayBuffer });
ctx.globalThis = ctx;
for (const f of files) if (fs.existsSync(path.join(root, f))) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const PX = ctx.PX;
const sum16 = b => { let s = 0; for (let i = 0; i < b.length; i += 2) s += (b[i] << 8) + (b[i + 1] || 0); while (s >> 16) s = (s & 0xffff) + (s >> 16); return s; };
let bad = 0, steps = 0;
const untranslated = {};
const only = process.argv[2];
const cats = new Set(PX.cats.map(c => c[0]));
for (const def of PX.list) {
  if (only && def.id !== only) continue;
  const err = m => { bad++; console.log('  ✗ ' + def.id + ': ' + m); };
  if (!cats.has(def.cat)) err('unknown category ' + def.cat);
  for (const k of ['full', 'intro']) if (!Array.isArray(def[k]) || !def[k][0] || !def[k][1]) err('missing translation in ' + k);
  let B;
  try { B = PX.build(def); } catch (e) { err('build failed: ' + e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
  steps += B.steps.length;
  B.steps.forEach(st => {
    const where = 'step ' + st.n + ' (' + PX.tr(st.label) + ')';
    PX.LANGS.forEach((l, k) => { if (!st.text[k]) { if (k < 2) err(where + ': missing explanation (' + l + ')'); else untranslated[l] = (untranslated[l] || 0) + 1; } });
    if (!st.label) err(where + ': missing label');
    if (!B.N[st.from] || !B.N[st.to]) err(where + ': unknown node');
    if (st.note) return;
    let off = 0;
    st.layers.forEach(L => {
      if (L.virt) return;
      if (L.off !== off) err(where + ': layer offset mismatch in ' + L.tag);
      const walk = (ns, lo, hi) => ns.forEach(n => { if (n.off < lo || n.off + n.len > hi) err(where + ': field "' + n.name + '" outside its parent'); if (n.kids) walk(n.kids, n.off, n.off + n.len); });
      walk(L.nodes, L.off, L.off + L.len);
      off += L.len;
    });
    if (off !== st.bytes.length) err(where + ': byte count mismatch');
    const ip = st.layers.find(L => L.tag === 'IPv4');
    if (ip && sum16(st.bytes.slice(ip.off, ip.off + ip.len)) !== 0xffff) err(where + ': bad IPv4 header checksum');
    if (ip && ip.off + ip.len < st.bytes.length) {
      const b = st.bytes, tl = (b[ip.off + 2] << 8) + b[ip.off + 3];
      const frameEnd = st.layers.some(L => L.trailer) ? b.length - 4 : b.length;
      if (!st.cut && ip.off + tl !== frameEnd && !st.layers.some(L => L.tag === 'Padding')) err(where + ': IPv4 total length ' + tl + ' does not match frame');
      const proto = b[ip.off + 9], seg = b.slice(ip.off + ip.len, frameEnd);
      if (proto === 6 || proto === 17) {
        const ph = [...b.slice(ip.off + 12, ip.off + 20), 0, proto, seg.length >> 8, seg.length & 255];
        if (sum16(ph.concat(seg)) !== 0xffff) err(where + ': bad ' + (proto === 6 ? 'TCP' : 'UDP') + ' checksum');
      }
    }
  });
  console.log((B ? '✓ ' : '✗ ') + def.id.padEnd(11) + String(B.steps.length).padStart(3) + ' steps');
}
for (const l in untranslated) console.log('note: ' + untranslated[l] + ' step(s) not yet translated to ' + l + ' (they fall back to ' + PX.LANGS[0] + ')');
console.log('\n' + PX.list.length + ' courses, ' + steps + ' steps, ' + bad + ' problem(s)');
process.exit(bad ? 1 : 0);
