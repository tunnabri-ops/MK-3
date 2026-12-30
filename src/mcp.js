'use strict';
// Minimal MCP stdio server (newline-delimited JSON-RPC).
const readline = require('node:readline');
const core = require('./core');

const tools = [
  { name: 'mk3_audit_page', description: 'Audit landing-page HTML for SEO, conversion and copy basics; returns 0-100 score and ranked findings', inputSchema: { type: 'object', properties: { html: { type: 'string' }, keyword: { type: 'string' } }, required: ['html'] } },
  { name: 'mk3_score_headline', description: 'Score a marketing headline 0-100 with reasons', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'mk3_score_subject', description: 'Score an email subject line 0-100 with reasons', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'mk3_utm_build', description: 'Build a normalised UTM-tagged URL', inputSchema: { type: 'object', properties: { url: { type: 'string' }, source: { type: 'string' }, medium: { type: 'string' }, campaign: { type: 'string' } }, required: ['url', 'source', 'medium', 'campaign'] } },
  { name: 'mk3_ab_sample_size', description: 'Visitors per variant needed to detect a relative lift at 95% confidence, 80% power', inputSchema: { type: 'object', properties: { baseline: { type: 'number' }, lift: { type: 'number' } }, required: ['baseline', 'lift'] } },
  { name: 'mk3_ab_result', description: 'Read an A/B test result: rates, lift, p-value and verdict', inputSchema: { type: 'object', properties: { aVisitors: { type: 'number' }, aConversions: { type: 'number' }, bVisitors: { type: 'number' }, bConversions: { type: 'number' } }, required: ['aVisitors', 'aConversions', 'bVisitors', 'bConversions'] } },
  { name: 'mk3_funnel', description: 'Funnel economics: CPC, cost per lead, CAC, ROAS, LTV:CAC and payback', inputSchema: { type: 'object', properties: { spend: { type: 'number' }, clicks: { type: 'number' }, leads: { type: 'number' }, customers: { type: 'number' }, revenue: { type: 'number' } }, required: ['spend'] } },
  { name: 'mk3_campaign_plan', description: 'Generate a deterministic 4-week campaign plan in Markdown', inputSchema: { type: 'object', properties: { product: { type: 'string' }, audience: { type: 'string' }, goal: { type: 'string' }, budget: { type: 'number' }, channel: { type: 'string', enum: ['content', 'ads', 'social', 'email'] } } } },
];

function call(name, a = {}) {
  switch (name) {
    case 'mk3_audit_page': return core.auditPage(a.html, { keyword: a.keyword });
    case 'mk3_score_headline': return core.scoreHeadline(a.text);
    case 'mk3_score_subject': return core.scoreSubject(a.text);
    case 'mk3_utm_build': return { url: core.utmBuild(a.url, a) };
    case 'mk3_ab_sample_size': return core.abSampleSize(a);
    case 'mk3_ab_result': return core.abResult(a);
    case 'mk3_funnel': return core.funnel(a);
    case 'mk3_campaign_plan': return { markdown: core.campaignPlan(a) };
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', line => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const reply = result => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
  try {
    if (msg.method === 'initialize') reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'mk-3', version: '1.0.0' } });
    else if (msg.method === 'tools/list') reply({ tools });
    else if (msg.method === 'tools/call') reply({ content: [{ type: 'text', text: JSON.stringify(call(msg.params.name, msg.params.arguments), null, 2) }] });
    else if (msg.id != null) reply({});
  } catch (e) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: String(e.message || e) } }) + '\n');
  }
});
