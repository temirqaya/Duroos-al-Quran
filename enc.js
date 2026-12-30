// Сжатие звука в MP3 прямо в телефоне: MP3 играет на любом айфоне и андроиде.
importScripts('lame.min.js');
onmessage = e => {
  const f = e.data, enc = new lamejs.Mp3Encoder(1, 44100, 64), parts = [], N = 1152;
  const s = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) s[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
  for (let i = 0; i < s.length; i += N) {
    const b = enc.encodeBuffer(s.subarray(i, i + N));
    if (b.length) parts.push(new Uint8Array(b));
  }
  const b = enc.flush();
  if (b.length) parts.push(new Uint8Array(b));
  postMessage(new Blob(parts, { type: 'audio/mpeg' }));
};
