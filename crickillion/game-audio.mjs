export function createSoundboard() {
  let context;
  let enabled = false;
  let bus;

  async function setEnabled(value) {
    enabled = value;
    if (bus) bus.gain.value = enabled ? .55 : 0;
    if (!enabled) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error("Stadium sound is unavailable in this browser.");
    if (!context) {
      context = new Audio();
      bus = context.createGain();
      bus.connect(context.destination);
    }
    bus.gain.value = enabled ? .55 : 0;
    if (context.state !== "running") await context.resume();
  }

  function tone(frequency, delay, length, volume, type = "triangle", endFreq = frequency) {
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(endFreq, at + length);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.linearRampToValueAtTime(volume, at + .012);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    oscillator.connect(gain).connect(bus);
    oscillator.start(at);
    oscillator.stop(at + length);
  }

  function noise(length, volume, center) {
    const size = Math.round(context.sampleRate * length);
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let current = 0;
    for (let i = 0; i < size; i++) {
      current = current * .58 + (Math.random() * 2 - 1) * .42;
      samples[i] = current;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = center;
    filter.Q.value = .8;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + length / 5);
    gain.gain.exponentialRampToValueAtTime(.001, now + length);
    source.connect(filter).connect(gain).connect(bus);
    source.start();
  }

  return {
    setEnabled,
    alarm(seconds) {
      if (!enabled || context?.state !== "running") return;
      if (seconds === 0) {
        tone(680, 0, .11, .10, "triangle");
        tone(450, .105, .22, .12, "triangle", 315);
      } else {
        tone(seconds <= 3 ? 875 : 650, 0, .094, .10, "triangle");
        if (seconds <= 3) tone(1040, .12, .08, .075, "triangle");
      }
    },
    strike(shot) {
      if (!enabled || context?.state !== "running") return;
      tone(shot === "wicket" ? 230 : 375, 0, .09, .15, "triangle", 85);
      noise(.11, .17, shot === "wicket" ? 1050 : 2250);
    },
    call(shot) {
      if (!enabled || context?.state !== "running") return;
      const notes = shot === "wicket" ? [392, 293.66, 196] : shot === "6" ? [523.25, 659.25, 783.99, 1046.5]
        : shot === "4" ? [440, 554.37, 659.25] : [440, 587.33];
      if (shot === "4" || shot === "6") noise(.64, .12, 720);
      notes.forEach((pitch, index) => tone(pitch, index * .075, .18, .052));
    },
  };
}
