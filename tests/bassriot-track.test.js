import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, loadTrack } from '../src/games/bassriot/track.js';

function loop(bpm, offset = .237) {
  const sampleRate = 16000, duration = 24;
  const data = new Float32Array(duration * sampleRate);
  for (let i = Math.floor(offset * sampleRate); i < data.length; i++) {
    const time = i / sampleRate - offset, beat = time * bpm / 60;
    const kick = Math.sin(2 * Math.PI * 77 * time) * Math.exp(-24 * (beat % 1));
    const hat = Math.sin(2 * Math.PI * 2091 * time) * Math.exp(-46 * (beat % .5));
    data[i] = kick + .35 * hat;
  }
  return { duration, sampleRate, getChannelData: () => data };
}

test('BASS RIOT finds the pulse rather than the eighth-note hats, including a delayed first beat', () => {
  for (const bpm of [60, 90, 120, 132.5, 170, 200]) {
    const buffer = loop(bpm);
    const result = analyse(buffer.getChannelData(0), buffer.sampleRate);
    assert.ok(Math.abs(result.bpm - bpm) < .03, JSON.stringify(result));
    assert.ok(Math.abs(result.offset - .237) < .015, JSON.stringify(result));
  }
});

test('BASS RIOT falls back to an editable steady tempo on silence', () => {
  assert.deepEqual(analyse(new Float32Array(80000), 8000), { bpm: 120, offset: 0 });
});

test('BASS RIOT decodes a chosen song locally, retaining its buffer and title', async () => {
  const bytes = new ArrayBuffer(32), buffer = loop(140);
  const file = { size: bytes.byteLength, name: 'Roof.mix.wav', arrayBuffer: async () => bytes };
  const ctx = { decodeAudioData: async raw => { assert.equal(raw, bytes); return buffer; } };
  const track = await loadTrack(file, { ctx });
  assert.equal(track.name, 'Roof.mix');
  assert.equal(track.bpm, 140);
  assert.equal(track.buffer, buffer);
});

test('BASS RIOT rejects oversized files before decoding and reports unavailable, invalid or short audio', async () => {
  const file = { size: 2, arrayBuffer: async () => new ArrayBuffer(2) };
  await assert.rejects(loadTrack({ size: 26 * 1024 * 1024 }, {}), /25 MB/);
  await assert.rejects(loadTrack(file, {}), /unavailable/);
  await assert.rejects(loadTrack(file, { ctx: { decodeAudioData: async () => { throw new Error(); } } }), /MP3/);
  for (const duration of [7, 481]) {
    await assert.rejects(loadTrack(file, { ctx: { decodeAudioData: async () => ({ duration }) } }), /8 seconds/);
  }
});
