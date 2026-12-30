#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const core = require('../src/core');

const [cmd, ...rest] = process.argv.slice(2);
const flag = name => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const json = v => console.log(JSON.stringify(v, null, 2));

function usage() {
  console.log(`MK-3 — marketing checks and maths, offline

Usage:
  mk3 audit <page.html> [--keyword "invoice software"] [--json]
  mk3 headline "Save 5 hours a week on invoices"
  mk3 subject "Your invoice is ready"
  mk3 utm <url> --source newsletter --medium email --campaign spring-launch
  mk3 utm-audit <url>
  mk3 ab-size --baseline 0.04 --lift 0.2
  mk3 ab-result --a-visitors 1000 --a-conversions 40 --b-visitors 1000 --b-conversions 55
  mk3 funnel --spend 500 --clicks 800 --leads 120 --customers 20 --revenue 3000
  mk3 intent "best invoice software"
  mk3 plan --product "InvoiceKit" --audience "freelancers" --goal signups --channel content
  mk3 serve [--port 4319]`);
}

try {
  switch (cmd) {
    case 'audit': {
      const file = rest.find(a => !a.startsWith('--') && a !== flag('keyword'));
      if (!file) throw new Error('audit needs an HTML file.');
      const result = core.auditPage(fs.readFileSync(file, 'utf8'), { keyword: flag('keyword') });
      if (rest.includes('--json')) json(result);
      else {
        console.log(`Score ${result.score}/100 (${result.grade})  SEO ${result.categories.seo} · CRO ${result.categories.cro} · Copy ${result.categories.copy}`);
        console.log(`Title: ${result.title || '(none)'} | Words: ${result.counts.words} | CTAs: ${result.counts.ctas.join(', ') || '(none)'}`);
        for (const f of result.findings)
          console.log(`[${f.severity}] ${f.category}/${f.check}: ${f.detail} Fix: ${f.fix}`);
        if (!result.findings.length) console.log('No findings.');
      }
      break;
    }
    case 'headline': json(core.scoreHeadline(rest.join(' '))); break;
    case 'subject': json(core.scoreSubject(rest.join(' '))); break;
    case 'utm':
      console.log(core.utmBuild(rest[0], {
        source: flag('source'), medium: flag('medium'), campaign: flag('campaign'),
        term: flag('term'), content: flag('content'),
      }));
      break;
    case 'utm-audit': json(core.utmAudit(rest[0])); break;
    case 'ab-size':
      json(core.abSampleSize({ baseline: Number(flag('baseline')), lift: Number(flag('lift')) }));
      break;
    case 'ab-result':
      json(core.abResult({
        aVisitors: Number(flag('a-visitors')), aConversions: Number(flag('a-conversions')),
        bVisitors: Number(flag('b-visitors')), bConversions: Number(flag('b-conversions')),
      }));
      break;
    case 'funnel':
      json(core.funnel({
        spend: Number(flag('spend')), clicks: Number(flag('clicks')) || undefined,
        leads: Number(flag('leads')) || undefined, customers: Number(flag('customers')) || undefined,
        revenue: Number(flag('revenue')) || undefined,
      }));
      break;
    case 'intent': console.log(core.keywordIntent(rest.join(' '))); break;
    case 'plan':
      console.log(core.campaignPlan({
        product: flag('product'), audience: flag('audience'), goal: flag('goal'),
        budget: Number(flag('budget')) || 0, channel: flag('channel'),
      }));
      break;
    case 'serve': {
      process.env.PORT = flag('port') || process.env.PORT || '4319';
      require('../src/server').listen(Number(process.env.PORT), '127.0.0.1',
        () => console.log(`MK-3 studio at http://127.0.0.1:${process.env.PORT}`));
      break;
    }
    default: usage(); if (cmd) process.exitCode = 1;
  }
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
