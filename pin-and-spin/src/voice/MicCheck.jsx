import React, { useEffect, useRef, useState } from 'react';

export function MicCheck() {
  const resources = useRef(null);
  const [status, setStatus] = useState('idle');
  const [level, setLevel] = useState(0);
  const [message, setMessage] = useState('');

  function release() {
    const test = resources.current;
    resources.current = null;
    if (!test) return;
    cancelAnimationFrame(test.frame);
    test.input?.disconnect();
    test.stream?.getTracks().forEach(track => track.stop());
    if (test.audio?.state !== 'closed') void test.audio?.close().catch(() => {});
  }

  useEffect(() => release, []);

  async function start() {
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setMessage('This browser does not offer microphone access here.');
      return;
    }
    setStatus('waiting');
    const test = {};
    resources.current = test;
    try {
      test.audio = new AudioContext();
      const resume = test.audio.resume().then(() => true, () => false);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }, video: false,
      });
      if (resources.current !== test) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      test.stream = stream;
      const resumed = await resume;
      if (resources.current !== test) return;
      if (!resumed) throw new Error('Audio could not start');
      const analyser = test.audio.createAnalyser();
      test.input = test.audio.createMediaStreamSource(stream);
      test.input.connect(analyser);
      const sample = new Uint8Array(analyser.fftSize);
      function tick() {
        analyser.getByteTimeDomainData(sample);
        const averagePower = sample.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / sample.length;
        setLevel(Math.min(100, Math.round(Math.sqrt(averagePower) * 350)));
        test.frame = requestAnimationFrame(tick);
      }
      tick();
      setStatus('active');
    } catch (error) {
      if (resources.current !== test) return;
      release();
      setStatus('idle');
      setMessage(error.name === 'NotAllowedError'
        ? 'Allow microphone access in your browser to run the check.'
        : 'Unable to start the microphone check on this device.');
    }
  }

  function stop() {
    release();
    setStatus('idle');
    setLevel(0);
  }

  return <section className="surface voice-mic-check">
    <div>
      <h2>Check your microphone</h2>
      <p>Speak to see your input level. This check stays on your device.</p>
    </div>
    {status === 'idle'
      ? <button type="button" className="outline-btn small" onClick={() => void start()}>Test mic</button>
      : <button type="button" className="outline-btn small" onClick={stop}>
        {status === 'waiting' ? 'Cancel mic check' : 'Stop mic check'}
      </button>}
    {status === 'active' && <meter className="voice-meter" min="0" max="100" value={level} aria-label="Microphone input level" />}
    {message && <p className="voice-feedback" role="status">{message}</p>}
  </section>;
}
