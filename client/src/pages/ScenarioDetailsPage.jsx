import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { fetchScenarioById } from '../services/api.js';
import { formatInr, formatNumber } from '../utils/formatCurrency.js';
import './CostComparisonPage.css';
import './ElasticityPage.css';
import './ResultsPage.css';

function formatTimestamp(isoString) {
  if (!isoString) return 'Unknown date';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function ScenarioDetailsPage() {
  const { id } = useParams();
  const [state, setState] = useState({
    status: 'loading',
    scenario: null,
    error: '',
    errorStatus: null,
  });
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [copied, setCopied] = useState(false);

  const loadScenario = useCallback(async () => {
    setState({ status: 'loading', scenario: null, error: '', errorStatus: null });
    setCopied(false);

    try {
      const data = await fetchScenarioById(id);
      const scenario = data?.scenario || null;
      setState({ status: 'ready', scenario, error: '', errorStatus: null });
      setSelectedProfileId(scenario?.elasticity?.activeProfileId || 'paas');
    } catch (error) {
      setState({
        status: 'error',
        scenario: null,
        error: error.message || 'Unable to load scenario details.',
        errorStatus: error.status || null,
      });
    }
  }, [id]);

  useEffect(() => {
    let active = true;

    fetchScenarioById(id)
      .then((data) => {
        if (!active) return;
        const scenario = data?.scenario || null;
        setState({ status: 'ready', scenario, error: '', errorStatus: null });
        setSelectedProfileId(scenario?.elasticity?.activeProfileId || 'paas');
      })
      .catch((error) => {
        if (!active) return;
        setState({
          status: 'error',
          scenario: null,
          error: error.message || 'Unable to load scenario details.',
          errorStatus: error.status || null,
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function handleCopyShareLink() {
    if (typeof window === 'undefined' || !navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (state.status === 'loading') {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Saved Scenario"
          title="Loading Scenario Details"
          subtitle="Fetching persisted assessment from MongoDB Atlas..."
        />
        <Card title="Loading Scenario">
          <div className="stack-md">
            <progress aria-label="Loading scenario details" style={{ inlineSize: '100%' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Retrieving recommendations, cost comparison, and elasticity simulation...
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (state.status === 'error' || !state.scenario) {
    const isNotFound = state.errorStatus === 404 || state.errorStatus === 400;
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Saved Scenario"
          title={isNotFound ? 'Scenario Not Found' : 'Unable to Load Scenario'}
          subtitle="Check the scenario link or return to Saved Scenarios."
          actions={
            <Button to="/scenarios" variant="primary">
              Back to Saved Scenarios
            </Button>
          }
        />
        <AlertBanner
          tone="warning"
          role="alert"
          title={
            state.errorStatus === 503
              ? 'MongoDB Disconnected'
              : isNotFound
                ? 'Invalid or Missing Scenario'
                : 'Request Error'
          }
          message={state.error || 'The requested scenario could not be found.'}
          action={
            state.errorStatus === 503 ? (
              <Button type="button" variant="primary" size="sm" onClick={loadScenario}>
                Retry
              </Button>
            ) : (
              <Button to="/scenarios" variant="outline" size="sm">
                View All Scenarios
              </Button>
            )
          }
        />
      </div>
    );
  }

  const { scenario } = state;
  const { workload, recommendations, costComparison, elasticity } = scenario;
  const { serviceModel, deploymentModel } = recommendations;
  const cheapest = costComparison.cheapestOption;

  const activeSim =
    elasticity.profiles[selectedProfileId] ||
    elasticity.profiles[elasticity.activeProfileId];
  const profileEntries = Object.values(elasticity.profiles);

  const costChartData = costComparison.models.map((m) => ({
    name: m.shortName,
    Compute: m.computeCostInr,
    Storage: m.storageCostInr,
    'Data Transfer': m.transferCostInr,
  }));

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow={`Saved Scenario · ${formatTimestamp(scenario.createdAt)}`}
        title={scenario.scenarioName}
        subtitle={`Application: ${workload.appName} · ${formatNumber(workload.users)} users · Persisted in MongoDB Atlas`}
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleCopyShareLink}>
              {copied ? 'Link Copied!' : 'Copy Shareable Link'}
            </Button>
            <Button to={`/compare?first=${scenario.id}`} variant="primary">
              Compare With Another →
            </Button>
            <Button to="/scenarios" variant="outline">
              All Scenarios
            </Button>
          </>
        }
      />

      <section aria-label="Saved Scenario Summary" className="grid-4">
        <StatCard
          label="Service Model"
          value={serviceModel.model}
          badge="Recommended"
          badgeTone="blue"
          meta={serviceModel.ruleApplied}
        />
        <StatCard
          label="Deployment Model"
          value={deploymentModel.model}
          badge="Priority Match"
          badgeTone="navy"
          meta={deploymentModel.priorityRule}
        />
        <StatCard
          label="Cheapest Monthly Cost"
          value={formatInr(cheapest.totalCostInr)}
          badge={cheapest.name}
          badgeTone="success"
          meta="ABES Cloud fictional rate card"
        />
        <StatCard
          label="Elasticity Savings"
          value={formatInr(activeSim.summary.savingsInr)}
          badge={`${activeSim.summary.slaBreachHours} SLA hr${activeSim.summary.slaBreachHours === 1 ? '' : 's'}`}
          badgeTone={activeSim.summary.slaBreachHours > 0 ? 'warning' : 'success'}
          meta={`${activeSim.label} (${activeSim.summary.savingsPercent}% saved)`}
        />
      </section>

      <div className="grid-2">
        <Card
          title="Service Model Recommendation"
          subtitle={serviceModel.ruleApplied}
          action={<Badge tone="navy">{serviceModel.model}</Badge>}
        >
          <div className="stack-md">
            <p style={{ margin: 0 }}>{serviceModel.explanation}</p>
            <div>
              <h3 className="cw-rec-section-title">Advantages</h3>
              <ul className="cw-rec-list">
                {serviceModel.advantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="cw-rec-section-title">Why Other Models Were Not Selected</h3>
              <ul className="cw-rejected-list">
                {serviceModel.rejectedAlternatives.map((alt) => (
                  <li key={alt.model} className="cw-rejected-item">
                    <span className="cw-rejected-item__model">{alt.model}</span>
                    <p className="cw-rejected-item__reason">{alt.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Card
          title="Deployment Model Recommendation"
          subtitle={deploymentModel.priorityRule}
          action={<Badge tone="navy">{deploymentModel.model}</Badge>}
        >
          <div className="stack-md">
            <p style={{ margin: 0 }}>{deploymentModel.explanation}</p>
            <div>
              <h3 className="cw-rec-section-title">Advantages</h3>
              <ul className="cw-rec-list">
                {deploymentModel.advantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="cw-rec-section-title">Why Other Models Were Not Selected</h3>
              <ul className="cw-rejected-list">
                {deploymentModel.rejectedAlternatives.map((alt) => (
                  <li key={alt.model} className="cw-rejected-item">
                    <span className="cw-rejected-item__model">{alt.model}</span>
                    <p className="cw-rejected-item__reason">{alt.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Five-Model Monthly Cost Comparison"
        subtitle={`Peak workload: ${costComparison.peakRps} req/s · Storage: ${workload.storageGb} GB · Transfer: ${workload.monthlyTransferGb} GB`}
      >
        <div className="stack-lg">
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">Saved scenario monthly cost comparison</caption>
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
                {costComparison.models.map((model) => {
                  const isCheapest = model.id === cheapest.id;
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

          <div className="cw-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costChartData} margin={{ top: 12, right: 16, left: 12, bottom: 8 }}>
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
        </div>
      </Card>

      <Card
        title="24-Hour Elasticity Simulation"
        subtitle={`Profile: ${activeSim.label} · 1-hour scale-up delay, immediate scale-down`}
      >
        <div className="stack-lg">
          <div className="cw-profile-bar" role="group" aria-label="Elastic compute profiles">
            {profileEntries.map((profile) => {
              const isSelected = profile.profileId === activeSim.profileId;
              return (
                <button
                  key={profile.profileId}
                  type="button"
                  className="cw-profile-btn"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedProfileId(profile.profileId)}
                >
                  {profile.label}
                </button>
              );
            })}
          </div>

          <div className="grid-4">
            <StatCard
              label="Fixed Peak Cost"
              value={formatInr(activeSim.summary.fixedProvisioningCostInr)}
              meta={`${activeSim.summary.peakRequiredInstances} peak instances`}
            />
            <StatCard
              label="Elastic Cost"
              value={formatInr(activeSim.summary.elasticProvisioningCostInr)}
              meta={`${formatNumber(activeSim.summary.elasticMonthlyInstanceHours)} inst-hrs/mo`}
            />
            <StatCard
              label="Waste % (Fixed)"
              value={`${activeSim.summary.overprovisioningWastePercent}%`}
              meta={`Saves ${formatInr(activeSim.summary.savingsInr)} (${activeSim.summary.savingsPercent}%)`}
            />
            <StatCard
              label="SLA & Unserved"
              value={`${activeSim.summary.slaBreachHours} SLA hrs`}
              meta={`${formatNumber(activeSim.summary.totalUnservedRequests)} unserved reqs`}
            />
          </div>

          <div className="cw-elastic-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeSim.hourly} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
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
                  name="Desired Instances"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
                <Line
                  type="stepAfter"
                  dataKey="availableInstances"
                  name="Available Instances (1h Delay)"
                  stroke="#0b1b34"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      <Card title="Workload Inputs Snapshot" subtitle="Original workload parameters saved with this scenario.">
        <div className="table-scroll">
          <table className="cw-table">
            <caption className="sr-only">Saved workload assessment parameters</caption>
            <thead>
              <tr>
                <th scope="col">Parameter</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Application Name</td>
                <td>{workload.appName}</td>
              </tr>
              <tr>
                <td>Users</td>
                <td>{formatNumber(workload.users)}</td>
              </tr>
              <tr>
                <td>Application Type</td>
                <td>{workload.appType === 'ready_made' ? 'Ready-made software' : 'Custom application'}</td>
              </tr>
              <tr>
                <td>OS-Level Control Required</td>
                <td>{workload.requiresOsControl ? 'Yes' : 'No'}</td>
              </tr>
              <tr>
                <td>Data Must Stay on Campus</td>
                <td>{workload.dataMustStayOnCampus ? 'Yes' : 'No'}</td>
              </tr>
              <tr>
                <td>Shared Across Multiple Institutions</td>
                <td>{workload.sharedAcrossInstitutions ? 'Yes' : 'No'}</td>
              </tr>
              <tr>
                <td>Non-Sensitive Workloads on Public Cloud</td>
                <td>{workload.nonSensitivePublicCloud ? 'Yes' : 'No'}</td>
              </tr>
              <tr>
                <td>Storage / Monthly Transfer Out</td>
                <td>
                  {workload.storageGb} GB / {workload.monthlyTransferGb} GB
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
