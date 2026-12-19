import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import { compareScenarios, fetchScenarios } from '../services/api.js';
import { formatInr, formatNumber } from '../utils/formatCurrency.js';
import './CompareScenariosPage.css';

function getActiveElasticSim(scenario) {
  const activeId = scenario?.elasticity?.activeProfileId || 'paas';
  return scenario?.elasticity?.profiles?.[activeId] || null;
}

function getModelTotal(scenario, modelId) {
  const found = scenario?.costComparison?.models?.find((m) => m.id === modelId);
  return found ? formatInr(found.totalCostInr) : '—';
}

export default function CompareScenariosPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryFirst = searchParams.get('first') || '';
  const querySecond = searchParams.get('second') || '';

  const [listState, setListState] = useState({
    status: 'loading',
    scenarios: [],
    error: '',
    errorStatus: null,
  });

  const queryKey = `${queryFirst}|${querySecond}`;
  const [selectionState, setSelectionState] = useState({
    forQueryKey: queryKey,
    first: queryFirst,
    second: querySecond,
  });

  const firstId = selectionState.forQueryKey === queryKey ? selectionState.first : queryFirst;
  const secondId = selectionState.forQueryKey === queryKey ? selectionState.second : querySecond;

  const [compareState, setCompareState] = useState({
    status: queryFirst && querySecond ? 'loading' : 'idle',
    first: null,
    second: null,
    error: '',
    errorStatus: null,
  });

  const loadList = useCallback(async () => {
    setListState((prev) => ({ ...prev, status: 'loading', error: '', errorStatus: null }));
    try {
      const data = await fetchScenarios();
      const scenarios = Array.isArray(data?.scenarios) ? data.scenarios : [];
      setListState({ status: 'ready', scenarios, error: '', errorStatus: null });
    } catch (error) {
      setListState({
        status: 'error',
        scenarios: [],
        error: error.message || 'Unable to load scenarios list.',
        errorStatus: error.status || null,
      });
    }
  }, []);

  const runComparison = useCallback(
    async (idA, idB) => {
      if (!idA || !idB) {
        setCompareState({
          status: 'error',
          first: null,
          second: null,
          error: 'Please select two scenarios to compare.',
          errorStatus: 400,
        });
        return;
      }
      if (idA === idB) {
        setCompareState({
          status: 'error',
          first: null,
          second: null,
          error: 'Cannot compare a scenario with itself. Please choose two different scenarios.',
          errorStatus: 400,
        });
        return;
      }

      setCompareState({
        status: 'loading',
        first: null,
        second: null,
        error: '',
        errorStatus: null,
      });

      try {
        const result = await compareScenarios(idA, idB);
        setCompareState({
          status: 'ready',
          first: result.first,
          second: result.second,
          error: '',
          errorStatus: null,
        });
      } catch (error) {
        setCompareState({
          status: 'error',
          first: null,
          second: null,
          error: error.message || 'Failed to compare scenarios.',
          errorStatus: error.status || null,
        });
        if (error.status === 404) {
          void loadList();
        }
      }
    },
    [loadList]
  );

  useEffect(() => {
    let active = true;

    fetchScenarios()
      .then((data) => {
        if (!active) return;
        const scenarios = Array.isArray(data?.scenarios) ? data.scenarios : [];
        setListState({ status: 'ready', scenarios, error: '', errorStatus: null });
      })
      .catch((error) => {
        if (!active) return;
        setListState({
          status: 'error',
          scenarios: [],
          error: error.message || 'Unable to load scenarios list.',
          errorStatus: error.status || null,
        });
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!queryFirst || !querySecond || queryFirst === querySecond) {
      return undefined;
    }

    let active = true;

    compareScenarios(queryFirst, querySecond)
      .then((result) => {
        if (!active) return;
        setCompareState({
          status: 'ready',
          first: result.first,
          second: result.second,
          error: '',
          errorStatus: null,
        });
      })
      .catch((error) => {
        if (!active) return;
        setCompareState({
          status: 'error',
          first: null,
          second: null,
          error: error.message || 'Failed to compare scenarios.',
          errorStatus: error.status || null,
        });
        if (error.status === 404) {
          void loadList();
        }
      });

    return () => {
      active = false;
    };
  }, [queryFirst, querySecond, loadList]);

  const effectiveCompareState =
    queryFirst && querySecond && queryFirst === querySecond
      ? {
          status: 'error',
          first: null,
          second: null,
          error: 'Cannot compare a scenario with itself. Please choose two different scenarios.',
          errorStatus: 400,
        }
      : compareState;

  function handleSubmitCompare(event) {
    event.preventDefault();
    if (!firstId || !secondId || firstId === secondId) {
      void runComparison(firstId, secondId);
      return;
    }
    setCompareState({
      status: 'loading',
      first: null,
      second: null,
      error: '',
      errorStatus: null,
    });
    setSearchParams({ first: firstId, second: secondId });
  }

  const firstSim = getActiveElasticSim(effectiveCompareState.first);
  const secondSim = getActiveElasticSim(effectiveCompareState.second);

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Phase 7 · Side-by-Side Comparison"
        title="Compare Scenarios"
        subtitle="Select any two saved CloudWise scenarios from MongoDB Atlas to compare workload profile, recommendations, monthly costs, and elasticity behavior."
        actions={
          <>
            <Button to="/scenarios" variant="outline">
              Saved Scenarios
            </Button>
            <Button to="/assessment" variant="primary">
              New Assessment
            </Button>
          </>
        }
      />

      {listState.status === 'loading' && (
        <Card title="Loading Available Scenarios">
          <progress aria-label="Loading saved scenarios list" style={{ inlineSize: '100%' }} />
        </Card>
      )}

      {listState.status === 'error' && (
        <AlertBanner
          tone="warning"
          role="alert"
          title={listState.errorStatus === 503 ? 'MongoDB Disconnected' : 'Unable to Load Scenarios'}
          message={listState.error}
          action={
            <Button type="button" variant="primary" size="sm" onClick={loadList}>
              Retry
            </Button>
          }
        />
      )}

      {listState.status === 'ready' && listState.scenarios.length < 2 && (
        <Card title="At Least Two Saved Scenarios Required">
          <div className="stack-md">
            <p style={{ margin: 0 }}>
              You currently have {listState.scenarios.length} saved scenario{listState.scenarios.length === 1 ? '' : 's'}. Save at least two assessments from the Results page to compare them side by side.
            </p>
            <div className="row-wrap">
              <Button to="/assessment" variant="primary">
                Run Workload Assessment
              </Button>
              <Button to="/scenarios" variant="outline">
                Manage Saved Scenarios
              </Button>
            </div>
          </div>
        </Card>
      )}

      {listState.status === 'ready' && listState.scenarios.length >= 2 && (
        <Card
          title="Select Scenarios to Compare"
          subtitle="Choose Scenario A and Scenario B below, or pass ?first=<id>&second=<id> in the URL."
        >
          <form className="cw-compare-controls" onSubmit={handleSubmitCompare}>
            <div className="cw-select-field">
              <label htmlFor="compare-first">Scenario A</label>
              <select
                id="compare-first"
                className="cw-select"
                value={firstId}
                onChange={(e) =>
                  setSelectionState({
                    forQueryKey: queryKey,
                    first: e.target.value,
                    second: secondId,
                  })
                }
              >
                <option value="">-- Select first scenario --</option>
                {listState.scenarios.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.scenarioName} ({item.serviceModel} · {item.deploymentModel})
                  </option>
                ))}
              </select>
            </div>

            <div className="cw-select-field">
              <label htmlFor="compare-second">Scenario B</label>
              <select
                id="compare-second"
                className="cw-select"
                value={secondId}
                onChange={(e) =>
                  setSelectionState({
                    forQueryKey: queryKey,
                    first: firstId,
                    second: e.target.value,
                  })
                }
              >
                <option value="">-- Select second scenario --</option>
                {listState.scenarios.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.scenarioName} ({item.serviceModel} · {item.deploymentModel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Button type="submit" variant="primary" disabled={effectiveCompareState.status === 'loading'}>
                {effectiveCompareState.status === 'loading' ? 'Comparing...' : 'Compare Scenarios'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {effectiveCompareState.status === 'error' && (
        <AlertBanner
          tone="warning"
          role="alert"
          title="Comparison Notice"
          message={effectiveCompareState.error}
        />
      )}

      {effectiveCompareState.status === 'ready' && effectiveCompareState.first && effectiveCompareState.second && (
        <div className="stack-lg">
          <section aria-label="Comparison Highlights" className="grid-2">
            <StatCard
              label="Scenario A"
              value={effectiveCompareState.first.scenarioName}
              badge={`${effectiveCompareState.first.recommendations.serviceModel.model} · ${effectiveCompareState.first.recommendations.deploymentModel.model}`}
              badgeTone="blue"
              meta={`Cheapest: ${effectiveCompareState.first.costComparison.cheapestOption.name} (${formatInr(effectiveCompareState.first.costComparison.cheapestOption.totalCostInr)}/mo)`}
            />
            <StatCard
              label="Scenario B"
              value={effectiveCompareState.second.scenarioName}
              badge={`${effectiveCompareState.second.recommendations.serviceModel.model} · ${effectiveCompareState.second.recommendations.deploymentModel.model}`}
              badgeTone="navy"
              meta={`Cheapest: ${effectiveCompareState.second.costComparison.cheapestOption.name} (${formatInr(effectiveCompareState.second.costComparison.cheapestOption.totalCostInr)}/mo)`}
            />
          </section>

          <Card title="Workload & Recommendation Comparison">
            <div className="table-scroll">
              <table className="cw-table">
                <caption className="sr-only">Side-by-side workload and recommendation comparison</caption>
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    <th scope="col">{effectiveCompareState.first.scenarioName}</th>
                    <th scope="col">{effectiveCompareState.second.scenarioName}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Application Name</td>
                    <td>{effectiveCompareState.first.workload.appName}</td>
                    <td>{effectiveCompareState.second.workload.appName}</td>
                  </tr>
                  <tr>
                    <td>Users</td>
                    <td className="mono">{formatNumber(effectiveCompareState.first.workload.users)}</td>
                    <td className="mono">{formatNumber(effectiveCompareState.second.workload.users)}</td>
                  </tr>
                  <tr>
                    <td>Application Type</td>
                    <td>
                      {effectiveCompareState.first.workload.appType === 'ready_made'
                        ? 'Ready-made software'
                        : 'Custom application'}
                    </td>
                    <td>
                      {effectiveCompareState.second.workload.appType === 'ready_made'
                        ? 'Ready-made software'
                        : 'Custom application'}
                    </td>
                  </tr>
                  <tr>
                    <td>Peak RPS / Storage / Transfer</td>
                    <td className="mono">
                      {effectiveCompareState.first.costComparison.peakRps} req/s · {effectiveCompareState.first.workload.storageGb} GB · {effectiveCompareState.first.workload.monthlyTransferGb} GB
                    </td>
                    <td className="mono">
                      {effectiveCompareState.second.costComparison.peakRps} req/s · {effectiveCompareState.second.workload.storageGb} GB · {effectiveCompareState.second.workload.monthlyTransferGb} GB
                    </td>
                  </tr>
                  <tr>
                    <td>Recommended Service Model</td>
                    <td>
                      <Badge tone="blue">{effectiveCompareState.first.recommendations.serviceModel.model}</Badge>
                    </td>
                    <td>
                      <Badge tone="blue">{effectiveCompareState.second.recommendations.serviceModel.model}</Badge>
                    </td>
                  </tr>
                  <tr>
                    <td>Recommended Deployment Model</td>
                    <td>
                      <Badge tone="navy">{effectiveCompareState.first.recommendations.deploymentModel.model}</Badge>
                    </td>
                    <td>
                      <Badge tone="navy">{effectiveCompareState.second.recommendations.deploymentModel.model}</Badge>
                    </td>
                  </tr>
                  <tr>
                    <td>Details Link</td>
                    <td>
                      <Button to={`/scenario/${effectiveCompareState.first.id}`} variant="outline" size="sm">
                        Open Scenario A
                      </Button>
                    </td>
                    <td>
                      <Button to={`/scenario/${effectiveCompareState.second.id}`} variant="outline" size="sm">
                        Open Scenario B
                      </Button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Monthly Cost & 24-Hour Elasticity Comparison">
            <div className="table-scroll">
              <table className="cw-table">
                <caption className="sr-only">Side-by-side monthly cost and elasticity comparison</caption>
                <thead>
                  <tr>
                    <th scope="col">Metric / Option</th>
                    <th scope="col" className="text-right">{effectiveCompareState.first.scenarioName}</th>
                    <th scope="col" className="text-right">{effectiveCompareState.second.scenarioName}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="cw-row-highlight">
                    <td>
                      <strong>Cheapest Hosting Option</strong>
                    </td>
                    <td className="mono text-right">
                      <strong>
                        {formatInr(effectiveCompareState.first.costComparison.cheapestOption.totalCostInr)}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {effectiveCompareState.first.costComparison.cheapestOption.name}
                      </div>
                    </td>
                    <td className="mono text-right">
                      <strong>
                        {formatInr(effectiveCompareState.second.costComparison.cheapestOption.totalCostInr)}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {effectiveCompareState.second.costComparison.cheapestOption.name}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>On-Demand IaaS (Best Tier)</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.first, 'on-demand-iaas')}</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.second, 'on-demand-iaas')}</td>
                  </tr>
                  <tr>
                    <td>Reserved IaaS (Best Tier)</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.first, 'reserved-iaas')}</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.second, 'reserved-iaas')}</td>
                  </tr>
                  <tr>
                    <td>PaaS (Managed)</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.first, 'paas')}</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.second, 'paas')}</td>
                  </tr>
                  <tr>
                    <td>SaaS (Per User)</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.first, 'saas')}</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.second, 'saas')}</td>
                  </tr>
                  <tr>
                    <td>On-Premise</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.first, 'on-premise')}</td>
                    <td className="mono text-right">{getModelTotal(effectiveCompareState.second, 'on-premise')}</td>
                  </tr>
                  <tr>
                    <td>Active Elastic Profile</td>
                    <td className="text-right">{firstSim?.label || '—'}</td>
                    <td className="text-right">{secondSim?.label || '—'}</td>
                  </tr>
                  <tr>
                    <td>Elastic Monthly Savings</td>
                    <td className="mono text-right">
                      {firstSim
                        ? `${formatInr(firstSim.summary.savingsInr)} (${firstSim.summary.savingsPercent}%)`
                        : '—'}
                    </td>
                    <td className="mono text-right">
                      {secondSim
                        ? `${formatInr(secondSim.summary.savingsInr)} (${secondSim.summary.savingsPercent}%)`
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>Over-Provision Waste %</td>
                    <td className="mono text-right">
                      {firstSim ? `${firstSim.summary.overprovisioningWastePercent}%` : '—'}
                    </td>
                    <td className="mono text-right">
                      {secondSim ? `${secondSim.summary.overprovisioningWastePercent}%` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>70% SLA Breach Hours / Unserved Reqs</td>
                    <td className="mono text-right">
                      {firstSim
                        ? `${firstSim.summary.slaBreachHours} hrs / ${formatNumber(firstSim.summary.totalUnservedRequests)}`
                        : '—'}
                    </td>
                    <td className="mono text-right">
                      {secondSim
                        ? `${secondSim.summary.slaBreachHours} hrs / ${formatNumber(secondSim.summary.totalUnservedRequests)}`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
