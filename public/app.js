/* QuotePilot AI — Phase 1 frontend. No build step, no dependencies. */
(() => {
  'use strict';

  /* ================= Helpers ================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

  // Local calendar date as YYYY-MM-DD (toISOString would shift the day in UTC+ timezones)
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
  const fmtDate = (s) => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="12" width="8" height="9" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/>',
    ai: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    quote: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    invoice: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    customers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    products: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    analytics: '<path d="M4 4v16h16"/><path d="M8 15l3-4 3 2 5-6"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    send: '<path d="M21 3L3 11l7 3 3 7z"/><path d="M10 14l11-11"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    print: '<path d="M7 9V3h10v6M7 18H4V9h16v9h-3M7 14h10v7H7z"/>'
  };
  const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  const ROUTES = [
    ['dashboard', 'Dashboard'], ['ai', 'AI Assistant'], ['quotations', 'Quotations'], ['invoices', 'Invoices'],
    ['customers', 'Customers'], ['products', 'Products & Services'], ['analytics', 'Analytics'], ['settings', 'Business Settings']
  ];

  const BUILT_IN_CURRENCIES = [
    { code: 'USD', name: 'US Dollar', symbol: '$' },
    { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
    { code: 'ZiG', name: 'Zimbabwe Gold', symbol: 'ZiG' },
    { code: 'EUR', name: 'Euro', symbol: '€' },
    { code: 'GBP', name: 'British Pound', symbol: '£' },
    { code: 'BWP', name: 'Botswana Pula', symbol: 'P' },
    { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'K' },
    { code: 'NAD', name: 'Namibian Dollar', symbol: 'N$' },
    { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' }
  ];

  const TEMPLATES = { modern: 'Modern Professional', executive: 'Executive', corporate: 'Corporate Blue' };
  const DEFAULT_ACCENT = '#196fb5';
  const hexColour = (v) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : DEFAULT_ACCENT;
  // Documents saved before templates existed keep the original look
  const styleOf = (doc) => ({ template: TEMPLATES[doc.template] ? doc.template : 'modern', accent: hexColour(doc.accent) });

  /* ================= Demo data ================= */
  function seed() {
    const now = new Date();
    // A date in the month `back` months ago, never later than today
    const at = (back, day) => {
      const d = new Date(now.getFullYear(), now.getMonth() - back, day);
      return iso(d > now ? now : d);
    };

    const customers = [
      ['c1', 'Tariro Moyo', 'Msasa Hardware Supplies', 'tariro@example.com', '+263 77 000 0101', 'Harare'],
      ['c2', 'Sipho Dlamini', 'Ubuntu Logistics', 'sipho@example.com', '+27 82 000 0102', 'Johannesburg'],
      ['c3', 'Rudo Chikwanha', 'Greenfield Agro', 'rudo@example.com', '+263 71 000 0103', 'Mutare'],
      ['c4', 'Anele Naidoo', 'Coastline Interiors', 'anele@example.com', '+27 83 000 0104', 'Durban'],
      ['c5', 'Farai Ncube', 'Matopos Lodge Group', 'farai@example.com', '+263 78 000 0105', 'Bulawayo'],
      ['c6', 'Lerato Mokoena', 'Bright Path Academy', 'lerato@example.com', '+27 72 000 0106', 'Pretoria']
    ].map(([id, name, company, email, phone, city]) => ({ id, name, company, email, phone, city }));

    const products = [
      ['p1', 'Website design & build', 'Service', 'project', 850, 'USD'],
      ['p2', 'Monthly maintenance retainer', 'Service', 'month', 120, 'USD'],
      ['p3', 'Brand identity package', 'Service', 'project', 450, 'USD'],
      ['p4', 'Network installation', 'Service', 'day', 320, 'USD'],
      ['p5', 'Point-of-sale terminal', 'Product', 'unit', 390, 'USD'],
      ['p6', 'Staff training workshop', 'Service', 'session', 3500, 'ZAR'],
      ['p7', 'Thermal receipt printer', 'Product', 'unit', 2400, 'ZAR']
    ].map(([id, name, type, unit, price, currency]) => ({ id, name, type, unit, price, currency }));

    const items = (...rows) => rows.map(([desc, qty, price]) => ({ desc, qty, price }));
    const quote = (n, customerId, date, status, currency, lines) => ({
      id: 'q' + n, number: 'QT-' + n, customerId, date, validUntil: addDays(30, date + 'T00:00:00'),
      status, currency, taxRate: 15, items: lines, notes: ''
    });

    const quotes = [
      quote(1031, 'c5', at(2, 9), 'declined', 'USD', items(['Network installation', 4, 320])),
      quote(1032, 'c1', at(2, 18), 'approved', 'USD', items(['Point-of-sale terminal', 3, 390], ['Staff onboarding', 1, 150])),
      quote(1033, 'c6', at(1, 4), 'approved', 'ZAR', items(['Staff training workshop', 3, 3500])),
      quote(1034, 'c3', at(1, 12), 'pending', 'USD', items(['Website design & build', 1, 850], ['Monthly maintenance retainer', 6, 120])),
      quote(1035, 'c4', at(1, 24), 'approved', 'ZAR', items(['Thermal receipt printer', 4, 2400])),
      quote(1036, 'c2', at(0, 2), 'pending', 'ZAR', items(['Staff training workshop', 2, 3500], ['Thermal receipt printer', 2, 2400])),
      quote(1037, 'c5', at(0, 6), 'approved', 'USD', items(['Brand identity package', 1, 450], ['Website design & build', 1, 850])),
      quote(1038, 'c1', at(0, 9), 'draft', 'USD', items(['Monthly maintenance retainer', 12, 120])),
      quote(1039, 'c3', at(0, 11), 'pending', 'USD', items(['Network installation', 2, 320]))
    ];

    const invoice = (n, customerId, back, day, status, currency, amount, desc) => {
      const date = at(back, day);
      return {
        id: 'i' + n, number: 'INV-' + n, customerId, date, dueDate: addDays(14, date + 'T00:00:00'),
        status, currency, taxRate: 15, items: items([desc, 1, amount])
      };
    };
    const invoices = [
      invoice(2001, 'c1', 5, 8, 'paid', 'USD', 1200, 'Point-of-sale rollout'),
      invoice(2002, 'c2', 5, 21, 'paid', 'ZAR', 18500, 'Fleet tracking website'),
      invoice(2003, 'c3', 4, 10, 'paid', 'USD', 1750, 'Farm management portal'),
      invoice(2004, 'c4', 4, 25, 'paid', 'ZAR', 12400, 'Showroom network setup'),
      invoice(2005, 'c5', 3, 6, 'paid', 'USD', 980, 'Booking page redesign'),
      invoice(2006, 'c6', 3, 19, 'paid', 'ZAR', 24000, 'Term training programme'),
      invoice(2007, 'c1', 2, 7, 'paid', 'USD', 2100, 'Branch network installation'),
      invoice(2008, 'c2', 2, 22, 'paid', 'ZAR', 9800, 'Receipt printers'),
      invoice(2009, 'c3', 1, 5, 'paid', 'USD', 1450, 'Website phase two'),
      invoice(2010, 'c4', 1, 16, 'unpaid', 'ZAR', 15600, 'Interior catalogue site'),
      invoice(2011, 'c5', 0, 3, 'paid', 'USD', 1300, 'Lodge brand and website'),
      invoice(2012, 'c6', 0, 8, 'unpaid', 'ZAR', 10500, 'Staff training workshop')
    ];
    // One clearly overdue invoice for the demo
    Object.assign(invoices[9], { date: addDays(-40), dueDate: addDays(-26) });

    return {
      version: 1,
      settings: {
        business: 'Your Business Name', owner: 'Demo User', email: 'hello@example.com', phone: '+263 77 000 0000',
        address: 'Harare, Zimbabwe', taxNumber: '', taxRate: 15, currency: 'USD', terms: 'Quotation valid for 30 days. 50% deposit to begin work.', invoiceTerms: '',
        template: 'modern', accent: DEFAULT_ACCENT, paymentTerms: ''
      },
      customCurrencies: [],
      theme: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      notificationsRead: false,
      customers, products, quotes, invoices,
      chat: []
    };
  }

  /* ================= Storage ================= */
  const KEY = 'quotepilot.v1';
  let storageWorks = true;

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      if (data && data.version === 1 && Array.isArray(data.quotes)) return data;
    } catch (e) { /* unreadable or blocked storage: fall back to demo data */ }
    return seed();
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      storageWorks = true;
    } catch (e) {
      storageWorks = false;
    }
  }

  let state = load();
  save();

  /* ================= Domain ================= */
  const currencies = () => [...BUILT_IN_CURRENCIES.filter((b) => !state.customCurrencies.some((c) => c.code === b.code.toUpperCase())), ...state.customCurrencies];
  const currency = (code) => currencies().find((c) => c.code === code) || { code, name: code, symbol: code };
  const money = (amount, code = state.settings.currency) =>
    `${currency(code).symbol} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const currencyOptions = (selected) => currencies()
    .map((c) => `<option value="${esc(c.code)}"${c.code === selected ? ' selected' : ''}>${esc(c.code)} – ${esc(c.name)}</option>`).join('');

  const totals = (doc) => {
    const subtotal = round(doc.items.reduce((s, i) => s + round(i.qty * i.price), 0));
    const value = Math.max(0, Number(doc.discount) || 0);
    const discount = Math.min(subtotal, doc.discountType === 'amount' ? round(value) : round(subtotal * value / 100));
    const net = round(subtotal - discount);
    const tax = round(net * (doc.taxRate || 0) / 100);
    return { subtotal, discount, tax, total: round(net + tax) };
  };
  const discountLabel = (doc) => doc.discountType === 'amount' ? 'Discount' : `Discount (${Number(doc.discount) || 0}%)`;
  const byId = (list, id) => list.find((x) => x.id === id);
  const customer = (id) => byId(state.customers, id) || { name: 'Removed customer', company: '—' };
  const invoiceStatus = (inv) => inv.status === 'unpaid' && inv.dueDate < today() ? 'overdue' : inv.status;
  const badge = (s) => `<span class="status ${s}">${s[0].toUpperCase() + s.slice(1)}</span>`;
  const nextNumber = (list, prefix, start) => prefix + (list.reduce((m, d) => Math.max(m, parseInt(d.number.split('-')[1], 10) || 0), start) + 1);

  // Totals are only ever added within one currency; no conversion is performed.
  const sumByCurrency = (docs) => docs.reduce((acc, d) => {
    acc[d.currency] = round((acc[d.currency] || 0) + totals(d).total);
    return acc;
  }, {});
  const otherCurrencyNote = (sums, main) => {
    const rest = Object.entries(sums).filter(([c]) => c !== main).map(([c, v]) => money(v, c));
    return rest.length ? `Also ${rest.join(' · ')}` : `${main} only`;
  };

  const lastMonths = (count) => Array.from({ length: count }, (_, i) => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: iso(d).slice(0, 7), label: d.toLocaleDateString('en-GB', { month: 'short' }), long: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) };
  });

  /* ================= View state ================= */
  const ui = { quoteFilter: 'all', invoiceFilter: 'all', filterText: '', chartCurrency: null };
  const route = () => {
    const r = location.hash.replace(/^#\/?/, '').split('?')[0];
    return ROUTES.some(([id]) => id === r) ? r : 'dashboard';
  };

  /* ================= Components ================= */
  const pageHead = (title, sub, actions = '') =>
    `<div class="page-head"><div><h2>${title}</h2><p class="muted small">${sub}</p></div><div class="actions">${actions}</div></div>`;
  const button = (label, action, { primary, ic, id, cls = '' } = {}) =>
    `<button type="button" class="btn ${primary ? 'primary' : ''} ${cls}" data-action="${action}"${id ? ` data-id="${esc(id)}"` : ''}>${ic ? icon(ic) : ''}${label}</button>`;
  const stat = (label, value, note, accent) =>
    `<div class="card stat ${accent ? 'accent' : ''}"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`;
  const empty = (ic, title, text, action = '') =>
    `<div class="empty">${icon(ic)}<h3>${title}</h3><p>${text}</p>${action}</div>`;
  const cell = (label, html, cls = '') => `<td data-label="${label}" class="${cls}"><span>${html}</span></td>`;
  const table = (heads, rows) =>
    `<div class="table-scroll"><table class="table"><thead><tr>${heads.map(([h, c]) => `<th scope="col" class="${c || ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;

  function revenueChart() {
    const months = lastMonths(6);
    const used = [...new Set(state.invoices.map((i) => i.currency))];
    let code = ui.chartCurrency || state.settings.currency;
    if (!used.includes(code) && used.length) code = used.includes(state.settings.currency) ? state.settings.currency : used[0];
    const values = months.map((m) => round(state.invoices
      .filter((i) => i.currency === code && i.date.startsWith(m.key))
      .reduce((s, i) => s + totals(i).total, 0)));
    const max = Math.max(...values, 1);
    const last = months.length - 1;
    return `<section class="card">
      <div class="card-head"><h2>Monthly revenue (invoiced)</h2>
        <select id="chart-currency" aria-label="Chart currency" style="width:auto">${(used.length ? used : [code]).map((c) => `<option${c === code ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
      </div>
      <div class="card-body">
        <p class="chart-readout" aria-live="polite"><strong id="chart-value">${money(values[last], code)}</strong> <span class="muted small" id="chart-month">${months[last].long} · to date</span></p>
        <div class="chart">${months.map((m, i) => `
          <button type="button" class="bar-col ${i === last ? 'sel' : ''}" data-action="bar" data-value="${esc(money(values[i], code))}" data-month="${m.long}" aria-label="${m.long}: ${esc(money(values[i], code))}">
            <span class="bar-track"><span class="bar" style="height:${(values[i] / max) * 100}%"></span></span>
            <span class="bar-label">${m.label}</span>
          </button>`).join('')}
        </div>
      </div>
    </section>`;
  }

  function activity() {
    const events = [
      ...state.quotes.map((q) => ({ date: q.date, order: q.number, cid: q.customerId, text: `Quotation ${q.number} · ${q.status}`, amount: money(totals(q).total, q.currency) })),
      ...state.invoices.map((i) => ({ date: i.date, order: i.number, cid: i.customerId, text: `Invoice ${i.number} · ${invoiceStatus(i)}`, amount: money(totals(i).total, i.currency) }))
    ].sort((a, b) => b.date.localeCompare(a.date) || b.order.localeCompare(a.order)).slice(0, 6);
    if (!events.length) return empty('customers', 'No activity yet', 'Quotations and invoices you create appear here.');
    return `<ul class="feed">${events.map((e) => {
      const c = customer(e.cid);
      return `<li><span class="dot-avatar">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><div class="small">${esc(e.text)}</div><div class="small muted">${esc(e.amount)} · ${fmtDate(e.date)}</div></div></li>`;
    }).join('')}</ul>`;
  }

  function quoteRows(list) {
    return list.map((q) => `<tr>
      ${cell('Quote', `<button class="link-btn" data-action="view-quote" data-id="${q.id}">${esc(q.number)}</button>`)}
      ${cell('Customer', esc(customer(q.customerId).company || customer(q.customerId).name))}
      ${cell('Date', fmtDate(q.date))}
      ${cell('Status', badge(q.status))}
      ${cell('Total', esc(money(totals(q).total, q.currency)), 'r num')}
    </tr>`).join('');
  }
  const QUOTE_HEADS = [['Quote'], ['Customer'], ['Date'], ['Status'], ['Total', 'r']];
  const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number);

  /* ================= Views ================= */
  const views = {
    dashboard() {
      const main = state.settings.currency;
      const sums = sumByCurrency(state.invoices);
      const count = (s) => state.quotes.filter((q) => q.status === s).length;
      const recent = [...state.quotes].sort(newestFirst).slice(0, 5);
      return `
        ${pageHead(`Welcome back, ${esc(state.settings.owner.split(' ')[0] || 'there')}`, 'Here is how your business is doing.')}
        <div class="quick">
          ${button('Quote from enquiry', 'go', { primary: true, ic: 'ai', id: 'ai' })}
          ${button('Create Quotation', 'new-quote', { ic: 'plus' })}
          ${button('Add Customer', 'new-customer', { ic: 'customers' })}
          ${button('Add Product', 'new-product', { ic: 'products' })}
        </div>
        <div class="stats">
          ${stat('Total quotations', state.quotes.length, `${count('draft')} in draft`)}
          ${stat('Pending', count('pending'), 'Awaiting customer')}
          ${stat('Approved', count('approved'), 'Ready to invoice')}
          ${stat('Total invoiced', esc(money(sums[main] || 0, main)), esc(otherCurrencyNote(sums, main)), true)}
        </div>
        <div class="grid split">
          <div class="stack">
            ${revenueChart()}
            <section class="card">
              <div class="card-head"><h2>Recent quotations</h2><a href="#/quotations" class="small">View all</a></div>
              <div class="card-body" style="padding:8px 0 4px">${recent.length ? table(QUOTE_HEADS, quoteRows(recent)) : empty('quote', 'No quotations yet', 'Create your first quotation to get started.')}</div>
            </section>
          </div>
          <section class="card" style="align-self:start">
            <div class="card-head"><h2>Recent customer activity</h2></div>
            <div class="card-body">${activity()}</div>
          </section>
        </div>`;
    },

    ai() {
      const length = assistant.enquiry.length;
      return `
        <div class="stack ai">
          <div class="ai-hero">
            <div class="ai-orb">${icon('ai')}</div>
            <h2>Turn an enquiry into a quotation draft</h2>
            <p>Paste a customer’s message. AI picks out what they want, matches it to your catalogue and lists what is missing. You review everything before saving.</p>
            <ul>
              <li>Prices come only from your catalogue</li>
              <li>Missing quantities and prices are flagged, not guessed</li>
              <li>Nothing is saved or sent automatically</li>
            </ul>
          </div>
          <form class="card" data-form="enquiry">
            <div class="card-head"><h2>Customer enquiry</h2><span class="small muted" id="ai-count">${length} / ${ENQUIRY_MAX}</span></div>
            <div class="card-body stack">
              <textarea name="enquiry" id="ai-input" rows="7" maxlength="${ENQUIRY_MAX}" aria-label="Customer enquiry" placeholder="Paste the email or WhatsApp message here…">${esc(assistant.enquiry)}</textarea>
              <div class="chips">${SAMPLES.map(([label], i) => `<button type="button" class="chip" data-action="sample" data-id="${i}">${label}</button>`).join('')}</div>
              <p class="small muted">The enquiry and your catalogue’s item names are sent to an AI model through Netlify AI Gateway. Prices and your customer list are not sent. Remove anything sensitive first.</p>
              <p class="form-error" role="alert">${esc(assistant.error)}</p>
              <div class="actions">
                <button class="btn primary" type="submit"${assistant.busy ? ' disabled' : ''}>${assistant.busy ? '<span class="spinner"></span>Analysing…' : `${icon('ai')}Analyse enquiry`}</button>
                ${button('Quote manually', 'new-quote')}
              </div>
            </div>
          </form>
          ${assistant.result ? assistantResult() : ''}
        </div>`;
    },

    quotations() {
      const list = filtered(state.quotes, ui.quoteFilter, (q) => q.status).sort(newestFirst);
      return `
        ${pageHead('Quotations', 'Create, send and track your quotes.', button('Create Quotation', 'new-quote', { primary: true, ic: 'plus' }))}
        <section class="card">
          ${toolbar('Filter by number or customer', ['all', 'draft', 'pending', 'approved', 'declined'], ui.quoteFilter)}
          <div id="list">${list.length ? table(QUOTE_HEADS, quoteRows(list)) : empty('quote', 'No quotations found', 'Try a different filter, or create a new quotation.', button('Create Quotation', 'new-quote', { primary: true }))}</div>
        </section>`;
    },

    invoices() {
      const list = filtered(state.invoices, ui.invoiceFilter, invoiceStatus).sort(newestFirst);
      const rows = list.map((i) => `<tr>
        ${cell('Invoice', `<button class="link-btn" data-action="view-invoice" data-id="${i.id}">${esc(i.number)}</button>`)}
        ${cell('Customer', esc(customer(i.customerId).company || customer(i.customerId).name))}
        ${cell('Due', fmtDate(i.dueDate))}
        ${cell('Status', badge(invoiceStatus(i)))}
        ${cell('Total', esc(money(totals(i).total, i.currency)), 'r num')}
      </tr>`).join('');
      const outstanding = sumByCurrency(state.invoices.filter((i) => i.status !== 'paid'));
      const out = Object.entries(outstanding).map(([c, v]) => esc(money(v, c))).join(' · ') || 'nothing';
      return `
        ${pageHead('Invoices', `Outstanding: ${out}`, button('New Invoice', 'new-invoice', { primary: true, ic: 'plus' }))}
        <section class="card">
          ${toolbar('Filter by number or customer', ['all', 'unpaid', 'overdue', 'paid'], ui.invoiceFilter)}
          <div id="list">${list.length ? table([['Invoice'], ['Customer'], ['Due'], ['Status'], ['Total', 'r']], rows) : empty('invoice', 'No invoices found', 'Approved quotations can be turned into invoices.', button('New Invoice', 'new-invoice', { primary: true }))}</div>
        </section>`;
    },

    customers() {
      const rows = state.customers.filter((c) => matches(`${c.name} ${c.company} ${c.email} ${c.city}`)).map((c) => `<tr>
        ${cell('Name', `<strong>${esc(c.name)}</strong>`)}
        ${cell('Company', esc(c.company || '—'))}
        ${cell('Email', c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '—')}
        ${cell('Phone', esc(c.phone || '—'))}
        <td class="row-actions">${button('Quote', 'new-quote', { id: c.id, cls: 'sm' })}${button('Edit', 'edit-customer', { id: c.id, cls: 'sm' })}${button('Delete', 'delete-customer', { id: c.id, cls: 'sm danger' })}</td>
      </tr>`).join('');
      return `
        ${pageHead('Customers', `${state.customers.length} contacts`, button('Add Customer', 'new-customer', { primary: true, ic: 'plus' }))}
        <section class="card">
          ${toolbar('Filter customers')}
          <div id="list">${rows ? table([['Name'], ['Company'], ['Email'], ['Phone'], ['Actions', 'r']], rows) : empty('customers', 'No customers found', 'Add a customer to start quoting.', button('Add Customer', 'new-customer', { primary: true }))}</div>
        </section>`;
    },

    products() {
      const rows = state.products.filter((p) => matches(`${p.name} ${p.type}`)).map((p) => `<tr>
        ${cell('Item', `<strong>${esc(p.name)}</strong>`)}
        ${cell('Type', esc(p.type))}
        ${cell('Unit', esc(p.unit))}
        ${cell('Price', esc(money(p.price, p.currency)), 'r num')}
        <td class="row-actions">${button('Edit', 'edit-product', { id: p.id, cls: 'sm' })}${button('Delete', 'delete-product', { id: p.id, cls: 'sm danger' })}</td>
      </tr>`).join('');
      return `
        ${pageHead('Products & Services', `${state.products.length} catalogue items`, button('Add Product', 'new-product', { primary: true, ic: 'plus' }))}
        <section class="card">
          ${toolbar('Filter catalogue')}
          <div id="list">${rows ? table([['Item'], ['Type'], ['Unit'], ['Price', 'r'], ['Actions', 'r']], rows) : empty('products', 'Nothing in your catalogue', 'Add products and services to reuse them on quotations.', button('Add Product', 'new-product', { primary: true }))}</div>
        </section>`;
    },

    analytics() {
      const main = state.settings.currency;
      const decided = state.quotes.filter((q) => ['approved', 'declined'].includes(q.status));
      const rate = decided.length ? Math.round(decided.filter((q) => q.status === 'approved').length / decided.length * 100) : 0;
      const inMain = state.invoices.filter((i) => i.currency === main);
      const collected = round(inMain.filter((i) => i.status === 'paid').reduce((s, i) => s + totals(i).total, 0));
      const average = inMain.length ? round(inMain.reduce((s, i) => s + totals(i).total, 0) / inMain.length) : 0;

      const meters = (rows, format) => {
        const max = Math.max(...rows.map((r) => r[1]), 1);
        return rows.map(([label, v]) => `<div class="meter-row"><div><span>${esc(label)}</span><strong class="num">${esc(format(v))}</strong></div><div class="meter"><i style="width:${v / max * 100}%"></i></div></div>`).join('');
      };
      const statuses = ['draft', 'pending', 'approved', 'declined'].map((s) => [s[0].toUpperCase() + s.slice(1), state.quotes.filter((q) => q.status === s).length]);
      const top = state.customers
        .map((c) => [c.company || c.name, round(inMain.filter((i) => i.customerId === c.id).reduce((s, i) => s + totals(i).total, 0))])
        .filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);

      return `
        ${pageHead('Analytics', `Money figures show ${esc(main)} only. Currencies are never converted.`)}
        <div class="stats">
          ${stat('Approval rate', rate + '%', 'Of decided quotes')}
          ${stat('Collected', esc(money(collected, main)), 'Paid invoices', true)}
          ${stat('Average invoice', esc(money(average, main)), `${inMain.length} invoices`)}
          ${stat('Customers', state.customers.length, 'In your list')}
        </div>
        <div class="grid half">
          ${revenueChart()}
          <section class="card"><div class="card-head"><h2>Quotations by status</h2></div><div class="card-body">${meters(statuses, String)}</div></section>
          <section class="card"><div class="card-head"><h2>Top customers (${esc(main)})</h2></div><div class="card-body">${top.length ? meters(top, (v) => money(v, main)) : empty('analytics', 'No data in this currency', 'Invoices in this currency will be ranked here.')}</div></section>
        </div>`;
    },

    settings() {
      const s = state.settings;
      const input = (label, name, type = 'text', extra = '') =>
        `<label class="field"><span>${label}</span><input type="${type}" name="${name}" value="${esc(s[name])}" ${extra}></label>`;
      const custom = state.customCurrencies.map((c) => `<li><span class="dot-avatar">${esc(c.symbol)}</span><div style="flex:1"><strong>${esc(c.code)}</strong><div class="small muted">${esc(c.name)}</div></div>${button('Remove', 'delete-currency', { id: c.code, cls: 'sm danger' })}</li>`).join('');
      return `
        ${pageHead('Business Settings', 'These details appear on your quotations and invoices.')}
        <div class="grid half">
          <form class="card" data-form="settings" style="align-self:start">
            <div class="card-head"><h2>Business profile</h2></div>
            <div class="card-body form-grid">
              ${input('Business name', 'business', 'text', 'required maxlength="80"')}
              ${input('Your name', 'owner', 'text', 'required maxlength="60"')}
              ${input('Email', 'email', 'email')}
              ${input('Phone', 'phone', 'tel')}
              ${input('Address', 'address')}
              ${input('Tax / VAT number', 'taxNumber')}
              ${input('Default tax rate (%)', 'taxRate', 'number', 'min="0" max="100" step="0.01" required')}
              <label class="field"><span>Default currency</span><select name="currency">${currencyOptions(s.currency)}</select></label>
              <label class="field full"><span>Default quotation payment terms</span><textarea name="paymentTerms" rows="2">${esc(s.paymentTerms)}</textarea></label>
              <label class="field full"><span>Default quotation notes and conditions</span><textarea name="terms" rows="3">${esc(s.terms)}</textarea></label>
              <label class="field full"><span>Default invoice payment terms</span><textarea name="invoiceTerms" rows="3" placeholder="e.g. payment methods, bank details, reference to use">${esc(s.invoiceTerms)}</textarea></label>
              <div class="full stack">${templatePicker(styleOf(s))}<p class="small muted">Applies to new documents. Saved ones keep their own template and colour.</p></div>
              <div class="full"><button class="btn primary" type="submit">Save settings</button></div>
            </div>
          </form>
          <div class="stack" style="align-content:start">
            <section class="card">
              <div class="card-head"><h2>Company logo</h2></div>
              <div class="card-body stack" id="logo-body">${logoPanel()}</div>
            </section>
            <form class="card" data-form="currency">
              <div class="card-head"><h2>Custom currencies</h2></div>
              <div class="card-body stack">
                <p class="small muted">USD, ZAR and ZiG are built in. No exchange rates are applied to any currency.</p>
                ${custom ? `<ul class="feed">${custom}</ul>` : '<p class="small muted">No custom currencies yet.</p>'}
                <div class="form-grid">
                  <label class="field"><span>Code</span><input name="code" required maxlength="6" placeholder="BWP" pattern="[A-Za-z]{2,6}" title="2 to 6 letters"></label>
                  <label class="field"><span>Symbol</span><input name="symbol" required maxlength="5" placeholder="P"></label>
                  <label class="field full"><span>Name</span><input name="name" required maxlength="40" placeholder="Botswana Pula"></label>
                </div>
                <p class="form-error" role="alert"></p>
                <div><button class="btn" type="submit">${icon('plus')}Add currency</button></div>
              </div>
            </form>
            <section class="card">
              <div class="card-head"><h2>Data</h2></div>
              <div class="card-body stack">
                <p class="small muted">${storageWorks ? 'Everything is stored in this browser only. Download a backup before clearing browser data.' : 'This browser is blocking storage, so changes will be lost when you close the page.'}</p>
                <div class="actions">${button('Download backup', 'export', { ic: 'download' })}${button('Reset demo data', 'reset', { cls: 'danger' })}</div>
              </div>
            </section>
          </div>
        </div>`;
    }
  };

  /* ================= Company logo ================= */
  // Only accept our own saved image data, never an arbitrary string from storage
  const savedLogo = () => {
    const logo = state.settings.logo;
    return logo && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(logo.data) && logo.width > 0 && logo.height > 0 ? logo : null;
  };

  function logoPanel() {
    const logo = savedLogo();
    return `
      <div class="logo-preview">${logo ? `<img src="${logo.data}" alt="Your company logo">` : '<span>No logo yet</span>'}</div>
      <p class="small muted">PNG, JPG or WEBP, up to 8 MB. Appears on quotations and invoices. Saved as soon as you choose it.</p>
      <p class="form-error" id="logo-error" role="alert"></p>
      <div class="actions">
        <label class="btn">${icon('plus')}${logo ? 'Replace logo' : 'Upload logo'}<input type="file" id="logo-input" class="file-input" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"></label>
        ${logo ? button('Remove logo', 'remove-logo', { cls: 'danger' }) : ''}
      </div>`;
  }

  // Shrinks the image (keeping its proportions) so it fits in LocalStorage and in the PDF
  function prepareLogo(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      const fail = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read. Try another file.')); };
      img.onerror = fail;
      img.onload = () => {
        try {
          const scale = Math.min(1, 600 / img.naturalWidth, 300 / img.naturalHeight);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let data = canvas.toDataURL('image/png'); // PNG keeps transparency
          if (data.length > 300000) { // photo-like images are far smaller as JPEG on white
            ctx.globalCompositeOperation = 'destination-over';
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            data = canvas.toDataURL('image/jpeg', .9);
          }
          URL.revokeObjectURL(url);
          resolve({ data, width: canvas.width, height: canvas.height });
        } catch (error) { fail(); }
      };
      img.src = url;
    });
  }

  // Returns false (and keeps the previous logo) if the browser cannot store it
  function storeLogo(logo) {
    const previous = state.settings.logo;
    state.settings.logo = logo;
    save();
    if (storageWorks) return true;
    state.settings.logo = previous;
    save();
    return false;
  }

  const refreshLogoPanel = () => { const body = $('#logo-body'); if (body) body.innerHTML = logoPanel(); };

  async function uploadLogo(input) {
    const file = input.files[0];
    input.value = ''; // lets the same file be chosen again
    if (!file) return;
    const showError = (message) => { const el = $('#logo-error'); if (el) el.textContent = message; };
    const typeOk = /^image\/(png|jpeg|webp)$/.test(file.type) || (!file.type && /\.(png|jpe?g|webp)$/i.test(file.name));
    if (!typeOk) return showError('Please choose a PNG, JPG or WEBP image.');
    if (file.size > 8 * 1024 * 1024) return showError('That image is over 8 MB. Please choose a smaller one.');
    try {
      const logo = await prepareLogo(file);
      if (!storeLogo(logo)) return showError('The browser could not save this logo. Storage may be full or blocked.');
      refreshLogoPanel();
      toast('Logo saved');
    } catch (error) {
      showError(error.message);
    }
  }

  /* ================= AI enquiry assistant ================= */
  const ENQUIRY_MAX = 3000;
  const SAMPLES = [
    ['Website request', 'Hi, we need a website for our lodge with online booking, plus monthly maintenance for 6 months. We also want a logo and brand refresh. Can you quote us? We would like to launch before March.'],
    ['Shop equipment', 'Good morning. Please quote for 3 point-of-sale terminals and some receipt printers for our new branch in Mutare. We also need staff training.'],
    ['Network job', 'Can you install network cabling at our office? About 2 days of work I think. We have 14 computers and need Wi-Fi in the boardroom.']
  ];
  // Held in memory only, so the saved data format is unchanged
  const assistant = { enquiry: '', result: null, error: '', busy: false, currency: null };

  async function analyse() {
    if (assistant.busy) return;
    const enquiry = assistant.enquiry.trim();
    if (enquiry.length < 10) { assistant.error = 'Paste an enquiry of at least 10 characters.'; render(); return; }
    Object.assign(assistant, { busy: true, error: '', result: null, currency: state.settings.currency });
    const refresh = () => { if (route() === 'ai') render(); };
    refresh();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 40000);
    try {
      const response = await fetch('/api/extract-enquiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ enquiry, catalogue: state.products.slice(0, 60).map(({ id, name, unit, type }) => ({ id, name, unit, type })) })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        assistant.error = data?.message || (response.status === 429
          ? 'Too many requests. Please wait a minute and try again.'
          : 'AI is unavailable right now. You can still create quotations manually.');
      } else if (!Array.isArray(data?.items)) {
        assistant.error = 'AI is unavailable right now. You can still create quotations manually.';
      } else {
        assistant.result = data;
      }
    } catch (error) {
      assistant.error = 'Could not reach the AI service. Check your connection. Manual quoting still works.';
    } finally {
      clearTimeout(timer);
      assistant.busy = false;
      refresh();
    }
  }

  const priceWarning = (product, code) => {
    if (!product) return 'Not in your catalogue: enter a price';
    if (product.currency !== code) return `Catalogue price is in ${product.currency}, not ${code}: enter a price`;
    return Number.isFinite(product.price) ? '' : 'No catalogue price: enter a price';
  };

  function setPriceFlag(row, text) {
    $('[data-price-flag]', row)?.remove();
    if (!text) return;
    if (!$('.flags', row)) row.insertAdjacentHTML('beforeend', '<ul class="flags"></ul>');
    const li = document.createElement('li');
    li.dataset.priceFlag = '';
    li.textContent = text;
    $('.flags', row).prepend(li);
  }

  // Money belongs to the currency it was entered in. While the editor is open, each line keeps
  // its amount per currency, so nothing is relabelled or converted and switching back restores it.
  function switchCurrency(form, from, to) {
    $$('.line-item', form).forEach((row) => {
      const input = $('.f-price', row);
      row.prices = { ...row.prices, [from]: input.value };
      const product = row.dataset.product && byId(state.products, row.dataset.product);
      const fromCatalogue = product && !priceWarning(product, to) ? product.price : '';
      // An amount the user already had in this currency always wins over the catalogue
      input.value = row.prices[to] || fromCatalogue;
      setPriceFlag(row, input.value !== '' ? '' : row.dataset.product ? priceWarning(product, to) : `Enter the price in ${to}`);
    });
  }

  // A percentage and each currency's fixed discount are separate values, so a number
  // entered as one is never reread as another
  function switchDiscount(form, type, currency) {
    const key = () => (form.dataset.discountType === 'amount' ? `amount:${form.dataset.currency}` : 'percent');
    const input = form.elements.discount;
    form.discounts = { ...form.discounts, [key()]: input.value };
    form.dataset.discountType = type;
    form.dataset.currency = currency;
    input.value = form.discounts[key()] || 0;
  }

  // A retyped line is no longer that catalogue product
  function unlinkProduct(row) {
    if (!row.dataset.product) return;
    delete row.dataset.product;
    delete row.prices;
    setPriceFlag(row, $('.f-price', row).value === '' ? 'Enter a price' : 'Description changed: check this price');
  }

  // Prices come only from the saved catalogue, and only when the currency matches
  function draftFromResult() {
    const code = assistant.currency || state.settings.currency;
    const items = assistant.result.items.map((item) => {
      const product = item.productId && byId(state.products, item.productId);
      const priced = product && product.currency === code && Number.isFinite(product.price);
      const priceFlag = priceWarning(product, code);
      const flags = priceFlag ? [priceFlag] : [];
      if (item.quantity === null) flags.push(item.quantityUnclear ? 'Check the quantity' : 'Quantity not stated: enter it');
      if (product) flags.push(`Priced per ${product.unit}: check the quantity`);
      item.missing.forEach((m) => flags.push(`Ask: ${m}`));
      const name = product ? product.name : item.description;
      const desc = item.specifications ? `${name} (${item.specifications})` : name;
      if (desc.length > 160) flags.push(`Full specification: ${item.specifications}`);
      return { desc: desc.slice(0, 160), qty: item.quantity ?? '', price: priced ? product.price : '', flags, priceFlag, product, asked: item.description, source: item.sourceText || '' };
    });
    return {
      currency: code,
      items: items.length ? items : [{ desc: '', qty: '', price: '', flags: [] }],
      missing: assistant.result.missingInformation
    };
  }

  const reviewPanel = (draft) => `
    <div class="ai-review">
      <strong>AI draft: check every line before saving</strong>
      ${draft.missing.length ? `<div>Still to ask the customer:<ul>${draft.missing.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
      <div class="muted">These notes are not printed on the quotation.</div>
    </div>`;

  function assistantResult() {
    const { items, missingInformation } = assistant.result;
    if (!items.length) {
      return `<section class="card">${empty('ai', 'No products or services found', 'Check the message is a request for a quote, or create the quotation manually.')}</section>`;
    }
    const draft = draftFromResult();
    return `<section class="card">
      <div class="card-head"><h2>Review what was found</h2>
        <label class="small muted">Quote in <select id="ai-currency" style="width:auto">${currencyOptions(draft.currency)}</select></label>
      </div>
      <div class="card-body stack">
        <ul class="ai-items">${draft.items.map((line) => `
          <li>
            <strong>${esc(line.desc)}</strong>
            <span class="small muted">Asked for: ${esc(line.asked)}</span>
            <span class="small">Quantity: <strong>${line.qty === '' ? 'missing' : esc(line.qty)}</strong> · Unit price: <strong>${line.price === '' ? 'missing' : esc(money(line.price, draft.currency))}</strong></span>
            ${line.source ? `<span class="small muted source">From your message: “${esc(line.source)}”</span>` : ''}
            <ul class="flags">${line.flags.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
          </li>`).join('')}
        </ul>
        ${missingInformation.length ? `<div class="small"><strong>Still to ask the customer</strong><ul style="padding-left:18px">${missingInformation.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
        <p class="small muted">AI can make mistakes. Compare this with the original message.</p>
        <div class="actions">${button('Create quotation draft', 'ai-draft', { primary: true, ic: 'quote' })}${button('Start again', 'ai-clear')}</div>
      </div>
    </section>`;
  }

  const matches = (text) => text.toLowerCase().includes(ui.filterText.toLowerCase());
  const filtered = (docs, filter, statusOf) => docs.filter((d) => {
    const c = customer(d.customerId);
    return (filter === 'all' || statusOf(d) === filter) && matches(`${d.number} ${c.name} ${c.company}`);
  });
  function toolbar(placeholder, filters, current) {
    return `<div class="toolbar">
      <input type="search" id="list-filter" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(ui.filterText)}">
      ${filters ? `<div class="chips">${filters.map((f) => `<button type="button" class="chip ${f === current ? 'active' : ''}" data-action="filter" data-id="${f}" aria-pressed="${f === current}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}</div>` : ''}
    </div>`;
  }

  /* ================= Rendering ================= */
  function render() {
    const r = route();
    const title = ROUTES.find(([id]) => id === r)[1];
    $('#page-title').textContent = title;
    document.title = `${title} · QuotePilot AI`;
    $('#view').innerHTML = views[r]();
    renderShell();
  }

  function notifications() {
    const overdue = state.invoices.filter((i) => invoiceStatus(i) === 'overdue')
      .map((i) => ({ href: '#/invoices', action: 'view-invoice', id: i.id, title: `${i.number} is overdue`, text: `${customer(i.customerId).company} · ${money(totals(i).total, i.currency)}` }));
    const pending = state.quotes.filter((q) => q.status === 'pending')
      .map((q) => ({ action: 'view-quote', id: q.id, title: `${q.number} is awaiting approval`, text: `${customer(q.customerId).company} · ${money(totals(q).total, q.currency)}` }));
    return [...overdue, ...pending];
  }

  function renderShell() {
    const r = route();
    $('#nav').innerHTML = ROUTES.map(([id, label]) =>
      `<a class="nav-link ${id === r ? 'active' : ''}" href="#/${id}"${id === r ? ' aria-current="page"' : ''}>${icon(id === 'quotations' ? 'quote' : id === 'invoices' ? 'invoice' : id)}${label}${id === 'ai' ? '<span class="nav-tag">AI</span>' : ''}</a>`).join('');
    $('#side-business').textContent = state.settings.business;
    $('#avatar-btn').textContent = initials(state.settings.owner);

    const notes = notifications();
    $('#notif-btn').innerHTML = icon('bell') + (notes.length && !state.notificationsRead ? '<span class="badge-dot"></span>' : '');
    $('#notif-pop').innerHTML = `<div class="pop-head"><strong>Notifications</strong></div>${notes.length
      ? notes.map((n) => `<button class="pop-item" data-action="${n.action}" data-id="${n.id}">${esc(n.title)}<small>${esc(n.text)}</small></button>`).join('')
      : '<p class="pop-empty">You are all caught up.</p>'}`;

    $('#user-pop').innerHTML = `
      <div class="pop-head"><strong>${esc(state.settings.owner)}</strong><div class="small muted">${esc(state.settings.email)}</div></div>
      <a class="pop-item" href="#/settings">Business settings</a>
      <div class="pop-head"><label class="field"><span>Default currency</span><select id="quick-currency">${currencyOptions(state.settings.currency)}</select></label></div>
      <button class="pop-item" data-action="toggle-theme">Switch to ${state.theme === 'dark' ? 'light' : 'dark'} mode</button>`;

    document.documentElement.dataset.theme = state.theme;
    $('#theme-btn').innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon');
  }

  function commit(message) {
    save();
    render();
    if (message) toast(storageWorks ? message : `${message} (not saved: storage is blocked)`);
  }

  let toastTimer;
  const toastEl = $('#toast');
  function toast(message) {
    const el = toastEl;
    // A modal dialog sits above the page, so the toast moves inside it while open
    const modal = $('#modal');
    (modal.open ? modal : document.body).appendChild(el);
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ================= Modals ================= */
  const modal = $('#modal');

  function openModal(title, body, footer, onSubmit) {
    const toastWasInModal = modal.contains(toastEl);
    modal.innerHTML = `<form novalidate>
      <div class="modal-head"><h2 id="modal-title">${title}</h2><button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${icon('close')}</button></div>
      <div class="modal-body">${body}<p class="form-error" role="alert"></p></div>
      <div class="modal-foot">${footer}</div>
    </form>`;
    if (toastWasInModal) modal.appendChild(toastEl);
    const form = $('form', modal);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!onSubmit) return;
      const invalid = $$('input, select, textarea', form).find((el) => !el.checkValidity());
      if (invalid) {
        const label = invalid.closest('.field')?.querySelector('span')?.textContent || 'This field';
        $('.form-error', form).textContent = `${label}: ${invalid.validationMessage}`;
        invalid.focus();
        return;
      }
      onSubmit(form);
    });
    closePopovers();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  const closeModal = () => { document.body.appendChild(toastEl); modal.close(); };
  const formButtons = (label) => `${button('Cancel', 'close-modal')}<button class="btn primary" type="submit">${label}</button>`;
  const val = (form, name) => form.elements[name].value.trim();

  function customerForm(id) {
    const c = byId(state.customers, id) || { name: '', company: '', email: '', phone: '', city: '' };
    const f = (label, name, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input type="${type}" name="${name}" value="${esc(c[name])}" maxlength="80" ${extra}></label>`;
    openModal(id ? 'Edit customer' : 'Add customer',
      `<div class="form-grid">${f('Contact name', 'name', 'text', 'required')}${f('Company', 'company')}${f('Email', 'email', 'email')}${f('Phone', 'phone', 'tel')}${f('City', 'city')}</div>`,
      formButtons(id ? 'Save changes' : 'Add customer'),
      (form) => {
        const data = Object.fromEntries(['name', 'company', 'email', 'phone', 'city'].map((k) => [k, val(form, k)]));
        if (!data.name) { $('.form-error', form).textContent = 'Contact name is required.'; return; }
        if (id) Object.assign(byId(state.customers, id), data);
        else state.customers.unshift({ id: uid(), ...data });
        closeModal();
        if (!id) goTo('customers');
        commit(id ? 'Customer updated' : 'Customer added');
      });
  }

  function productForm(id) {
    const p = byId(state.products, id) || { name: '', type: 'Service', unit: 'unit', price: '', currency: state.settings.currency };
    openModal(id ? 'Edit item' : 'Add product or service', `<div class="form-grid">
        <label class="field full"><span>Name</span><input name="name" required maxlength="100" value="${esc(p.name)}"></label>
        <label class="field"><span>Type</span><select name="type">${['Product', 'Service'].map((t) => `<option${t === p.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="field"><span>Unit</span><input name="unit" required maxlength="20" value="${esc(p.unit)}"></label>
        <label class="field"><span>Currency</span><select name="currency">${currencyOptions(p.currency)}</select></label>
        <label class="field"><span>Price</span><input name="price" type="number" inputmode="decimal" min="0" step="0.01" required value="${esc(p.price)}"></label>
      </div>`,
      formButtons(id ? 'Save changes' : 'Add item'),
      (form) => {
        const data = { name: val(form, 'name'), type: val(form, 'type'), unit: val(form, 'unit'), price: round(Number(val(form, 'price'))), currency: val(form, 'currency') };
        if (!data.name) { $('.form-error', form).textContent = 'Name is required.'; return; }
        if (id) Object.assign(byId(state.products, id), data);
        else state.products.unshift({ id: uid(), ...data });
        closeModal();
        if (!id) goTo('products');
        commit(id ? 'Item updated' : 'Item added');
      });
    $('form', modal).dataset.priceCurrency = p.currency;
  }

  const lineItem = (item = { desc: '', qty: 1, price: '' }) => `<div class="line-item"${item.product ? ` data-product="${esc(item.product.id)}"` : ''}>
    <label class="field li-desc"><span>Description</span><input class="f-desc" required maxlength="160" value="${esc(item.desc)}"></label>
    <label class="field"><span>Qty</span><input class="f-qty" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${esc(item.qty)}"></label>
    <label class="field"><span>Unit price</span><input class="f-price" type="number" inputmode="decimal" min="0" step="0.01" required value="${esc(item.price)}"></label>
    <button type="button" class="icon-btn" data-action="remove-line" aria-label="Remove line">${icon('close')}</button>
    ${item.source ? `<p class="small muted source">From your message: “${esc(item.source)}”</p>` : ''}
    ${item.flags?.length ? `<ul class="flags">${item.flags.map((f) => `<li${f === item.priceFlag ? ' data-price-flag' : ''}>${esc(f)}</li>`).join('')}</ul>` : ''}
  </div>`;

  const templatePicker = ({ template, accent }) => `
    <fieldset class="tpl-field"><legend>Template</legend>
      <div class="tpl-grid" style="--accent:${accent}">${Object.entries(TEMPLATES).map(([key, name]) => `
        <label class="tpl-card"><input type="radio" name="template" value="${key}"${key === template ? ' checked' : ''}>
          <span class="thumb thumb-${key}" aria-hidden="true"><i></i><b></b><b></b><b></b></span><span>${name}</span></label>`).join('')}
      </div>
    </fieldset>
    <label class="field"><span>Brand colour</span><input type="color" name="accent" value="${accent}"></label>`;

  const readDoc = (form) => ({
    currency: val(form, 'currency'),
    template: form.elements.template.value,
    accent: form.elements.accent.value,
    discountType: val(form, 'discountType'),
    discount: Math.max(0, Number(val(form, 'discount')) || 0),
    taxRate: Number(val(form, 'taxRate')) || 0,
    items: $$('.line-item', form).map((row) => ({
      desc: $('.f-desc', row).value.trim(),
      qty: Number($('.f-qty', row).value) || 0,
      price: Number($('.f-price', row).value) || 0
    }))
  });

  const totalsHtml = (doc) => {
    const t = totals(doc);
    return `<div><span>Subtotal</span><span>${esc(money(t.subtotal, doc.currency))}</span></div>
      ${t.discount ? `<div><span>${esc(discountLabel(doc))}</span><span>-${esc(money(t.discount, doc.currency))}</span></div>` : ''}
      <div><span>Tax (${esc(doc.taxRate)}%)</span><span>${esc(money(t.tax, doc.currency))}</span></div>
      <div class="grand"><span>Total</span><span>${esc(money(t.total, doc.currency))}</span></div>`;
  };
  const updateTotals = (form) => {
    const box = $('.totals', form);
    if (!box) return;
    const incomplete = ($('.ai-review', form) || form.dataset.repriced) && $$('.f-qty, .f-price', form).some((el) => el.value === '');
    box.innerHTML = totalsHtml(readDoc(form)) + (incomplete ? '<p class="small notice">Total is incomplete until every quantity and price is filled in.</p>' : '');
  };

  // Quotations and invoices share one editor
  function docForm(kind, { id, customerId, draft: aiDraft } = {}) {
    const isQuote = kind === 'quote';
    const list = isQuote ? state.quotes : state.invoices;
    if (!state.customers.length) { toast('Add a customer first'); customerForm(); return; }
    const existing = byId(list, id);
    const doc = existing || {
      customerId: customerId || state.customers[0].id, date: today(),
      validUntil: addDays(30), dueDate: addDays(14), status: isQuote ? 'draft' : 'unpaid',
      currency: state.settings.currency, taxRate: state.settings.taxRate,
      items: [{ desc: '', qty: 1, price: '' }], notes: (isQuote ? state.settings.terms : state.settings.invoiceTerms) || '',
      paymentTerms: isQuote ? state.settings.paymentTerms || '' : '',
      template: state.settings.template, accent: state.settings.accent, discountType: 'percent', discount: 0,
      // An AI draft must have its customer chosen by the user
      ...(aiDraft ? { customerId: '', currency: aiDraft.currency, items: aiDraft.items } : {})
    };
    const endKey = isQuote ? 'validUntil' : 'dueDate';
    const statuses = isQuote ? ['draft', 'pending', 'approved', 'declined'] : ['unpaid', 'paid'];

    openModal(existing ? `Edit ${esc(existing.number)}` : isQuote ? 'Create quotation' : 'New invoice', `
      ${aiDraft ? reviewPanel(aiDraft) : ''}
      <div class="form-grid">
        <label class="field full"><span>Customer</span><select name="customerId"${aiDraft ? ' required' : ''}>${aiDraft ? '<option value="">Choose a customer…</option>' : ''}${state.customers.map((c) => `<option value="${c.id}"${c.id === doc.customerId ? ' selected' : ''}>${esc(c.name)}${c.company ? ' — ' + esc(c.company) : ''}</option>`).join('')}</select></label>
        <label class="field"><span>Date</span><input type="date" name="date" required value="${doc.date}"></label>
        <label class="field"><span>${isQuote ? 'Valid until' : 'Due date'}</span><input type="date" name="end" required value="${doc[endKey]}"></label>
        <label class="field"><span>Currency</span><select name="currency">${currencyOptions(doc.currency)}</select></label>
        <label class="field"><span>Status</span><select name="status">${statuses.map((s) => `<option value="${s}"${s === doc.status ? ' selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Add from catalogue (matching currency only)</span><select id="catalogue"></select></label>
      <div class="stack" id="lines">${doc.items.map(lineItem).join('')}</div>
      <div>${button('Add line', 'add-line', { ic: 'plus', cls: 'sm' })}</div>
      <label class="field"><span>Tax rate (%)</span><input type="number" name="taxRate" min="0" max="100" step="0.01" required value="${esc(doc.taxRate)}"></label>
      <div class="form-grid">
        <label class="field"><span>Discount type</span><select name="discountType"><option value="percent">Percentage (%)</option><option value="amount"${doc.discountType === 'amount' ? ' selected' : ''}>Fixed amount</option></select></label>
        <label class="field"><span>Discount (before tax)</span><input type="number" name="discount" inputmode="decimal" min="0" step="0.01" value="${esc(doc.discount || 0)}"></label>
      </div>
      <div class="totals" aria-live="polite"></div>
      ${isQuote ? `<label class="field"><span>Payment terms</span><textarea name="paymentTerms" rows="2" placeholder="e.g. 50% deposit, balance on completion">${esc(doc.paymentTerms)}</textarea></label>` : ''}
      <label class="field"><span>${isQuote ? 'Additional notes and conditions' : 'Payment terms and notes'}</span><textarea name="notes" rows="3">${esc(doc.notes)}</textarea></label>
      ${templatePicker(styleOf(doc))}`,
      `${button('Cancel', 'close-modal')}${button('Preview', 'preview-draft', { ic: 'eye' })}<button class="btn primary" type="submit">${existing ? 'Save changes' : isQuote ? 'Save quotation' : 'Save invoice'}</button>`,
      (form) => {
        const data = draft(form);
        const error = !data.items.length ? 'Add at least one line item.'
          : data.items.some((i) => !i.desc) ? 'Every line needs a description.'
          : data.discountType === 'percent' && data.discount > 100 ? 'A percentage discount cannot be more than 100.'
          : data.discountType === 'amount' && data.discount > totals(data).subtotal ? 'The discount cannot be more than the subtotal.'
          : data[endKey] < data.date ? `${isQuote ? 'Valid until' : 'Due date'} cannot be before the date.` : '';
        if (error) { $('.form-error', form).textContent = error; return; }
        if (existing) Object.assign(existing, data);
        else list.unshift({ id: uid(), number: isQuote ? nextNumber(list, 'QT-', 1000) : nextNumber(list, 'INV-', 2000), ...data });
        state.notificationsRead = false;
        closeModal();
        ui.quoteFilter = ui.invoiceFilter = 'all';
        goTo(isQuote ? 'quotations' : 'invoices');
        commit(`${isQuote ? 'Quotation' : 'Invoice'} saved`);
      });
    const form = $('form', modal);
    form.dataset.currency = val(form, 'currency');
    form.dataset.discountType = val(form, 'discountType');
    fillCatalogue(form);
    updateTotals(form);

    // The same values feed both Save and Preview
    function draft(f) {
      return {
        ...readDoc(f), customerId: val(f, 'customerId'), date: val(f, 'date'), [endKey]: val(f, 'end'), status: val(f, 'status'),
        notes: val(f, 'notes'), ...(isQuote ? { paymentTerms: val(f, 'paymentTerms') } : {})
      };
    }
    previewDraft = () => {
      const unfinished = aiDraft
        ? $$('input[required], select[required]', form).some((el) => !el.checkValidity())
        : form.dataset.repriced && $$('.f-price', form).some((el) => !el.checkValidity());
      if (unfinished) {
        $('.form-error', form).textContent = aiDraft
          ? 'Choose a customer and fill in the flagged quantities and prices before previewing.'
          : 'Enter the missing prices before previewing.';
        $('.form-error', form).scrollIntoView({ block: 'center' });
        return;
      }
      const number = existing?.number || nextNumber(list, isQuote ? 'QT-' : 'INV-', isQuote ? 1000 : 2000);
      showPreview(documentData(kind, { ...draft(form), number }));
    };
  }

  function fillCatalogue(form) {
    const code = val(form, 'currency');
    const items = state.products.filter((p) => p.currency === code);
    $('#catalogue', form).innerHTML = `<option value="">${items.length ? 'Choose an item…' : `No ${esc(code)} items in catalogue`}</option>` +
      items.map((p) => `<option value="${p.id}">${esc(p.name)} — ${esc(money(p.price, p.currency))}</option>`).join('');
  }

  function viewDoc(kind, id) {
    const isQuote = kind === 'quote';
    const doc = byId(isQuote ? state.quotes : state.invoices, id);
    if (!doc) return;
    const c = customer(doc.customerId);
    const s = state.settings;
    const status = isQuote ? doc.status : invoiceStatus(doc);
    const billed = isQuote && state.invoices.find((i) => i.quoteId === doc.id);

    let actions = button('Delete', `delete-${kind}`, { id, cls: 'danger' }) + button('Edit', `edit-${kind}`, { id });
    if (isQuote && doc.status === 'draft') actions += button('Mark as pending', 'quote-pending', { id, primary: true });
    if (isQuote && doc.status === 'pending') actions += button('Mark declined', 'quote-declined', { id }) + button('Mark approved', 'quote-approved', { id, primary: true });
    if (isQuote && doc.status === 'approved' && !billed) actions += button('Create invoice', 'convert', { id, primary: true });
    if (!isQuote) actions += button(doc.status === 'paid' ? 'Mark unpaid' : 'Mark paid', 'toggle-paid', { id, primary: doc.status !== 'paid' });

    openModal(`${isQuote ? 'Quotation' : 'Invoice'} ${esc(doc.number)}`, `
      <div class="doc-bar">
        <div>${badge(status)}${billed ? ` <span class="small muted">Invoiced as ${esc(billed.number)}</span>` : ''}</div>
        <div class="actions">
          ${button('Download PDF', `pdf-${kind}`, { id, ic: 'download', primary: true })}
          ${button('Preview', `preview-${kind}`, { id, ic: 'eye' })}
          ${button('Print', `print-${kind}`, { id, ic: 'print' })}
        </div>
      </div>
      ${s.business === 'Your Business Name' ? '<p class="small notice">Your business details are still the demo placeholders. Update them in Business Settings before sending this to a customer.</p>' : ''}
      <div class="doc-meta small">
        <div><div class="muted">From</div><strong>${esc(s.business)}</strong><div>${esc(s.address)}</div><div>${esc(s.email)}</div>${s.taxNumber ? `<div>Tax no. ${esc(s.taxNumber)}</div>` : ''}</div>
        <div><div class="muted">To</div><strong>${esc(c.company || c.name)}</strong><div>${esc(c.name)}</div><div>${esc(c.email || '')}</div><div>${esc(c.phone || '')}</div><div>${esc(c.city || '')}</div></div>
        <div><div class="muted">Date</div>${fmtDate(doc.date)}</div>
        <div><div class="muted">${isQuote ? 'Valid until' : 'Due date'}</div>${fmtDate(isQuote ? doc.validUntil : doc.dueDate)}</div>
      </div>
      <ul class="feed">${doc.items.map((i) => `<li><div style="flex:1"><strong>${esc(i.desc)}</strong><div class="small muted">${esc(i.qty)} × ${esc(money(i.price, doc.currency))}</div></div><span class="num">${esc(money(round(i.qty * i.price), doc.currency))}</span></li>`).join('')}</ul>
      <div class="totals">${totalsHtml(doc)}</div>
      ${doc.paymentTerms ? `<div class="small"><strong>Payment terms</strong><p class="muted notes">${esc(doc.paymentTerms)}</p></div>` : ''}
      ${doc.notes ? `<div class="small"><strong>${isQuote ? 'Notes and conditions' : 'Payment terms and notes'}</strong><p class="muted notes">${esc(doc.notes)}</p></div>` : ''}
      <p class="small muted">Template: ${TEMPLATES[styleOf(doc).template]} <span class="swatch" style="background:${styleOf(doc).accent}"></span></p>`, actions);
    loadPdfLibrary().catch(() => {}); // warm up so the download starts quickly
  }

  /* ================= PDF and print ================= */
  let previewDraft = () => {};
  const PDF_LIB = {
    src: 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js',
    integrity: 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3'
  };
  let pdfLibrary;

  // Loaded on demand, so the app still opens when the CDN is unreachable
  function loadPdfLibrary() {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    pdfLibrary ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => { clearTimeout(timer); script.remove(); pdfLibrary = null; reject(new Error('PDF library unavailable')); };
      const timer = setTimeout(fail, 12000);
      Object.assign(script, { src: PDF_LIB.src, integrity: PDF_LIB.integrity, crossOrigin: 'anonymous' });
      script.onload = () => { clearTimeout(timer); window.jspdf ? resolve(window.jspdf) : fail(); };
      script.onerror = fail;
      document.head.appendChild(script);
    });
    return pdfLibrary;
  }

  // Everything a PDF or printout needs, taken only from saved records
  const savedDoc = (kind, id) => byId(kind === 'quote' ? state.quotes : state.invoices, id);

  function documentData(kind, doc) {
    const isQuote = kind === 'quote';
    if (!doc) return null;
    const s = state.settings;
    const c = customer(doc.customerId);
    const status = isQuote ? doc.status : invoiceStatus(doc);
    return {
      doc, c, s,
      logo: savedLogo(),
      title: isQuote ? 'QUOTATION' : 'INVOICE',
      // Internal quote decisions stay off the customer's copy
      stamp: ['draft', 'paid', 'overdue'].includes(status) ? status.toUpperCase() : '',
      cur: currency(doc.currency),
      from: [s.address, s.email, s.phone, s.taxNumber && `Tax / VAT no: ${s.taxNumber}`].filter(Boolean),
      to: [c.company && c.name, c.email, c.phone, c.city].filter(Boolean),
      meta: [
        [isQuote ? 'Quotation no.' : 'Invoice no.', doc.number],
        ['Issue date', fmtDate(doc.date)],
        [isQuote ? 'Valid until' : 'Due date', fmtDate(isQuote ? doc.validUntil : doc.dueDate)],
        ['Currency', doc.currency]
      ],
      ...styleOf(doc),
      sections: [
        ['Payment terms', doc.paymentTerms],
        [isQuote ? 'Notes and conditions' : 'Payment terms and notes', doc.notes]
      ].filter(([, body]) => body),
      totals: totals(doc),
      fileName: `${isQuote ? 'Quotation' : 'Invoice'}-${doc.number}.pdf`
    };
  }

  // The built-in PDF fonts cover Western European characters only
  const PDF_SAFE = /^[\u0009\u000a\u000d\u0020-\u007e\u00a0-\u00ff\u20ac\u201a\u201e\u2026\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u2122]*$/;

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (c) => c.map((v) => { const x = v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  // Keep text readable whatever brand colour is chosen
  function palette(hex) {
    const accent = rgb(hex);
    let ink = accent;
    while (1.05 / (luminance(ink) + .05) < 4.5) ink = ink.map((v) => Math.round(v * .85));
    return { accent, ink, onAccent: luminance(accent) > .2 ? [16, 27, 53] : [255, 255, 255] };
  }

  // Draws to the PDF and, at the same time, to SVG pages so the preview matches the download
  function recordingSurface(pdf) {
    const pages = [[]];
    let page = 0, font = 'helvetica', weight = 'normal', size = 10, colour = '#000', fill = '#000', stroke = '#000', line = .2;
    const MM = 0.352778;
    const css = (c) => `rgb(${c.join(',')})`;
    const add = (svg) => pages[page].push(svg);
    const hooks = {
      setFont: (f, w) => { font = f; weight = w; },
      setFontSize: (v) => { size = v; },
      setTextColor: (...c) => { colour = css(c); },
      setFillColor: (...c) => { fill = css(c); },
      setDrawColor: (...c) => { stroke = css(c); },
      setLineWidth: (v) => { line = v; },
      rect: (x, y, w, h) => add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`),
      roundedRect: (x, y, w, h, r) => add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`),
      triangle: (a, b, c, d, e, f) => add(`<polygon points="${a},${b} ${c},${d} ${e},${f}" fill="${fill}"/>`),
      line: (a, b, c, d) => add(`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${stroke}" stroke-width="${line}"/>`),
      addImage: (data, type, x, y, w, h) => add(`<image href="${data}" x="${x}" y="${y}" width="${w}" height="${h}"/>`),
      addPage: () => { pages.push([]); page = pages.length - 1; },
      setPage: (n) => { page = n - 1; },
      text: (str, x, y, options = {}) => [].concat(str).forEach((row, i) => {
        const width = pdf.getTextWidth(row);
        const left = options.align === 'right' ? x - width : options.align === 'center' ? x - width / 2 : x;
        add(`<text x="${left}" y="${y + i * size * MM * 1.15}" font-family="${font === 'times' ? "'Times New Roman', Times, serif" : 'Helvetica, Arial, sans-serif'}" font-size="${size * MM}" font-weight="${weight}" fill="${colour}" textLength="${width}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${esc(row)}</text>`);
      })
    };
    const surface = new Proxy(pdf, {
      get(target, key) {
        if (typeof target[key] !== 'function') return target[key];
        return (...args) => {
          const result = target[key](...args);
          hooks[key]?.(...args);
          return result === target ? surface : result;
        };
      }
    });
    return { surface, pages };
  }

  function buildPdf(jsPDF, d, { record = false } = {}) {
    const raw = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const recorder = record ? recordingSurface(raw) : null;
    const pdf = recorder ? recorder.surface : raw;
    const W = 210, L = 16, R = W - 16, BOTTOM = 276;
    const NAVY = [16, 27, 53], SKY = [55, 177, 230], GREY = [91, 102, 128], LINE = [227, 232, 240], WHITE = [255, 255, 255];
    const { accent, ink, onAccent } = palette(d.accent);
    const exec = d.template === 'executive', corp = d.template === 'corporate';
    const font = exec ? 'times' : 'helvetica';
    // A symbol the font cannot draw (for example the naira sign) is replaced by the currency code
    const symbol = PDF_SAFE.test(d.cur.symbol) ? d.cur.symbol : d.doc.currency;
    const cash = (n) => `${symbol} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    let y = 0;

    const setType = (size, bold) => pdf.setFont(font, bold ? 'bold' : 'normal').setFontSize(size);
    const text = (str, x, yy, { size = 9.5, bold = false, color = NAVY, align = 'left' } = {}) => {
      setType(size, bold).setTextColor(...color);
      pdf.text(str, x, yy, { align });
    };
    const wrap = (str, width, size = 9.5, bold = false) => {
      setType(size, bold);
      return pdf.splitTextToSize(String(str), width);
    };
    // Shrink a figure rather than let it run into its neighbour
    const fit = (str, x, yy, width, opts) => {
      let size = opts.size || 9.5;
      setType(size, opts.bold);
      while (size > 5.5 && pdf.getTextWidth(str) > width) pdf.setFontSize(size -= .5);
      text(str, x, yy, { align: 'right', ...opts, size });
    };
    const rule = (yy, color = LINE, width = .3, from = L, to = R) => pdf.setDrawColor(...color).setLineWidth(width).line(from, yy, to, yy);
    const logoSize = d.logo && (() => {
      // Fit inside a 55 x 22 mm box without stretching
      const scale = Math.min(55 / d.logo.width, 22 / d.logo.height);
      return { w: d.logo.width * scale, h: d.logo.height * scale };
    })();
    const drawLogo = (x, yy) => {
      try { pdf.addImage(d.logo.data, d.logo.data.startsWith('data:image/png') ? 'PNG' : 'JPEG', x, yy, logoSize.w, logoSize.h, 'logo', 'FAST'); }
      catch (error) { console.warn('Logo left out of PDF', error); }
    };
    const stampColour = d.stamp === 'PAID' ? [15, 122, 82] : [180, 35, 53];

    /* ----- Headers, one per template ----- */
    const headers = {
      modern() {
        pdf.setFillColor(...accent).rect(0, 0, W, 3, 'F');
        y = 18;
        if (logoSize) { drawLogo(L, 9); y = 9 + logoSize.h + 8; }
        const business = wrap(d.s.business, 104, 16, true);
        text(business, L, y, { size: 16, bold: true });
        y += business.length * 6.5;
        d.from.forEach((row) => {
          const rows = wrap(row, 104, 9);
          text(rows, L, y, { size: 9, color: GREY });
          y += rows.length * 4.4;
        });
        text(d.title, R, 19, { size: 22, bold: true, color: ink, align: 'right' });
        let my = 28;
        d.meta.forEach(([label, value]) => {
          text(label, 157, my, { size: 9, color: GREY, align: 'right' });
          fit(value, R, my, R - 160, { size: 9, bold: true });
          my += 5.2;
        });
        if (d.stamp) text(d.stamp, R, my + 2, { size: 11, bold: true, color: stampColour, align: 'right' });
        y = Math.max(y, my + 4) + 4;
        rule(y);
      },
      executive() {
        y = 16;
        if (logoSize) { drawLogo((W - logoSize.w) / 2, 10); y = 10 + logoSize.h + 9; }
        const business = wrap(d.s.business, 170, 20, true);
        text(business, W / 2, y, { size: 20, bold: true, align: 'center' });
        y += business.length * 8;
        const contact = wrap(d.from.join('  ·  '), 170, 9.5);
        text(contact, W / 2, y - 1, { color: GREY, align: 'center' });
        y += contact.length * 4.4 + 2;
        rule(y, accent, .8);
        rule(y + 1.4, accent, .2);
        y += 11;
        text(d.title, W / 2, y, { size: 17, bold: true, color: ink, align: 'center' });
        y += 9;
        const column = (R - L) / d.meta.length;
        d.meta.forEach(([label, value], i) => {
          const x = L + column * (i + .5);
          text(label.toUpperCase(), x, y, { size: 7.5, color: GREY, align: 'center' });
          fit(value, x, y + 5, column - 3, { size: 10.5, bold: true, align: 'center' });
        });
        y += 10;
        if (d.stamp) { text(d.stamp, W / 2, y + 2, { size: 11, bold: true, color: stampColour, align: 'center' }); y += 6; }
        rule(y);
      },
      corporate() {
        const business = wrap(d.s.business, 104, 17, true);
        const from = d.from.flatMap((row) => wrap(row, 104, 9));
        const top = logoSize ? logoSize.h + 24 : 17;
        const height = Math.max(top + business.length * 7 + from.length * 4.4 + 3, 52);
        pdf.setFillColor(...accent).rect(0, 0, W, height, 'F');
        if (logoSize) {
          pdf.setFillColor(...WHITE).roundedRect(L, 8, logoSize.w + 6, logoSize.h + 6, 2, 2, 'F');
          drawLogo(L + 3, 11);
        }
        text(business, L, top, { size: 17, bold: true, color: onAccent });
        from.forEach((row, i) => text(row, L, top + business.length * 7 + i * 4.4, { size: 9, color: onAccent }));
        text(d.title, R, 19, { size: 23, bold: true, color: onAccent, align: 'right' });
        d.meta.forEach(([label, value], i) => {
          text(label, 157, 29 + i * 5.2, { size: 9, color: onAccent, align: 'right' });
          fit(value, R, 29 + i * 5.2, R - 160, { size: 9, bold: true, color: onAccent });
        });
        y = height;
        if (d.stamp) { y += 8; text(d.stamp, R, y, { size: 12, bold: true, color: stampColour, align: 'right' }); y -= 8; }
      }
    };

    const tableHead = () => {
      if (!exec) pdf.setFillColor(...(corp ? accent : NAVY)).rect(L, y, R - L, 8, 'F');
      const o = { size: exec ? 9.5 : 8.5, bold: true, color: exec ? NAVY : corp ? onAccent : WHITE };
      text('Description', L + 3, y + 5.3, o);
      text('Qty', 114, y + 5.3, { ...o, align: 'right' });
      text(`Unit price (${d.doc.currency})`, 153, y + 5.3, { ...o, align: 'right' });
      text(`Amount (${d.doc.currency})`, R - 3, y + 5.3, { ...o, align: 'right' });
      y += 8;
      if (exec) rule(y, accent, .6);
    };
    const newPage = () => {
      pdf.addPage();
      pdf.setFillColor(...accent).rect(0, 0, W, 3, 'F');
      text(`${d.title} ${d.doc.number} (continued)`, L, 16, { size: 9, color: GREY });
      y = 22;
    };
    const room = (height) => { if (y + height > BOTTOM) newPage(); };
    const label = (str, yy) => text(str.toUpperCase(), L, yy, { size: 8, bold: true, color: ink });

    headers[d.template]();

    // Customer
    y += 8;
    label(d.title === 'INVOICE' ? 'Bill to' : 'Prepared for', y);
    y += 6;
    const name = wrap(d.c.company || d.c.name, 120, 12, true);
    text(name, L, y, { size: 12, bold: true });
    y += name.length * 5.2;
    d.to.forEach((row) => {
      const rows = wrap(row, 120, 9);
      text(rows, L, y, { size: 9, color: GREY });
      y += rows.length * 4.4;
    });
    y += 5;

    // Line items
    tableHead();
    d.doc.items.forEach((item) => {
      const rows = wrap(item.desc, 82);
      const height = rows.length * 4.6 + 4.4;
      if (y + height > BOTTOM) { newPage(); tableHead(); }
      text(rows, L + 3, y + 5.6);
      fit(String(item.qty), 114, y + 5.6, 14, {});
      fit(cash(item.price), 153, y + 5.6, 36, {});
      fit(cash(round(item.qty * item.price)), R - 3, y + 5.6, 37, {});
      y += height;
      rule(y);
    });

    // Totals, kept together on one page
    const summary = [['Subtotal', cash(d.totals.subtotal)]];
    if (d.totals.discount) summary.push([discountLabel(d.doc), `-${cash(d.totals.discount)}`]);
    summary.push([`Tax (${d.doc.taxRate || 0}%)`, cash(d.totals.tax)]);
    room(summary.length * 6 + 30);
    y += 7;
    summary.forEach(([name_, value]) => {
      text(name_, 140, y, { color: GREY, align: 'right' });
      fit(value, R - 3, y, 50, {});
      y += 6;
    });
    if (exec) { rule(y - 2, accent, .6, 104); rule(y + 9, accent, .6, 104); }
    else pdf.setFillColor(...(corp ? accent : [238, 242, 248])).rect(104, y - 2, R - 104, 11, 'F');
    const totalColour = corp ? onAccent : NAVY;
    text(`Total (${d.doc.currency})`, 108, y + 5, { size: 11, bold: true, color: totalColour });
    fit(cash(d.totals.total), R - 3, y + 5, 52, { size: 13, bold: true, color: totalColour });
    y += 18;
    room(6);
    text(`All amounts are in ${d.cur.name} (${d.doc.currency}).`, L, y, { size: 8.5, color: GREY });
    y += 9;

    // Payment terms, notes and conditions flow onto new pages as needed
    d.sections.forEach(([title, body]) => {
      const rows = wrap(body, R - L, 9);
      room(rows.length > 1 ? 16 : 11);
      label(title, y);
      y += 5.5;
      rows.forEach((row) => {
        if (y + 5 > BOTTOM) newPage();
        text(row, L, y, { size: 9 });
        y += 4.6;
      });
      y += 4;
    });

    const pages = pdf.getNumberOfPages();
    for (let n = 1; n <= pages; n++) {
      pdf.setPage(n);
      rule(283);
      pdf.setFillColor(...SKY).roundedRect(L, 285.5, 4.5, 4.5, 1, 1, 'F');
      pdf.setFillColor(...NAVY).triangle(L + 1, 287.8, L + 3.8, 286.5, L + 2.7, 289, 'F');
      text('Created with QuotePilot AI', L + 6.5, 289, { size: 8, color: GREY });
      text(`${d.doc.number} · Page ${n} of ${pages}`, R, 289, { size: 8, color: GREY, align: 'right' });
    }
    raw.setProperties({ title: `${d.title} ${d.doc.number}`, author: d.s.business, creator: 'QuotePilot AI' });
    if (recorder) return recorder.pages;
    return raw;
  }

  const printedText = (d) => [d.s.business, ...d.from, d.c.company, d.c.name, ...d.to, ...d.doc.items.map((i) => i.desc), ...d.sections.flat(), d.doc.currency, d.cur.name].join('\n');

  async function showPreview(d) {
    if (!d) return;
    const dialog = $('#preview');
    dialog.innerHTML = `
      <div class="modal-head"><h2>${TEMPLATES[d.template]} preview</h2><button type="button" class="icon-btn" data-action="close-preview" aria-label="Close preview">${icon('close')}</button></div>
      <div class="preview-pages"><div class="boot"><span class="spinner"></span> Preparing preview…</div></div>`;
    if (!dialog.open) dialog.showModal();
    const holder = $('.preview-pages', dialog);
    try {
      const { jsPDF } = await loadPdfLibrary();
      const pages = buildPdf(jsPDF, d, { record: true });
      holder.innerHTML = (PDF_SAFE.test(printedText(d)) ? '' : '<p class="small notice">Some characters cannot go in the downloaded PDF. Use Print for this document.</p>') +
        pages.map((parts, i) => `<svg viewBox="0 0 210 297" role="img" aria-label="Page ${i + 1} of ${pages.length}">${parts.join('')}</svg>`).join('');
      dialog.scrollTop = 0;
    } catch (error) {
      console.warn(error);
      holder.innerHTML = '<p class="boot">Preview is unavailable. Check your connection and try again.</p>';
    }
  }

  async function downloadPdf(kind, id, btn) {
    const d = documentData(kind, savedDoc(kind, id));
    if (!d || btn.disabled) return;
    if (!PDF_SAFE.test(printedText(d))) {
      toast('Some characters cannot go in the PDF. Use Print, then “Save as PDF”.');
      return;
    }
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>Preparing…';
    try {
      const { jsPDF } = await loadPdfLibrary();
      buildPdf(jsPDF, d).save(d.fileName);
      toast(`${d.fileName} downloading`);
    } catch (error) {
      console.warn(error);
      toast('PDF download is unavailable. Check your connection, or use Print.');
    } finally {
      btn.disabled = false;
      btn.innerHTML = label;
    }
  }

  function printDocument(kind, id) {
    const d = documentData(kind, savedDoc(kind, id));
    if (!d) return;
    const cash = (n) => esc(money(n, d.doc.currency));
    const lines = (list) => list.map((l) => `<div>${esc(l)}</div>`).join('');
    const area = $('#print-area');
    const { ink, onAccent } = palette(d.accent);
    area.className = `tpl-${d.template}`;
    area.style.setProperty('--accent', d.accent);
    area.style.setProperty('--ink', `rgb(${ink.join(',')})`);
    area.style.setProperty('--on-accent', `rgb(${onAccent.join(',')})`);
    area.innerHTML = `
      <header>
        <div>${d.logo ? `<img class="p-logo" src="${d.logo.data}" alt="">` : ''}<h1>${esc(d.s.business)}</h1>${lines(d.from)}</div>
        <div class="p-meta"><h2>${d.title}</h2>${d.meta.map(([k, v]) => `<div><span>${k}</span> <strong>${esc(v)}</strong></div>`).join('')}${d.stamp ? `<div class="p-stamp ${d.stamp.toLowerCase()}">${d.stamp}</div>` : ''}</div>
      </header>
      <section><h3>${d.title === 'INVOICE' ? 'Bill to' : 'Prepared for'}</h3><strong>${esc(d.c.company || d.c.name)}</strong>${lines(d.to)}</section>
      <table><thead><tr><th>Description</th><th>Qty</th><th>Unit price (${esc(d.doc.currency)})</th><th>Amount (${esc(d.doc.currency)})</th></tr></thead>
        <tbody>${d.doc.items.map((i) => `<tr><td>${esc(i.desc)}</td><td>${esc(i.qty)}</td><td>${cash(i.price)}</td><td>${cash(round(i.qty * i.price))}</td></tr>`).join('')}</tbody></table>
      <div class="p-totals">
        <div><span>Subtotal</span><span>${cash(d.totals.subtotal)}</span></div>
        ${d.totals.discount ? `<div><span>${esc(discountLabel(d.doc))}</span><span>-${cash(d.totals.discount)}</span></div>` : ''}
        <div><span>Tax (${esc(d.doc.taxRate || 0)}%)</span><span>${cash(d.totals.tax)}</span></div>
        <div class="p-grand"><span>Total (${esc(d.doc.currency)})</span><span>${cash(d.totals.total)}</span></div>
      </div>
      <p>All amounts are in ${esc(d.cur.name)} (${esc(d.doc.currency)}).</p>
      ${d.sections.map(([title, body]) => `<section><h3>${title}</h3><p class="p-notes">${esc(body)}</p></section>`).join('')}
      <footer>Created with QuotePilot AI</footer>`;
    // Browsers use the page title as the suggested "Save as PDF" file name
    const title = document.title;
    document.title = d.fileName.replace(/\.pdf$/, '');
    window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
    if (typeof window.print === 'function') window.print();
    else toast('Printing is not available in this browser. Open the app in Chrome.');
  }

  function confirmDialog(title, message, label, onYes) {
    openModal(title, `<p>${message}</p>`, `${button('Cancel', 'close-modal')}<button class="btn danger" type="submit">${label}</button>`, () => { closeModal(); onYes(); });
  }

  /* ================= Search ================= */
  const searchInput = $('#search-input');
  const results = $('#search-results');

  function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { results.hidden = true; return; }
    const hit = (...parts) => parts.join(' ').toLowerCase().includes(q);
    const groups = [
      ['Pages', ROUTES.filter(([, l]) => hit(l)).map(([id, l]) => ({ action: 'go', id, title: l, sub: 'Open page' }))],
      ['Quotations', state.quotes.filter((d) => hit(d.number, customer(d.customerId).name, customer(d.customerId).company, ...d.items.map((i) => i.desc)))
        .map((d) => ({ action: 'view-quote', id: d.id, title: d.number, sub: `${customer(d.customerId).company} · ${money(totals(d).total, d.currency)}` }))],
      ['Invoices', state.invoices.filter((d) => hit(d.number, customer(d.customerId).name, customer(d.customerId).company, ...d.items.map((i) => i.desc)))
        .map((d) => ({ action: 'view-invoice', id: d.id, title: d.number, sub: `${customer(d.customerId).company} · ${money(totals(d).total, d.currency)}` }))],
      ['Customers', state.customers.filter((c) => hit(c.name, c.company, c.email, c.city)).map((c) => ({ action: 'edit-customer', id: c.id, title: c.name, sub: c.company }))],
      ['Products & Services', state.products.filter((p) => hit(p.name, p.type)).map((p) => ({ action: 'edit-product', id: p.id, title: p.name, sub: money(p.price, p.currency) }))]
    ].filter(([, items]) => items.length);

    results.innerHTML = groups.length
      ? groups.map(([name, items]) => `<div class="pop-label">${name}</div>${items.slice(0, 4).map((i) => `<button type="button" class="pop-item" data-action="${i.action}" data-id="${i.id}" data-result>${esc(i.title)}<small>${esc(i.sub)}</small></button>`).join('')}`).join('')
      : `<p class="pop-empty">No results for “${esc(searchInput.value.trim())}”.</p>`;
    results.hidden = false;
  }

  function closeSearch() {
    $('#search').classList.remove('open');
    searchInput.value = '';
    results.hidden = true;
  }

  /* ================= Navigation ================= */
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    $('.menu-btn').setAttribute('aria-expanded', open);
    $('.main').inert = open;
    if (open) $('.sidebar-close').focus();
  }
  const closePopovers = (except) => $$('#notif-pop, #user-pop').forEach((p) => { if (p.id !== except) p.hidden = true; });
  function goTo(r) {
    if (route() !== r) location.hash = '#/' + r; // hashchange renders
  }

  /* ================= Actions ================= */
  const remove = (key, id, label) => confirmDialog(`Delete ${label}?`, 'This cannot be undone.', 'Delete', () => {
    state[key] = state[key].filter((x) => x.id !== id);
    commit(`${label[0].toUpperCase() + label.slice(1)} deleted`);
  });
  const setQuoteStatus = (id, status) => {
    byId(state.quotes, id).status = status;
    state.notificationsRead = false;
    commit(`Quotation marked ${status}`);
    viewDoc('quote', id);
  };

  const actions = {
    'open-nav': () => setNav(true),
    'close-nav': () => { setNav(false); $('.menu-btn').focus(); },
    'open-search': () => { closePopovers(); $('#search').classList.add('open'); searchInput.focus(); },
    'close-search': closeSearch,
    'toggle-theme': () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; save(); renderShell(); closePopovers(); },
    'toggle-pop': (el) => {
      const pop = $('#' + el.dataset.target);
      closePopovers(pop.id);
      pop.hidden = !pop.hidden;
      if (pop.id === 'notif-pop' && !pop.hidden) {
        state.notificationsRead = true;
        save();
        $('#notif-btn .badge-dot')?.remove();
      }
    },
    'close-modal': closeModal,
    go: (el) => goTo(el.dataset.id),
    'new-quote': (el) => docForm('quote', { customerId: el.dataset.id }),
    'new-invoice': () => docForm('invoice'),
    'edit-quote': (el) => docForm('quote', { id: el.dataset.id }),
    'edit-invoice': (el) => docForm('invoice', { id: el.dataset.id }),
    'remove-logo': () => {
      storeLogo(null);
      refreshLogoPanel();
      toast('Logo removed');
    },
    'preview-quote': (el) => showPreview(documentData('quote', savedDoc('quote', el.dataset.id))),
    'preview-invoice': (el) => showPreview(documentData('invoice', savedDoc('invoice', el.dataset.id))),
    'preview-draft': () => previewDraft(),
    'close-preview': () => $('#preview').close(),
    'pdf-quote': (el) => downloadPdf('quote', el.dataset.id, el),
    'pdf-invoice': (el) => downloadPdf('invoice', el.dataset.id, el),
    'print-quote': (el) => printDocument('quote', el.dataset.id),
    'print-invoice': (el) => printDocument('invoice', el.dataset.id),
    'view-quote': (el) => viewDoc('quote', el.dataset.id),
    'view-invoice': (el) => viewDoc('invoice', el.dataset.id),
    'delete-quote': (el) => remove('quotes', el.dataset.id, 'quotation'),
    'delete-invoice': (el) => remove('invoices', el.dataset.id, 'invoice'),
    'quote-pending': (el) => setQuoteStatus(el.dataset.id, 'pending'),
    'quote-approved': (el) => setQuoteStatus(el.dataset.id, 'approved'),
    'quote-declined': (el) => setQuoteStatus(el.dataset.id, 'declined'),
    convert: (el) => {
      const q = byId(state.quotes, el.dataset.id);
      const inv = {
        id: uid(), number: nextNumber(state.invoices, 'INV-', 2000), quoteId: q.id, customerId: q.customerId,
        date: today(), dueDate: addDays(14), status: 'unpaid', currency: q.currency, taxRate: q.taxRate,
        items: q.items.map((i) => ({ ...i })), notes: state.settings.invoiceTerms || q.paymentTerms || '',
        ...styleOf(q), discountType: q.discountType || 'percent', discount: q.discount || 0
      };
      state.invoices.unshift(inv);
      closeModal();
      goTo('invoices');
      commit(`${inv.number} created from ${q.number}`);
    },
    'toggle-paid': (el) => {
      const inv = byId(state.invoices, el.dataset.id);
      inv.status = inv.status === 'paid' ? 'unpaid' : 'paid';
      commit(`${inv.number} marked ${inv.status}`);
      viewDoc('invoice', inv.id);
    },
    'new-customer': () => customerForm(),
    'edit-customer': (el) => customerForm(el.dataset.id),
    'delete-customer': (el) => {
      const id = el.dataset.id;
      if (state.quotes.some((q) => q.customerId === id) || state.invoices.some((i) => i.customerId === id)) {
        toast('This customer has quotations or invoices, so it cannot be deleted');
        return;
      }
      remove('customers', id, 'customer');
    },
    'new-product': () => productForm(),
    'edit-product': (el) => productForm(el.dataset.id),
    'delete-product': (el) => remove('products', el.dataset.id, 'item'),
    'delete-currency': (el) => {
      const code = el.dataset.id;
      const used = state.settings.currency === code || [...state.quotes, ...state.invoices, ...state.products].some((d) => d.currency === code);
      if (used) { toast(`${code} is in use, so it cannot be removed`); return; }
      state.customCurrencies = state.customCurrencies.filter((c) => c.code !== code);
      commit(`${code} removed`);
    },
    'add-line': () => { $('#lines', modal).insertAdjacentHTML('beforeend', lineItem()); $('#lines .line-item:last-child .f-desc', modal).focus(); },
    'remove-line': (el) => {
      const form = el.closest('form');
      if ($$('.line-item', form).length === 1) { toast('A document needs at least one line'); return; }
      el.closest('.line-item').remove();
      updateTotals(form);
    },
    filter: (el) => {
      if (route() === 'quotations') ui.quoteFilter = el.dataset.id; else ui.invoiceFilter = el.dataset.id;
      render();
    },
    bar: (el) => {
      const card = el.closest('.card');
      $$('.bar-col', card).forEach((b) => b.classList.toggle('sel', b === el));
      $('#chart-value', card).textContent = el.dataset.value;
      $('#chart-month', card).textContent = el.dataset.month;
    },
    sample: (el) => { assistant.enquiry = SAMPLES[el.dataset.id][1]; assistant.result = null; assistant.error = ''; render(); },
    'ai-draft': () => docForm('quote', { draft: draftFromResult() }),
    'ai-clear': () => { Object.assign(assistant, { enquiry: '', result: null, error: '' }); render(); window.scrollTo(0, 0); },
    export: () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `quotepilot-backup-${today()}.json` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    reset: () => confirmDialog('Reset demo data?', 'Your changes on this device will be replaced with the original demonstration data.', 'Reset', () => {
      const theme = state.theme;
      state = seed();
      state.theme = theme;
      commit('Demo data restored');
    })
  };

  /* ================= Events ================= */
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-wrap')) closePopovers();
    if (!e.target.closest('#search') && !e.target.closest('[data-action="open-search"]')) results.hidden = true;
    const el = e.target.closest('[data-action]');
    if (el) {
      const fromResult = el.hasAttribute('data-result') || el.closest('#notif-pop');
      if (fromResult) { closeSearch(); closePopovers(); }
      actions[el.dataset.action]?.(el);
    } else if (e.target.closest('a[href^="#/"]')) {
      closePopovers();
      setNav(false);
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'accent') t.closest('form').querySelector('.tpl-grid').style.setProperty('--accent', t.value);
    if (t.id === 'ai-input') {
      assistant.enquiry = t.value;
      $('#ai-count').textContent = `${t.value.length} / ${ENQUIRY_MAX}`;
    }
    if (t.classList.contains('f-desc')) unlinkProduct(t.closest('.line-item'));
    if (t === searchInput) runSearch();
    else if (t.id === 'list-filter') {
      ui.filterText = t.value;
      // Re-render only the list so the keyboard stays open on phones
      const holder = document.createElement('div');
      holder.innerHTML = views[route()]();
      $('#list').innerHTML = $('#list', holder).innerHTML;
    } else if (t.closest('#modal') && t.closest('form')) updateTotals(t.closest('form'));
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'ai-currency') {
      assistant.currency = t.value;
      render();
    } else if (t.id === 'logo-input') {
      uploadLogo(t);
    } else if (t.id === 'quick-currency') {
      state.settings.currency = t.value;
      ui.chartCurrency = null;
      commit(`Default currency set to ${t.value}`);
    } else if (t.id === 'chart-currency') {
      ui.chartCurrency = t.value;
      render();
    } else if (t.id === 'catalogue' && t.value) {
      const form = t.closest('form');
      const p = byId(state.products, t.value);
      const rows = $$('.line-item', form);
      const lastRow = rows[rows.length - 1];
      const blank = lastRow && !$('.f-desc', lastRow).value && !$('.f-price', lastRow).value;
      const html = lineItem({ desc: p.name, qty: 1, price: p.price, product: p });
      if (blank) lastRow.outerHTML = html; else $('#lines', form).insertAdjacentHTML('beforeend', html);
      t.value = '';
      updateTotals(form);
    } else if (t.name === 'currency' && t.closest('#modal') && $('#catalogue', modal)) {
      const form = t.closest('form');
      const from = form.dataset.currency;
      if (from !== t.value) {
        switchCurrency(form, from, t.value);
        switchDiscount(form, form.dataset.discountType, t.value);
        form.dataset.repriced = '1';
      }
      fillCatalogue(form);
      updateTotals(form);
      toast('Currency changed. Prices are not converted: enter any that are blank.');
    } else if (t.name === 'discountType') {
      const form = t.closest('form');
      switchDiscount(form, t.value, form.dataset.currency);
      updateTotals(form);
    } else if (t.name === 'currency' && t.closest('form')?.dataset.priceCurrency) {
      // Catalogue product: the same rule as quotation lines
      const form = t.closest('form');
      const input = form.elements.price;
      form.prices = { ...form.prices, [form.dataset.priceCurrency]: input.value };
      form.dataset.priceCurrency = t.value;
      input.value = form.prices[t.value] ?? '';
      if (input.value === '') toast(`Prices are not converted. Enter the price in ${t.value}.`);
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    const type = form.dataset.form;
    if (!type) return;
    e.preventDefault();

    if (type === 'enquiry') {
      analyse();
    } else if (type === 'settings') {
      const data = Object.fromEntries(new FormData(form));
      Object.keys(data).forEach((k) => { data[k] = data[k].trim(); });
      if (!data.business || !data.owner) { toast('Business name and your name are required'); return; }
      data.taxRate = Number(data.taxRate) || 0;
      Object.assign(state.settings, data);
      ui.chartCurrency = null;
      commit('Settings saved');
    } else if (type === 'currency') {
      const code = val(form, 'code').toUpperCase();
      const symbol = val(form, 'symbol');
      const name = val(form, 'name');
      const error = !symbol || !name ? 'Enter a symbol and a name.'
        : currencies().some((c) => c.code.toUpperCase() === code) ? `${code} already exists.` : '';
      if (error) { $('.form-error', form).textContent = error; return; }
      state.customCurrencies.push({ code, symbol, name });
      commit(`${code} added`);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePopovers();
      closeSearch();
      if (document.body.classList.contains('nav-open')) actions['close-nav']();
    }
    if (e.key === 'Enter' && e.target === searchInput) results.querySelector('.pop-item')?.click();
    // Enter in a line-item field should not save the whole document early
    if (e.key === 'Enter' && e.target.closest('.line-item') && e.target.tagName === 'INPUT') e.preventDefault();
  });

  // Keep Android's back button and the browser history working with hash routes
  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/')) return; // e.g. the skip link
    ui.filterText = '';
    setNav(false);
    closePopovers();
    if ($('#preview').open) $('#preview').close();
    if (modal.open) closeModal();
    render();
    window.scrollTo(0, 0);
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setNav(false); });

  /* ================= Start ================= */
  $('.menu-btn').innerHTML = icon('menu');
  $('.sidebar-close').innerHTML = icon('close');
  $('.search-open').innerHTML = icon('search');
  $('.search-close').innerHTML = icon('close');
  $('[data-icon="search"]').innerHTML = icon('search');
  render();
})();
