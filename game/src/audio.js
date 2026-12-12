// WebAudio chimes, synthesized live — no audio files, nothing to download.
// A tiny pentatonic arpeggio under the action, plus one voice per event.
const NOTE = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1567.98 };

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;
  const melody = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.G5, NOTE.E5, NOTE.D5, NOTE.E5];

  function ensureContext() {
    if (!context) {
      const Factory = window.AudioContext || window.webkitAudioContext;
      if (!Factory) return null;
      context = new Factory();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, seconds, type = 'sine', volume = 0.12, delay = 0, slideTo = null) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  return {
    get muted() { return muted; },
    unlock() { ensureContext(); },
    stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },
    toggleMute() {
      muted = !muted;
      if (muted && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      return muted;
    },
    startMusic() {
      if (musicTimer || muted) return;
      ensureContext();
      musicTimer = setInterval(() => {
        if (muted) return;
        tone(melody[step % melody.length], 0.55, 'triangle', 0.035);
        if (step % 4 === 0) tone(melody[step % melody.length] / 2, 1.1, 'sine', 0.03);
        step++;
      }, 460);
    },
    play(event) {
      if (muted) return;
      if (event === 'gem') tone(NOTE.E6, 0.18, 'sine', 0.09);
      else if (event === 'key') { tone(NOTE.G5, 0.16, 'triangle', 0.12); tone(NOTE.C6, 0.24, 'triangle', 0.12, 0.09); tone(NOTE.E6, 0.34, 'triangle', 0.1, 0.18); }
      else if (event === 'heart') { tone(NOTE.C5, 0.2, 'sine', 0.12); tone(NOTE.G5, 0.3, 'sine', 0.12, 0.1); }
      else if (event === 'dash') tone(340, 0.22, 'sawtooth', 0.035, 0, 880);
      else if (event === 'pulse') tone(196, 0.5, 'sine', 0.14, 0, 784);
      else if (event === 'portal') tone(880, 0.4, 'sine', 0.1, 0, 220);
      else if (event === 'locked') { tone(185, 0.16, 'square', 0.05); tone(185, 0.16, 'square', 0.05, 0.18); }
      else if (event === 'hit') tone(392, 0.45, 'sawtooth', 0.1, 0, 98);
      else if (event === 'clear') {
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6]
          .forEach((note, i) => tone(note, 0.5, 'triangle', 0.12, i * 0.11));
      }
    },
  };
}
