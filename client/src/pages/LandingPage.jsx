import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import './LandingPage.css';

const CAPABILITIES = [
  {
    badge: 'Decision Engine',
    title: 'Service & Deployment Advisor',
    description:
      'Transparent, rule-based recommendations across IaaS, PaaS, and SaaS plus Public, Private, Hybrid, and Community deployment models.',
    to: '/how-we-decide',
    cta: 'View Decision Rules',
  },
  {
    badge: 'ABES Rate Card',
    title: '5-Option Cost Comparison',
    description:
      'Side-by-side monthly breakdown comparing On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise with compute, storage, and transfer.',
    to: '/cost-comparison',
    cta: 'Explore Cost View',
  },
  {
    badge: '24-Hour Simulation',
    title: 'Elastic Scaling & SLA Simulator',
    description:
      'Models hourly traffic, 70% target utilization, and 1-hour scale-up delay to measure waste savings and pinpoint SLA breach hours.',
    to: '/elasticity',
    cta: 'Open Simulator',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'Describe Your Workload',
    detail:
      'Enter users, application type, compliance constraints, storage, data transfer, and a 24-hour RPS pattern (or load a preset template).',
  },
  {
    step: '2',
    title: 'Review Architecture & Costs',
    detail:
      'Receive rule-based service and deployment advice alongside a transparent monthly breakdown across all five ABES Cloud hosting options.',
  },
  {
    step: '3',
    title: 'Simulate Elasticity & Compare',
    detail:
      'Inspect fixed vs. elastic scaling over 24 hours, save scenarios to MongoDB Atlas, share links, and compare any two options side by side.',
  },
];

export default function LandingPage() {
  return (
    <div className="stack-lg">
      <section className="cw-hero" aria-labelledby="hero-heading">
        <div>
          <span className="cw-hero__eyebrow">Problem 2 · Cloud Architecture &amp; FinOps Advisor</span>
          <h1 id="hero-heading" className="cw-hero__title">
            Choose the right cloud model before you overspend.
          </h1>
          <p className="cw-hero__lead">
            CloudWise helps startups and student engineering teams evaluate workloads, compare five hosting models on the ABES Cloud rate card, and simulate 24-hour elastic scaling with full transparency.
          </p>
          <div className="row-wrap">
            <Button to="/assessment" variant="primary" size="lg">
              Start Workload Assessment
            </Button>
            <Button to="/dashboard" variant="outline" size="lg">
              Open Dashboard Preview
            </Button>
          </div>
        </div>

        <aside className="cw-hero__panel" aria-label="ABES Cloud System Parameters">
          <h2 className="cw-hero__panel-title">System Baseline</h2>
          <ul className="cw-hero__metrics">
            <li className="cw-hero__metric-item">
              <span className="cw-hero__metric-label">Target Utilization</span>
              <span className="cw-hero__metric-val">70%</span>
            </li>
            <li className="cw-hero__metric-item">
              <span className="cw-hero__metric-label">Scale-Up Delay</span>
              <span className="cw-hero__metric-val">1 hour</span>
            </li>
            <li className="cw-hero__metric-item">
              <span className="cw-hero__metric-label">Minimum Provisioned</span>
              <span className="cw-hero__metric-val">1 instance / hr</span>
            </li>
            <li className="cw-hero__metric-item">
              <span className="cw-hero__metric-label">Monthly Billing Window</span>
              <span className="cw-hero__metric-val">720 hours</span>
            </li>
            <li className="cw-hero__metric-item">
              <span className="cw-hero__metric-label">Rate Card Currency</span>
              <span className="cw-hero__metric-val">INR (₹) Simulated</span>
            </li>
          </ul>
        </aside>
      </section>

      <section aria-labelledby="capabilities-heading" className="stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 id="capabilities-heading" style={{ margin: 0 }}>
            Core Advisor Capabilities
          </h2>
          <Button to="/about" variant="ghost" size="sm">
            View ABES Rate Card &amp; Architecture →
          </Button>
        </div>

        <div className="grid-3">
          {CAPABILITIES.map((item) => (
            <Card key={item.title} className="stack-md">
              <div>
                <Badge tone="blue">{item.badge}</Badge>
              </div>
              <div>
                <h3 className="cw-feature-title">{item.title}</h3>
                <p className="cw-feature-text">{item.description}</p>
              </div>
              <div style={{ marginBlockStart: 'auto' }}>
                <Button to={item.to} variant="outline" size="sm">
                  {item.cta}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card
        title="How CloudWise Works"
        subtitle="Three transparent steps from workload inputs to saved infrastructure decisions."
      >
        <div className="grid-3">
          {WORKFLOW_STEPS.map((item) => (
            <div key={item.step}>
              <span className="cw-step-num" aria-hidden="true">
                {item.step}
              </span>
              <h3 className="cw-feature-title">{item.title}</h3>
              <p className="cw-feature-text">{item.detail}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
