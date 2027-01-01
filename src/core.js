'use strict';
/**
 * MK-3 core: deterministic marketing checks and maths.
 * No network, no model, no dependencies. Every score explains itself.
 */

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

function words(text) {
  return String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [];
}

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

/** Flesch reading ease (higher = easier) plus basic counts. */
function readability(text) {
  const clean = String(text || '').trim();
  const sentences = clean.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
  const ws = words(clean);
  if (!ws.length || !sentences.length) return { words: 0, sentences: 0, flesch: null, grade: null };
  const syl = ws.reduce((a, w) => a + syllables(w), 0);
  const flesch = 206.835 - 1.015 * (ws.length / sentences.length) - 84.6 * (syl / ws.length);
  const grade = 0.39 * (ws.length / sentences.length) + 11.8 * (syl / ws.length) - 15.59;
  return { words: ws.length, sentences: sentences.length, flesch: round(flesch, 1), grade: round(Math.max(0, grade), 1) };
}

const CTA_VERBS = ['start', 'get', 'try', 'buy', 'join', 'book', 'download', 'create', 'claim', 'order', 'subscribe', 'sign', 'request', 'see', 'build', 'launch', 'save'];
const PROOF_WORDS = ['customers', 'users', 'teams', 'reviews', 'rated', 'stars', 'testimonial', 'trusted', 'companies', 'clients', 'case study'];
const RISK_REVERSAL = ['money-back', 'money back', 'guarantee', 'free trial', 'no credit card', 'cancel anytime', 'refund'];

/**
 * Audit one landing page's HTML for SEO, conversion and copy basics.
 * Returns a 0-100 score, per-category scores and ranked findings.
 */
function auditPage(html, opts = {}) {
  const src = String(html || '');
  const keyword = String(opts.keyword || '').trim().toLowerCase();
  const findings = [];
  const add = (category, severity, check, detail, fix) =>
    findings.push({ category, severity, check, detail, fix });
  const text = stripTags(src);
  const lower = text.toLowerCase();
  const read = readability(text);

  const title = (src.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].trim();
  const metaDesc = (src.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    src.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) || [, ''])[1].trim();
  const h1s = [...src.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => stripTags(m[1]));
  const headings = [...src.matchAll(/<h([1-6])[^>]*>/gi)].map(m => Number(m[1]));
  const images = [...src.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  // alt="" is the correct markup for a decorative image, so only a
  // missing alt attribute counts as a finding.
  const imagesNoAlt = images.filter(t => !/\balt\s*=/i.test(t));
  const links = [...src.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(m => ({ href: m[1], text: stripTags(m[2]) }));
  const buttons = [...src.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/gi)].map(m => stripTags(m[1]));
  const ctaTexts = [...buttons, ...links.map(l => l.text)]
    .filter(t => CTA_VERBS.some(v => new RegExp(`^${v}\\b`, 'i').test(t)));
  const formFields = [...src.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)]
    .filter(t => !/type=["'](?:hidden|submit|button)["']/i.test(t[0])).length;
  const has = re => re.test(src);

  // SEO
  if (!title) add('seo', 'high', 'title', 'No <title> tag.', 'Add a descriptive title of 30-60 characters.');
  else if (title.length < 30 || title.length > 60)
    add('seo', 'medium', 'title-length', `Title is ${title.length} characters.`, 'Aim for 30-60 characters so it is not truncated in results.');
  if (!metaDesc) add('seo', 'high', 'meta-description', 'No meta description.', 'Add one of 70-160 characters that sells the click.');
  else if (metaDesc.length < 70 || metaDesc.length > 160)
    add('seo', 'medium', 'meta-description-length', `Meta description is ${metaDesc.length} characters.`, 'Aim for 70-160 characters.');
  if (h1s.length === 0) add('seo', 'high', 'h1', 'No <h1> headline.', 'Add exactly one <h1> that states the offer.');
  if (h1s.length > 1) add('seo', 'medium', 'h1-count', `${h1s.length} <h1> tags found.`, 'Keep one <h1>; demote the rest to <h2>.');
  for (let i = 1; i < headings.length; i++) {
    if (headings[i] > headings[i - 1] + 1) {
      add('seo', 'low', 'heading-order', `Heading jumps from h${headings[i - 1]} to h${headings[i]}.`, 'Nest headings in order for screen readers and crawlers.');
      break;
    }
  }
  if (!has(/rel=["']canonical["']/i)) add('seo', 'low', 'canonical', 'No canonical link.', 'Add <link rel="canonical"> to avoid duplicate-URL dilution.');
  if (!has(/property=["']og:title["']/i)) add('seo', 'medium', 'open-graph', 'No og:title; shares will look bare.', 'Add og:title, og:description and og:image.');
  if (!has(/<html[^>]+lang=/i)) add('seo', 'low', 'lang', 'No lang attribute on <html>.', 'Add lang="en" (or your language).');
  if (!has(/name=["']viewport["']/i)) add('seo', 'high', 'viewport', 'No viewport meta; mobile rendering will suffer.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  if (imagesNoAlt.length) add('seo', 'medium', 'image-alt', `${imagesNoAlt.length} of ${images.length} images have no alt attribute.`, 'Describe each meaningful image in alt text.');
  if (keyword) {
    const kw = keyword;
    if (!title.toLowerCase().includes(kw)) add('seo', 'medium', 'keyword-title', `Keyword "${kw}" is not in the title.`, 'Put the keyword near the start of the title.');
    if (!h1s.join(' ').toLowerCase().includes(kw)) add('seo', 'medium', 'keyword-h1', `Keyword "${kw}" is not in the H1.`, 'Use the keyword naturally in the headline.');
    const first100 = words(text).slice(0, 100).join(' ');
    if (!first100.includes(kw)) add('seo', 'low', 'keyword-intro', `Keyword "${kw}" does not appear in the first 100 words.`, 'Mention it early, in plain language.');
    const density = read.words ? (lower.split(kw).length - 1) / read.words * 100 : 0;
    if (density > 3) add('seo', 'medium', 'keyword-density', `Keyword density is ${round(density, 1)}%.`, 'Above ~3% reads as stuffing; write for people.');
  }

  // Conversion
  if (!ctaTexts.length) add('cro', 'high', 'cta', 'No call to action starting with an action verb.', 'Add a primary button like "Start free" or "Get the guide".');
  if (new Set(ctaTexts.map(t => t.toLowerCase())).size > 3)
    add('cro', 'medium', 'cta-focus', `${new Set(ctaTexts.map(t => t.toLowerCase())).size} different CTAs compete.`, 'One primary action per page; repeat it, do not multiply it.');
  if (formFields > 5) add('cro', 'medium', 'form-length', `Form asks for ${formFields} fields.`, 'Every extra field costs conversions; ask only what you need now.');
  if (!PROOF_WORDS.some(w => lower.includes(w)))
    add('cro', 'medium', 'social-proof', 'No social proof signals (customers, reviews, ratings).', 'Add a number, a logo row or a short quote with a name.');
  if (!RISK_REVERSAL.some(w => lower.includes(w)))
    add('cro', 'low', 'risk-reversal', 'No risk reversal (trial, guarantee, cancel anytime).', 'State what happens if it is not for them.');
  if (!/[$€£]\s?\d|\bprice|\bpricing|\bper month|\/mo\b/i.test(text))
    add('cro', 'low', 'pricing-clarity', 'No price or pricing mention found.', 'If price matters to the decision, show it or link to it plainly.');
  if (!/faq|frequently asked|questions/i.test(text))
    add('cro', 'low', 'faq', 'No FAQ/objection handling found.', 'Answer the top 3 objections on the page.');

  // Copy
  if (read.words < 150) add('copy', 'medium', 'thin-content', `Only ${read.words} words of visible copy.`, 'Thin pages rarely rank or persuade; say what it is, who it is for, and proof.');
  if (read.flesch !== null && read.flesch < 50)
    add('copy', 'medium', 'readability', `Flesch reading ease ${read.flesch} (grade ${read.grade}).`, 'Shorter sentences and plainer words; aim for ease 60+.');
  const vague = ['welcome', 'solutions', 'synergy', 'leverage', 'world-class', 'cutting-edge', 'revolutionary', 'best-in-class'];
  const vagueHits = vague.filter(v => lower.includes(v));
  if (vagueHits.length) add('copy', 'low', 'vague-claims', `Vague claims found: ${vagueHits.join(', ')}.`, 'Replace adjectives with numbers and specifics.');

  const weight = { high: 12, medium: 6, low: 3 };
  const cats = { seo: 100, cro: 100, copy: 100 };
  for (const f of findings) cats[f.category] = clamp(cats[f.category] - weight[f.severity] * 2, 0, 100);
  const score = clamp(100 - findings.reduce((a, f) => a + weight[f.severity], 0), 0, 100);
  findings.sort((a, b) => weight[b.severity] - weight[a.severity]);
  return {
    score, grade: score >= 85 ? 'strong' : score >= 65 ? 'workable' : score >= 40 ? 'weak' : 'poor',
    categories: cats, title, metaDescription: metaDesc, h1: h1s,
    counts: { words: read.words, images: images.length, imagesNoAlt: imagesNoAlt.length, links: links.length, ctas: ctaTexts, formFields },
    readability: read, findings,
  };
}

const POWER_WORDS = ['free', 'new', 'proven', 'simple', 'fast', 'easy', 'save', 'grow', 'double', 'stop', 'without', 'finally', 'secret', 'complete', 'instant'];
const BENEFIT_WORDS = ['more', 'less', 'faster', 'better', 'save', 'earn', 'grow', 'win', 'cut', 'reduce', 'increase', 'boost'];

/** Score a headline 0-100 with reasons. */
function scoreHeadline(text) {
  const t = String(text || '').trim();
  const ws = words(t);
  const notes = [];
  let score = 40;
  if (ws.length >= 5 && ws.length <= 12) { score += 15; notes.push('Length is in the 5-12 word sweet spot.'); }
  else notes.push(ws.length < 5 ? 'Very short; it may not say enough.' : 'Long; trim to the sharpest claim.');
  if (/\d/.test(t)) { score += 12; notes.push('Contains a number, which reads as specific.'); }
  else notes.push('No number; a specific figure usually lifts clicks.');
  const power = POWER_WORDS.filter(w => ws.includes(w));
  if (power.length) { score += Math.min(12, power.length * 6); notes.push(`Power words: ${power.join(', ')}.`); }
  const benefit = BENEFIT_WORDS.filter(w => ws.includes(w));
  if (benefit.length) { score += 10; notes.push('States a benefit, not just a feature.'); }
  else notes.push('No clear benefit word (save, grow, faster...).');
  if (/\byou(r)?\b/i.test(t)) { score += 8; notes.push('Speaks to "you".'); }
  if (t.endsWith('?')) { score += 4; notes.push('Question form invites curiosity.'); }
  if (/welcome|solutions|synergy|world-class/i.test(t)) { score -= 15; notes.push('Contains vague filler.'); }
  if (t === t.toUpperCase() && t.length > 8) { score -= 10; notes.push('All caps reads as shouting.'); }
  return { text: t, score: clamp(Math.round(score), 0, 100), words: ws.length, notes };
}

/** Score an email subject line 0-100 with reasons. */
function scoreSubject(text) {
  const t = String(text || '').trim();
  const notes = [];
  let score = 50;
  if (t.length >= 20 && t.length <= 50) { score += 18; notes.push('Length fits mobile inboxes (20-50 chars).'); }
  else notes.push(t.length < 20 ? 'Short; fine, but check it still promises something.' : 'Over 50 chars; it will truncate on mobile.');
  if (/\d/.test(t)) { score += 8; notes.push('Number adds specificity.'); }
  if (/\byou(r)?\b/i.test(t)) { score += 8; notes.push('Personal ("you/your").'); }
  if (t.includes('?')) { score += 6; notes.push('Question can lift opens.'); }
  const spammy = ['free money', 'guaranteed', 'act now', 'limited time!!!', 'winner', 'cash', '$$$'];
  const hits = spammy.filter(s => t.toLowerCase().includes(s));
  if (hits.length) { score -= 20; notes.push(`Spam-filter bait: ${hits.join(', ')}.`); }
  if ((t.match(/!/g) || []).length > 1) { score -= 10; notes.push('Multiple exclamation marks hurt deliverability.'); }
  if (t === t.toUpperCase() && t.length > 6) { score -= 12; notes.push('All caps hurts deliverability.'); }
  return { text: t, score: clamp(Math.round(score), 0, 100), characters: t.length, notes };
}

const slugify = s => String(s || '').trim().toLowerCase()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Build a UTM-tagged URL with normalised values. */
function utmBuild(url, params = {}) {
  const u = new URL(url);
  const map = { source: 'utm_source', medium: 'utm_medium', campaign: 'utm_campaign', term: 'utm_term', content: 'utm_content' };
  if (!params.source || !params.medium || !params.campaign)
    throw new Error('utmBuild needs source, medium and campaign.');
  for (const [key, param] of Object.entries(map)) {
    if (!params[key]) continue;
    const value = slugify(params[key]);
    if (!value) throw new Error(`utmBuild: ${key} has no letters or digits to tag.`);
    u.searchParams.set(param, value);
  }
  return u.toString();
}

/** Audit UTM tags on a URL for consistency problems. */
function utmAudit(url) {
  const u = new URL(url);
  const tags = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'])
    if (u.searchParams.has(k)) tags[k] = u.searchParams.get(k);
  const problems = [];
  for (const req of ['utm_source', 'utm_medium', 'utm_campaign'])
    if (!tags[req]) problems.push(`Missing ${req}.`);
  for (const [k, v] of Object.entries(tags)) {
    if (v !== v.toLowerCase()) problems.push(`${k}="${v}" is not lowercase; analytics will split it.`);
    if (/\s/.test(v)) problems.push(`${k}="${v}" contains spaces; use hyphens.`);
    if (/[A-Z]/.test(v) || /_/.test(v.replace(/^utm_/, ''))) { /* covered above / underscores noted below */ }
    if (/_/.test(v)) problems.push(`${k}="${v}" uses underscores; pick one separator (hyphens) and stay consistent.`);
  }
  return { url, tags, problems, ok: problems.length === 0 };
}

// --- A/B testing maths (normal approximation, two proportions) ---
function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function normInv(p) {
  // Acklam's approximation.
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285984469534e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
  const plow = 0.02425, phigh = 1 - plow;
  let q, r;
  if (p < plow) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > phigh) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  q = p - 0.5; r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** Visitors per variant needed to detect a relative lift. */
function abSampleSize({ baseline, lift, alpha = 0.05, power = 0.8 } = {}) {
  if (!(baseline > 0 && baseline < 1)) throw new Error('baseline must be a rate between 0 and 1 (e.g. 0.04).');
  if (!(lift > 0)) throw new Error('lift must be a positive relative lift (e.g. 0.2 for +20%).');
  const p1 = baseline, p2 = baseline * (1 + lift);
  if (p2 >= 1) throw new Error('baseline x (1+lift) must stay below 1.');
  const za = normInv(1 - alpha / 2), zb = normInv(power);
  const pbar = (p1 + p2) / 2;
  const n = ((za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2) / ((p2 - p1) ** 2);
  return { baseline, lift, alpha, power, perVariant: Math.ceil(n), total: Math.ceil(n) * 2 };
}

/** Read an A/B result: rates, lift, z, p-value, verdict. */
function abResult({ aVisitors, aConversions, bVisitors, bConversions } = {}) {
  for (const [k, v] of Object.entries({ aVisitors, aConversions, bVisitors, bConversions }))
    if (!Number.isInteger(v) || v < 0) throw new Error(`${k} must be a non-negative whole number.`);
  if (!aVisitors || !bVisitors) throw new Error('Both variants need visitors.');
  if (aConversions > aVisitors) throw new Error('aConversions cannot exceed aVisitors.');
  if (bConversions > bVisitors) throw new Error('bConversions cannot exceed bVisitors.');
  const pa = aConversions / aVisitors, pb = bConversions / bVisitors;
  const pooled = (aConversions + bConversions) / (aVisitors + bVisitors);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / aVisitors + 1 / bVisitors));
  const z = se ? (pb - pa) / se : 0;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const lift = pa ? (pb - pa) / pa : null;
  const significant = pValue < 0.05;
  return {
    a: { visitors: aVisitors, conversions: aConversions, rate: round(pa, 4) },
    b: { visitors: bVisitors, conversions: bConversions, rate: round(pb, 4) },
    lift: lift === null ? null : round(lift, 4),
    z: round(z, 3), pValue: round(pValue, 4), significant,
    verdict: !significant ? 'Not significant yet — keep running or accept no proven difference.'
      : pb > pa ? 'B wins with statistical significance.' : 'A wins; B is significantly worse.',
  };
}

/** Funnel economics from spend and revenue inputs. */
function funnel({ spend, clicks, leads, customers, revenue, months = 12, grossMargin = 1 } = {}) {
  if (!(spend > 0)) throw new Error('spend must be positive.');
  for (const [k, v] of Object.entries({ clicks, leads, customers, revenue }))
    if (v !== undefined && !(v >= 0)) throw new Error(`${k} must be non-negative.`);
  if (!(months > 0)) throw new Error('months must be positive.');
  if (!(grossMargin >= 0 && grossMargin <= 1)) throw new Error('grossMargin must be between 0 and 1.');
  const out = { spend };
  if (clicks) out.cpc = round(spend / clicks);
  if (leads) { out.costPerLead = round(spend / leads); if (clicks) out.clickToLeadRate = round(leads / clicks, 4); }
  if (customers) {
    out.cac = round(spend / customers);
    if (leads) out.leadToCustomerRate = round(customers / leads, 4);
  }
  if (revenue) {
    out.roas = round(revenue / spend);
    if (customers) {
      out.revenuePerCustomer = round(revenue / customers);
      out.ltv = round(revenue / customers * grossMargin);
      out.ltvToCac = out.cac ? round(out.ltv / out.cac) : null;
      out.paybackMonths = out.cac && revenue
        ? round(out.cac / (revenue / customers * grossMargin / months), 1) : null;
    }
  }
  out.health = out.ltvToCac === null || out.ltvToCac === undefined ? 'Add customers and revenue for LTV:CAC.'
    : out.ltvToCac >= 3 ? 'Healthy: LTV is at least 3x CAC.'
    : out.ltvToCac >= 1 ? 'Thin: LTV covers CAC but leaves little room.'
    : 'Losing money: CAC exceeds LTV.';
  return out;
}

/** Classify keyword search intent. */
function keywordIntent(keyword) {
  const k = String(keyword || '').toLowerCase();
  if (/\b(buy|price|pricing|discount|coupon|deal|order|cheap|for sale)\b/.test(k)) return 'transactional';
  if (/\b(best|top|review|vs|alternative|compare|comparison)\b/.test(k)) return 'commercial';
  if (/\b(login|sign in|official|website|download)\b/.test(k)) return 'navigational';
  if (/\b(how|what|why|guide|tutorial|examples|meaning|tips)\b/.test(k)) return 'informational';
  return 'informational';
}

/** A deterministic 4-week campaign plan as Markdown. */
function campaignPlan({ product = 'your product', audience = 'your audience', goal = 'signups', budget = 0, channel = 'content' } = {}) {
  const channels = {
    content: ['SEO article answering the top buyer question', 'Comparison page vs the main alternative', 'Free tool or template as a lead magnet', 'Repurpose the best post into a short video script'],
    ads: ['Search ads on transactional keywords only', 'Retargeting to pricing-page visitors', 'One creative test: benefit headline vs proof headline', 'Kill any ad set below break-even ROAS after 2x CAC spend'],
    social: ['Daily build-in-public post with one concrete number', 'Answer 5 questions in your niche community', 'Customer story thread with before/after', 'Lead magnet post pinned to profile'],
    email: ['Welcome sequence: value, story, offer', 'Weekly useful email, one CTA', 'Re-engagement email to inactive subscribers', 'Launch email with a real deadline'],
  };
  const steps = channels[channel] || channels.content;
  const weeks = steps.map((s, i) => `| Week ${i + 1} | ${s} | ${i === 0 ? 'Baseline metric recorded' : 'Compare against week 1'} |`).join('\n');
  return `# Campaign plan: ${product}

- Audience: ${audience}
- Goal: ${goal}
- Channel focus: ${channel}
- Budget: ${budget ? `$${budget}` : 'organic only'}
- Primary metric: cost per ${goal.replace(/s$/, '')} (track with UTM tags on every link)

## Four weeks

| When | Move | Check |
| --- | --- | --- |
${weeks}

## Rules

- One primary CTA everywhere; repeat it, do not multiply it.
- Tag every link (utm_source/medium/campaign, lowercase, hyphens).
- Decide the kill number before spending: maximum acceptable CAC.
- Ship the landing page audit first; fix high-severity findings before buying traffic.
`;
}

module.exports = {
  auditPage, scoreHeadline, scoreSubject, utmBuild, utmAudit,
  abSampleSize, abResult, funnel, keywordIntent, campaignPlan,
  readability, stripTags, slugify,
};
