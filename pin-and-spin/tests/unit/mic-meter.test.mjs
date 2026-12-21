import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectMicMeter, micLevel } from '../../src/voice/mic-meter.js';

test('the analyser stays in the audio graph without playing the mic through the speakers', () => {
  const nodes = [];
  const node = () => {
    const n = { connect(output) { this.output = output; }, disconnect() { this.output = null; } };
    nodes.push(n);
    return n;
  };
  const audio = {
    destination: {},
    createMediaStreamSource: node,
    createAnalyser: node,
    createGain: () => Object.assign(node(), { gain: { value: 1 } }),
  };

  const meter = connectMicMeter(audio, {});
  const [input, analyser, output] = nodes;
  assert.equal(meter.analyser, analyser);
  assert.equal(input.output, analyser);
  assert.equal(analyser.output, output);
  assert.equal(output.output, audio.destination);
  assert.equal(output.gain.value, 0);
  meter.disconnect();
  assert.ok(nodes.every(n => n.output === null));
});

test('the meter responds to quiet and loud input and stays at zero for silence', () => {
  assert.equal(micLevel([0, 0]), 0);
  const quiet = micLevel([0.005, -0.005]);
  const loud = micLevel([0.15, -0.15]);
  assert.ok(quiet > 0 && loud > quiet);
  assert.equal(micLevel([1, -1]), 100);
});
