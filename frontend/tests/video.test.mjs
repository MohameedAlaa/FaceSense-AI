import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_MOMENTS, averageScores, clock, sampleTimes, toCsv, toRows } from '../src/lib/video.js';
import { EMOTIONS } from '../src/lib/emotions.js';

const scores = (top) => Object.fromEntries(EMOTIONS.map((name) => [name, name === top ? 0.94 : 0.01]));
const seen = (time, ...tops) => ({ time, predictions: tops.map((top) => ({ all_probabilities: scores(top), problems: top === 'sad' ? ['dark', 'small'] : [] })) });
const moments = [seen(1, 'happy'), seen(2, 'sad', 'angry'), seen(3), { time: 4, failed: true }, undefined];

test('moments are evenly spread, inside the video, at least half a second apart and never too many', () => {
  for (const duration of [0.2, 0.9, 3, 14.9, 60, 600]) {
    const times = sampleTimes(duration);
    assert.ok(times.length >= 1 && times.length <= MAX_MOMENTS);
    assert.ok(times[0] > 0 && times.at(-1) < duration);
    times.slice(1).forEach((time, i) => assert.ok(time - times[i] >= 0.5 - 1e-9));
  }
  assert.equal(sampleTimes(600).length, MAX_MOMENTS);
});

test('the average uses only the largest face of moments that have one', () => {
  const average = averageScores(moments);
  assert.ok(Math.abs(average.happy - 0.475) < 1e-9 && Math.abs(average.sad - 0.475) < 1e-9 && average.angry < 0.02);
  assert.equal(averageScores([seen(1), { time: 2, failed: true }]), null);
});

test('the saved table tells a missing face from a failed reading', () => {
  const lines = toCsv(toRows(moments)).split('\r\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[0], `seconds,faces,expression,${EMOTIONS.join(',')},problems`);
  assert.equal(lines[2], '2,2,sad,0.01,0.01,0.01,0.01,0.01,0.94,0.01,dark small');
  assert.equal(lines[3], '3,0,,,,,,,,,');
  assert.equal(lines[4], '4,,,,,,,,,,');
  assert.equal(toCsv([]), '');
});

test('times read like a player shows them', () => assert.deepEqual([0, 9.99, 61, 600].map((time) => clock(time)), ['0:00', '0:09', '1:01', '10:00']));

test('two moments of a short video never show the same time', () => {
  const shown = sampleTimes(4).map((time) => clock(time, 4));
  assert.equal(new Set(shown).size, shown.length);
});
