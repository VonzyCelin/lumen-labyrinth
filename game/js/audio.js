// Generated WebAudio: soft plucked notes, sonar pings, no audio files.
let ctx = null, master = null, musicTimer = null, step = 0;
export let soundOn = true;

export function ensureAudio() {
  if (ctx || !soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
  startMusic();
}
function tone(freq, dur, type, gain, when = 0) {
  if (!ctx || !soundOn) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!soundOn || document.hidden) return;
    const note = SCALE[(step * 3 + Math.floor(step / 4)) % SCALE.length];
    tone(note, 0.9, "triangle", 0.05);
    if (step % 4 === 0) tone(note / 2, 1.6, "sine", 0.045);
    step++;
  }, 620);
}
export const sfx = {
  step: () => tone(180 + Math.random() * 40, 0.05, "sine", 0.012),
  shard: () => { tone(880, 0.18, "sine", 0.09); tone(1318, 0.24, "sine", 0.07, 0.07); },
  key: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.22, "triangle", 0.09, i * 0.09)),
  gate: () => { tone(140, 0.5, "sawtooth", 0.05); tone(280, 0.4, "triangle", 0.07, 0.12); },
  hurt: () => tone(110, 0.35, "sawtooth", 0.11),
  sonar: () => { tone(1560, 0.7, "sine", 0.08); tone(2080, 0.6, "sine", 0.04, 0.18); },
  chalk: () => tone(520, 0.08, "square", 0.025),
  breakWall: () => { tone(90, 0.4, "square", 0.1); tone(60, 0.5, "sine", 0.12, 0.05); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, "triangle", 0.1, i * 0.13)),
  lose: () => [392, 311, 233].forEach((f, i) => tone(f, 0.5, "triangle", 0.09, i * 0.16)),
};
export function toggleSound() {
  soundOn = !soundOn;
  if (soundOn) ensureAudio();
  return soundOn;
}
