import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import { useWorkload } from '../hooks/useWorkload.js';
import { formatInr, formatNumber } from '../utils/formatCurrency.js';
import './CostComparisonPage.css';

export default function CostComparisonPage() {
  const {
    submittedAssessment,
    estimateResult,
    estimateStatus,
    estimateError,
    runEstimate,
  } = useWorkload();

  if (estimateStatus === 'loading') {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Phase 5 · Cost Engine"
          title="Monthly Cost Comparison"
          subtitle="Calculating monthly ABES Cloud estimates on the backend..."
        />
        <Card title="Calculating Estimates">
          <div className="stack-md">
            <progress aria-label="Calculating monthly cost comparison" style={{ inlineSize: '100%' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Evaluating On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise options...
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (estimateStatus === 'error') {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Phase 5 · Cost Engine"
          title="Monthly Cost Comparison"
          subtitle="Could not retrieve cost estimates from the backend server."
          actions={
            <Button to="/assessment" variant="outline">
              Edit Workload Inputs
            </Button>
          }
        />
        <AlertBanner
          tone="warning"
          role="alert"
          title="Backend Connection or Validation Error"
          message={estimateError}
          action={
            submittedAssessment?.payload ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => runEstimate(submittedAssessment.payload)}
              >
                Retry Analysis
              </Button>
            ) : (
              <Button to="/assessment" variant="primary" size="sm">
                Go to Assessment
              </Button>
            )
          }
        />
      </div>
    );
  }

  if (!estimateResult?.costComparison) {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Phase 5 · Cost Engine"
          title="Monthly Cost Comparison"
          subtitle="Submit a workload assessment to compare monthly costs across all five ABES Cloud hosting models."
          actions={
            <Button to="/assessment" variant="primary">
              Start Workload Assessment
            </Button>
          }
        />
        <Card title="No Cost Estimate Available Yet">
          <div className="stack-md">
            <p style={{ margin: 0 }}>
              Complete the Workload Assessment form to compute backend monthly estimates for On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise infrastructure.
            </p>
            <div className="row-wrap">
              <Button to="/assessment" variant="primary">
                Open Workload Assessment
              </Button>
              <Button to="/about" variant="outline">
                View ABES Rate Card
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const { workload, recommendations, costComparison } = estimateResult;
  const { models, iaasBreakdown, cheapestOption, additionalCharges, assumptions } = costComparison;

  const chartData = models.map((m) => ({
    name: m.shortName,
    Compute: m.computeCostInr,
    Storage: m.storageCostInr,
    'Data Transfer': m.transferCostInr,
  }));

  const selectedOnDemandId = iaasBreakdown.onDemand.selectedTierId;
  const selectedReservedId = iaasBreakdown.reserved.selectedTierId;

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Phase 5 · ABES Cloud Cost Engine"
        title={`Monthly Cost Comparison — ${workload.appName}`}
        subtitle="Backend-computed monthly estimate across all five hosting options using the fictional ABES Cloud Rate Card."
        actions={
          <>
            <Button to="/results" variant="outline">
              ← Back to Recommendations
            </Button>
            <Button to="/elasticity" variant="primary">
              24h Elasticity Simulator →
            </Button>
            <Button to="/assessment" variant="outline">
              Edit Workload Inputs
            </Button>
          </>
        }
      />

      <AlertBanner
        tone="info"
        title="Fictional Rate Card & Independent Architectural Fit"
        message={`All estimates use fictional ABES Cloud rates (720 hrs/month). Cheapest option is ${cheapestOption.name} (${formatInr(cheapestOption.totalCostInr)}), whereas your architectural recommendation remains ${recommendations.serviceModel.model} on ${recommendations.deploymentModel.model}.`}
      />

      <section aria-label="Cost Summary KPIs" className="grid-4">
        <StatCard
          label="Cheapest Option"
          value={formatInr(cheapestOption.totalCostInr)}
          badge={cheapestOption.name}
          badgeTone="success"
          meta="Lowest total monthly estimate"
        />
        <StatCard
          label="Architectural Fit"
          value={recommendations.serviceModel.model}
          badge={recommendations.deploymentModel.model}
          badgeTone="blue"
          meta="Evaluated separately from cost"
        />
        <StatCard
          label="Peak Workload"
          value={`${costComparison.peakRps} req/s`}
          badge={`${workload.users} users`}
          badgeTone="neutral"
          meta="70% utilization target applied"
        />
        <StatCard
          label="Storage & Egress"
          value={formatInr(additionalCharges.storageCostInr + additionalCharges.transferCostInr)}
          badge={`${additionalCharges.storageGb} GB / ${additionalCharges.monthlyTransferGb} GB`}
          badgeTone="neutral"
          meta="Applies to cloud compute tiers"
        />
      </section>

      <Card
        title="Five-Model Monthly Cost Breakdown"
        subtitle="Includes compute, persistent storage (₹2/GB), and outbound data transfer (₹5/GB) where applicable."
      >
        <div className="table-scroll">
          <table className="cw-table">
            <caption className="sr-only">
              Monthly cost comparison across On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise
            </caption>
            <thead>
              <tr>
                <th scope="col">Hosting Model</th>
                <th scope="col" className="text-right">Compute</th>
                <th scope="col" className="text-right">Storage</th>
                <th scope="col" className="text-right">Data Transfer</th>
                <th scope="col" className="text-right">Total / Month</th>
              </tr>
            </thead>
            <tbody>
              {models.map((model) => {
                const isCheapest = model.id === cheapestOption.id;
                return (
                  <tr key={model.id} className={isCheapest ? 'cw-row-highlight' : ''}>
                    <td>
                      <div className="row-wrap">
                        <strong>{model.name}</strong>
                        {isCheapest && <Badge tone="success">Cheapest</Badge>}
                      </div>
                      <span className="cw-subtext">
                        {typeof model.monthlyInstanceHours === 'number'
                          ? `${formatNumber(model.monthlyInstanceHours)} instance-hours/month · Peak ${model.peakInstances} instance${model.peakInstances > 1 ? 's' : ''}`
                          : model.sizingSummary}
                      </span>
                    </td>
                    <td className="mono text-right">{formatInr(model.computeCostInr)}</td>
                    <td className="mono text-right">
                      {model.storageIncluded ? 'Included (₹0.00)' : formatInr(model.storageCostInr)}
                    </td>
                    <td className="mono text-right">
                      {model.transferIncluded ? 'Included (₹0.00)' : formatInr(model.transferCostInr)}
                    </td>
                    <td className="mono text-right">
                      <strong>{formatInr(model.totalCostInr)}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Cost Breakdown Chart (Compute vs. Storage vs. Transfer)"
        subtitle="Visual comparison of monthly INR cost components across all five hosting models."
      >
        <div className="cw-chart-box">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 12, right: 16, left: 12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fill: '#334155', fontSize: 12 }} />
              <YAxis
                tick={{ fill: '#334155', fontSize: 12 }}
                tickFormatter={(val) => `₹${val.toLocaleString('en-IN')}`}
              />
              <Tooltip formatter={(value) => formatInr(Number(value))} />
              <Legend />
              <Bar dataKey="Compute" stackId="cost" fill="#1d4ed8" />
              <Bar dataKey="Storage" stackId="cost" fill="#3b82f6" />
              <Bar dataKey="Data Transfer" stackId="cost" fill="#0f172a" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid-2">
        <Card
          title="On-Demand IaaS VM Tiers"
          subtitle={`Selected lowest-cost tier: ${iaasBreakdown.onDemand.selectedTierName}`}
          action={<Badge tone="blue">{iaasBreakdown.onDemand.selectedTierName} Selected</Badge>}
        >
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">On-Demand IaaS Small, Medium, and Large VM comparison</caption>
              <thead>
                <tr>
                  <th scope="col">VM Tier</th>
                  <th scope="col">Effective Cap</th>
                  <th scope="col" className="text-right">Inst-Hrs / Mo</th>
                  <th scope="col" className="text-right">Total / Mo</th>
                </tr>
              </thead>
              <tbody>
                {iaasBreakdown.onDemand.tiers.map((tier) => {
                  const isSelected = tier.tierId === selectedOnDemandId;
                  return (
                    <tr key={tier.tierId} className={isSelected ? 'cw-row-highlight' : ''}>
                      <td>
                        <div className="row-wrap">
                          <strong>{tier.tierName}</strong>
                          {isSelected && <Badge tone="blue">Best Tier</Badge>}
                        </div>
                        <span className="cw-subtext">
                          {tier.vcpu} vCPU · {tier.ramGb} GB · ₹{tier.hourlyRateInr}/hr
                        </span>
                      </td>
                      <td className="mono">{tier.effectiveCapacityRps} req/s</td>
                      <td className="mono text-right">{formatNumber(tier.monthlyInstanceHours)}</td>
                      <td className="mono text-right">
                        <strong>{formatInr(tier.totalCostInr)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Reserved IaaS VM Tiers (40% Discount)"
          subtitle={`Selected lowest-cost tier: ${iaasBreakdown.reserved.selectedTierName}`}
          action={<Badge tone="navy">{iaasBreakdown.reserved.selectedTierName} Selected</Badge>}
        >
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">Reserved IaaS Small, Medium, and Large VM comparison</caption>
              <thead>
                <tr>
                  <th scope="col">VM Tier</th>
                  <th scope="col">Peak VMs</th>
                  <th scope="col" className="text-right">Reserved Rate</th>
                  <th scope="col" className="text-right">Total / Mo</th>
                </tr>
              </thead>
              <tbody>
                {iaasBreakdown.reserved.tiers.map((tier) => {
                  const isSelected = tier.tierId === selectedReservedId;
                  return (
                    <tr key={tier.tierId} className={isSelected ? 'cw-row-highlight' : ''}>
                      <td>
                        <div className="row-wrap">
                          <strong>{tier.tierName}</strong>
                          {isSelected && <Badge tone="navy">Best Tier</Badge>}
                        </div>
                        <span className="cw-subtext">
                          {tier.vcpu} vCPU · {tier.ramGb} GB · 720 hrs/mo
                        </span>
                      </td>
                      <td className="mono">{tier.peakInstances}</td>
                      <td className="mono text-right">{formatInr(tier.reservedHourlyRateInr)}/hr</td>
                      <td className="mono text-right">
                        <strong>{formatInr(tier.totalCostInr)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card
        title="Calculation Assumptions & Methodology"
        subtitle="Transparent formulas applied by the CloudWise backend cost engine."
      >
        <ul className="cw-assumptions-list">
          {assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
