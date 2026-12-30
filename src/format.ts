import { letter, type Deck, type Question, type Notebook, type Round } from './study.ts';

export const MAX_QUESTIONS = 500;
export const MAX_BYTES = 8 * 1024 * 1024;
export const MAX_TITLE = 80;
export const MAX_TEXT = 600;
export const MAX_OPTION = 200;
export const FORMAT = 'flipmark/1';

function object(value: unknown): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Expected a JSON object.');
}

function clean(value: unknown, label: string, limit: number, optional = false) {
  if (typeof value !== 'string' || (!optional && !value.trim()))
    throw new Error(label + ' is empty.');
  if (value.length > limit) throw new Error(label + ' exceeds ' + limit + ' characters.');
  if (/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value) || !value.isWellFormed())
    throw new Error(label + ' must fit on one line of plain text.');
  return value.trim();
}

export function title(value: unknown) {
  return clean(value, 'Deck name', MAX_TITLE);
}

function canonical(s: string) {
  return s.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

export function question(value: unknown): Question {
  object(value);
  const prompt = clean(value.prompt, 'Question', MAX_TEXT);
  if (!Array.isArray(value.choices) || value.choices.length < 2 || value.choices.length > 4)
    throw new Error('Provide two to four choices.');
  const choices = value.choices.map((x, i) => clean(x, 'Choice ' + letter(i), MAX_OPTION));
  if (new Set(choices.map(canonical)).size !== choices.length)
    throw new Error('Every answer choice must be different.');
  const answer = value.answer;
  if (
    typeof answer !== 'number' ||
    !Number.isInteger(answer) ||
    answer < 0 ||
    answer >= choices.length
  )
    throw new Error('Select the correct answer.');
  const explanation = clean(value.explanation ?? '', 'Explanation', MAX_TEXT, true);
  return { prompt, choices, answer, explanation };
}

function numbered(value: unknown, index: number) {
  try {
    return question(value);
  } catch (error) {
    throw new Error('Question ' + (index + 1) + '. ' + (error as Error).message);
  }
}

function validateSize(length: number) {
  if (length > MAX_QUESTIONS)
    throw new Error('A deck holds at most ' + MAX_QUESTIONS + ' questions.');
}

function readDeck(value: unknown): Deck {
  object(value);
  if (!Array.isArray(value.questions)) throw new Error('Expected an array of questions.');
  validateSize(value.questions.length);
  return { title: title(value.title), questions: value.questions.map(numbered) };
}

function readRound(value: unknown, deck: Deck): Round | null {
  if (value === null) return null;
  object(value);
  const { order, picks, cursor } = value;
  if (
    !Array.isArray(order) ||
    !order.length ||
    order.length > deck.questions.length ||
    new Set(order).size !== order.length ||
    order.some((q) => !Number.isInteger(q) || q < 0 || q >= deck.questions.length) ||
    !Array.isArray(picks) ||
    picks.length > order.length ||
    picks.some(
      (p, i) => !Number.isInteger(p) || p < 0 || p >= deck.questions[order[i]].choices.length,
    ) ||
    typeof cursor !== 'number' ||
    !Number.isInteger(cursor) ||
    cursor < 0 ||
    cursor > picks.length ||
    picks.length > cursor + 1
  )
    throw new Error('Practice data does not match the deck.');
  return { order, picks, cursor };
}

export function readNotebook(value: unknown): Notebook {
  object(value);
  const deck = readDeck(value);
  if (typeof value.id !== 'string' || !value.id) throw new Error('Missing deck identifier.');
  return { ...deck, id: value.id, round: readRound(value.round, deck) };
}

function readLegacy(input: string, name: string): Deck {
  const lines = input.replace(/\r\n?/g, '\n').split('\n', MAX_QUESTIONS * 4 + 3);
  if (lines.length > MAX_QUESTIONS * 4 + 2) throw new Error('Too many lines for a legacy file.');
  if (lines.at(-1) === '') lines.pop();
  if (!/^[0-9]+$/.test(lines[0]?.trim() ?? ''))
    throw new Error(
      'Line 1 should be the question count. Select a legacy text file or Flipmark JSON.',
    );
  const size = Number(lines[0]);
  validateSize(size);
  if (lines.length !== 1 + size * 4)
    throw new Error(
      'Expected ' +
        (size * 4 + 1) +
        ' lines, found ' +
        lines.length +
        '. Each question needs a prompt, two choices and an answer.',
    );
  const questions = Array.from({ length: size }, (_, i) => {
    const offset = 1 + 4 * i;
    const key = lines[offset + 3].trim().toUpperCase();
    if (key !== 'A' && key !== 'B') throw new Error('Line ' + (offset + 4) + ' must be A or B.');
    return numbered(
      {
        prompt: lines[offset],
        choices: lines.slice(offset + 1, offset + 3),
        answer: key === 'A' ? 0 : 1,
      },
      i,
    );
  });
  return {
    title: title(
      name
        .replace(/\.[^.]*$/, '')
        .replace(/[_-]/g, ' ')
        .trim()
        .slice(0, MAX_TITLE) || 'Imported deck',
    ),
    questions,
  };
}

export function parse(input: string, name: string): Deck {
  const text = input.replace(/^\uFEFF/, '');
  if (!text.trim().startsWith('{')) return readLegacy(text, name);
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON. Check for a missing quote or bracket.');
  }
  object(obj);
  if (obj.format !== FORMAT) throw new Error('Unsupported deck format. Expected ' + FORMAT + '.');
  return readDeck(obj);
}

export async function readFile(file: File) {
  if (file.size > MAX_BYTES) throw new Error('Choose a file smaller than 8 MiB.');
  const data = await file.arrayBuffer();
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    throw new Error('Save the file as UTF-8 and try again.');
  }
  return parse(text, file.name);
}

export function merge(existing: Question[], incoming: Question[]) {
  const questions = [...existing];
  const seen = new Map<string, Question>();
  function identity(q: Question) {
    return JSON.stringify([canonical(q.prompt), q.choices.map(canonical).sort()]);
  }
  existing.forEach((q) => seen.set(identity(q), q));
  let skipped = 0;
  incoming.forEach((q, i) => {
    const key = identity(q),
      other = seen.get(key);
    if (!other) {
      seen.set(key, q);
      questions.push(q);
      return;
    }
    if (
      canonical(other.choices[other.answer]) !== canonical(q.choices[q.answer]) ||
      canonical(other.explanation) !== canonical(q.explanation)
    ) {
      throw new Error(
        'Question ' +
          (i + 1) +
          ' conflicts with an earlier answer or explanation. Resolve the difference or use a separate deck.',
      );
    }
    skipped++;
  });
  validateSize(questions.length);
  return { questions, skipped, added: questions.length - existing.length };
}

export function toJson({ title, questions }: Deck) {
  return JSON.stringify({ format: FORMAT, title, questions }, null, 2) + '\n';
}
export function toLegacy({ questions }: Deck) {
  if (questions.some((q) => q.choices.length !== 2))
    throw new Error('Legacy files require exactly two choices per question.');
  // The original C++ getline reader on Linux keeps a trailing carriage return in the key.
  return (
    [
      String(questions.length),
      ...questions.flatMap((q) => [q.prompt, ...q.choices, letter(q.answer)]),
    ].join('\n') + '\n'
  );
}

export function download(name: string, data: string, kind: 'json' | 'txt') {
  const element = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob([data], { type: kind === 'json' ? 'application/json' : 'text/plain;charset=utf-8' }),
  );
  element.href = url;
  element.download = (name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'flipmark') + '.' + kind;
  element.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
