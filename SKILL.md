---
name: mk-3
description: Run deterministic marketing checks locally — landing-page CRO/SEO audit, headline and email-subject scoring, UTM building/auditing, A/B test sizing and results, funnel economics (CAC, ROAS, LTV:CAC), keyword intent and campaign plans. Use when asked to audit a landing page, judge a headline or subject line, tag links, size or read an A/B test, or sanity-check marketing numbers.
---

# MK-3

Zero-dependency Node.js toolkit. Everything runs locally; no network, no keys.

## Commands

```bash
node bin/mk3.js audit page.html --keyword "invoice software"   # 0-100, ranked findings
node bin/mk3.js headline "Save 5 hours a week on your invoices"
node bin/mk3.js subject "Your March invoice is ready"
node bin/mk3.js utm <url> --source newsletter --medium email --campaign spring-launch
node bin/mk3.js utm-audit <url>
node bin/mk3.js ab-size --baseline 0.04 --lift 0.2
node bin/mk3.js ab-result --a-visitors 5000 --a-conversions 200 --b-visitors 5000 --b-conversions 280
node bin/mk3.js funnel --spend 500 --clicks 800 --leads 120 --customers 20 --revenue 3000
node bin/mk3.js intent "best invoice software"
node bin/mk3.js plan --product InvoiceKit --audience freelancers --goal signups --channel content
```

Add `--json` to `audit` for machine-readable output. An MCP stdio server with
the same capabilities is at `src/mcp.js` (`npm run mcp`).

## Rules

- Report the score with its findings; never present a heuristic score as a
  measured conversion rate.
- When an A/B result is not significant, say so plainly instead of calling a
  winner.
- Fix high-severity audit findings before recommending paid traffic.
