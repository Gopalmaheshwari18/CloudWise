import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateElasticity, simulateProfileElasticity } from './elasticityService.js';

const PAAS_PROFILE = {
  profileId: 'paas',
  label: 'PaaS (Managed)',
  nominalCapacityPerInstanceRps: 150,
  hourlyRateInr: 6,
};

test('Zero traffic stays at 1 instance for all 24 hours with 0 SLA breaches and 0 savings', () => {
  const hourlyRps = Array.from({ length: 24 }, () => 0);
  const sim = simulateProfileElasticity(hourlyRps, PAAS_PROFILE);

  assert.equal(sim.summary.peakRequiredInstances, 1);
  assert.equal(sim.summary.fixedMonthlyInstanceHours, 720);
  assert.equal(sim.summary.elasticMonthlyInstanceHours, 720);
  assert.equal(sim.summary.fixedProvisioningCostInr, 4320);
  assert.equal(sim.summary.elasticProvisioningCostInr, 4320);
  assert.equal(sim.summary.savingsInr, 0);
  assert.equal(sim.summary.savingsPercent, 0);
  assert.equal(sim.summary.overprovisioningWastePercent, 0);
  assert.equal(sim.summary.slaBreachHours, 0);
  assert.equal(sim.summary.demandOverCapacityHours, 0);
  assert.equal(sim.summary.totalUnservedRequests, 0);
  assert.equal(sim.events.length, 0);
});

test('Constant low traffic (50 RPS) produces 0 breaches; constant high traffic (240 RPS) shows hour-0 cold-start breach', () => {
  const lowSim = simulateProfileElasticity(
    Array.from({ length: 24 }, () => 50),
    PAAS_PROFILE
  );
  assert.equal(lowSim.summary.slaBreachHours, 0);
  assert.equal(lowSim.summary.demandOverCapacityHours, 0);

  // Constant 240 RPS on PaaS (105 eff, 150 nom -> desired = 3):
  // Hour 0 starts with 1 available -> 240 > 150 nominal -> 90 * 3600 = 324,000 unserved requests.
  // Hour 1 scales up to 3 instances and stays steady.
  const highSim = simulateProfileElasticity(
    Array.from({ length: 24 }, () => 240),
    PAAS_PROFILE
  );
  assert.equal(highSim.hourly[0].availableInstances, 1);
  assert.equal(highSim.hourly[1].availableInstances, 3);
  assert.equal(highSim.summary.peakRequiredInstances, 3);
  assert.equal(highSim.summary.slaBreachHours, 1);
  assert.deepEqual(highSim.summary.slaBreachHourIndices, [0]);
  assert.equal(highSim.summary.demandOverCapacityHours, 1);
  assert.deepEqual(highSim.summary.demandOverCapacityHourIndices, [0]);
  assert.equal(highSim.summary.totalUnservedRequests, 324000);
  assert.equal(highSim.events.length, 1);
  assert.equal(highSim.events[0].type, 'scale_up');
  assert.equal(highSim.events[0].hour, 1);
});

test('Sudden spike demonstrates 1-hour scale-up delay AND immediate scale-down at hourly boundary', () => {
  // Hours 0..9: 50 RPS (desired=1)
  // Hours 10..12: 360 RPS (desired=4 on PaaS 105 eff)
  // Hours 13..23: 50 RPS (desired=1)
  const hourlyRps = Array.from({ length: 24 }, (_, h) => (h >= 10 && h <= 12 ? 360 : 50));
  const sim = simulateProfileElasticity(hourlyRps, PAAS_PROFILE);

  // Hour 10: desired[10]=4 > available[9]=1 -> available[10]=desired[9]=1 (1h scale-up lag!)
  assert.equal(sim.hourly[10].availableInstances, 1);
  assert.equal(sim.hourly[10].desiredInstances, 4);
  assert.equal(sim.hourly[10].isSlaBreach, true);
  assert.equal(sim.hourly[10].isDemandOverCapacity, true);
  // Nominal cap at h=10 is 150 RPS; deficit = 360 - 150 = 210 RPS * 3600 = 756,000 requests
  assert.equal(sim.hourly[10].unservedRequests, 756000);

  // Hour 11: scale-up becomes effective (available[11]=4) -> no breach at h=11 or h=12
  assert.equal(sim.hourly[11].availableInstances, 4);
  assert.equal(sim.hourly[11].isSlaBreach, false);
  assert.equal(sim.hourly[12].availableInstances, 4);

  // Hour 13: demand drops to 50 (desired[13]=1 <= available[12]=4) -> immediate scale-down!
  assert.equal(sim.hourly[13].availableInstances, 1);
  assert.equal(sim.hourly[13].effectiveChange, 'scale_down');

  assert.equal(sim.summary.slaBreachHours, 1);
  assert.equal(sim.summary.demandOverCapacityHours, 1);
  assert.equal(sim.summary.totalUnservedRequests, 756000);
  assert.equal(sim.events.length, 2);
  assert.equal(sim.events[0].type, 'scale_up');
  assert.equal(sim.events[0].hour, 11);
  assert.equal(sim.events[1].type, 'scale_down');
  assert.equal(sim.events[1].hour, 13);
});

test('Variable College ERP traffic accurately distinguishes 70% SLA breaches from 100% nominal capacity violations', () => {
  const collegeErp = [
    10, 8, 6, 5, 8, 18, 45, 95, 160, 220, 240, 210,
    195, 230, 250, 225, 180, 120, 75, 50, 35, 25, 18, 12,
  ];
  const sim = simulateProfileElasticity(collegeErp, PAAS_PROFILE);

  // Hours with 70% SLA breach: h=8 (160 > 105), h=9 (220 > 210), h=13 (230 > 210)
  assert.deepEqual(sim.summary.slaBreachHourIndices, [8, 9, 13]);
  assert.equal(sim.summary.slaBreachHours, 3);

  // Hours exceeding 100% nominal capacity: only h=8 (160 > 150) -> 10 * 3600 = 36,000 unserved
  assert.deepEqual(sim.summary.demandOverCapacityHourIndices, [8]);
  assert.equal(sim.summary.demandOverCapacityHours, 1);
  assert.equal(sim.summary.totalUnservedRequests, 36000);

  // Fixed peak: 3 * 720 * ₹6 = ₹12,960
  assert.equal(sim.summary.peakRequiredInstances, 3);
  assert.equal(sim.summary.fixedProvisioningCostInr, 12960);

  // Elastic instance-hours/day:
  // h=0..8: 9*1=9, h=9: 2, h=10: 3, h=11..13: 3*2=6, h=14..15: 2*3=6, h=16..17: 2*2=4, h=18..23: 6*1=6 -> 36/day * 30 = 1080 * 6 = ₹6,480
  assert.equal(sim.summary.elasticDailyInstanceHours, 36);
  assert.equal(sim.summary.elasticMonthlyInstanceHours, 1080);
  assert.equal(sim.summary.elasticProvisioningCostInr, 6480);
  assert.equal(sim.summary.savingsInr, 6480);
  assert.equal(sim.summary.savingsPercent, 50);

  // Desired daily = 39, Fixed daily = 72 -> waste = (72 - 39)/72 * 100 = 45.83%
  assert.equal(sim.summary.overprovisioningWastePercent, 45.83);
});

test('High traffic (1000 RPS) scales cleanly across all four elastic profiles', () => {
  const workload = {
    hourlyRps: Array.from({ length: 24 }, () => 1000),
  };
  const recommendations = { serviceModel: { model: 'IaaS' } };
  const costComparison = { iaasBreakdown: { onDemand: { selectedTierId: 'medium' } } };

  const result = simulateElasticity(workload, recommendations, costComparison);
  assert.equal(result.activeProfileId, 'iaas-medium');
  assert.deepEqual(Object.keys(result.profiles), [
    'paas',
    'iaas-small',
    'iaas-medium',
    'iaas-large',
  ]);
  // IaaS Small at 1000 RPS (70 eff): ceil(1000/70) = 15 instances
  assert.equal(result.profiles['iaas-small'].summary.peakRequiredInstances, 15);
  // IaaS Large at 1000 RPS (280 eff): ceil(1000/280) = 4 instances
  assert.equal(result.profiles['iaas-large'].summary.peakRequiredInstances, 4);
});
