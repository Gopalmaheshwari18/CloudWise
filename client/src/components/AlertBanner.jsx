import './ui.css';

export default function AlertBanner({
  title,
  message,
  tone = 'info',
  action,
  role = 'status',
}) {
  return (
    <div className={`cw-alert cw-alert--${tone}`} role={role}>
      <div className="cw-alert__content">
        {title && <span className="cw-alert__title">{title}</span>}
        {message && <span>{message}</span>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
