# MK-3

Deterministic marketing checks and maths that run entirely on your machine:
landing-page CRO/SEO audit, headline and email-subject scoring, UTM building
and auditing, A/B test sizing and result reading, funnel economics, keyword
intent, and a four-week campaign plan generator. No account, no API key, no
model, zero dependencies — every score explains itself, so you (or your agent)
can argue with it.

Inspired by [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills),
the marketing-skills collection for AI agents. MK-3 takes the same territory —
CRO, copywriting, SEO, analytics, growth — and turns the checkable parts into
plain code with tests.

## Quick start

Requires Node.js 18 or newer. There is nothing to install.

```bash
git clone https://github.com/tunnabri-ops/MK-3.git
cd MK-3
npm test
node bin/mk3.js audit examples/weak.html
node bin/mk3.js audit examples/strong.html --keyword "invoice software"
node bin/mk3.js serve          # studio at http://127.0.0.1:4319
```

## What it does

### Landing-page audit

`mk3 audit page.html [--keyword "..."] [--json]` scores a page 0–100 across
SEO, conversion and copy, with findings ranked by severity and a concrete fix
for each:

- **SEO** — title and meta-description length, exactly one H1, heading order,
  canonical, Open Graph, `lang`, viewport, image alt text, and (with
  `--keyword`) keyword presence in title/H1/intro plus density.
- **CRO** — an action-verb call to action, competing CTAs, form length,
  social-proof signals, risk reversal, pricing clarity, FAQ/objection handling.
- **Copy** — thin content, Flesch reading ease, vague claims
  ("world-class solutions", "synergy", ...).

The bundled examples show the range: `examples/strong.html` scores in the
90s, `examples/weak.html` under 40.

### Headline and subject scoring

```bash
node bin/mk3.js headline "Save 5 hours a week on your invoices"
node bin/mk3.js subject "Your March invoice is ready"
```

Length, numbers, power/benefit words, "you" language and question form score
points; vague filler, all-caps and spam-filter bait lose them. Each point comes
with a reason.

### UTM tags

```bash
node bin/mk3.js utm https://example.com/pricing --source Newsletter --medium Email --campaign "Spring Launch"
node bin/mk3.js utm-audit "https://example.com/?utm_source=Newsletter&utm_medium=email&utm_campaign=spring_launch"
```

The builder normalises values to lowercase hyphens. The auditor flags missing
tags, mixed case and inconsistent separators — the three ways analytics quietly
splits one campaign into five.

### A/B tests

```bash
node bin/mk3.js ab-size --baseline 0.04 --lift 0.2
node bin/mk3.js ab-result --a-visitors 5000 --a-conversions 200 --b-visitors 5000 --b-conversions 280
```

Sample size uses the standard two-proportion normal approximation at 95%
confidence and 80% power. Result reading returns rates, relative lift, z-score,
p-value and a plain verdict — including "not significant yet" when that is the
honest answer.

### Funnel economics

```bash
node bin/mk3.js funnel --spend 500 --clicks 800 --leads 120 --customers 20 --revenue 3000
```

CPC, cost per lead, conversion rates between stages, CAC, ROAS, revenue per
customer, LTV, LTV:CAC and payback months, with a health read.

### Keyword intent and campaign plans

```bash
node bin/mk3.js intent "best invoice software"        # commercial
node bin/mk3.js plan --product InvoiceKit --audience freelancers --goal signups --channel content
```

Intent is classified as transactional, commercial, navigational or
informational. The planner emits a deterministic four-week Markdown plan for
content, ads, social or email, with the kill-number rule stated up front.

## Web studio

`npm start` (or `mk3 serve`) opens a local studio on `127.0.0.1:4319` with the
page audit, headline/subject scorer and A/B sizing. It binds to loopback only
and sends nothing anywhere.

## MCP server

`npm run mcp` starts a stdio MCP server with eight tools:
`mk3_audit_page`, `mk3_score_headline`, `mk3_score_subject`, `mk3_utm_build`,
`mk3_ab_sample_size`, `mk3_ab_result`, `mk3_funnel`, `mk3_campaign_plan`.
Point any MCP-capable agent at `node src/mcp.js`.

## Honest limits

- The audit reads static HTML. Content rendered only by JavaScript, layout,
  colour contrast and actual page speed are out of scope.
- Scores are heuristics, not measurements. A 95 page can still fail and a 60
  page can still sell; use findings as a checklist, then test with real traffic.
- A/B maths assumes independent visitors and a fixed horizon; peeking daily
  and stopping early inflates false positives, and no tool can fix that for you.
- Funnel LTV is revenue per customer times gross margin over the period you
  pass in — it is only as honest as the numbers you feed it.

## Development

```bash
npm test        # node:test suite, no dependencies
```

## License

MIT
