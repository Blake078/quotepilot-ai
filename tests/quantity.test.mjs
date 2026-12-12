import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteSupports, validate } from '../netlify/lib/extract.mjs';

const accept = [
  ['two hundred chairs', 200], ['two hundred and fifty chairs', 250], ['one thousand flyers', 1000],
  ['5 thousand flyers', 5000], ['10 000 flyers', 10000], ['1,500 flyers', 1500], ['twenty-five desks', 25],
  ['a hundred mugs', 100], ['3 dozen pens', 36], ['3x terminals', 3], ['2.5 days', 2.5],
  ['a 24 port switch', 1], ['about 2 days of work', 2], ['we have 14 computers.', 14]
];
const reject = [
  ['two hundred chairs', 2], ['one thousand flyers', 1], ['5 thousand flyers', 5], ['10 000 flyers', 10],
  ['a few thousand flyers', 1000], ['a couple of hundred chairs', 100], ['half a dozen chairs', 12],
  ['2-3 days', 2], ['2 to 3 days', 3], ['two or three days', 2], ['between 2 and 4 cameras', 4],
  ['1,5 days', 5], ['one and a half days', 1], ['a 24 port switch', 24], ['budget is $500', 500],
  ['budget R 9000 total', 9000], ['A4 flyers', 4], ['meet on 12/12', 12], ['a hundred chairs', 1], ['a half day of training', 1],
  ['half a day of training', 1], ['a quarter day', 1]
];

test('complete numbers are accepted', () => {
  for (const [text, n] of accept) assert.ok(quoteSupports(text, n), `${text} should allow ${n}`);
});

test('partial, vague, ranged and non-quantity numbers are rejected', () => {
  for (const [text, n] of reject) assert.ok(!quoteSupports(text, n), `${text} must not allow ${n}`);
});

test('a shortened quote cannot cut a number apart', () => {
  for (const [message, quote, n] of [
    ['We need two hundred chairs', 'two', 2], ['We need 10 000 flyers', '000 flyers', 0], ['We need 10 000 flyers', '10', 10],
    ['We need 125 cups', '25 cups', 25], ['We need a few chairs', 'a', 1]
  ]) assert.ok(!quoteSupports(quote, n, message), `${quote} from "${message}"`);
});

test('an unsupported quantity is left blank in the result', () => {
  const out = validate(
    { items: [{ description: 'Chairs', quantity: 2, quantity_quote: 'two' }], missing_information: [] },
    'Please quote for two hundred chairs', []);
  assert.equal(out.items[0].quantity, null);
});
