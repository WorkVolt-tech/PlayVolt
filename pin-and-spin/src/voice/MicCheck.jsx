import React, { useEffect, useRef, useState } from 'react';
import { connectMicMeter, micLevel } from './mic-meter.js';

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
    test.cleanup?.();
    test.meter?.disconnect();
    test.stream?.getTracks().forEach(track => track.stop());
    if (test.audio?.state !== 'closed') void test.audio?.close().catch(() => {});
  }

  useEffect(() => release, []);

  function stop() {
    release();
    setStatus('idle');
    setLevel(0);
    setMessage('');
  }

  async function start() {
    if (resources.current) return;
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setMessage('This browser does not offer microphone access here.');
      return;
    }
    setStatus('waiting');
    const test = {};
    resources.current = test;
    try {
      const audio = new AudioContext();
      test.audio = audio;
      // Request playback permission while still in the button's user gesture.
      void audio.resume().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true }, video: false,
      });
      if (resources.current !== test) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      test.stream = stream;
      const [track] = stream.getAudioTracks();
      if (!track || track.readyState === 'ended') throw new Error('Microphone input unavailable');
      test.meter = connectMicMeter(audio, stream);
      const { analyser } = test.meter;
      const samples = new Float32Array(analyser.fftSize);
      let displayLevel = 0;
      let lastSignal = performance.now();
      let lastSample = -Infinity;

      function updateStatus() {
        if (resources.current !== test) return;
        const running = audio.state === 'running' && !track.muted;
        displayLevel = 0;
        setLevel(0);
        lastSignal = performance.now();
        setStatus(running ? 'active' : 'paused');
        setMessage(!running && track.muted ? 'The browser has paused microphone input.' : '');
      }
      function ended() {
        if (resources.current !== test) return;
        stop();
        setMessage('Microphone input ended. Tap Test mic to try again.');
      }
      audio.addEventListener('statechange', updateStatus);
      track.addEventListener('mute', updateStatus);
      track.addEventListener('unmute', updateStatus);
      track.addEventListener('ended', ended);
      test.cleanup = () => {
        audio.removeEventListener('statechange', updateStatus);
        track.removeEventListener('mute', updateStatus);
        track.removeEventListener('unmute', updateStatus);
        track.removeEventListener('ended', ended);
      };

      function tick(now) {
        if (resources.current !== test) return;
        if (now - lastSample >= 33 && audio.state === 'running' && !track.muted) {
          lastSample = now;
          analyser.getFloatTimeDomainData(samples);
          const measured = micLevel(samples);
          displayLevel = Math.max(measured, displayLevel * 0.74);
          setLevel(Math.round(displayLevel));
          if (measured >= 4) lastSignal = now;
          setMessage(now - lastSignal > 2200 ? 'No input detected. Speak or check which microphone your browser is using.' : '');
        }
        test.frame = requestAnimationFrame(tick);
      }
      updateStatus();
      test.frame = requestAnimationFrame(tick);
    } catch (error) {
      if (resources.current !== test) return;
      stop();
      setMessage(error.name === 'NotAllowedError'
        ? 'Allow microphone access in your browser to run the check.'
        : 'Unable to start the microphone check on this device.');
    }
  }

  function resume() {
    const test = resources.current;
    if (!test) return;
    void test.audio.resume().catch(() => {
      if (resources.current === test) setMessage('Unable to resume audio. Stop the mic check and try again.');
    });
  }

  return <section className="surface voice-mic-check">
    <div>
      <h2>Check your microphone</h2>
      <p>Speak to see your input level. This check stays on your device.</p>
    </div>
    {status === 'idle'
      ? <button type="button" className="outline-btn small" onClick={() => void start()}>Test mic</button>
      : <div className="voice-mic-actions">
        {status === 'paused' && <button type="button" className="outline-btn small" onClick={resume}>Resume mic check</button>}
        <button type="button" className="outline-btn small" onClick={stop}>
          {status === 'waiting' ? 'Cancel mic check' : 'Stop mic check'}
        </button>
      </div>}
    {(status === 'active' || status === 'paused') && <div className="voice-meter">
      <div className="voice-meter-label"><span>Input level</span><span aria-hidden="true">{level}%</span></div>
      <div className="voice-meter-track" role="meter" aria-label="Microphone input level"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}>
        <div className="voice-meter-fill" style={{ width: `${level}%` }} />
      </div>
    </div>}
    {message && <p className="voice-feedback" role="status">{message}</p>}
  </section>;
}
