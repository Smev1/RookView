// A short, warm "piece placed on wood" sound made with the Web Audio API.
// No audio file is needed. The first user click or key press unlocks audio.
let audioContext = null;
let noiseBuffer = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioContext) audioContext = new AudioCtor();
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

export function playPieceMoveSound({ capture = false } = {}) {
  try {
    const context = getAudioContext();
    if (!context) return;

    const now = context.currentTime;

    // Low wooden body.
    const body = context.createOscillator();
    const bodyGain = context.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(capture ? 210 : 280, now);
    body.frequency.exponentialRampToValueAtTime(capture ? 95 : 150, now + 0.09);
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.exponentialRampToValueAtTime(capture ? 0.19 : 0.14, now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (capture ? 0.16 : 0.11));
    body.connect(bodyGain);
    bodyGain.connect(context.destination);
    body.start(now);
    body.stop(now + 0.18);

    // Very short filtered noise for the tap of the piece.
    if (!noiseBuffer) {
      const length = Math.max(1, Math.floor(context.sampleRate * 0.035));
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
      }
    }

    const tap = context.createBufferSource();
    tap.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = capture ? 900 : 1300;
    filter.Q.value = 0.7;
    const tapGain = context.createGain();
    tapGain.gain.setValueAtTime(capture ? 0.11 : 0.08, now);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    tap.connect(filter);
    filter.connect(tapGain);
    tapGain.connect(context.destination);
    tap.start(now);
    tap.stop(now + 0.06);
  } catch {
    // Sound is optional. If audio is blocked, moves still work.
  }
}
