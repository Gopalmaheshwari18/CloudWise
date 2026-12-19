import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function PhasePlaceholderPage({
  phase,
  title,
  subtitle,
  plannedFeatures = [],
}) {
  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow={`Scheduled for ${phase}`}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            <Button to="/dashboard" variant="outline">
              Back to Dashboard
            </Button>
            <Button to="/about" variant="ghost">
              About CloudWise
            </Button>
          </>
        }
      />

      <AlertBanner
        tone="info"
        title="Phase 2 UI Foundation Active"
        message={`This route is wired into the application shell. Its interactive workflow and backend integration will be built in ${phase}.`}
      />

      <Card
        title="Planned Scope for This Module"
        action={<Badge tone="blue">{phase}</Badge>}
      >
        <ul className="stack-sm" style={{ paddingInlineStart: '1.25rem', margin: 0 }}>
          {plannedFeatures.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
