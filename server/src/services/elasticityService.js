import { ABES_RATE_CARD, SYSTEM_PARAMETERS } from '../config/cloudConfig.js';
import { getEffectiveCapacity, getRequiredInstances } from './costService.js';

const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = 3600;
const DAYS_PER_MONTH = SYSTEM_PARAMETERS.monthlyBillingHours / HOURS_PER_DAY;

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function getElasticProfiles() {
  const vms = ABES_RATE_CARD.iaas.vms;
  return [
    {
      profileId: 'paas',
      label: 'PaaS (Managed)',
      nominalCapacityPerInstanceRps: ABES_RATE_CARD.paas.capacityRps,
      hourlyRateInr: ABES_RATE_CARD.paas.hourlyRateInr,
    },
    {
      profileId: 'iaas-small',
      label: `IaaS ${vms.small.name} (${vms.small.vcpu} vCPU, ${vms.small.ramGb} GB)`,
      nominalCapacityPerInstanceRps: vms.small.capacityRps,
      hourlyRateInr: vms.small.hourlyRateInr,
    },
    {
      profileId: 'iaas-medium',
      label: `IaaS ${vms.medium.name} (${vms.medium.vcpu} vCPU, ${vms.medium.ramGb} GB)`,
      nominalCapacityPerInstanceRps: vms.medium.capacityRps,
      hourlyRateInr: vms.medium.hourlyRateInr,
    },
    {
      profileId: 'iaas-large',
      label: `IaaS ${vms.large.name} (${vms.large.vcpu} vCPU, ${vms.large.ramGb} GB)`,
      nominalCapacityPerInstanceRps: vms.large.capacityRps,
      hourlyRateInr: vms.large.hourlyRateInr,
    },
  ];
}

/**
 * Runs a 24-hour elasticity simulation for a single compute profile.
 *
 * Scaling Rules:
 * - availableInstances[0] = 1 (minimum 1 instance at hour 0)
 * - For h > 0:
 *     - Scale-up takes 1 hour: if desired[h] > available[h - 1], available[h] = desired[h - 1]
 *     - Scale-down is immediate: otherwise, available[h] = desired[h]
 */
export function simulateProfileElasticity(hourlyRps, profile) {
  const nominalCap = profile.nominalCapacityPerInstanceRps;
  const effectiveCap = getEffectiveCapacity(nominalCap);

  const desiredInstances = hourlyRps.map((rps) => getRequiredInstances(rps, nominalCap));
  const peakRequiredInstances = Math.max(...desiredInstances);

  const availableInstances = Array.from({ length: HOURS_PER_DAY }, () => 1);
  availableInstances[0] = SYSTEM_PARAMETERS.minInstancesPerHour;

  for (let h = 1; h < HOURS_PER_DAY; h += 1) {
    if (desiredInstances[h] > availableInstances[h - 1]) {
      availableInstances[h] = desiredInstances[h - 1];
    } else {
      availableInstances[h] = desiredInstances[h];
    }
  }

  const hourly = [];
  const events = [];
  const slaBreachHourIndices = [];
  const demandOverCapacityHourIndices = [];

  let desiredDailyInstanceHours = 0;
  let elasticDailyInstanceHours = 0;
  let totalUnservedRequestsRaw = 0;

  for (let h = 0; h < HOURS_PER_DAY; h += 1) {
    const incomingRps = hourlyRps[h];
    const desired = desiredInstances[h];
    const available = availableInstances[h];

    desiredDailyInstanceHours += desired;
    elasticDailyInstanceHours += available;

    const targetCapacityRaw = available * effectiveCap;
    const nominalCapacityRaw = available * nominalCap;

    const isSlaBreach = incomingRps > targetCapacityRaw;
    const isDemandOverCapacity = incomingRps > nominalCapacityRaw;

    if (isSlaBreach) slaBreachHourIndices.push(h);
    if (isDemandOverCapacity) demandOverCapacityHourIndices.push(h);

    const slaDeficitRpsRaw = Math.max(0, incomingRps - targetCapacityRaw);
    const unservedRpsRaw = Math.max(0, incomingRps - nominalCapacityRaw);
    const unservedRequestsHourRaw = unservedRpsRaw * SECONDS_PER_HOUR;
    totalUnservedRequestsRaw += unservedRequestsHourRaw;

    let effectiveChange = 'steady';
    if (h > 0) {
      if (available > availableInstances[h - 1]) {
        effectiveChange = 'scale_up';
        events.push({
          hour: h,
          hourLabel: formatHourLabel(h),
          type: 'scale_up',
          fromInstances: availableInstances[h - 1],
          toInstances: available,
          delta: available - availableInstances[h - 1],
          triggeredAtHour: h - 1,
          triggeredAtLabel: formatHourLabel(h - 1),
          note: `Scale-up effective at ${formatHourLabel(h)} after 1-hour provisioning delay (triggered at ${formatHourLabel(h - 1)}).`,
        });
      } else if (available < availableInstances[h - 1]) {
        effectiveChange = 'scale_down';
        events.push({
          hour: h,
          hourLabel: formatHourLabel(h),
          type: 'scale_down',
          fromInstances: availableInstances[h - 1],
          toInstances: available,
          delta: availableInstances[h - 1] - available,
          triggeredAtHour: h,
          triggeredAtLabel: formatHourLabel(h),
          note: `Immediate scale-down effective at ${formatHourLabel(h)} as demand dropped.`,
        });
      }
    }

    const pendingScaleUpTo = desired > available ? desired : null;

    hourly.push({
      hour: h,
      hourLabel: formatHourLabel(h),
      incomingRps,
      desiredInstances: desired,
      availableInstances: available,
      fixedInstances: peakRequiredInstances,
      targetCapacityRps: round2(targetCapacityRaw),
      nominalCapacityRps: round2(nominalCapacityRaw),
      isSlaBreach,
      isDemandOverCapacity,
      slaDeficitRps: round2(slaDeficitRpsRaw),
      unservedRps: round2(unservedRpsRaw),
      unservedRequests: Math.round(unservedRequestsHourRaw),
      effectiveChange,
      pendingScaleUpTo,
    });
  }

  const fixedDailyInstanceHours = peakRequiredInstances * HOURS_PER_DAY;
  const fixedMonthlyInstanceHours = peakRequiredInstances * SYSTEM_PARAMETERS.monthlyBillingHours;
  const elasticMonthlyInstanceHours = elasticDailyInstanceHours * DAYS_PER_MONTH;

  const fixedProvisioningCostRaw = fixedMonthlyInstanceHours * profile.hourlyRateInr;
  const elasticProvisioningCostRaw = elasticMonthlyInstanceHours * profile.hourlyRateInr;
  const savingsRaw = fixedProvisioningCostRaw - elasticProvisioningCostRaw;
  const savingsPercentRaw =
    fixedProvisioningCostRaw > 0 ? (savingsRaw / fixedProvisioningCostRaw) * 100 : 0;

  const overprovisioningWasteRaw =
    fixedDailyInstanceHours > 0
      ? ((fixedDailyInstanceHours - desiredDailyInstanceHours) / fixedDailyInstanceHours) * 100
      : 0;

  return {
    profileId: profile.profileId,
    label: profile.label,
    nominalCapacityPerInstanceRps: nominalCap,
    effectiveCapacityPerInstanceRps: round2(effectiveCap),
    hourlyRateInr: profile.hourlyRateInr,
    summary: {
      peakRequiredInstances,
      fixedDailyInstanceHours,
      elasticDailyInstanceHours,
      desiredDailyInstanceHours,
      fixedMonthlyInstanceHours,
      elasticMonthlyInstanceHours,
      fixedProvisioningCostInr: round2(fixedProvisioningCostRaw),
      elasticProvisioningCostInr: round2(elasticProvisioningCostRaw),
      savingsInr: round2(savingsRaw),
      savingsPercent: round2(savingsPercentRaw),
      overprovisioningWastePercent: round2(overprovisioningWasteRaw),
      slaBreachHours: slaBreachHourIndices.length,
      slaBreachHourIndices,
      demandOverCapacityHours: demandOverCapacityHourIndices.length,
      demandOverCapacityHourIndices,
      totalUnservedRequests: Math.round(totalUnservedRequestsRaw),
    },
    hourly,
    events,
  };
}

function resolveDefaultProfileId(recommendations, costComparison) {
  if (recommendations?.serviceModel?.model === 'IaaS') {
    const tierId = costComparison?.iaasBreakdown?.onDemand?.selectedTierId;
    if (tierId) {
      return `iaas-${tierId}`;
    }
  }
  return 'paas';
}

/**
 * Generates 24-hour elasticity simulations for all four elastic compute profiles
 * (PaaS, IaaS Small, IaaS Medium, IaaS Large) using backend rate card parameters.
 */
export function simulateElasticity(workload, recommendations, costComparison) {
  const elasticProfiles = getElasticProfiles();
  const profiles = {};

  for (const profile of elasticProfiles) {
    profiles[profile.profileId] = simulateProfileElasticity(workload.hourlyRps, profile);
  }

  const activeProfileId = resolveDefaultProfileId(recommendations, costComparison);

  return {
    activeProfileId,
    profiles,
    assumptions: [
      `Target utilization is ${SYSTEM_PARAMETERS.targetUtilization * 100}% (Effective SLA Capacity = Nominal Capacity × 0.70), with minimum ${SYSTEM_PARAMETERS.minInstancesPerHour} instance available at hour 0.`,
      'Scale-up delay is 1 hour: when desired instances at hour h exceed available instances at hour h−1, capacity stays at desired[h−1] during hour h and scales up at the next hourly boundary.',
      'Scale-down is immediate at the hourly boundary when desired[h] <= available[h−1].',
      'SLA Breach Hours count hours where incoming RPS exceeds 70% target SLA capacity; Demand-Over-Capacity Hours and Unserved Requests measure hours where incoming RPS exceeds 100% nominal instance capacity (unserved RPS × 3,600 seconds/hour).',
      `Monthly compute comparison scales the 24-hour pattern across ${SYSTEM_PARAMETERS.monthlyBillingHours} hours (30 days) using ABES Cloud hourly rates.`,
      'Over-provisioning waste % measures idle fixed-peak capacity above hourly desired demand: ((Fixed Daily Instance-Hours − Desired Daily Instance-Hours) / Fixed Daily Instance-Hours) × 100.',
    ],
  };
}
