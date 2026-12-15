/** Sons e vibração da cozinha (Web Audio, sem arquivos de áudio). */

const KEY = 'pratello:kitchen-sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* sem armazenamento */
  }
  if (on) unlockAudio();
}

/** Navegadores só liberam áudio depois de um toque/clique: chame num clique. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* sem Web Audio */
  }
}

/** "Ding-dong" de pedido novo. */
export function playNewOrder() {
  try {
    navigator.vibrate?.([180, 80, 180]);
  } catch {
    /* sem vibração */
  }
  if (!soundOn()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    [
      [880, 0],
      [660, 0.22],
      [880, 0.6],
      [660, 0.82],
    ].forEach(([freq, at]) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + at);
      gain.gain.linearRampToValueAtTime(0.35, now + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + at + 0.5);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(now + at);
      osc.stop(now + at + 0.55);
    });
  } catch {
    /* sem Web Audio */
  }
}
