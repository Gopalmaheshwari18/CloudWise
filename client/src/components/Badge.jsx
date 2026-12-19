import './ui.css';

export default function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span className={`cw-badge cw-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  );
}
