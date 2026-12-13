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

test('budgets, prices, dates, addresses, specifications and measurements are not quantities', () => {
  for (const [n, text] of [
    // The five failures found in the audit
    [5, '5 grand budget'], [100, '100 litre tank'], [24, '24 port switch'], [14, 'deliver on 14 December'], [12, '12 Main Street'],
    [100, '100 litre tanks'], [24, '24 port switches'], [15, '15 inch laptops'], [27, '27" monitors'], [50, '50 metres of cable'],
    [2, '2 x 3 m banner'], [3, '3 drawer desks'], [4, '4 door cabinets'], [8, '8 channel DVR'], [3, '3 phase inverters'], [5, '5 star hotel website'],
    [900, 'ZWG 900 budget'], [500, 'budget of about 500 for chairs'], [500, 'our budget is 500, chairs included'], [10, '10% discount on chairs'],
    [14, 'we need them by December 14'], [2026, '2026 calendars'], [3, 'needed in 3 days'], [30, '30 days payment terms'], [2, '2 year warranty'],
    [12, '12 Baines Avenue offices'], [14, '14 Victoria Gardens'], [77, 'call me on 077 123 4567'], [5, 'up to 5 cameras'], [2, 'two-day training course'],
    [2, '2 bedroom units'], [10, 'a 10 user licences pack'], [24, '24 hour support lines']
  ]) assert.ok(!quoteSupports(text, n), `${text} must not allow ${n}`);
});

test('ordinary counted items are still accepted', () => {
  for (const [n, text] of [
    [3, 'Please quote for 3 point-of-sale terminals and some printers'], [6, 'monthly maintenance for 6 months. We also want a logo'],
    [2, 'About 2 days of work I think.'], [14, 'We have 14 computers and need Wi-Fi'], [3, '3 new wireless access points'],
    [10, '10 A4 reams'], [5, '5 laptops and 1 printer'], [1, '5 laptops and 1 printer'], [5, 'Laptops: 5'], [5, 'quantity: 5'],
    [2, '2 x 100 litre tanks'], [2, '2 x 500GB drives'], [5, '5 heavy-duty printers'], [4, '4 security cameras for the shop'], [20, '20 staff']
  ]) assert.ok(quoteSupports(text, n), `${text} should allow ${n}`);
});
