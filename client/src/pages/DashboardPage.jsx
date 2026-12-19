import { useEffect, useState } from 'react';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import { useWorkload } from '../hooks/useWorkload.js';
import { fetchScenarios } from '../services/api.js';
import { formatInr, formatNumber } from '../utils/formatCurrency.js';
import { SAMPLE_DASHBOARD_PREVIEW } from '../utils/sampleDashboardData.js';
import './DashboardPage.css';

function buildLiveHourlyWindows(hourly) {
  const windows = [
    { label: '00:00 – 05:00', start: 0, end: 5 },
    { label: '06:00 – 11:00', start: 6, end: 11 },
    { label: '12:00 – 17:00', start: 12, end: 17 },
    { label: '18:00 – 23:00', start: 18, end: 23 },
  ];

  return windows.map((w) => {
    const slice = hourly.slice(w.start, w.end + 1);
    const peakWindowRps = Math.max(...slice.map((h) => h.incomingRps));
    const peakWindowInst = Math.max(...slice.map((h) => h.availableInstances));
    return {
      window: w.label,
      rps: peakWindowRps,
      availableInstances: peakWindowInst,
    };
  });
}

export default function DashboardPage() {
  const { estimateResult } = useWorkload();
  const [savedCount, setSavedCount] = useState(null);

  useEffect(() => {
    let active = true;

    fetchScenarios()
      .then((data) => {
        if (!active) return;
        setSavedCount(typeof data?.count === 'number' ? data.count : 0);
      })
      .catch(() => {
        if (!active) return;
        setSavedCount(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const isLive = Boolean(
    estimateResult?.workload &&
      estimateResult?.recommendations &&
      estimateResult?.costComparison &&
      estimateResult?.elasticity
  );

  const preview = SAMPLE_DASHBOARD_PREVIEW;

  let headerMeta;
  let kpis;
  let costRows;
  let costSubtitle;
  let hourlyWindows;

  if (isLive) {
    const { workload, recommendations, costComparison, elasticity } = estimateResult;
    const activeSim = elasticity.profiles[elasticity.activeProfileId];
    const cheapest = costComparison.cheapestOption;

    headerMeta = {
      title: `Live Assessment Active: ${workload.appName}`,
      message: `Showing live backend recommendations, 5-model ABES Cloud estimates, and 24-hour elasticity results for ${formatNumber(workload.users)} users.`,
    };

    kpis = [
      {
        label: 'Service Model',
        value: recommendations.serviceModel.model,
        badge: 'Live',
        badgeTone: 'blue',
        meta: recommendations.serviceModel.ruleApplied,
      },
      {
        label: 'Deployment Model',
        value: recommendations.deploymentModel.model,
        badge: 'Live',
        badgeTone: 'navy',
        meta: recommendations.deploymentModel.priorityRule,
      },
      {
        label: 'Lowest Monthly Cost',
        value: formatInr(cheapest.totalCostInr),
        badge: cheapest.name,
        badgeTone: 'success',
        meta: 'Includes storage & data transfer',
      },
      {
        label: '24h Elastic Savings',
        value: formatInr(activeSim.summary.savingsInr),
        badge: `${activeSim.summary.slaBreachHours} SLA hr${activeSim.summary.slaBreachHours === 1 ? '' : 's'}`,
        badgeTone: activeSim.summary.slaBreachHours > 0 ? 'warning' : 'success',
        meta: `Peak traffic: ${costComparison.peakRps} req/s (${activeSim.label})`,
      },
    ];

    costRows = costComparison.models.map((m) => ({
      model: m.name,
      note:
        typeof m.monthlyInstanceHours === 'number'
          ? `${formatNumber(m.monthlyInstanceHours)} instance-hours/mo`
          : m.sizingSummary,
      compute: formatInr(m.computeCostInr),
      total: formatInr(m.totalCostInr),
    }));

    costSubtitle = `Peak ${costComparison.peakRps} req/s · ${workload.storageGb} GB storage · ${workload.monthlyTransferGb} GB transfer out.`;
    hourlyWindows = buildLiveHourlyWindows(activeSim.hourly);
  } else {
    headerMeta = {
      title: 'Sample Preview (No Active Assessment Yet)',
      message: `Showing static sample figures for "${preview.workloadName}". Submit a Workload Assessment to view live backend recommendations, cost comparisons, and elasticity data here.`,
    };

    kpis = [
      {
        label: 'Service Model',
        value: preview.serviceModel,
        badge: 'Sample',
        badgeTone: 'warning',
        meta: 'Managed application runtime',
      },
      {
        label: 'Deployment Model',
        value: preview.deploymentModel,
        badge: 'Sample',
        badgeTone: 'warning',
        meta: 'Sensitive data kept private',
      },
      {
        label: 'Lowest Monthly Cost',
        value: preview.cheapestMonthlyCostLabel,
        badge: preview.cheapestOption,
        badgeTone: 'blue',
        meta: 'Includes storage & data transfer',
      },
      {
        label: '24h Elastic Savings',
        value: preview.elasticSavingsLabel,
        badge: preview.slaBreachHoursLabel,
        badgeTone: 'neutral',
        meta: `Peak traffic: ${preview.peakRpsLabel}`,
      },
    ];

    costRows = preview.costSnapshot;
    costSubtitle = preview.assumptionsNote;
    hourlyWindows = preview.hourlyPreview;
  }

  const maxWindowRps = Math.max(1, ...hourlyWindows.map((slot) => slot.rps));

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Advisor Overview"
        title="CloudWise Dashboard"
        subtitle="Central workspace for workload assessments, service & deployment recommendations, cost comparisons, and 24-hour elasticity insights."
        actions={
          <>
            <Button to="/assessment" variant="primary">
              New Workload Assessment
            </Button>
            <Button to="/scenarios" variant="outline">
              Saved Scenarios{savedCount !== null ? ` (${savedCount})` : ''}
            </Button>
          </>
        }
      />

      <AlertBanner
        tone={isLive ? 'info' : 'warning'}
        title={headerMeta.title}
        message={headerMeta.message}
        action={
          isLive ? (
            <Button to="/results" variant="primary" size="sm">
              Open Full Results →
            </Button>
          ) : (
            <Button to="/assessment" variant="outline" size="sm">
              Run Assessment
            </Button>
          )
        }
      />

      <section aria-label={isLive ? 'Live Key Metrics' : 'Sample Key Metrics'} className="grid-4">
        {kpis.map((kpi) => (
          <StatCard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            badge={kpi.badge}
            badgeTone={kpi.badgeTone}
            meta={kpi.meta}
          />
        ))}
      </section>

      <div className="grid-2">
        <Card
          title={isLive ? 'Monthly Cost Snapshot' : 'Monthly Cost Snapshot (Sample Preview)'}
          subtitle={costSubtitle}
          action={
            <Button to="/cost-comparison" variant="ghost" size="sm">
              Full Comparison →
            </Button>
          }
        >
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">
                Monthly cost comparison across five hosting models
              </caption>
              <thead>
                <tr>
                  <th scope="col">Hosting Option</th>
                  <th scope="col">Compute</th>
                  <th scope="col">Total / Month</th>
                </tr>
              </thead>
              <tbody>
                {costRows.map((row) => (
                  <tr key={row.model}>
                    <td>
                      <strong>{row.model}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.note}</div>
                    </td>
                    <td className="mono">{row.compute}</td>
                    <td className="mono">
                      <strong>{row.total}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="stack-lg">
          <Card
            title={isLive ? '24-Hour Traffic & Capacity Windows' : '24-Hour Traffic & Capacity Preview'}
            subtitle={
              isLive
                ? 'Peak RPS and provisioned instances across 6-hour windows.'
                : 'Sample 6-hour workload windows illustrating elastic instance demand.'
            }
            action={
              <Button to="/elasticity" variant="ghost" size="sm">
                Open Simulator →
              </Button>
            }
          >
            <div className="stack-sm">
              {hourlyWindows.map((slot) => {
                const widthPct = Math.round((slot.rps / maxWindowRps) * 100);
                return (
                  <div key={slot.window} className="cw-bar-row">
                    <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {slot.window}
                    </span>
                    <div className="cw-bar-track" aria-hidden="true">
                      <div className="cw-bar-fill" style={{ inlineSize: `${widthPct}%` }} />
                    </div>
                    <Badge tone="neutral">
                      {slot.rps} req/s · {slot.availableInstances} inst
                    </Badge>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Quick Workspace Actions" subtitle="Jump directly to any module in CloudWise.">
            <div className="cw-action-list">
              <div className="cw-action-row">
                <div>
                  <strong>Workload Assessment</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Enter traffic, users, and compliance rules
                  </div>
                </div>
                <Button to="/assessment" variant="primary" size="sm">
                  Open
                </Button>
              </div>
              <div className="cw-action-row">
                <div>
                  <strong>Saved Scenarios</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {savedCount !== null
                      ? `${savedCount} saved scenario${savedCount === 1 ? '' : 's'} in MongoDB Atlas`
                      : 'Browse, share, or compare persisted workloads'}
                  </div>
                </div>
                <Button to="/scenarios" variant="outline" size="sm">
                  View
                </Button>
              </div>
              <div className="cw-action-row">
                <div>
                  <strong>Compare Scenarios</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Side-by-side comparison of saved workloads
                  </div>
                </div>
                <Button to="/compare" variant="outline" size="sm">
                  Compare
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
