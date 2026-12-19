import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';

const RATE_CARD_ROWS = [
  { option: 'IaaS Small VM', spec: '2 vCPU · 4 GB RAM · 100 req/s', pricing: '₹4 / hour' },
  { option: 'IaaS Medium VM', spec: '4 vCPU · 8 GB RAM · 200 req/s', pricing: '₹8 / hour' },
  { option: 'IaaS Large VM', spec: '8 vCPU · 16 GB RAM · 400 req/s', pricing: '₹16 / hour' },
  { option: 'Reserved IaaS', spec: 'Same VM capacities · 720 hrs/month', pricing: '40% off On-Demand' },
  { option: 'PaaS Instance', spec: '150 req/s per managed instance', pricing: '₹6 / instance-hour' },
  { option: 'SaaS Subscription', spec: 'Unlimited requests (rate card)', pricing: '₹150 / user / month' },
  {
    option: 'On-Premise Server',
    spec: '400 req/s · ₹2,40,000 over 36 mo + upkeep',
    pricing: '₹9,666.67 / server / mo',
  },
  { option: 'Storage & Data Transfer', spec: 'Persistent storage / Egress bandwidth', pricing: '₹2/GB mo · ₹5/GB out' },
];

export default function AboutPage() {
  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Problem 2 · Hackathon Specification"
        title="About CloudWise"
        subtitle="A transparent cloud service model advisor, cost estimator, and 24-hour elasticity simulator powered by the fictional ABES Cloud rate card."
        actions={
          <Button to="/assessment" variant="primary">
            Start Workload Assessment
          </Button>
        }
      />

      <AlertBanner
        tone="info"
        title="Simulated Pricing Disclaimer"
        message="All infrastructure prices and capacities come from the fictional ABES Cloud rate card for educational and hackathon evaluation purposes. No real cloud billing or paid accounts are used."
      />

      <div className="grid-2">
        <Card title="What CloudWise Solves" subtitle="Helping startups avoid guesswork and over-provisioning.">
          <div className="stack-sm">
            <p>
              Early-stage teams often pick cloud hosting by intuition—either paying for oversized VMs all day or choosing SaaS/PaaS without checking compliance and scale-up behavior.
            </p>
            <p>
              CloudWise evaluates technical control needs, campus/institutional data boundaries, storage, egress, and 24-hour traffic curves on the backend to deliver reproducible recommendations.
            </p>
            <div className="row-wrap">
              <Badge tone="blue">React + Vite</Badge>
              <Badge tone="navy">Node.js + Express</Badge>
              <Badge tone="neutral">MongoDB Atlas Free Tier</Badge>
            </div>
          </div>
        </Card>

        <Card title="System Parameters" subtitle="Consistent rules enforced across all backend calculations.">
          <ul className="stack-sm" style={{ paddingInlineStart: '1.25rem', margin: 0 }}>
            <li>
              <strong>Target Utilization:</strong> 70% (<code className="mono">Effective Capacity = Instance Capacity × 0.70</code>).
            </li>
            <li>
              <strong>Minimum Provisioning:</strong> At least 1 instance per hour.
            </li>
            <li>
              <strong>Scale-Up Delay:</strong> 1 hour (instances requested in hour <em>h</em> become available in hour <em>h+1</em>).
            </li>
            <li>
              <strong>Monthly Billing Period:</strong> 720 hours (30 days × 24 hours).
            </li>
            <li>
              <strong>Zero-Cost Architecture:</strong> Built for Vercel (frontend), Render (backend), and MongoDB Atlas Free Tier.
            </li>
          </ul>
        </Card>
      </div>

      <Card
        title="ABES Cloud Fictional Rate Card"
        subtitle="Centralized in the backend configuration (server/src/config/cloudConfig.js)."
        action={
          <Button to="/how-we-decide" variant="outline" size="sm">
            Read Recommendation Rules
          </Button>
        }
      >
        <div className="table-scroll">
          <table className="cw-table">
            <caption className="sr-only">ABES Cloud Rate Card reference values</caption>
            <thead>
              <tr>
                <th scope="col">Model / Resource</th>
                <th scope="col">Specification</th>
                <th scope="col">Rate</th>
              </tr>
            </thead>
            <tbody>
              {RATE_CARD_ROWS.map((row) => (
                <tr key={row.option}>
                  <td>
                    <strong>{row.option}</strong>
                  </td>
                  <td>{row.spec}</td>
                  <td className="mono">{row.pricing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
