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

test('counted items are accepted alongside money, names, places and addresses', () => {
  for (const [n, text] of [
    [10, 'Please quote for 10 chairs.'], [3, 'What is the cost of 3 terminals?'], [500, 'Cost of 500 bags'], [5, 'Office 5 chairs'],
    [5, 'We need 5 computers.'], [20, 'Supply 20 bags of cement.'], [200, 'Please quote for two hundred chairs and 3 POS terminals.'],
    [3, 'Please quote for two hundred chairs and 3 POS terminals.'], [3, 'Budget 5 grand for 3 POS terminals.'], [5, 'Deliver to 12 Main Street: 5 computers.'],
    [10, 'Please send a price for 10 chairs'], [5, 'We will pay for 5 laptops'], [5, 'We need 5 computers, 12 Main Street'],
    [10, 'We need 10 road signs'], [10, '10 smart TVs'], [30, '30 LED screens'], [30, 'Supply 30 HD monitors'], [65, 'Supply 65 TVs'],
    [3, 'We have 3 rooms to paint'], [5, '5 computers at Main Street office']
  ]) assert.ok(quoteSupports(text, n), `${text} should allow ${n}`);
});

test('names, specifications, amounts, addresses and places stay blank', () => {
  for (const [n, text] of [
    [11, 'Windows 11 laptops.'], [365, 'Office 365 licences.'], [450, 'HP ProBook 450 laptops.'], [65, '65 UHD TVs.'], [55, '55 4K monitors'],
    [5, 'Budget 5 grand for 3 POS terminals.'], [12, 'Deliver to 12 Main Street: 5 computers.'], [2, 'We have 2 offices and need chairs.'],
    [24, '24-port switches.'], [500, 'Budget of 500 for chairs'], [500, 'our budget is 500'], [500, 'budget of 500 covers chairs'],
    [500, 'the price is 500 for chairs'], [500, 'a deposit of 500 for desks'], [500, 'cost of 500 sounds fine'], [3, 'Our 3 shops need signage'],
    [2, 'We have 2 warehouses that need cameras'], [2, 'the 2 offices need chairs'], [14, '14 Victoria Gardens'], [12, '12 Samora Machel Avenue'],
    [10, 'within 10 working days we need desks'], [2, 'phase 2 works for the offices']
  ]) assert.ok(!quoteSupports(text, n), `${text} must not allow ${n}`);
});

test('a rejected number is reported as unclear and keeps the customer’s sentence', () => {
  const enquiry = 'Hello. We need Windows 11 laptops for the team.\nAlso a few chairs, and 3 desks.';
  const item = (description, quantity, quantity_quote) => ({ description, quantity, quantity_quote });
  const [laptops, chairs, desks, invented] = validate({ items: [
    item('Laptops', 11, 'Windows 11 laptops'), item('Chairs', 3, 'a few chairs'), item('Desks', 3, '3 desks'), item('Printers', 4, '4 printers')
  ] }, enquiry, []).items;
  assert.deepEqual([laptops.quantity, laptops.quantityUnclear], [null, true]);
  assert.equal(laptops.sourceText, 'We need Windows 11 laptops for the team.');
  assert.deepEqual([chairs.quantity, chairs.quantityUnclear], [null, false]);
  assert.deepEqual([desks.quantity, desks.quantityUnclear, desks.sourceText], [3, false, 'Also a few chairs, and 3 desks.']);
  assert.deepEqual([invented.quantity, invented.quantityUnclear, invented.sourceText], [null, false, null]);
});

test('a long sentence is shortened around the quoted words', () => {
  const enquiry = `${'very '.repeat(80)}urgent order of 7 desks ${'please '.repeat(80)}`;
  const [desks] = validate({ items: [{ description: 'Desks', quantity: 7, quantity_quote: '7 desks' }] }, enquiry, []).items;
  assert.ok(desks.sourceText.includes('7 desks') && desks.sourceText.startsWith('…') && desks.sourceText.length < 200);
});
