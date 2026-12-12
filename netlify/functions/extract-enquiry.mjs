// POST /api/extract-enquiry — the only place the AI model is called.
// Netlify AI Gateway injects ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL here, never in the browser.
import Anthropic from '@anthropic-ai/sdk';
import { getStore } from '@netlify/blobs';
import { claim, limitsFor } from '../lib/limits.mjs';
import { buildRequest, validate, MAX } from '../lib/extract.mjs';

const reply = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, code, message) => reply(status, { error: code, message });

const LIMIT_MESSAGES = {
  visitor: 'You have used your 5 AI analyses for today. You can still create quotations manually.',
  day: 'Today’s shared AI allowance is used up. You can still create quotations manually.',
  total: 'The preview’s AI test allowance is used up. You can still create quotations manually.'
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const optionalText = (v) => v === undefined || typeof v === 'string';
const validProduct = (p) => isObject(p) && typeof p.id === 'string' && typeof p.name === 'string' && optionalText(p.unit) && optionalText(p.type);

// Returns { error } for anything malformed, so bad input never reaches the limits or the AI
async function readInput(req) {
  const badEnquiry = { error: `Enter an enquiry of 10 to ${MAX.enquiry} characters.` };
  if (!req.headers.get('content-type')?.includes('application/json')) return badEnquiry;
  const raw = await req.text();
  if (raw.length > 30000) return { error: 'The request is too large.' };
  let body;
  try { body = JSON.parse(raw); } catch { return badEnquiry; }
  const enquiry = typeof body?.enquiry === 'string' ? body.enquiry.trim() : '';
  if (enquiry.length < 10 || enquiry.length > MAX.enquiry) return badEnquiry;
  if (!Array.isArray(body.catalogue) || !body.catalogue.every(validProduct)) {
    return { error: 'Your product catalogue could not be read. Check your products, or create the quotation manually.' };
  }
  // Only these four fields are ever forwarded: no prices, no customer records
  const catalogue = body.catalogue.slice(0, MAX.catalogue)
    .map((p) => ({ id: p.id.slice(0, 40), name: p.name.slice(0, 100), unit: (p.unit || '').slice(0, 20), type: (p.type || '').slice(0, 20) }));
  return { enquiry, catalogue };
}

export function createHandler({
  openStore = (name) => getStore({ name, consistency: 'strong' }),
  createClient = () => new Anthropic({ maxRetries: 0, timeout: 25000 }),
  env = process.env
} = {}) {
  return async (req, context) => {
    if (req.method !== 'POST') return fail(405, 'method', 'Use POST.');
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin) return fail(403, 'origin', 'Request not allowed.');

    const input = await readInput(req);
    if (input.error) return fail(400, 'input', input.error);

    // Check availability before claiming a slot, so an outage does not use anyone's allowance
    if (env.AI_DISABLED === 'true' || !env.ANTHROPIC_API_KEY) {
      return fail(503, 'unavailable', 'AI is unavailable right now. You can still create quotations manually.');
    }

    try {
      const limits = limitsFor(context?.deploy?.context);
      const result = await claim(openStore(limits.store), limits, { ip: context?.ip });
      if (!result.ok) return fail(429, `limit-${result.scope}`, LIMIT_MESSAGES[result.scope]);
    } catch (error) {
      console.error('Limit check failed', error.message);
      return fail(503, 'storage', 'AI is unavailable right now. You can still create quotations manually.');
    }

    try {
      const message = await createClient().messages.create(buildRequest(input.enquiry, input.catalogue));
      if (message.stop_reason === 'refusal') return fail(422, 'refused', 'The AI could not process this enquiry. Please create the quotation manually.');
      if (message.stop_reason === 'max_tokens') return fail(422, 'too-long', 'This enquiry has too much detail for one pass. Try a shorter part of it.');
      const call = message.content.find((block) => block.type === 'tool_use');
      return reply(200, validate(call?.input, input.enquiry, input.catalogue));
    } catch (error) {
      // Log the cause, but never the enquiry or the key
      console.error('AI request failed', error.status || '', error.name);
      return fail(502, 'ai', 'The AI request failed. Please try again, or create the quotation manually.');
    }
  };
}

export default createHandler();

export const config = {
  path: '/api/extract-enquiry',
  // Extra protection only: enforcement can lag, so the slot limits above are the real cap
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
