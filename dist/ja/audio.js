export function createAudio() {
  let context;
  let gain;
  let muted = false;
  let active = false;
  let beat = 0;
  let next = 0;
  let timer;
  const melody = [110, 165, 196, 247, 98, 147, 185, 220, 82, 123, 165, 208, 73, 110, 147, 196];

  function tone(from, to, duration, volume, type, time = context.currentTime) {
    const voice = context.createOscillator();
    const level = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(from, time);
    voice.frequency.exponentialRampToValueAtTime(to, time + duration);
    level.gain.setValueAtTime(.001, time);
    level.gain.exponentialRampToValueAtTime(volume, time + .008);
    level.gain.exponentialRampToValueAtTime(.001, time + duration);
    voice.connect(level).connect(gain);
    voice.start(time);
    voice.stop(time + duration + .01);
  }

  function schedule() {
    if (muted || document.hidden || context?.state !== 'running') return;
    const step = active ? .15 : .22;
    next = Math.max(next, context.currentTime + .012);
    while (next < context.currentTime + .18) {
      const note = melody[beat % melody.length];
      tone(note * 2, note * 2, step * 1.2, .04, 'triangle', next);
      if (beat % 4 === 0) tone(note / 2, note / 2, .28, .11, 'triangle', next);
      if (active && beat % 2 === 1) tone(160, 64, .083, .05, 'sine', next);
      next += step;
      beat += 1;
    }
  }

  function syncGain() {
    if (gain) gain.gain.setTargetAtTime(muted || document.hidden ? 0 : .55, context.currentTime, .03);
  }
  function unlock() {
    if (muted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!context) {
        context = new Audio();
        gain = context.createGain();
        gain.connect(context.destination);
        syncGain();
      }
      timer ??= setInterval(schedule, 80);
      if (context.state !== 'running') void context.resume().then(schedule).catch(() => {});
    } catch { /* Gameplay does not depend on audio. */ }
  }
  document.addEventListener('visibilitychange', syncGain);
  window.addEventListener('pagehide', () => { clearInterval(timer); timer = null; });
  window.addEventListener('pageshow', () => { if (context) unlock(); });
  return {
    unlock,
    play(value) { active = value; },
    mute(value) { muted = value; syncGain(); if (!muted) unlock(); },
    fx(type) {
      if (muted || !context || context.state === 'closed') return;
      if (type === 'hit') { tone(320, 112, .15, .18, 'triangle'); tone(214, 78, .09, .08, 'square'); }
      else if (type === 'roll') tone(122, 58, .34, .16, 'triangle');
      else if (type === 'win') [392, 523, 659, 784].forEach((note, i) => tone(note, note, .31, .12, 'triangle', context.currentTime + i * .13));
      else tone(410, 650, .1, .10, 'triangle');
    },
  };
}
