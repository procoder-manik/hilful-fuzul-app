/** ছোট দুই-স্বরের "টিং"; কোনো অডিও ফাইল লাগে না */
export function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((freq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i * 0.14;
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      o.connect(g).connect(ctx.destination);
      o.start(at); o.stop(at + 0.5);
    });
    setTimeout(() => ctx.close(), 900);
    navigator.vibrate?.([120, 60, 120]);
  } catch { /* শব্দ চালানো না গেলে চুপ থাকবে */ }
}
