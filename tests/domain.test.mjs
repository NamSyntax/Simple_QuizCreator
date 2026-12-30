import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  readFile,
  parse,
  merge,
  question,
  readNotebook,
  toJson,
  toLegacy,
  MAX_BYTES,
} from '../src/format.ts';
import { start, check, advance, complete, misses } from '../src/study.ts';
import { samples } from '../src/examples.ts';

const fixture = readFileSync('examples/field-notes.txt', 'utf8');
const deck = parse(fixture, 'field-notes.txt');
const [q] = deck.questions;

test('preserve original records, with BOM and Windows line endings', () => {
  assert.deepEqual(parse('\uFEFF' + fixture.replaceAll('\n', '\r\n'), 'field-notes.txt'), deck);
  assert.deepEqual(parse(toLegacy(deck), 'field-notes.txt'), deck);
  assert.equal(toLegacy(deck), fixture);
  assert.equal(deck.questions[0].answer, 1);
  assert.equal(deck.title, 'field notes');
  assert.equal(parse('0\n', 'empty').questions.length, 0);
});

test('reject partial files, extra lines, arbitrary keys and huge counts', () => {
  for (const text of [
    '',
    '-1',
    '501',
    '3\nWrong count',
    fixture + 'extra',
    fixture.replace('\nB\n', '\nD\n'),
  ]) {
    assert.throws(() => parse(text, 'file'));
  }
});

test('validate encoding and byte limit before parsing', async () => {
  await assert.rejects(readFile(new File([new Uint8Array([0xff])], 'test.txt')), /UTF-8/);
  await assert.rejects(readFile(new File([new Uint8Array(MAX_BYTES + 1)], 'test.txt')), /MiB/);
});

test('validate JSON data, plain text and answer bounds', () => {
  for (const invalid of [
    { answer: 4 },
    { answer: 0.2 },
    { choices: ['A', 'A '] },
    { choices: ['Å', 'A\u030A'] },
    { prompt: '\ntext' },
    { explanation: '\u0000' },
    { answer: 'A' },
    { prompt: ' ' },
    { prompt: 'a'.repeat(601) },
  ]) {
    assert.throws(() => question({ ...q, ...invalid }));
  }
  assert.throws(() => parse('{"format":"v99"}', 'file'));
  assert.throws(() => parse('{', 'file'));
  for (const sample of samples) {
    const { title, questions } = sample;
    assert.deepEqual(parse(toJson(sample), 'file'), { title, questions });
    assert.deepEqual(readNotebook(sample), sample);
  }
  assert.throws(() => toLegacy(samples[0]), /two choices/);
});

test('merge recognizes reordered answers but never guesses on conflicts', () => {
  assert.equal(merge([q], [{ ...q, choices: q.choices.toReversed(), answer: 0 }]).skipped, 1);
  assert.equal(merge([q], [{ ...q, prompt: q.prompt.toLowerCase() }]).added, 1);
  assert.throws(() => merge([], [q, { ...q, answer: 0 }]), /conflicts/);
  assert.throws(() => merge([q], [{ ...q, explanation: 'Different' }]), /conflicts/);
  assert.equal(merge([], Array(500).fill(q)).skipped, 499);
});

test('only checked answers can advance, retries only contain misses', () => {
  let notebook = { ...deck, id: 'test', round: null };
  notebook.round = start(notebook);
  assert.throws(() => advance(notebook.round));
  assert.throws(() => check(notebook, -1));
  notebook.round = check(notebook, 0);
  assert.throws(() => check(notebook, 1));
  notebook.round = advance(notebook.round);
  notebook.round = advance(check(notebook, 0));
  assert.ok(complete(notebook.round));
  assert.deepEqual(misses(notebook), [0]);
  notebook.round = start(notebook, true);
  assert.deepEqual(notebook.round.order, [0]);
  notebook.round = advance(check(notebook, 1));
  assert.deepEqual(misses(notebook), []);
  assert.throws(() => start(notebook, true));
  assert.throws(() => check(notebook, 0));
});

test('a shuffled round preserves every index and valid recovery state', () => {
  const round = start(samples[0], false, true);
  assert.deepEqual(round.order.toSorted(), [0, 1, 2, 3, 4, 5]);
  const sample = { ...samples[0], round };
  assert.deepEqual(readNotebook(sample), sample);
  for (const invalid of [
    { cursor: 1 },
    { order: [1, 1] },
    { picks: [10] },
    { order: [9] },
    { picks: [0, 1] },
  ]) {
    assert.throws(() => readNotebook({ ...sample, round: { ...round, ...invalid } }));
  }
});
