/** Som ambiente sintetizado (vento, chuva, pássaros): nenhum arquivo de áudio. */
let ctx: AudioContext | null = null;
let rainGain: GainNode | null = null;
let birds = 0;

export function setAmbience(on: boolean, rain: boolean, night: boolean) {
  window.clearInterval(birds);
  if (!on) { void ctx?.suspend(); return; }
  if (!ctx) {
    ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = (freq: number) => {
      const src = ctx!.createBufferSource(); src.buffer = buffer; src.loop = true;
      const filter = ctx!.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
      const gain = ctx!.createGain(); src.connect(filter).connect(gain).connect(ctx!.destination); src.start();
      return gain;
    };
    noise(300).gain.value = 0.05;
    rainGain = noise(2500);
  }
  void ctx.resume();
  rainGain!.gain.value = rain ? 0.12 : 0;
  if (!rain) birds = window.setInterval(() => {
    const t = ctx!.currentTime, o = ctx!.createOscillator(), g = ctx!.createGain();
    const base = night ? 4200 : 2400 + Math.random() * 900;
    o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.3, t + 0.08);
    g.gain.setValueAtTime(night ? 0.012 : 0.03, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.16);
  }, night ? 700 : 2200);
}
