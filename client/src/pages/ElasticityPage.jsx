import { useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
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
import './ElasticityPage.css';

export default function ElasticityPage() {
  const {
    submittedAssessment,
    estimateResult,
    estimateStatus,
    estimateError,
    runEstimate,
  } = useWorkload();

  const [manualProfileId, setManualProfileId] = useState('');

  if (estimateStatus === 'loading') {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Phase 6 · Elasticity Simulator"
          title="24-Hour Elasticity Simulator"
          subtitle="Simulating hourly scaling, 1-hour scale-up delay, and SLA capacity on the backend..."
        />
        <Card title="Running 24-Hour Simulation">
          <div className="stack-md">
            <progress aria-label="Running elasticity simulation" style={{ inlineSize: '100%' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Evaluating desired vs. available instances across all elastic profiles...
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
          eyebrow="Phase 6 · Elasticity Simulator"
          title="24-Hour Elasticity Simulator"
          subtitle="Could not retrieve elasticity simulation results from the backend server."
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

  if (!estimateResult?.elasticity) {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Phase 6 · Elasticity Simulator"
          title="24-Hour Elasticity Simulator"
          subtitle="Submit a workload assessment to simulate elastic scaling, 1-hour scale-up delay, savings, and SLA breaches."
          actions={
            <Button to="/assessment" variant="primary">
              Start Workload Assessment
            </Button>
          }
        />
        <Card title="No Elasticity Simulation Available Yet">
          <div className="stack-md">
            <p style={{ margin: 0 }}>
              Complete the Workload Assessment form to analyze how your 24-hour request curve behaves under fixed peak provisioning versus elastic scaling.
            </p>
            <div className="row-wrap">
              <Button to="/assessment" variant="primary">
                Open Workload Assessment
              </Button>
              <Button to="/about" variant="outline">
                View System Parameters
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const { workload, elasticity } = estimateResult;
  const profileEntries = Object.values(elasticity.profiles);
  const selectedId =
    manualProfileId && elasticity.profiles[manualProfileId]
      ? manualProfileId
      : elasticity.activeProfileId;
  const activeSim = elasticity.profiles[selectedId];
  const { summary, hourly, events } = activeSim;

  const hasBreaches = summary.slaBreachHours > 0 || summary.demandOverCapacityHours > 0;

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Phase 6 · 24-Hour Elastic Scaling"
        title={`Elasticity Simulator — ${workload.appName}`}
        subtitle="Backend simulation comparing fixed peak provisioning against hourly elastic scaling with a 1-hour scale-up delay and immediate scale-down."
        actions={
          <>
            <Button to="/cost-comparison" variant="outline">
              ← Cost Comparison
            </Button>
            <Button to="/results" variant="outline">
              Recommendations
            </Button>
            <Button to="/assessment" variant="primary">
              Edit Workload
            </Button>
          </>
        }
      />

      <Card
        title="Select Elastic Compute Profile"
        subtitle="All four profiles are precomputed on the backend using ABES Cloud rates and 70% target utilization."
        action={
          <Badge tone="blue">
            Active: {activeSim.label} (₹{activeSim.hourlyRateInr}/hr)
          </Badge>
        }
      >
        <div className="cw-profile-bar" role="group" aria-label="Elastic compute profiles">
          {profileEntries.map((profile) => {
            const isSelected = profile.profileId === selectedId;
            const isDefault = profile.profileId === elasticity.activeProfileId;
            return (
              <button
                key={profile.profileId}
                type="button"
                className="cw-profile-btn"
                aria-pressed={isSelected}
                onClick={() => setManualProfileId(profile.profileId)}
              >
                <span>{profile.label}</span>
                {isDefault && <Badge tone="blue">Default</Badge>}
              </button>
            );
          })}
        </div>
      </Card>

      {hasBreaches ? (
        <AlertBanner
          tone="warning"
          role="status"
          title="SLA & Capacity Violations Detected (Never Hidden)"
          message={`Due to the 1-hour scale-up delay (and starting at 1 instance at 00:00), this profile experiences ${summary.slaBreachHours} hour(s) above 70% SLA capacity and ${summary.demandOverCapacityHours} hour(s) above 100% physical capacity (${formatNumber(summary.totalUnservedRequests)} unserved requests).`}
        />
      ) : (
        <AlertBanner
          tone="success"
          role="status"
          title="Zero SLA Breaches Across All 24 Hours"
          message="Available capacity met or exceeded 70% SLA target capacity for every hour of the day."
        />
      )}

      <section aria-label="Elasticity Key Metrics" className="grid-4">
        <StatCard
          label="Peak Requirement"
          value={`${summary.peakRequiredInstances} inst`}
          badge={`${activeSim.effectiveCapacityPerInstanceRps} req/s SLA`}
          badgeTone="blue"
          meta={`Nominal: ${activeSim.nominalCapacityPerInstanceRps} req/s per instance`}
        />
        <StatCard
          label="Elastic Savings"
          value={formatInr(summary.savingsInr)}
          badge={`${summary.savingsPercent}% saved`}
          badgeTone="success"
          meta={`${formatInr(summary.fixedProvisioningCostInr)} fixed vs ${formatInr(summary.elasticProvisioningCostInr)} elastic`}
        />
        <StatCard
          label="Over-Provision Waste"
          value={`${summary.overprovisioningWastePercent}%`}
          badge="Fixed Peak"
          badgeTone="neutral"
          meta={`${formatNumber(summary.fixedMonthlyInstanceHours)} fixed vs ${formatNumber(summary.elasticMonthlyInstanceHours)} elastic inst-hrs`}
        />
        <StatCard
          label="SLA & Unserved Load"
          value={`${summary.slaBreachHours} SLA hr${summary.slaBreachHours === 1 ? '' : 's'}`}
          badge={`${summary.demandOverCapacityHours} >100% cap`}
          badgeTone={hasBreaches ? 'warning' : 'success'}
          meta={`${formatNumber(summary.totalUnservedRequests)} unserved requests/day`}
        />
      </section>

      <div className="grid-2">
        <Card
          title="Desired vs. Available vs. Fixed Instances"
          subtitle="Shows the 1-hour scale-up lag versus immediate scale-down over 24 hours."
        >
          <div className="cw-elastic-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourly} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hourLabel" tick={{ fill: '#334155', fontSize: 11 }} interval={2} />
                <YAxis allowDecimals={false} tick={{ fill: '#334155', fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="stepAfter"
                  dataKey="fixedInstances"
                  name="Fixed Peak Instances"
                  stroke="#64748b"
                  strokeDasharray="5 5"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="stepAfter"
                  dataKey="desiredInstances"
                  name="Desired Instances (70% SLA)"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
                <Line
                  type="stepAfter"
                  dataKey="availableInstances"
                  name="Available Instances (1h Scale-Up Delay)"
                  stroke="#0b1b34"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Incoming Traffic vs. Actual Capacity (req/s)"
          subtitle="Distinguishes 70% target SLA capacity from 100% physical nominal capacity."
        >
          <div className="cw-elastic-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={hourly} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hourLabel" tick={{ fill: '#334155', fontSize: 11 }} interval={2} />
                <YAxis tick={{ fill: '#334155', fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="incomingRps"
                  name="Incoming Traffic (req/s)"
                  fill="#dbeafe"
                  stroke="#2563eb"
                  strokeWidth={2}
                />
                <Line
                  type="stepAfter"
                  dataKey="targetCapacityRps"
                  name="70% SLA Capacity (req/s)"
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="stepAfter"
                  dataKey="nominalCapacityRps"
                  name="100% Nominal Capacity (req/s)"
                  stroke="#0b1b34"
                  dot={false}
                  strokeWidth={2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card
          title="Fixed Peak vs. Elastic Provisioning"
          subtitle="30-day (720-hour) compute cost comparison for the selected profile."
        >
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">Comparison between fixed peak and elastic provisioning</caption>
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  <th scope="col" className="text-right">Fixed Peak</th>
                  <th scope="col" className="text-right">Elastic Scaling</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Provisioned Instances</td>
                  <td className="mono text-right">{summary.peakRequiredInstances} constant</td>
                  <td className="mono text-right">1 to {summary.peakRequiredInstances} dynamic</td>
                </tr>
                <tr>
                  <td>Monthly Instance-Hours</td>
                  <td className="mono text-right">{formatNumber(summary.fixedMonthlyInstanceHours)}</td>
                  <td className="mono text-right">{formatNumber(summary.elasticMonthlyInstanceHours)}</td>
                </tr>
                <tr>
                  <td>Monthly Compute Cost</td>
                  <td className="mono text-right">{formatInr(summary.fixedProvisioningCostInr)}</td>
                  <td className="mono text-right">
                    <strong>{formatInr(summary.elasticProvisioningCostInr)}</strong>
                  </td>
                </tr>
                <tr>
                  <td>Monthly Savings</td>
                  <td className="mono text-right">₹0.00 (Baseline)</td>
                  <td className="mono text-right">
                    <strong>
                      {formatInr(summary.savingsInr)} ({summary.savingsPercent}%)
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td>70% SLA Breach Hours / Day</td>
                  <td className="mono text-right">0 hrs</td>
                  <td className="mono text-right">{summary.slaBreachHours} hrs</td>
                </tr>
                <tr>
                  <td>Unserved Requests / Day</td>
                  <td className="mono text-right">0</td>
                  <td className="mono text-right">{formatNumber(summary.totalUnservedRequests)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Scaling Event Timeline"
          subtitle="Effective hourly boundary for every scale-up (1h delayed) and scale-down (immediate)."
          action={<Badge tone="neutral">{events.length} Events</Badge>}
        >
          {events.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No scaling events occurred. Capacity remained steady at 1 instance across all 24 hours.
            </p>
          ) : (
            <ul className="cw-timeline-list">
              {events.map((ev) => (
                <li key={`${ev.hour}-${ev.type}`} className="cw-timeline-item">
                  <div className="cw-timeline-item__top">
                    <strong>
                      {ev.hourLabel} — {ev.fromInstances} → {ev.toInstances} instances
                    </strong>
                    <Badge tone={ev.type === 'scale_up' ? 'blue' : 'neutral'}>
                      {ev.type === 'scale_up' ? `Scale-Up (+${ev.delta})` : `Scale-Down (-${ev.delta})`}
                    </Badge>
                  </div>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{ev.note}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="24-Hour Simulation Breakdown"
        subtitle="Hourly demand, desired vs. available instances, SLA target vs. nominal ceiling, and unserved request volume."
      >
        <div className="table-scroll">
          <table className="cw-table">
            <caption className="sr-only">Hourly elasticity simulation details for 00:00 through 23:00</caption>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col" className="text-right">Incoming RPS</th>
                <th scope="col" className="text-right">Desired Inst</th>
                <th scope="col" className="text-right">Available Inst</th>
                <th scope="col" className="text-right">70% SLA Cap</th>
                <th scope="col" className="text-right">100% Cap</th>
                <th scope="col" className="text-right">Unserved Reqs</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {hourly.map((row) => {
                const rowClass = row.isDemandOverCapacity
                  ? 'cw-row-overcap'
                  : row.isSlaBreach
                    ? 'cw-row-breach'
                    : '';

                return (
                  <tr key={row.hour} className={rowClass}>
                    <td className="mono">
                      <strong>{row.hourLabel}</strong>
                    </td>
                    <td className="mono text-right">{row.incomingRps}</td>
                    <td className="mono text-right">{row.desiredInstances}</td>
                    <td className="mono text-right">
                      <strong>{row.availableInstances}</strong>
                    </td>
                    <td className="mono text-right">{row.targetCapacityRps}</td>
                    <td className="mono text-right">{row.nominalCapacityRps}</td>
                    <td className="mono text-right">{formatNumber(row.unservedRequests)}</td>
                    <td>
                      {row.isDemandOverCapacity ? (
                        <Badge tone="danger">Over 100% Cap</Badge>
                      ) : row.isSlaBreach ? (
                        <Badge tone="warning">70% SLA Breach</Badge>
                      ) : (
                        <Badge tone="success">Within SLA</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Simulation Rules & Assumptions"
        subtitle="Explicit model rules applied by the backend elasticity service."
      >
        <ul className="stack-sm" style={{ paddingInlineStart: '1.25rem', margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          {elasticity.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
