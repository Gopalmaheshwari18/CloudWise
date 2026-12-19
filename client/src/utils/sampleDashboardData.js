/**
 * STATIC SAMPLE PREVIEW DATA (Phase 2 UI Foundation only).
 * Used exclusively to demonstrate the Dashboard layout before live
 * assessment, recommendation, and cost engines are connected in Phases 3-6.
 *
 * Documented Sample Workload Assumptions (ABES Cloud Rate Card, 720 hrs/month):
 * - Variable 24-hour workload across four 6-hour windows (180 hrs/window/month):
 *     00:00–05:00:  35 req/s | 06:00–11:00: 185 req/s
 *     12:00–17:00: 240 req/s | 18:00–23:00:  90 req/s
 * - Users: 1,200 | Storage: 100 GB (₹200/mo) | Data Transfer Out: 50 GB (₹250/mo)
 * - Target Utilization: 70% | Scale-Up Delay: 1 hour
 *
 * Model-by-Model Math:
 * 1. Reserved IaaS (Medium, 200 req/s * 0.70 = 140 req/s effective):
 *    Peak 240 req/s -> CEIL(240/140) = 2 instances * 720h * ₹8 * 0.60 = ₹6,912 compute (+₹450 = ₹7,362)
 * 2. PaaS (150 req/s * 0.70 = 105 req/s effective):
 *    Desired instances: [1, 2, 3, 1]. With 1h scale-up lag at 06:00 and 12:00:
 *    40 inst-hrs/day * 30 = 1,200 inst-hrs/mo * ₹6 = ₹7,200 compute (+₹450 = ₹7,650)
 *    (Fixed peak 3 instances * 720h * ₹6 = ₹12,960 compute -> Elastic saves ₹5,760/mo)
 * 3. On-Demand IaaS (Medium, 140 req/s effective):
 *    Desired instances: [1, 2, 2, 1]. With 1h scale-up lag at 06:00:
 *    35 inst-hrs/day * 30 = 1,050 inst-hrs/mo * ₹8 = ₹8,400 compute (+₹450 = ₹8,850)
 * 4. On-Premise (400 req/s * 0.70 = 280 req/s effective):
 *    Peak 240 req/s -> 1 server -> (₹2,40,000 / 36) + ₹3,000 = ₹9,667 compute (+₹250 transfer = ₹9,917)
 * 5. SaaS: 1,200 users * ₹150 = ₹1,80,000/mo
 */

export const SAMPLE_DASHBOARD_PREVIEW = Object.freeze({
  isSamplePreview: true,
  workloadName: 'CampusConnect ERP (Sample Preview)',
  assumptionsNote:
    'Variable 24h pattern (35 / 185 / 240 / 90 req/s across 6h windows), 100 GB storage, 50 GB transfer, 70% target utilization, 1h scale-up delay.',
  users: 1200,
  serviceModel: 'PaaS',
  deploymentModel: 'Hybrid Cloud',
  cheapestOption: 'Reserved IaaS (Medium)',
  cheapestMonthlyCostLabel: '₹7,362 / mo',
  elasticSavingsLabel: '₹5,760 / mo',
  peakRpsLabel: '240 req/s',
  slaBreachHoursLabel: '2 hrs (scale-up lag)',
  costSnapshot: [
    {
      model: 'On-Demand IaaS (Medium)',
      compute: '₹8,400',
      storage: '₹200',
      transfer: '₹250',
      total: '₹8,850',
      note: '1,050 elastic inst-hrs (variable 24h)',
    },
    {
      model: 'Reserved IaaS (Medium)',
      compute: '₹6,912',
      storage: '₹200',
      transfer: '₹250',
      total: '₹7,362',
      note: 'Cheapest · 2 peak VMs, 40% discount',
    },
    {
      model: 'PaaS (Managed)',
      compute: '₹7,200',
      storage: '₹200',
      transfer: '₹250',
      total: '₹7,650',
      note: '1,200 elastic inst-hrs (vs ₹12,960 fixed peak)',
    },
    {
      model: 'SaaS (Per User)',
      compute: '₹1,80,000',
      storage: 'Included',
      transfer: 'Included',
      total: '₹1,80,000',
      note: '₹150 × 1,200 users',
    },
    {
      model: 'On-Premise',
      compute: '₹9,667',
      storage: 'Included',
      transfer: '₹250',
      total: '₹9,917',
      note: '1 server amortized + ₹3,000 upkeep',
    },
  ],
  hourlyPreview: [
    { window: '00:00 – 05:00', rps: 35, availableInstances: 1 },
    { window: '06:00 – 11:00', rps: 185, availableInstances: 2 },
    { window: '12:00 – 17:00', rps: 240, availableInstances: 3 },
    { window: '18:00 – 23:00', rps: 90, availableInstances: 1 },
  ],
});
