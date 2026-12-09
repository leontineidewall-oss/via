// via · solana transactions with no dependencies, the same file in the browser and on the server.
// base58, compact-u16, legacy and v0 messages (with address lookup tables), a parser, and the few instructions via adds.
(function(root){
const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const u8 = a => a instanceof Uint8Array ? a : new Uint8Array(a);
const cat = parts => { let n = 0; parts.forEach(p => { n += p.length; }); const o = new Uint8Array(n); let i = 0; parts.forEach(p => { o.set(p, i); i += p.length; }); return o; };
function b58e(bytes){ bytes = u8(bytes); let n = 0n, s = ""; for (const b of bytes) n = n * 256n + BigInt(b); while (n > 0n) { s = A[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b) break; s = "1" + s; } return s; }
function b58d(str){ let n = 0n; for (const c of String(str)) { const i = A.indexOf(c); if (i < 0) throw new Error("bad base58"); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; } for (const c of String(str)) { if (c !== "1") break; out.unshift(0); } return new Uint8Array(out); }
function key(s){ const b = b58d(s); if (b.length !== 32) throw new Error("that isn't a solana address"); return b; }
const isAddr = s => { try { return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "") && b58d(s).length === 32; } catch (e) { return false; } };
function cu16(n){ const o = []; for (;;) { let b = n & 127; n >>= 7; if (n) o.push(b | 128); else { o.push(b); return new Uint8Array(o); } } }
function rcu16(buf, i){ let v = 0, s = 0; for (;;) { const b = buf[i++]; v |= (b & 127) << s; s += 7; if (!(b & 128)) return [v, i]; } }
function u64(n){ const o = new Uint8Array(8); let v = BigInt(n); for (let i = 0; i < 8; i++) { o[i] = Number(v & 255n); v >>= 8n; } return o; }
function u32(n){ return new Uint8Array([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]); }
const b64d = s => typeof atob === "function" ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, "base64"));
const b64e = b => { b = u8(b); if (typeof btoa === "function") { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); } return Buffer.from(b).toString("base64"); };

const SYS = "11111111111111111111111111111111", MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", CB = "ComputeBudget111111111111111111111111111111";
const transfer = (from, to, lamports) => ({ programId: SYS, keys: [{ pubkey: from, isSigner: true, isWritable: true }, { pubkey: to, isSigner: false, isWritable: true }], data: cat([u32(2), u64(lamports)]) });
const memo = text => ({ programId: MEMO, keys: [], data: new TextEncoder().encode(text) });
const cuLimit = n => ({ programId: CB, keys: [], data: cat([new Uint8Array([2]), u32(n)]) });
// a Jupiter instruction ({ programId, accounts, data base64 }) as ours
const fromJup = ix => ({ programId: ix.programId, keys: ix.accounts.map(a => ({ pubkey: a.pubkey, isSigner: !!a.isSigner, isWritable: !!a.isWritable })), data: b64d(ix.data) });
// an address lookup table account's data: a 56-byte header, then 32-byte addresses
const altAddresses = data => { data = u8(data); const out = []; for (let i = 56; i + 32 <= data.length; i += 32) out.push(b58e(data.subarray(i, i + 32))); return out; };

function metas(payer, ixs){ const m = new Map(); const add = (k, s, w, p) => { const o = m.get(k) || { s: 0, w: 0, p: 0 }; o.s |= s; o.w |= w; o.p |= p; m.set(k, o); };
  add(payer, 1, 1, 0); ixs.forEach(ix => { add(ix.programId, 0, 0, 1); ix.keys.forEach(a => add(a.pubkey, a.isSigner ? 1 : 0, a.isWritable ? 1 : 0, 0)); }); return m; }
const rank = (payer) => ([k, o]) => k === payer ? 0 : o.s && o.w ? 1 : o.s ? 2 : o.w ? 3 : 4;
function body(keysAll, ixs, blockhash){ const idx = new Map(keysAll.map((k, i) => [k, i])), parts = [key(blockhash), cu16(ixs.length)];
  ixs.forEach(ix => { if (!idx.has(ix.programId)) throw new Error("missing program"); parts.push(new Uint8Array([idx.get(ix.programId)]), cu16(ix.keys.length), new Uint8Array(ix.keys.map(a => idx.get(a.pubkey))), cu16(ix.data.length), u8(ix.data)); });
  if (keysAll.length > 256) throw new Error("too many accounts for one transaction"); return parts; }
// legacy message
function legacy(payer, ixs, blockhash){ const m = metas(payer, ixs), all = [...m.entries()].sort((a, b) => rank(payer)(a) - rank(payer)(b)), keys = all.map(e => e[0]);
  const hdr = new Uint8Array([all.filter(e => e[1].s).length, all.filter(e => e[1].s && !e[1].w).length, all.filter(e => !e[1].s && !e[1].w).length]);
  return cat([hdr, cu16(keys.length), ...keys.map(key), ...body(keys, ixs, blockhash)]); }
// v0 message: anything that isn't a signer or a program and sits in a lookup table is loaded from the table
function v0(payer, ixs, blockhash, alts){ alts = alts || []; const m = metas(payer, ixs), where = new Map();
  for (const [k, o] of m) { if (o.s || o.p || k === payer) continue; for (let t = 0; t < alts.length; t++) { const i = alts[t].addresses.indexOf(k); if (i >= 0 && i < 256) { where.set(k, [t, i]); break; } } }
  const stat = [...m.entries()].filter(([k]) => !where.has(k)).sort((a, b) => rank(payer)(a) - rank(payer)(b)), skeys = stat.map(e => e[0]);
  const tw = alts.map(() => []), tr = alts.map(() => []); for (const [k, [t, i]] of where) (m.get(k).w ? tw : tr)[t].push([k, i]);
  const used = alts.map((_, t) => t).filter(t => tw[t].length || tr[t].length), all = skeys.concat(...used.map(t => tw[t].map(x => x[0])), ...used.map(t => tr[t].map(x => x[0])));
  const hdr = new Uint8Array([0x80, stat.filter(e => e[1].s).length, stat.filter(e => e[1].s && !e[1].w).length, stat.filter(e => !e[1].s && !e[1].w).length]);
  const lk = [cu16(used.length)]; used.forEach(t => lk.push(key(alts[t].key), cu16(tw[t].length), new Uint8Array(tw[t].map(x => x[1])), cu16(tr[t].length), new Uint8Array(tr[t].map(x => x[1]))));
  return cat([hdr, cu16(skeys.length), ...skeys.map(key), ...body(all, ixs, blockhash), ...lk]); }
const nSig = msg => msg[0] & 0x80 ? msg[1] : msg[0];
// a transaction: signatures (empty ones are zeros) then the message
function wrap(msg, sigs){ const n = nSig(msg), s = []; for (let i = 0; i < n; i++) s.push(sigs && sigs[i] ? u8(sigs[i]) : new Uint8Array(64)); return cat([cu16(n), ...s, u8(msg)]); }
function parse(tx){ tx = u8(tx); let [n, i] = rcu16(tx, 0); const sigs = []; for (let k = 0; k < n; k++, i += 64) sigs.push(tx.subarray(i, i + 64)); const msg = tx.subarray(i); let j = 0, ver = "legacy";
  if (msg[0] & 0x80) { ver = msg[0] & 127; j = 1; } const header = [msg[j], msg[j + 1], msg[j + 2]]; j += 3; let nk; [nk, j] = rcu16(msg, j); const keys = []; for (let k = 0; k < nk; k++, j += 32) keys.push(b58e(msg.subarray(j, j + 32)));
  const blockhash = b58e(msg.subarray(j, j + 32)); j += 32; let ni; [ni, j] = rcu16(msg, j); const ixs = [];
  for (let k = 0; k < ni; k++) { const p = msg[j++]; let na; [na, j] = rcu16(msg, j); const acc = [...msg.subarray(j, j + na)]; j += na; let nd; [nd, j] = rcu16(msg, j); ixs.push({ program: p, accounts: acc, data: msg.subarray(j, j + nd) }); j += nd; }
  const lookups = []; if (ver !== "legacy") { let nl; [nl, j] = rcu16(msg, j); for (let k = 0; k < nl; k++) { const t = b58e(msg.subarray(j, j + 32)); j += 32; let a, b; [a, j] = rcu16(msg, j); const w = [...msg.subarray(j, j + a)]; j += a; [b, j] = rcu16(msg, j); const r = [...msg.subarray(j, j + b)]; j += b; lookups.push({ key: t, w, r }); } }
  return { sigs, msg, version: ver, header, keys, blockhash, ixs, lookups }; }
// the u64 inside a system transfer
const lamportsOf = data => { let v = 0n; for (let i = 11; i >= 4; i--) v = v * 256n + BigInt(data[i]); return Number(v); };
const api = { b58e, b58d, key, isAddr, cu16, u64, b64d, b64e, cat, transfer, memo, cuLimit, fromJup, altAddresses, legacy, v0, wrap, parse, nSig, lamportsOf, SYS, MEMO, CB };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ViaTx = api;
})(typeof window !== "undefined" ? window : globalThis);
