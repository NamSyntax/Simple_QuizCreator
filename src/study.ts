export type Question = {
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
};

export type Deck = { title: string; questions: Question[] };
export type Round = { order: number[]; picks: number[]; cursor: number };
export type Notebook = Deck & { id: string; round: Round | null };

export function start(deck: Notebook, missedOnly = false, shuffled = false): Round {
  const order = missedOnly ? misses(deck) : deck.questions.map((_, i) => i);
  if (!order.length) throw new Error('Add a question before practicing.');
  if (shuffled) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  return { order, picks: [], cursor: 0 };
}

export function misses(deck: Notebook): number[] {
  const round = deck.round;
  if (!round) return [];
  return round.order
    .slice(0, round.picks.length)
    .filter((q, i) => round.picks[i] !== deck.questions[q].answer);
}

export function check(deck: Notebook, choice: number): Round {
  const r = deck.round;
  if (!r || r.cursor !== r.picks.length || r.cursor >= r.order.length)
    throw new Error('This question is closed.');
  if (
    !Number.isInteger(choice) ||
    choice < 0 ||
    choice >= deck.questions[r.order[r.cursor]].choices.length
  )
    throw new Error('Select a listed answer.');
  return { ...r, picks: [...r.picks, choice] };
}

export function advance(r: Round): Round {
  if (r.cursor >= r.picks.length) throw new Error('Check your answer first.');
  return { ...r, cursor: r.cursor + 1 };
}

export function complete(r: Round) {
  return r.cursor === r.order.length;
}

export function count(n: number, noun = 'question') {
  return n + ' ' + noun + (n === 1 ? '' : 's');
}
export function letter(i: number) {
  return 'ABCD'[i];
}
