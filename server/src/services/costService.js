import { ABES_RATE_CARD, SYSTEM_PARAMETERS } from '../config/cloudConfig.js';

const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = SYSTEM_PARAMETERS.monthlyBillingHours / HOURS_PER_DAY;

/**
 * Rounds final INR amounts to 2 decimal places without rounding intermediate math.
 */
function roundInr(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatCount(value) {
  return new Intl.NumberFormat('en-IN').format(value);
}

/**
 * Computes effective request capacity per instance using the 70% target utilization rule.
 */
export function getEffectiveCapacity(nominalCapacityRps) {
  return nominalCapacityRps * SYSTEM_PARAMETERS.targetUtilization;
}

/**
 * Computes required instances for a given RPS, enforcing minimum 1 instance per hour.
 */
export function getRequiredInstances(rps, nominalCapacityRps) {
  const effectiveCapacity = getEffectiveCapacity(nominalCapacityRps);
  const rawInstances = Math.ceil(rps / effectiveCapacity);
  return Math.max(SYSTEM_PARAMETERS.minInstancesPerHour, rawInstances);
}

/**
 * Selects the lowest-total-cost VM tier deterministically.
 * Tie-breaker: if total cost is identical, prefer fewer peak instances (simpler ops).
 */
function selectBestIaasTier(tiers) {
  return [...tiers].sort((a, b) => {
    if (a.rawTotalCostInr !== b.rawTotalCostInr) {
      return a.rawTotalCostInr - b.rawTotalCostInr;
    }
    return a.peakInstances - b.peakInstances;
  })[0];
}

function buildIaasTierBreakdown(vm, workload, storageCostRaw, transferCostRaw) {
  const effectiveCapacityRps = getEffectiveCapacity(vm.capacityRps);
  let dailyInstanceHours = 0;
  let peakInstances = SYSTEM_PARAMETERS.minInstancesPerHour;

  for (const rps of workload.hourlyRps) {
    const required = getRequiredInstances(rps, vm.capacityRps);
    dailyInstanceHours += required;
    if (required > peakInstances) {
      peakInstances = required;
    }
  }

  const monthlyInstanceHours = dailyInstanceHours * DAYS_PER_MONTH;
  const onDemandComputeRaw = monthlyInstanceHours * vm.hourlyRateInr;
  const onDemandTotalRaw = onDemandComputeRaw + storageCostRaw + transferCostRaw;

  const discountRate = ABES_RATE_CARD.iaas.reserved.discountRate;
  const reservedHours = ABES_RATE_CARD.iaas.reserved.billingHoursPerMonth;
  const reservedHourlyRateRaw = vm.hourlyRateInr * (1 - discountRate);
  const reservedComputeRaw = peakInstances * reservedHours * reservedHourlyRateRaw;
  const reservedTotalRaw = reservedComputeRaw + storageCostRaw + transferCostRaw;

  return {
    onDemand: {
      tierId: vm.id,
      tierName: vm.name,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
      nominalCapacityRps: vm.capacityRps,
      effectiveCapacityRps: roundInr(effectiveCapacityRps),
      hourlyRateInr: vm.hourlyRateInr,
      dailyInstanceHours,
      monthlyInstanceHours,
      peakInstances,
      computeCostInr: roundInr(onDemandComputeRaw),
      storageCostInr: roundInr(storageCostRaw),
      transferCostInr: roundInr(transferCostRaw),
      totalCostInr: roundInr(onDemandTotalRaw),
      rawTotalCostInr: onDemandTotalRaw,
    },
    reserved: {
      tierId: vm.id,
      tierName: vm.name,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
      nominalCapacityRps: vm.capacityRps,
      effectiveCapacityRps: roundInr(effectiveCapacityRps),
      onDemandHourlyRateInr: vm.hourlyRateInr,
      reservedHourlyRateInr: roundInr(reservedHourlyRateRaw),
      discountPercent: discountRate * 100,
      billingHours: reservedHours,
      peakInstances,
      computeCostInr: roundInr(reservedComputeRaw),
      storageCostInr: roundInr(storageCostRaw),
      transferCostInr: roundInr(transferCostRaw),
      totalCostInr: roundInr(reservedTotalRaw),
      rawTotalCostInr: reservedTotalRaw,
    },
  };
}

function stripInternalRawFields(tierObj) {
  const { rawTotalCostInr: _ignored, ...publicFields } = tierObj;
  return publicFields;
}

/**
 * Calculates monthly costs across all five ABES Cloud hosting options.
 * Does NOT apply Phase 6 scale-up delay; calculates ideal demand-matched hourly needs.
 */
export function calculateCostComparison(workload) {
  const peakRps = Math.max(...workload.hourlyRps);

  const storageCostRaw =
    workload.storageGb * ABES_RATE_CARD.additionalCharges.storagePerGbMonthInr;
  const transferCostRaw =
    workload.monthlyTransferGb * ABES_RATE_CARD.additionalCharges.dataTransferOutPerGbInr;

  // 1 & 2. On-Demand IaaS & Reserved IaaS across Small, Medium, Large tiers
  const vmList = Object.values(ABES_RATE_CARD.iaas.vms);
  const tierResults = vmList.map((vm) =>
    buildIaasTierBreakdown(vm, workload, storageCostRaw, transferCostRaw)
  );

  const onDemandTiersRaw = tierResults.map((t) => t.onDemand);
  const reservedTiersRaw = tierResults.map((t) => t.reserved);

  const bestOnDemandRaw = selectBestIaasTier(onDemandTiersRaw);
  const bestReservedRaw = selectBestIaasTier(reservedTiersRaw);

  // 3. PaaS
  const paasCapacityRps = ABES_RATE_CARD.paas.capacityRps;
  const paasEffectiveRps = getEffectiveCapacity(paasCapacityRps);
  let paasDailyInstanceHours = 0;
  let paasPeakInstances = SYSTEM_PARAMETERS.minInstancesPerHour;

  for (const rps of workload.hourlyRps) {
    const required = getRequiredInstances(rps, paasCapacityRps);
    paasDailyInstanceHours += required;
    if (required > paasPeakInstances) {
      paasPeakInstances = required;
    }
  }

  const paasMonthlyInstanceHours = paasDailyInstanceHours * DAYS_PER_MONTH;
  const paasComputeRaw = paasMonthlyInstanceHours * ABES_RATE_CARD.paas.hourlyRateInr;
  const paasTotalRaw = paasComputeRaw + storageCostRaw + transferCostRaw;

  // 4. SaaS
  const saasComputeRaw = workload.users * ABES_RATE_CARD.saas.monthlyRatePerUserInr;
  const saasTotalRaw = saasComputeRaw;

  // 5. On-Premise
  const onPremCapacityRps = ABES_RATE_CARD.onPremise.serverCapacityRps;
  const onPremEffectiveRps = getEffectiveCapacity(onPremCapacityRps);
  const onPremServers = getRequiredInstances(peakRps, onPremCapacityRps);
  const amortizedHardwarePerServerRaw =
    ABES_RATE_CARD.onPremise.oneTimeServerCostInr /
    ABES_RATE_CARD.onPremise.amortizationMonths;
  const monthlyPerServerRaw =
    amortizedHardwarePerServerRaw + ABES_RATE_CARD.onPremise.monthlyUpkeepPerServerInr;
  const onPremComputeRaw = onPremServers * monthlyPerServerRaw;
  const onPremTotalRaw = onPremComputeRaw + transferCostRaw;

  const models = [
    {
      id: 'on-demand-iaas',
      name: `On-Demand IaaS (${bestOnDemandRaw.tierName})`,
      shortName: 'On-Demand IaaS',
      selectedTier: bestOnDemandRaw.tierName,
      computeCostInr: bestOnDemandRaw.computeCostInr,
      storageCostInr: bestOnDemandRaw.storageCostInr,
      transferCostInr: bestOnDemandRaw.transferCostInr,
      totalCostInr: bestOnDemandRaw.totalCostInr,
      rawTotalCostInr: bestOnDemandRaw.rawTotalCostInr,
      storageIncluded: false,
      transferIncluded: false,
      monthlyInstanceHours: bestOnDemandRaw.monthlyInstanceHours,
      peakInstances: bestOnDemandRaw.peakInstances,
      sizingSummary: `${formatCount(bestOnDemandRaw.monthlyInstanceHours)} instance-hours/month (peak ${bestOnDemandRaw.peakInstances} ${bestOnDemandRaw.tierName} VM${bestOnDemandRaw.peakInstances > 1 ? 's' : ''})`,
      assumptionNote: `Lowest-cost On-Demand VM tier selected from Small/Medium/Large using 70% utilization (${bestOnDemandRaw.effectiveCapacityRps} req/s effective).`,
    },
    {
      id: 'reserved-iaas',
      name: `Reserved IaaS (${bestReservedRaw.tierName})`,
      shortName: 'Reserved IaaS',
      selectedTier: bestReservedRaw.tierName,
      computeCostInr: bestReservedRaw.computeCostInr,
      storageCostInr: bestReservedRaw.storageCostInr,
      transferCostInr: bestReservedRaw.transferCostInr,
      totalCostInr: bestReservedRaw.totalCostInr,
      rawTotalCostInr: bestReservedRaw.rawTotalCostInr,
      storageIncluded: false,
      transferIncluded: false,
      monthlyInstanceHours: bestReservedRaw.peakInstances * bestReservedRaw.billingHours,
      peakInstances: bestReservedRaw.peakInstances,
      sizingSummary: `${formatCount(bestReservedRaw.peakInstances * bestReservedRaw.billingHours)} instance-hours/month (${bestReservedRaw.peakInstances} peak ${bestReservedRaw.tierName} VM${bestReservedRaw.peakInstances > 1 ? 's' : ''} × 720 hrs @ 40% off)`,
      assumptionNote: `Lowest-cost Reserved VM tier billed across all 720 hours/month at ₹${bestReservedRaw.reservedHourlyRateInr}/hr.`,
    },
    {
      id: 'paas',
      name: 'PaaS (Managed)',
      shortName: 'PaaS',
      selectedTier: null,
      computeCostInr: roundInr(paasComputeRaw),
      storageCostInr: roundInr(storageCostRaw),
      transferCostInr: roundInr(transferCostRaw),
      totalCostInr: roundInr(paasTotalRaw),
      rawTotalCostInr: paasTotalRaw,
      storageIncluded: false,
      transferIncluded: false,
      monthlyInstanceHours: paasMonthlyInstanceHours,
      peakInstances: paasPeakInstances,
      sizingSummary: `${formatCount(paasMonthlyInstanceHours)} instance-hours/month (peak ${paasPeakInstances} instance${paasPeakInstances > 1 ? 's' : ''}) @ ₹${ABES_RATE_CARD.paas.hourlyRateInr}/hr`,
      assumptionNote: `Managed runtime at ${paasCapacityRps} req/s nominal (${roundInr(paasEffectiveRps)} req/s effective at 70% utilization).`,
    },
    {
      id: 'saas',
      name: 'SaaS (Per User)',
      shortName: 'SaaS',
      selectedTier: null,
      computeCostInr: roundInr(saasComputeRaw),
      storageCostInr: 0,
      transferCostInr: 0,
      totalCostInr: roundInr(saasTotalRaw),
      rawTotalCostInr: saasTotalRaw,
      storageIncluded: true,
      transferIncluded: true,
      sizingSummary: `${workload.users} users × ₹${ABES_RATE_CARD.saas.monthlyRatePerUserInr}/user/mo`,
      assumptionNote: 'Per-user subscription includes application storage, bandwidth, and unlimited requests under the ABES rate card.',
    },
    {
      id: 'on-premise',
      name: 'On-Premise',
      shortName: 'On-Premise',
      selectedTier: null,
      computeCostInr: roundInr(onPremComputeRaw),
      storageCostInr: 0,
      transferCostInr: roundInr(transferCostRaw),
      totalCostInr: roundInr(onPremTotalRaw),
      rawTotalCostInr: onPremTotalRaw,
      storageIncluded: true,
      transferIncluded: false,
      sizingSummary: `${onPremServers} server${onPremServers > 1 ? 's' : ''} (${onPremCapacityRps} req/s nominal, ${roundInr(onPremEffectiveRps)} req/s effective)`,
      assumptionNote: 'Hardware amortized over 36 months (₹2,40,000/36) + ₹3,000/mo upkeep per server; local storage included, outbound transfer billed.',
    },
  ];

  const cheapestRaw = [...models].sort((a, b) => a.rawTotalCostInr - b.rawTotalCostInr)[0];

  return {
    currency: ABES_RATE_CARD.currency,
    billingHoursPerMonth: SYSTEM_PARAMETERS.monthlyBillingHours,
    peakRps,
    additionalCharges: {
      storageGb: workload.storageGb,
      storageRatePerGbInr: ABES_RATE_CARD.additionalCharges.storagePerGbMonthInr,
      storageCostInr: roundInr(storageCostRaw),
      monthlyTransferGb: workload.monthlyTransferGb,
      transferRatePerGbInr: ABES_RATE_CARD.additionalCharges.dataTransferOutPerGbInr,
      transferCostInr: roundInr(transferCostRaw),
    },
    models: models.map(({ rawTotalCostInr: _ignored, ...model }) => model),
    iaasBreakdown: {
      onDemand: {
        selectedTierId: bestOnDemandRaw.tierId,
        selectedTierName: bestOnDemandRaw.tierName,
        tiers: onDemandTiersRaw.map(stripInternalRawFields),
      },
      reserved: {
        selectedTierId: bestReservedRaw.tierId,
        selectedTierName: bestReservedRaw.tierName,
        tiers: reservedTiersRaw.map(stripInternalRawFields),
      },
    },
    cheapestOption: {
      id: cheapestRaw.id,
      name: cheapestRaw.name,
      totalCostInr: cheapestRaw.totalCostInr,
      note: 'Lowest estimated monthly cost only; architectural fit is evaluated separately in Recommendations.',
    },
    assumptions: [
      `All prices are fictional values from the ABES Cloud Rate Card (${ABES_RATE_CARD.currency}).`,
      `Target utilization is ${SYSTEM_PARAMETERS.targetUtilization * 100}% (Effective Capacity = Nominal Capacity × 0.70), with minimum ${SYSTEM_PARAMETERS.minInstancesPerHour} instance per hour.`,
      `Monthly calculations use a ${SYSTEM_PARAMETERS.monthlyBillingHours}-hour month (30 days × 24 hours).`,
      'Phase 5 On-Demand IaaS and PaaS compute costs reflect ideal demand-matched hourly instance counts; the 1-hour scale-up delay is modeled separately in Phase 6 Elasticity.',
      'For On-Demand IaaS and Reserved IaaS, Small, Medium, and Large VM tiers are evaluated independently and the lowest-total-cost tier is selected (ties prefer fewer instances).',
      'SaaS includes storage and data transfer in its per-user fee; On-Premise includes local disk storage in server hardware while still counting external outbound data transfer.',
    ],
  };
}
