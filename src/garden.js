// The garden as data: building the bouquet list from config.js, dates, and the
// checks the build runs before it publishes. No DOM here, so vite.config.js can
// import it in Node and the page can import it in the browser.
import { FLOWERS, PALETTES } from './bouquetModel.js';

export const FLOWER_SET = new Set(FLOWERS);
export const PALETTE_SET = new Set(Object.keys(PALETTES));

// birth flowers that have a model; the other months get an empty wrap unless
// their bouquet names a flower (March's daffodil is a narcissus)
export const BIRTH_FLOWERS = {
  1: 'carnation',
  3: 'narcissus',
  10: 'cosmos',
  11: 'chrysanthemum',
  12: 'narcissus',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_MS = 86400000;

// "YYYY-MM-DD" as local midnight, or null when it isn't a real calendar date
export function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value == null ? '' : value).trim());
  if (!match) {
    return null;
  }
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const date = new Date(y, m, d);
  if (date.getFullYear() !== y || date.getMonth() !== m || date.getDate() !== d) {
    return null;
  }
  return date;
}

function formatIso(date) {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export function ordinal(n) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) {
    return `${n}th`;
  }
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
}

// the same day of the month, n months on; a 31st falls back to the month's last day
function addMonths(date, n) {
  const target = new Date(date.getFullYear(), date.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), last));
  return target;
}

// whole calendar days from a to b, by local midnights
export function daysBetween(a, b) {
  const a0 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const b0 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((b0 - a0) / DAY_MS);
}

// one bouquet per month counted from `since`, filled in from a rule so the
// garden keeps growing without copying an entry by hand each month
function generateMonthsaries(rule, shared) {
  const since = parseDate(rule && rule.since);
  const count = Math.floor(Number(rule && rule.count));
  if (!since || !Number.isFinite(count) || count < 1) {
    return [];
  }
  const recipient = typeof shared.recipient === 'string' && shared.recipient.trim()
    ? shared.recipient.trim()
    : '';
  const entries = [];
  for (let n = 1; n <= Math.min(count, 120); n += 1) {
    const day = addMonths(since, n);
    const month = day.getMonth() + 1;
    const flower = BIRTH_FLOWERS[month] || 'none';
    entries.push({
      id: `monthsary-${n}`,
      occasion: `${ordinal(n)} Monthsary`,
      heading: recipient ? `Happy ${ordinal(n)} monthsary, ${recipient}` : `Happy ${ordinal(n)} monthsary`,
      opensOn: formatIso(day),
      flower,
      letter: {
        date: `${MONTH_NAMES[day.getMonth()]} ${day.getDate()}, ${day.getFullYear()}`,
        greeting: 'Dearest,',
        pages: [[`Your ${ordinal(n)} monthsary letter goes here.`]],
        closing: 'With all my heart,',
        signature: shared.sender || '',
      },
      generated: true,
    });
  }
  return entries;
}

function sortKey(entry) {
  const date = parseDate(entry.opensOn);
  if (date) {
    return date.getTime();
  }
  // no date at all means always open, so it sorts first; a broken date sorts last
  return entry.opensOn == null || entry.opensOn === '' ? -Infinity : Infinity;
}

// Shared fields, then generated monthsaries, then the bouquets written out in
// config.js; a written bouquet with a generated one's id replaces its fields.
// Hidden bouquets drop out, and the rest are put in date order.
export function buildGarden(raw = {}) {
  const shared = { ...raw };
  delete shared.bouquets;
  delete shared.monthsaries;

  const byId = new Map();
  const order = [];
  const add = (entry, i) => {
    const id = entry.id || `bouquet-${i}`;
    if (byId.has(id)) {
      byId.set(id, { ...byId.get(id), ...entry, id, generated: false });
    } else {
      byId.set(id, { ...entry, id });
      order.push(id);
    }
  };

  generateMonthsaries(raw.monthsaries, shared).forEach(add);
  const written = Array.isArray(raw.bouquets) ? raw.bouquets : [];
  written.forEach((entry, i) => add(entry || {}, i));

  let entries = order
    .map((id, i) => ({ ...byId.get(id), _order: i }))
    .filter((entry) => !entry.hidden);
  entries.sort((a, b) => sortKey(a) - sortKey(b) || a._order - b._order);
  entries = entries.map(({ _order, ...entry }) => ({ ...shared, ...entry }));
  return entries.length ? entries : [{ ...shared, id: 'bouquet-0' }];
}

// open from midnight on its date by the viewer's own clock; a date that can't
// be read keeps the bouquet shut rather than giving it away early
export function isOpenAt(bouquet, nowMs) {
  if (!bouquet || bouquet.opensOn == null || bouquet.opensOn === '') {
    return true;
  }
  const opens = parseDate(bouquet.opensOn);
  return Boolean(opens) && nowMs >= opens.getTime();
}

function hasPlaceholder(value) {
  if (typeof value === 'string') {
    return /goes here\.?/i.test(value);
  }
  if (Array.isArray(value)) {
    return value.some(hasPlaceholder);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some(hasPlaceholder);
  }
  return false;
}

function hasLetterText(letter) {
  if (!letter) {
    return false;
  }
  const pages = Array.isArray(letter.pages) ? letter.pages : [letter.paragraphs || []];
  return pages.some((page) => {
    const paragraphs = Array.isArray(page) ? page : (page && page.paragraphs) || [];
    return paragraphs.some((p) => typeof p === 'string' && p.trim());
  });
}

// Checks config.js before a build. Errors stop the build; warnings only print,
// since letters still being written shouldn't block a deploy.
export function validateConfig(raw, { now = Date.now(), soonDays = 14 } = {}) {
  const errors = [];
  const warnings = [];
  if (!raw || typeof raw !== 'object') {
    return { errors: ['window.BOUQUET_CONFIG is missing'], warnings };
  }

  if (raw.monthsaries !== undefined) {
    const rule = raw.monthsaries || {};
    if (!parseDate(rule.since)) {
      errors.push(`monthsaries.since "${rule.since}" is not a real date in YYYY-MM-DD form`);
    }
    const count = Number(rule.count);
    if (!Number.isInteger(count) || count < 1 || count > 120) {
      errors.push(`monthsaries.count should be a whole number from 1 to 120, not "${rule.count}"`);
    }
  }

  if (raw.bouquets !== undefined && !Array.isArray(raw.bouquets)) {
    errors.push('bouquets should be a list in [ ]');
  }

  const seen = new Set();
  (Array.isArray(raw.bouquets) ? raw.bouquets : []).forEach((entry, i) => {
    const where = entry && entry.id ? `bouquet "${entry.id}"` : `bouquet #${i + 1}`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${where} is not an object in { }`);
      return;
    }
    if (entry.id) {
      if (seen.has(entry.id)) {
        errors.push(`two bouquets share the id "${entry.id}"`);
      }
      seen.add(entry.id);
    }
    if (entry.opensOn != null && entry.opensOn !== '' && !parseDate(entry.opensOn)) {
      errors.push(`${where}: opensOn "${entry.opensOn}" is not a real date in YYYY-MM-DD form`);
    }
    if (entry.flower !== undefined && !FLOWER_SET.has(entry.flower)) {
      errors.push(`${where}: flower "${entry.flower}" is not one of ${FLOWERS.join(', ')}`);
    }
    if (entry.palette !== undefined && !PALETTE_SET.has(entry.palette)) {
      errors.push(`${where}: palette "${entry.palette}" is not one of ${[...PALETTE_SET].join(', ')}`);
    }
  });

  if (raw.reply !== undefined && raw.reply !== null) {
    const endpoint = raw.reply && raw.reply.endpoint;
    if (endpoint && !/^https:\/\//i.test(String(endpoint))) {
      errors.push('reply.endpoint should start with https://');
    }
  }

  if (errors.length) {
    return { errors, warnings };
  }

  // what she would see soon: letters still holding the template text
  const soon = now + soonDays * DAY_MS;
  buildGarden(raw).forEach((bouquet) => {
    const opens = parseDate(bouquet.opensOn);
    const opensMs = opens ? opens.getTime() : -Infinity;
    if (opensMs > soon) {
      return;
    }
    const when = opensMs <= now ? 'is already open' : `opens ${bouquet.opensOn}`;
    const fields = {
      letter: bouquet.letter,
      bloomWhispers: bouquet.bloomWhispers,
      budWhisper: bouquet.budWhisper,
      allWhispersFound: bouquet.allWhispersFound,
    };
    if (hasPlaceholder(fields)) {
      warnings.push(`${bouquet.id} ${when} and still has "goes here" placeholder text`);
    } else if (!hasLetterText(bouquet.letter)) {
      warnings.push(`${bouquet.id} ${when} and its letter is empty`);
    }
  });

  return { errors, warnings };
}
