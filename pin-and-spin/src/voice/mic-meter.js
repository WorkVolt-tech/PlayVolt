export function connectMicMeter(audio, stream) {
  const input = audio.createMediaStreamSource(stream);
  const analyser = audio.createAnalyser();
  const silentOutput = audio.createGain();
  analyser.fftSize = 1024;
  silentOutput.gain.value = 0;
  input.connect(analyser);
  analyser.connect(silentOutput);
  silentOutput.connect(audio.destination);
  return {
    analyser,
    disconnect() {
      input.disconnect();
      analyser.disconnect();
      silentOutput.disconnect();
    },
  };
}

export function micLevel(samples) {
  const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;
  if (!power) return 0;
  const decibels = 10 * Math.log10(power);
  // Use a logarithmic scale so quiet speech can move the display.
  return Math.round(Math.max(0, Math.min(100, (decibels + 60) * 100 / 48)));
}
