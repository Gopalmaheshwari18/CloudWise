import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { useWorkload } from '../hooks/useWorkload.js';
import './ResultsPage.css';

const SERVICE_MODEL_RULES = [
  {
    order: 'Rule 1 (Highest Priority)',
    condition: 'OS-level control required = Yes',
    outcome: 'IaaS',
    rationale:
      'Virtual machines are required whenever root/OS access, custom kernel settings, or system-level packages are needed—even if a ready-made software stack is being self-hosted.',
  },
  {
    order: 'Rule 2',
    condition: 'Application type = Custom application AND OS-level control = No',
    outcome: 'PaaS',
    rationale:
      'Teams writing custom code without needing OS administration benefit from managed runtimes, automatic OS patching, and streamlined deployment.',
  },
  {
    order: 'Rule 3',
    condition: 'Application type = Ready-made software AND OS-level control = No',
    outcome: 'SaaS',
    rationale:
      'Off-the-shelf software without OS customization is best delivered as a managed per-user service with zero infrastructure maintenance.',
  },
];

const DEPLOYMENT_MODEL_RULES = [
  {
    priority: 'Priority 1',
    shared: 'Yes',
    campus: 'Any (Yes or No)',
    publicNonSensitive: 'Any (Yes or No)',
    outcome: 'Community Cloud',
    explanation:
      'Multi-institution sharing always takes top priority because shared governance and pooled infrastructure cannot be met by a single-tenant Private Cloud or purely commercial Public Cloud.',
  },
  {
    priority: 'Priority 2',
    shared: 'No',
    campus: 'Yes',
    publicNonSensitive: 'No',
    outcome: 'Private Cloud',
    explanation:
      'Campus data residency paired with a restriction against running non-sensitive workloads on public cloud requires all compute and storage to remain isolated on dedicated private infrastructure.',
  },
  {
    priority: 'Priority 3',
    shared: 'No',
    campus: 'Yes',
    publicNonSensitive: 'Yes',
    outcome: 'Hybrid Cloud',
    explanation:
      'Sensitive data stays safely on campus/private systems while non-sensitive application tiers or traffic bursts run on elastic public cloud resources.',
  },
  {
    priority: 'Priority 4',
    shared: 'No',
    campus: 'No',
    publicNonSensitive: 'Yes',
    outcome: 'Public Cloud',
    explanation:
      'With no campus residency constraint, no institutional sharing, and permission to use public cloud, Public Cloud offers maximum elasticity and zero hardware ownership.',
  },
  {
    priority: 'Priority 5',
    shared: 'No',
    campus: 'No',
    publicNonSensitive: 'No',
    outcome: 'Private Cloud',
    explanation:
      'Even without a campus residency rule, prohibiting public cloud usage means workloads must run on dedicated Private Cloud infrastructure.',
  },
];

export default function HowWeDecidePage() {
  const { estimateResult } = useWorkload();

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Transparent Rule Engine"
        title="How We Decide"
        subtitle="CloudWise never uses random or black-box recommendations. Every suggestion follows deterministic rules evaluated on the backend."
        actions={
          <>
            <Button to="/assessment" variant="primary">
              Start Workload Assessment
            </Button>
            {estimateResult && (
              <Button to="/results" variant="outline">
                View Latest Results
              </Button>
            )}
          </>
        }
      />

      <AlertBanner
        tone="info"
        title="Cost vs. Fit Separation"
        message="CloudWise intentionally separates architectural fit (Service & Deployment rules below) from cost estimates. The cheapest hosting model is highlighted in cost comparisons, but never forced as the recommended architecture if it violates control or residency rules."
      />

      <Card
        title="1. Cloud Service Model Decision Rules"
        subtitle="Evaluated sequentially in strict order so conflicting flags resolve predictably."
      >
        <div className="stack-sm">
          {SERVICE_MODEL_RULES.map((rule) => (
            <div key={rule.order} className="cw-rule-step">
              <div className="cw-rule-step__header">
                <strong>{rule.order}</strong>
                <Badge tone="blue">{rule.outcome}</Badge>
              </div>
              <div className="mono" style={{ fontSize: '0.85rem', color: 'var(--navy-800)' }}>
                {rule.condition}
              </div>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                {rule.rationale}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="2. Cloud Deployment Model Priority Order"
        subtitle="Evaluated from Priority 1 to Priority 5. The first matching rule determines the deployment model."
      >
        <div className="stack-md">
          <div className="table-scroll">
            <table className="cw-table">
              <caption className="sr-only">
                Deployment model priority matrix across institutional sharing, campus residency, and public cloud permission
              </caption>
              <thead>
                <tr>
                  <th scope="col">Priority</th>
                  <th scope="col">Shared Across Institutions</th>
                  <th scope="col">Data Must Stay on Campus</th>
                  <th scope="col">Non-Sensitive on Public Cloud</th>
                  <th scope="col">Recommended Model</th>
                </tr>
              </thead>
              <tbody>
                {DEPLOYMENT_MODEL_RULES.map((row) => (
                  <tr key={row.priority}>
                    <td>
                      <strong>{row.priority}</strong>
                    </td>
                    <td>{row.shared}</td>
                    <td>{row.campus}</td>
                    <td>{row.publicNonSensitive}</td>
                    <td>
                      <Badge tone="navy">{row.outcome}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="stack-sm">
            {DEPLOYMENT_MODEL_RULES.map((row) => (
              <div key={row.priority} className="cw-rule-step">
                <div className="cw-rule-step__header">
                  <strong>
                    {row.priority} → {row.outcome}
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                  {row.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
