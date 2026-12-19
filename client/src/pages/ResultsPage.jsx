import { useState } from 'react';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import { useWorkload } from '../hooks/useWorkload.js';
import { saveScenario } from '../services/api.js';
import { formatInr } from '../utils/formatCurrency.js';
import './ResultsPage.css';

function RecommendationColumn({ title, recommendation }) {
  return (
    <Card
      title={title}
      subtitle={recommendation.ruleApplied || recommendation.priorityRule}
      action={<Badge tone="navy">{recommendation.model}</Badge>}
    >
      <div className="stack-md">
        <div>
          <h3 className="cw-rec-section-title">Why {recommendation.model} Was Selected</h3>
          <p style={{ margin: 0 }}>{recommendation.explanation}</p>
        </div>

        <div>
          <h3 className="cw-rec-section-title">Advantages</h3>
          <ul className="cw-rec-list">
            {recommendation.advantages.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="cw-rec-section-title">Limitations</h3>
          <ul className="cw-rec-list">
            {recommendation.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="cw-rec-section-title">Why Other Options Were Not Selected</h3>
          <ul className="cw-rejected-list">
            {recommendation.rejectedAlternatives.map((alt) => (
              <li key={alt.model} className="cw-rejected-item">
                <span className="cw-rejected-item__model">{alt.model}</span>
                <p className="cw-rejected-item__reason">{alt.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function SaveScenarioCard({ workload }) {
  const [nameInput, setNameInput] = useState(workload.appName || '');
  const [trackedAppName, setTrackedAppName] = useState(workload.appName || '');
  const [saveState, setSaveState] = useState({ status: 'idle', scenario: null, error: '' });
  const [copied, setCopied] = useState(false);

  // Sync default scenario name when a new workload estimate replaces the previous one
  if (workload.appName !== trackedAppName) {
    setTrackedAppName(workload.appName || '');
    setNameInput(workload.appName || '');
    setSaveState({ status: 'idle', scenario: null, error: '' });
    setCopied(false);
  }

  async function handleSave(event) {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setSaveState({
        status: 'error',
        scenario: null,
        error: 'Please enter a scenario name before saving.',
      });
      return;
    }

    setSaveState({ status: 'saving', scenario: null, error: '' });
    setCopied(false);

    try {
      const data = await saveScenario({
        scenarioName: trimmed,
        workload,
      });
      setSaveState({ status: 'saved', scenario: data.scenario, error: '' });
    } catch (error) {
      setSaveState({
        status: 'error',
        scenario: null,
        error: error.message || 'Could not save scenario to MongoDB.',
      });
    }
  }

  const sharePath = saveState.scenario ? `/scenario/${saveState.scenario.id}` : '';
  const shareUrl =
    sharePath && typeof window !== 'undefined' ? `${window.location.origin}${sharePath}` : sharePath;

  async function handleCopyShareUrl() {
    if (!shareUrl || !navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card
      title="Save Scenario to MongoDB Atlas"
      subtitle="Persist this assessment, recommendation, cost comparison, and 24-hour elasticity simulation to share or compare later."
      action={<Badge tone="blue">MongoDB Persistence</Badge>}
    >
      <div className="stack-md">
        <form className="cw-save-form" onSubmit={handleSave} noValidate>
          <div className="cw-save-form__field">
            <label htmlFor="save-scenario-name" style={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Scenario Name
            </label>
            <input
              id="save-scenario-name"
              name="scenarioName"
              type="text"
              maxLength={120}
              required
              className="cw-save-form__input"
              value={nameInput}
              disabled={saveState.status === 'saving'}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" disabled={saveState.status === 'saving'}>
            {saveState.status === 'saving' ? 'Saving Scenario...' : 'Save Scenario'}
          </Button>
        </form>

        {saveState.status === 'error' && (
          <AlertBanner
            tone="warning"
            role="alert"
            title="Unable to Save Scenario"
            message={saveState.error}
          />
        )}

        {saveState.status === 'saved' && saveState.scenario && (
          <div className="stack-sm" role="status" aria-live="polite">
            <AlertBanner
              tone="success"
              title="Scenario Saved Successfully"
              message={`"${saveState.scenario.scenarioName}" is stored in MongoDB and can be opened via its shareable URL.`}
            />
            <div className="cw-share-box">
              <span className="cw-share-url">{shareUrl}</span>
              <div className="row-wrap">
                <Button type="button" variant="outline" size="sm" onClick={handleCopyShareUrl}>
                  {copied ? 'Link Copied!' : 'Copy Shareable Link'}
                </Button>
                <Button to={sharePath} variant="primary" size="sm">
                  Open Scenario Details →
                </Button>
                <Button to="/scenarios" variant="ghost" size="sm">
                  All Scenarios
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function ResultsPage() {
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
          eyebrow="Advisor Results"
          title="Recommendation Results"
          subtitle="Evaluating your workload rules on the CloudWise backend..."
        />
        <Card title="Analyzing Workload">
          <div className="stack-md">
            <progress aria-label="Analyzing workload recommendations" style={{ inlineSize: '100%' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Running service model, deployment model, cost, and elasticity engines...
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
          eyebrow="Advisor Results"
          title="Recommendation Results"
          subtitle="Could not retrieve recommendations from the backend server."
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

  if (!estimateResult) {
    return (
      <div className="stack-lg">
        <PageHeader
          eyebrow="Advisor Results"
          title="Recommendation Results"
          subtitle="Submit a workload assessment to generate rule-based Service Model and Deployment Model recommendations."
          actions={
            <Button to="/assessment" variant="primary">
              Start Workload Assessment
            </Button>
          }
        />

        <Card title="No Assessment Submitted Yet">
          <div className="stack-md">
            <p style={{ margin: 0 }}>
              Complete the 10-input Workload Assessment form to receive transparent IaaS / PaaS / SaaS and Public / Private / Hybrid / Community cloud recommendations from the backend.
            </p>
            <div className="row-wrap">
              <Button to="/assessment" variant="primary">
                Open Workload Assessment
              </Button>
              <Button to="/scenarios" variant="outline">
                View Saved Scenarios
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const { workload, recommendations, costComparison, elasticity, meta } = estimateResult;
  const { serviceModel, deploymentModel } = recommendations;
  const cheapest = costComparison?.cheapestOption;

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow={`Phase ${meta?.phase || 6} · Rule-Based Advisory`}
        title={`Recommendations for ${workload.appName}`}
        subtitle="Generated by the CloudWise backend recommendation, cost, and elasticity engines based on your submitted workload requirements."
        actions={
          <>
            <Button to="/assessment" variant="outline">
              Edit Workload Inputs
            </Button>
            {costComparison && (
              <Button to="/cost-comparison" variant="primary">
                View Cost Comparison →
              </Button>
            )}
            {elasticity && (
              <Button to="/elasticity" variant="secondary">
                Elasticity Simulator →
              </Button>
            )}
            <Button to="/how-we-decide" variant="outline">
              How We Decide
            </Button>
          </>
        }
      />

      <section aria-label="Recommendation Summary" className="grid-4">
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
          label="Scale & Storage"
          value={`${workload.users} users`}
          badge={`${workload.storageGb} GB`}
          badgeTone="neutral"
          meta={`${workload.monthlyTransferGb} GB/mo transfer out`}
        />
        <StatCard
          label="Cheapest Monthly Option"
          value={cheapest ? formatInr(cheapest.totalCostInr) : `Phase ${meta?.phase || 6}`}
          badge={cheapest ? cheapest.name : 'Pending'}
          badgeTone="success"
          meta="Cost estimate only (separate from architectural fit)"
        />
      </section>

      <SaveScenarioCard workload={workload} />

      {cheapest && (
        <AlertBanner
          tone="info"
          title="Cheapest Option vs. Architectural Recommendation"
          message={`The lowest estimated monthly cost is ${cheapest.name} at ${formatInr(cheapest.totalCostInr)}/month (fictional ABES Cloud rates). This does not override your architectural fit (${serviceModel.model} · ${deploymentModel.model}).`}
          action={
            <Button to="/cost-comparison" variant="primary" size="sm">
              Compare All 5 Models →
            </Button>
          }
        />
      )}

      <div className="grid-2">
        <RecommendationColumn
          title="Cloud Service Model Recommendation"
          recommendation={serviceModel}
        />
        <RecommendationColumn
          title="Cloud Deployment Model Recommendation"
          recommendation={deploymentModel}
        />
      </div>

      <Card
        title="Submitted Workload Constraints"
        subtitle="Exact input flags evaluated by the backend recommendation service."
      >
        <div className="table-scroll">
          <table className="cw-table">
            <caption className="sr-only">Submitted workload constraint values</caption>
            <thead>
              <tr>
                <th scope="col">Constraint / Input</th>
                <th scope="col">Submitted Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Application Type</td>
                <td>{workload.appType === 'ready_made' ? 'Ready-made software' : 'Custom application'}</td>
              </tr>
              <tr>
                <td>OS-level Control Required</td>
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
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
