// Соединение напрямую между браузерами. Два способа найти друг друга:
//   комната — короткий код, знакомство через публичные узлы Nostr (библиотека Trystero), дальше данные идут напрямую;
//   приглашение — длинный текст, который можно переслать как угодно. Никаких серверов, работает и в локальной сети без интернета.
import { joinRoom } from 'trystero';
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';

const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', APP = 'timursl-nucleosynthesis-7', STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], Q = new URLSearchParams(location.search);
export const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map(v => ABC[v % 32]).join(''); };
export const showCode = c => c.slice(0, 3) + '-' + c.slice(3);
// Код могли набрать в русской раскладке: похожие буквы заменяем на латинские
const CYR = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', Р: 'P', Т: 'T', Х: 'X', У: 'Y' };
export const cleanCode = t => [...t.toUpperCase()].map(c => CYR[c] || c).filter(c => ABC.includes(c)).join('').slice(0, 6);
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const wrap = (k, d) => `${k}.${b64(deflateSync(strToU8(d.sdp), { level: 9 }))}`, unwrap = (k, t) => { const m = t.replace(/\s+/g, '').match(new RegExp(`${k}\\.([\\w-]+)`)); if (!m) throw new Error('Это не похоже на ' + (k === 'NUKL' ? 'приглашение' : 'ответ') + '. Скопируйте текст целиком.'); try { return strFromU8(inflateSync(un64(m[1]))); } catch { throw new Error('Текст повреждён или скопирован не до конца.'); } };

// on: { join(id), leave(id), msg(id, данные), fail(текст) }
export class Link {
  constructor(on) { this.on = on; this.peers = new Map(); this.closed = false; }
  // ------------------------------------------------------------------ комната по коду
  room(code) {
    const relay = Q.get('relay'), cfg = { appId: APP, password: code, relayConfig: { redundancy: 6, warnOnRelayFailure: false, ...(relay ? { urls: [relay] } : {}) }, rtcConfig: { iceServers: relay ? [] : STUN } }; try { this.R = joinRoom(cfg, 'nk-' + code); } catch (e) { this.on.fail?.('Не удалось открыть комнату: ' + e.message); return this; }
    const a = this.R.makeAction('m'); a.onMessage((d, c) => this.on.msg(c.peerId, d instanceof ArrayBuffer ? new Uint8Array(d) : d)); this.R.onPeerJoin(c => { const id = c.peerId; let busy = 0; this.peers.set(id, { send: d => { const lazy = d instanceof Uint8Array; if (lazy && busy > 2) return; if (lazy) busy++; a.send(d, { target: id }).catch(() => {}).finally(() => { if (lazy) busy--; }); }, close: () => {} }); this.on.join(id); }); this.R.onPeerLeave(c => { if (this.peers.delete(c.peerId)) this.on.leave(c.peerId); });
    this.R.onError(e => { if (e.code === 'peer-connect-failed') this.on.fail?.('Собеседник найден, но прямое соединение не прошло. Обычно мешает корпоративная или мобильная сеть: попробуйте другую или раздайте интернет с телефона.'); }); return this;
  }
  // ------------------------------------------------------------------ приглашения без сервера
  pc(id) {
    const pc = new RTCPeerConnection({ iceServers: Q.get('relay') ? [] : STUN }); pc.addEventListener('connectionstatechange', () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { const gone = () => { if (this.peers.get(id)?.pc === pc) { this.peers.delete(id); this.on.leave(id); } }; if (pc.connectionState === 'disconnected') setTimeout(() => pc.connectionState !== 'connected' && gone(), 6000); else gone(); } }); return pc;
  }
  wire(id, pc, ch) { ch.binaryType = 'arraybuffer'; const parts = []; const up = () => { this.peers.set(id, { pc, send: d => { if (ch.readyState !== 'open') return; if (d instanceof Uint8Array) { if (ch.bufferedAmount > 262144) return; ch.send(d); } else { const s = JSON.stringify(d); if (s.length < 60000) ch.send(s); else for (let i = 0, n = Math.ceil(s.length / 50000); i < n; i++) ch.send(`#${i === n - 1 ? 1 : 0}` + s.slice(i * 50000, i * 50000 + 50000)); } }, close: () => pc.close() }); this.on.join(id); }; if (ch.readyState === 'open') up(); else ch.addEventListener('open', up, { once: true }); ch.addEventListener('message', e => { if (typeof e.data !== 'string') return this.on.msg(id, new Uint8Array(e.data)); let s = e.data; if (s[0] === '#') { parts.push(s.slice(2)); if (s[1] !== '1') return; s = parts.join(''); parts.length = 0; } try { this.on.msg(id, JSON.parse(s)); } catch { /* битое сообщение пропускаем */ } }); }
  gather(pc) { return new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 3500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  async invite() { const id = 'inv' + newCode(), pc = this.pc(id); this.wire(id, pc, pc.createDataChannel('m')); await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc); this.offer = { pc, id }; return wrap('NUKL', pc.localDescription); }
  async accept(text) { if (!this.offer) throw new Error('Сначала создайте приглашение.'); await this.offer.pc.setRemoteDescription({ type: 'answer', sdp: unwrap('OTVET', text) }); this.offer = null; }
  async answer(text) { const sdp = unwrap('NUKL', text), id = 'host', pc = this.pc(id); pc.addEventListener('datachannel', e => this.wire(id, pc, e.channel)); await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc); this.guestPc = pc; return wrap('OTVET', pc.localDescription); }
  // ------------------------------------------------------------------
  send(id, d) { this.peers.get(id)?.send(d); }
  all(d, but) { for (const [id, p] of this.peers) if (id !== but) p.send(d); }
  drop(id) { const p = this.peers.get(id); if (p) p.close(); }
  close() { this.closed = true; for (const p of this.peers.values()) p.close(); this.peers.clear(); this.offer?.pc.close(); this.guestPc?.close(); this.R?.leave().catch(() => {}); this.R = null; }
}
