import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCostComparison,
  getEffectiveCapacity,
  getRequiredInstances,
} from './costService.js';

function makeWorkload(overrides = {}) {
  return {
    appName: 'CostTest App',
    users: 100,
    appType: 'custom',
    requiresOsControl: false,
    dataMustStayOnCampus: false,
    sharedAcrossInstitutions: false,
    nonSensitivePublicCloud: true,
    storageGb: 100,
    monthlyTransferGb: 50,
    hourlyRps: Array.from({ length: 24 }, () => 100),
    ...overrides,
  };
}

test('getEffectiveCapacity and getRequiredInstances enforce 70% utilization and min 1 instance', () => {
  assert.equal(getEffectiveCapacity(100), 70);
  assert.equal(getEffectiveCapacity(150), 105);
  assert.equal(getRequiredInstances(0, 100), 1);
  assert.equal(getRequiredInstances(70, 100), 1);
  assert.equal(getRequiredInstances(71, 100), 2);
  assert.equal(getRequiredInstances(240, 150), 3);
});

test('Zero traffic enforces minimum 1 instance/hour across IaaS, PaaS, and On-Premise', () => {
  const result = calculateCostComparison(
    makeWorkload({
      users: 10,
      storageGb: 0,
      monthlyTransferGb: 0,
      hourlyRps: Array.from({ length: 24 }, () => 0),
    })
  );

  assert.equal(result.peakRps, 0);
  assert.equal(result.models.length, 5);

  const byId = Object.fromEntries(result.models.map((m) => [m.id, m]));
  // Small VM is cheapest at 0 RPS (1 instance * 720h * ₹4 = ₹2,880)
  assert.equal(byId['on-demand-iaas'].selectedTier, 'Small');
  assert.equal(byId['on-demand-iaas'].computeCostInr, 2880);
  assert.equal(byId['on-demand-iaas'].totalCostInr, 2880);

  // Reserved Small: 1 * 720 * 4 * 0.6 = ₹1,728
  assert.equal(byId['reserved-iaas'].selectedTier, 'Small');
  assert.equal(byId['reserved-iaas'].computeCostInr, 1728);

  // PaaS: 1 * 720 * ₹6 = ₹4,320
  assert.equal(byId.paas.computeCostInr, 4320);

  // SaaS: 10 * ₹150 = ₹1,500 (cheapest overall for 10 users)
  assert.equal(byId.saas.computeCostInr, 1500);
  assert.equal(byId.saas.totalCostInr, 1500);

  // On-Premise: 1 server -> (240000/36) + 3000 = ₹9,666.67
  assert.equal(byId['on-premise'].computeCostInr, 9666.67);

  assert.equal(result.cheapestOption.id, 'saas');
  assert.equal(result.cheapestOption.totalCostInr, 1500);
});

test('Constant 240 RPS workload calculates all 5 models and all 3 IaaS tiers accurately', () => {
  const result = calculateCostComparison(
    makeWorkload({
      users: 1200,
      storageGb: 100,
      monthlyTransferGb: 50,
      hourlyRps: Array.from({ length: 24 }, () => 240),
    })
  );

  assert.equal(result.additionalCharges.storageCostInr, 200);
  assert.equal(result.additionalCharges.transferCostInr, 250);

  // All 3 IaaS tiers evaluated independently
  assert.equal(result.iaasBreakdown.onDemand.tiers.length, 3);
  assert.equal(result.iaasBreakdown.reserved.tiers.length, 3);

  // For 240 RPS, Small=4 (₹11,520), Medium=2 (₹11,520), Large=1 (₹11,520) -> tie-breaker picks Large (1 inst)
  assert.equal(result.iaasBreakdown.onDemand.selectedTierName, 'Large');
  assert.equal(result.iaasBreakdown.reserved.selectedTierName, 'Large');

  const byId = Object.fromEntries(result.models.map((m) => [m.id, m]));
  assert.equal(byId['on-demand-iaas'].computeCostInr, 11520);
  assert.equal(byId['on-demand-iaas'].totalCostInr, 11970);

  assert.equal(byId['reserved-iaas'].computeCostInr, 6912);
  assert.equal(byId['reserved-iaas'].totalCostInr, 7362);

  // PaaS: 240 / 105 = 3 instances * 720 * 6 = ₹12,960 compute + ₹450 = ₹13,410
  assert.equal(byId.paas.computeCostInr, 12960);
  assert.equal(byId.paas.totalCostInr, 13410);

  // SaaS: 1,200 * 150 = ₹1,80,000
  assert.equal(byId.saas.computeCostInr, 180000);
  assert.equal(byId.saas.storageCostInr, 0);
  assert.equal(byId.saas.transferCostInr, 0);
  assert.equal(byId.saas.totalCostInr, 180000);

  // On-Premise: 1 server -> 9666.67 + 250 transfer = ₹9,916.67
  assert.equal(byId['on-premise'].computeCostInr, 9666.67);
  assert.equal(byId['on-premise'].storageCostInr, 0);
  assert.equal(byId['on-premise'].transferCostInr, 250);
  assert.equal(byId['on-premise'].totalCostInr, 9916.67);

  assert.equal(result.cheapestOption.id, 'reserved-iaas');
  assert.equal(result.cheapestOption.totalCostInr, 7362);
});

test('Variable 24-hour workload selects cheaper On-Demand Small tier over Large when overnight traffic is low', () => {
  // 18 hours at 30 RPS (Small=1 @ ₹4, Large=1 @ ₹16), 6 hours at 180 RPS (Small=3 @ ₹12, Large=1 @ ₹16)
  const hourlyRps = [
    ...Array.from({ length: 18 }, () => 30),
    ...Array.from({ length: 6 }, () => 180),
  ];

  const result = calculateCostComparison(
    makeWorkload({
      users: 500,
      storageGb: 50,
      monthlyTransferGb: 20,
      hourlyRps,
    })
  );

  const odTiers = Object.fromEntries(
    result.iaasBreakdown.onDemand.tiers.map((t) => [t.tierId, t])
  );
  // Small: (18*1 + 6*3) = 36 inst-hrs/day * 30 = 1080 * ₹4 = ₹4,320 compute
  assert.equal(odTiers.small.computeCostInr, 4320);
  // Medium (140 eff): (18*1 + 6*2) = 30 inst-hrs/day * 30 = 900 * ₹8 = ₹7,200 compute
  assert.equal(odTiers.medium.computeCostInr, 7200);
  // Large (280 eff): (24*1) = 24 inst-hrs/day * 30 = 720 * ₹16 = ₹11,520 compute
  assert.equal(odTiers.large.computeCostInr, 11520);

  assert.equal(result.iaasBreakdown.onDemand.selectedTierId, 'small');

  // Meanwhile Reserved uses peak (180 RPS): Small=3 (₹5,184), Medium=2 (₹6,912), Large=1 (₹6,912) -> Small!
  assert.equal(result.iaasBreakdown.reserved.selectedTierId, 'small');
});

test('High traffic (1000 RPS) avoids intermediate rounding errors on On-Premise multi-server cost', () => {
  const result = calculateCostComparison(
    makeWorkload({
      users: 5000,
      storageGb: 500,
      monthlyTransferGb: 200,
      hourlyRps: Array.from({ length: 24 }, () => 1000),
    })
  );

  const onPrem = result.models.find((m) => m.id === 'on-premise');
  // 1000 / 280 = 3.57 -> 4 servers. 4 * (240000/36 + 3000) = 38666.6666... -> 38666.67 (not 38666.68)
  assert.equal(onPrem.computeCostInr, 38666.67);
  assert.equal(onPrem.transferCostInr, 1000);
  assert.equal(onPrem.totalCostInr, 39666.67);
  assert.ok(result.assumptions.length >= 4);
});

test('College ERP workload returns 1170 monthlyInstanceHours and formatted 1,170 label for PaaS (₹7,020)', () => {
  const result = calculateCostComparison(
    makeWorkload({
      hourlyRps: [
        10, 8, 6, 5, 8, 18, 45, 95, 160, 220, 240, 210,
        195, 230, 250, 225, 180, 120, 75, 50, 35, 25, 18, 12,
      ],
    })
  );

  const paas = result.models.find((m) => m.id === 'paas');
  assert.equal(paas.computeCostInr, 7020);
  assert.equal(paas.monthlyInstanceHours, 1170);
  assert.equal(paas.peakInstances, 3);
  assert.match(paas.sizingSummary, /1,170 instance-hours\/month/);

  const onDemand = result.models.find((m) => m.id === 'on-demand-iaas');
  assert.equal(onDemand.monthlyInstanceHours, 1500);
  assert.match(onDemand.sizingSummary, /1,500 instance-hours\/month/);
});
