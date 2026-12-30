import type { Notebook, Question } from './study.ts';

function q(prompt: string, choices: string[], answer: number, explanation: string): Question {
  return { prompt, choices, answer, explanation };
}

export const samples: Notebook[] = [
  {
    id: 'moon',
    title: 'Moonwatching',
    round: null,
    questions: [
      q(
        'Why does the Moon appear to change shape?',
        [
          'Earth casts a shadow on it',
          'We see different parts of its sunlit half',
          'The Moon changes its distance from us',
        ],
        1,
        'As the Moon orbits Earth, our view of the lit half changes. Earth’s shadow falls on the Moon during a lunar eclipse.',
      ),
      q(
        'Which phase rises around sunset?',
        ['Full Moon', 'New Moon', 'First quarter'],
        0,
        'A full Moon is opposite the Sun in our sky. It rises around sunset and sets around sunrise.',
      ),
      q(
        'What does a waxing Moon do from night to night?',
        ['Its bright portion grows', 'Its bright portion shrinks'],
        0,
        'Waxing describes the increase in the visible sunlit fraction on the way to a full Moon.',
      ),
      q(
        'At first quarter, how much of the disk facing Earth looks lit?',
        ['A quarter', 'Three quarters', 'All of it', 'Half'],
        3,
        'The name refers to the Moon being a quarter of the way through its cycle. We see half of its disk lit.',
      ),
      q(
        'Which phase follows a full Moon?',
        ['Waxing crescent', 'Waning gibbous', 'New Moon'],
        1,
        'Just past full, the visible bright part is shrinking but still covers more than half of the disk.',
      ),
      q(
        'Roughly how long is the cycle from one new Moon to the next?',
        ['One week', 'One year', '29½ days'],
        2,
        'While the Moon orbits Earth, Earth travels around the Sun. The Moon needs a little extra time to return to the same phase.',
      ),
    ],
  },
  {
    id: 'language',
    title: 'Vietnamese essentials',
    round: null,
    questions: [
      q(
        'How do you say “thank you” in Vietnamese?',
        ['Cảm ơn', 'Tạm biệt'],
        0,
        'Cảm ơn expresses thanks. Tạm biệt means goodbye.',
      ),
      q(
        'What are you asking for when you say “nước” at a café?',
        ['Rice', 'Water'],
        1,
        'Nước means water here. Cơm means cooked rice.',
      ),
      q(
        'Which phrase asks the price?',
        ['Mấy giờ rồi?', 'Bao nhiêu tiền?'],
        1,
        'Bao nhiêu tiền? asks how much something costs. Mấy giờ rồi? asks the time.',
      ),
      q(
        'A shopkeeper says “hết rồi”. Is there any left?',
        ['No', 'Yes'],
        0,
        'Hết rồi means the supply has run out.',
      ),
    ],
  },
  {
    id: 'math',
    title: 'Everyday percentages',
    round: null,
    questions: [
      q(
        'A $30 shirt is 20% off. What do you pay?',
        ['$6', '$24', '$26'],
        1,
        'The discount is $6. Subtract that from the original $30.',
      ),
      q(
        'A $100 price rises 10%, then falls 10%. Where does it land?',
        ['$100', '$101', '$99'],
        2,
        'The increase adds $10, then the decrease takes 10% of $110, which is $11.',
      ),
      q(
        'A score rises from 60% to 75%. How many percentage points did it gain?',
        ['15', '25'],
        0,
        'The difference is 15 percentage points. Relative to 60%, that is a 25% increase.',
      ),
      q(
        'A café adds 5% to a $40 order. What is the total?',
        ['$42', '$45'],
        0,
        'One percent of $40 is $0.40. Five percent adds $2.',
      ),
      q(
        'Which saves more on a $60 jacket?',
        ['A $10 voucher', 'A 20% discount'],
        1,
        'Twenty percent of $60 is $12. That saves $2 more than the voucher.',
      ),
    ],
  },
];
