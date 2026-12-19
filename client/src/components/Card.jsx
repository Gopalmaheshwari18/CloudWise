import './ui.css';

export default function Card({
  title,
  subtitle,
  action,
  variant = 'default',
  className = '',
  children,
}) {
  const variantClass = variant !== 'default' ? `cw-card--${variant}` : '';

  return (
    <section className={`cw-card ${variantClass} ${className}`.trim()}>
      {(title || subtitle || action) && (
        <header className="cw-card__header">
          <div>
            {title && <h2 className="cw-card__title">{title}</h2>}
            {subtitle && <p className="cw-card__subtitle">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
