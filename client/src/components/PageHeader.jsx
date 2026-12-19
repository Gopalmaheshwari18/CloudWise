import './ui.css';

export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="cw-page-header">
      <div>
        {eyebrow && <span className="cw-page-header__eyebrow">{eyebrow}</span>}
        <h1 className="cw-page-header__title">{title}</h1>
        {subtitle && <p className="cw-page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="row-wrap">{actions}</div>}
    </div>
  );
}
