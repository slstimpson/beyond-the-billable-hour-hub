/*
 * The "In plain words" sentences must say what the figures say.
 * Run: npm test
 *
 * Each test feeds a calculator result to its sentence builder and checks that
 * the right outcome is described, using the paper's own examples where it has one.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  costPerHour, costPerHourSensitivity, feeArchitecture, cashFlow, cashFlowSensitivity,
  aiEconomics, matterReview, stagePrice, bonusComparison, PAPER_PRESETS
} from '../assets/calc.js';
import {
  plainBox, plainCost, plainFees, plainCash, plainAi, plainMatters, plainStage, plainBonus
} from '../assets/plain.js';

const text = (p) => [p.verdict, ...p.paragraphs].join(' ').replace(/<[^>]+>/g, '');
const has = (p, ...bits) => bits.forEach((b) => assert.ok(text(p).includes(b), `missing "${b}" in: ${text(p)}`));
const lacks = (p, ...bits) => bits.forEach((b) => assert.ok(!text(p).includes(b), `unexpected "${b}" in: ${text(p)}`));

const AI = { ...PAPER_PRESETS.ai, taskName: 'Recurring drafting tasks' };
const ai = (v) => plainAi(v, aiEconomics(v));

test('house style: no dash, no "just" and no comma before "and" in any sentence', () => {
  const all = [
    plainCost(costPerHour(PAPER_PRESETS.costPerHour), costPerHourSensitivity(PAPER_PRESETS.costPerHour), PAPER_PRESETS.costPerHour),
    plainFees(feeArchitecture(PAPER_PRESETS.fees)),
    plainCash(cashFlow(PAPER_PRESETS.cashFlow), cashFlowSensitivity(PAPER_PRESETS.cashFlow), PAPER_PRESETS.cashFlow),
    ai(AI), ai({ ...AI, draftMinutes: 150 }), ai({ ...AI, tasks: 1, subscription: 300000 }),
    plainMatters(matterReview({ costPerHour: 22727.27, matters: [{ fee: 500000, hours: 10 }, { fee: 200000, hours: 20 }] }), 22727.27),
    plainStage(stagePrice({ costPerHour: 22727.27, tasks: [{ hours: 14 }], allowanceHours: 1, price: 400000 })),
    plainBonus(bonusComparison({ fee: 500000, costPerHour: 22727.27, creditPerHour: 2000, contributionShare: 10, attorneys: [{ hours: 10 }, { hours: 20 }] }))
  ];
  all.forEach((p) => {
    const t = text(p);
    assert.ok(!/[—–]/.test(t), `dash in: ${t}`);
    assert.ok(!/\bjust\b/i.test(t), `"just" in: ${t}`);
    assert.ok(!/, and\b/.test(t), `comma before "and" in: ${t}`);
    assert.ok(!/NaN|undefined|null|Infinity/.test(t), `bad value in: ${t}`);
  });
});

test('cost per hour: the paper figures are stated in words', () => {
  const v = PAPER_PRESETS.costPerHour;
  const p = plainCost(costPerHour(v), costPerHourSensitivity(v), v);
  has(p, '$2,500,000 a month to run', '110 hours', '$22,727', '$29,063');
});

test('cost per hour: no allowance for the owner is called out', () => {
  const v = { other: 1000000, ownerLabour: 0, billableHours: 100 };
  has(plainCost(costPerHour(v), costPerHourSensitivity(v), v), 'nothing for your own labour');
});

test('fees: the paper example covers a 50% overrun and names who carries the risk', () => {
  const p = plainFees(feeArchitecture(PAPER_PRESETS.fees));
  has(p, 'covers its cost even if the work overruns by 50%', 'The client carries that risk', '$909,091', 'pays for about 66 hours');
});

test('fees: a fixed fee below cost is said to be below cost', () => {
  const p = plainFees(feeArchitecture({ ...PAPER_PRESETS.fees, fixedFee: 800000 }));
  has(p, 'does not cover the cost of the work', 'a shortfall of', 'below cost from the start');
});

test('cash flow: the paper example stays in credit but runs thin in month 6', () => {
  const v = PAPER_PRESETS.cashFlow;
  const p = plainCash(cashFlow(v), cashFlowSensitivity(v), v);
  has(p, 'in month 6 it holds less than one month of outgoings', '$322,000', 'From month 4', 'does not arrive until month 7');
});

test('cash flow: a shortfall is named with its month and its size', () => {
  const v = { ...PAPER_PRESETS.cashFlow, collectionDelay: 3 };
  const r = cashFlow(v);
  const p = plainCash(r, cashFlowSensitivity(v), v);
  assert.ok(r.shortfallMonths.length > 0);
  has(p, `runs dry in month ${r.shortfallMonths[0]}`, 'savings, a loan or an overdraft');
});

test('AI: the paper example pays on a fixed fee and costs money by the hour', () => {
  const p = ai(AI);
  has(p, 'pays for itself if you charge a fixed fee and costs you money if you charge by the hour',
    'Recurring drafting tasks', '20 times a month', '1 hour 10 minutes', '36.7 hours',
    'about 1.3 hours of the 36.7 freed hours', 'better off by $466,783', 'worse off by $1,038,567', 'worse off by $536,783');
});

test('AI: a tool that saves no time is said to save no time', () => {
  const p = ai({ ...AI, draftMinutes: 150, reviewMinutes: 60 });
  has(p, 'saves no time');
  lacks(p, 'fixed fee');
});

test('AI: a tool that cannot cover its cost is said so', () => {
  has(ai({ ...AI, tasks: 1, baselineHours: 1.5, subscription: 300000 }), 'cannot pay for itself', 'less than the tool costs');
});

test('AI: a demanding break-even prompts the question whether the work is there', () => {
  has(ai({ ...AI, tasks: 2, subscription: 60000, redeployment: 0.2 }), 'more than half of them', 'whichever way you charge');
});

test('AI: text typed by the user is escaped', () => {
  const p = ai({ ...AI, taskName: '<img src=x>' });
  assert.ok(p.paragraphs[0].includes('&lt;img'));
  assert.ok(!plainBox(p).includes('<img'));
});

test('matters: the paper pair covers its cost and the two are ranked', () => {
  const m = [{ label: 'Done in 10 hours', fee: 500000, hours: 10 }, { label: 'Done in 20 hours', fee: 500000, hours: 20 }];
  const p = plainMatters(matterReview({ costPerHour: 22727.27, matters: m }), 22727.27);
  has(p, 'Every one of these matters covered its cost', 'left $272,727', 'left $45,455', 'pays for about 22 hours');
});

test('matters: losses are counted and named', () => {
  const m = [{ label: 'Lease', fee: 200000, hours: 12 }, { fee: 600000, hours: 10 }];
  has(plainMatters(matterReview({ costPerHour: 22727.27, matters: m }), 22727.27), '1 of the 2 was done at a loss', 'Lease');
});

test('stage: the paper stage covers its budget and fails at a 25% overrun', () => {
  const p = plainStage(stagePrice({ costPerHour: 22727.27, tasks: [{ hours: 14 }], allowanceHours: 1, price: 400000 }));
  has(p, 'stops covering it at an overrun of 25%', '$340,909', '17.6 hours', '2.6 hours of room');
});

test('stage: with no price the cost is the floor', () => {
  has(plainStage(stagePrice({ costPerHour: 22727.27, tasks: [{ hours: 14 }] })), 'Any price below $318,182');
});

test('bonus: the paper pair shows the schemes rewarding opposite behaviour', () => {
  const p = plainBonus(bonusComparison({ fee: 500000, costPerHour: 22727.27, creditPerHour: 2000, contributionShare: 10, attorneys: [{ hours: 10 }, { hours: 20 }] }));
  has(p, 'reward opposite behaviour', 'pays Attorney B $40,000', 'pays Attorney A $27,273', 'rewards taking longer');
});

test('nothing to say returns nothing, and the box is then empty', () => {
  assert.equal(plainMatters(matterReview({ costPerHour: 1, matters: [] }), 1), null);
  assert.equal(plainStage(stagePrice({ costPerHour: 0, tasks: [] })), null);
  assert.equal(plainBox(null), '');
});
