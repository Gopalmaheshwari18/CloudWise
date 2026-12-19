import Badge from './Badge.jsx';
import Card from './Card.jsx';
import './ui.css';

export default function StatCard({ label, value, meta, badge, badgeTone = 'blue' }) {
  return (
    <Card className="cw-stat">
      <div className="cw-stat__top">
        <span className="cw-stat__label">{label}</span>
        {badge && <Badge tone={badgeTone}>{badge}</Badge>}
      </div>
      <div className="cw-stat__value">{value}</div>
      {meta && <p className="cw-stat__meta">{meta}</p>}
    </Card>
  );
}
