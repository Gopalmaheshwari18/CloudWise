/**
 * Centralized ABES Cloud Rate Card and System Parameters.
 * All pricing and capacity values are fictional and used across
 * CloudWise recommendation, cost, and elasticity calculations.
 */

export const ABES_RATE_CARD = Object.freeze({
  currency: 'INR',
  iaas: Object.freeze({
    vms: Object.freeze({
      small: Object.freeze({
        id: 'small',
        name: 'Small',
        vcpu: 2,
        ramGb: 4,
        capacityRps: 100,
        hourlyRateInr: 4,
      }),
      medium: Object.freeze({
        id: 'medium',
        name: 'Medium',
        vcpu: 4,
        ramGb: 8,
        capacityRps: 200,
        hourlyRateInr: 8,
      }),
      large: Object.freeze({
        id: 'large',
        name: 'Large',
        vcpu: 8,
        ramGb: 16,
        capacityRps: 400,
        hourlyRateInr: 16,
      }),
    }),
    reserved: Object.freeze({
      discountRate: 0.4, // 40% discount compared with on-demand pricing
      billingHoursPerMonth: 720,
    }),
  }),
  paas: Object.freeze({
    hourlyRateInr: 6, // ₹6 per instance per hour
    capacityRps: 150, // 150 req/s per instance
  }),
  saas: Object.freeze({
    monthlyRatePerUserInr: 150, // ₹150 per user per month
    unlimitedRequests: true,
  }),
  onPremise: Object.freeze({
    serverCapacityRps: 400,
    oneTimeServerCostInr: 240000, // ₹2,40,000
    amortizationMonths: 36,
    monthlyUpkeepPerServerInr: 3000, // ₹3,000 per server
  }),
  additionalCharges: Object.freeze({
    storagePerGbMonthInr: 2, // ₹2 per GB per month
    dataTransferOutPerGbInr: 5, // ₹5 per GB
  }),
});

export const SYSTEM_PARAMETERS = Object.freeze({
  targetUtilization: 0.7, // 70%
  minInstancesPerHour: 1,
  scaleUpDelayHours: 1,
  monthlyBillingHours: 720,
});
