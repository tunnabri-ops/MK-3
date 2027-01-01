'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../src/core');

const strong = fs.readFileSync(path.join(__dirname, '..', 'examples', 'strong.html'), 'utf8');
const weak = fs.readFileSync(path.join(__dirname, '..', 'examples', 'weak.html'), 'utf8');

test('strong page scores high with few findings', () => {
  const r = core.auditPage(strong, { keyword: 'invoice software' });
  assert.ok(r.score >= 85, `score ${r.score}: ${JSON.stringify(r.findings)}`);
  assert.strictEqual(r.grade, 'strong');
});

test('weak page scores low and names the problems', () => {
  const r = core.auditPage(weak);
  assert.ok(r.score < 40, `score ${r.score}`);
  const checks = r.findings.map(f => f.check);
  for (const c of ['meta-description', 'viewport', 'cta', 'form-length', 'image-alt', 'vague-claims'])
    assert.ok(checks.includes(c), `missing ${c}`);
});

test('audit extracts title, h1 and CTA', () => {
  const r = core.auditPage(strong);
  assert.match(r.title, /Invoice software/);
  assert.strictEqual(r.h1.length, 1);
  assert.ok(r.counts.ctas.includes('Start free'));
});

test('keyword checks fire when keyword is absent', () => {
  const r = core.auditPage(strong, { keyword: 'accounting app' });
  assert.ok(r.findings.some(f => f.check === 'keyword-title'));
});

test('headline scoring rewards number, benefit and you', () => {
  const good = core.scoreHeadline('Save 5 hours a week on your invoices');
  const bad = core.scoreHeadline('Welcome to our solutions');
  assert.ok(good.score > bad.score + 30, `${good.score} vs ${bad.score}`);
});

test('subject scoring penalises spam bait and caps', () => {
  assert.ok(core.scoreSubject('Your March invoice is ready').score >
    core.scoreSubject('FREE MONEY!!! ACT NOW WINNER').score);
});

test('utmBuild normalises values', () => {
  const url = core.utmBuild('https://example.com/pricing', {
    source: 'Newsletter', medium: 'Email', campaign: 'Spring Launch 2026',
  });
  assert.match(url, /utm_source=newsletter/);
  assert.match(url, /utm_campaign=spring-launch-2026/);
});

test('utmBuild requires source, medium, campaign', () => {
  assert.throws(() => core.utmBuild('https://example.com', { source: 'x' }), /needs source/);
});

test('utmAudit catches case and separator problems', () => {
  const r = core.utmAudit('https://example.com/?utm_source=Newsletter&utm_medium=email&utm_campaign=spring_launch');
  assert.strictEqual(r.ok, false);
  assert.ok(r.problems.length >= 2);
});

test('utmAudit passes a clean URL', () => {
  const r = core.utmAudit('https://example.com/?utm_source=newsletter&utm_medium=email&utm_campaign=spring-launch');
  assert.strictEqual(r.ok, true);
});

test('abSampleSize matches known ballpark', () => {
  // 4% baseline, +20% relative lift, 95%/80% -> roughly 10k per variant.
  const r = core.abSampleSize({ baseline: 0.04, lift: 0.2 });
  assert.ok(r.perVariant > 8000 && r.perVariant < 13000, `perVariant ${r.perVariant}`);
  assert.strictEqual(r.total, r.perVariant * 2);
});

test('abSampleSize rejects bad input', () => {
  assert.throws(() => core.abSampleSize({ baseline: 2, lift: 0.2 }), /baseline/);
  assert.throws(() => core.abSampleSize({ baseline: 0.04, lift: 0 }), /lift/);
});

test('abResult finds a clear winner', () => {
  const r = core.abResult({ aVisitors: 5000, aConversions: 200, bVisitors: 5000, bConversions: 280 });
  assert.strictEqual(r.significant, true);
  assert.match(r.verdict, /B wins/);
  assert.ok(Math.abs(r.lift - 0.4) < 0.01);
});

test('abResult stays honest on noise', () => {
  const r = core.abResult({ aVisitors: 200, aConversions: 10, bVisitors: 200, bConversions: 12 });
  assert.strictEqual(r.significant, false);
});

test('funnel computes CAC, ROAS and LTV:CAC', () => {
  const r = core.funnel({ spend: 500, clicks: 800, leads: 120, customers: 20, revenue: 3000 });
  assert.strictEqual(r.cac, 25);
  assert.strictEqual(r.roas, 6);
  assert.strictEqual(r.ltvToCac, 6);
  assert.match(r.health, /Healthy/);
});

test('funnel flags losing economics', () => {
  const r = core.funnel({ spend: 1000, customers: 10, revenue: 500 });
  assert.match(r.health, /Losing/);
});

test('keywordIntent classifies the four intents', () => {
  assert.strictEqual(core.keywordIntent('buy invoice software'), 'transactional');
  assert.strictEqual(core.keywordIntent('best invoice software'), 'commercial');
  assert.strictEqual(core.keywordIntent('invoicekit login'), 'navigational');
  assert.strictEqual(core.keywordIntent('how to write an invoice'), 'informational');
});

test('campaignPlan produces a 4-week markdown plan', () => {
  const md = core.campaignPlan({ product: 'InvoiceKit', audience: 'freelancers', goal: 'signups', channel: 'content' });
  assert.match(md, /# Campaign plan: InvoiceKit/);
  assert.match(md, /Week 4/);
  assert.match(md, /UTM/);
});

test('readability scores plain text as easy', () => {
  const r = core.readability('The cat sat on the mat. It was warm. The sun was out.');
  assert.ok(r.flesch > 80, `flesch ${r.flesch}`);
});

test('slugify normalises campaign names', () => {
  assert.strictEqual(core.slugify('Spring Launch 2026!'), 'spring-launch-2026');
});

test('audit does not flag decorative images with empty alt', () => {
  const html = '<html lang="en"><body><h1>Hi</h1>' +
    '<img src="divider.png" alt=""><img src="team.png"></body></html>';
  const r = core.auditPage(html);
  assert.strictEqual(r.counts.imagesNoAlt, 1);
  const finding = r.findings.find(f => f.check === 'image-alt');
  assert.match(finding.detail, /1 of 2 images/);
});

test('abResult rejects conversions above visitors', () => {
  assert.throws(
    () => core.abResult({ aVisitors: 10, aConversions: 11, bVisitors: 10, bConversions: 5 }),
    /cannot exceed/);
  assert.throws(
    () => core.abResult({ aVisitors: 10.5, aConversions: 1, bVisitors: 10, bConversions: 5 }),
    /whole number/);
});

test('funnel rejects negative counts and impossible margins', () => {
  assert.throws(() => core.funnel({ spend: 100, clicks: -3 }), /non-negative/);
  assert.throws(() => core.funnel({ spend: 100, grossMargin: 1.4 }), /between 0 and 1/);
  assert.throws(() => core.funnel({ spend: 100, months: 0 }), /months/);
});

test('slugify folds accented letters instead of dropping them', () => {
  assert.strictEqual(core.slugify('Café Launch — Spring!'), 'cafe-launch-spring');
  assert.strictEqual(core.slugify('--Hello__World--'), 'hello-world');
});

test('utmBuild rejects values that slugify to nothing', () => {
  assert.throws(
    () => core.utmBuild('https://example.com/', { source: 'newsletter', medium: 'email', campaign: '!!!' }),
    /no letters or digits/);
});
