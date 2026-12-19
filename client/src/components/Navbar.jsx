import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import './Navbar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/assessment', label: 'Assessment' },
  { to: '/results', label: 'Results' },
  { to: '/cost-comparison', label: 'Cost Comparison' },
  { to: '/elasticity', label: 'Elasticity' },
  { to: '/scenarios', label: 'Scenarios' },
  { to: '/compare', label: 'Compare' },
  { to: '/how-we-decide', label: 'How We Decide' },
  { to: '/about', label: 'About' },
];

export default function Navbar({ health }) {
  const [openForPath, setOpenForPath] = useState(null);
  const location = useLocation();
  const menuOpen = openForPath === location.pathname;

  // Allow Escape key to close the mobile menu
  useEffect(() => {
    if (!menuOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenForPath(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const statusLabel =
    health.state === 'connected'
      ? 'API Connected'
      : health.state === 'checking'
        ? 'API Checking'
        : 'API Offline';

  const statusDetail =
    health.state === 'connected' && health.data
      ? `· P${health.data.problem} · DB: ${health.data.database?.status}`
      : '';

  return (
    <header className="cw-header">
      <div className="container cw-header__inner">
        <Link to="/" className="cw-brand">
          <span className="cw-brand__mark" aria-hidden="true">
            CW
          </span>
          <span>CloudWise</span>
        </Link>

        <nav
          id="primary-navigation"
          aria-label="Primary"
          className={`cw-nav ${menuOpen ? 'cw-nav--open' : ''}`}
        >
          <ul className="cw-nav__list">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className="cw-nav__link"
                  onClick={() => setOpenForPath(null)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="cw-header__controls">
          <button
            type="button"
            className={`cw-status-pill cw-status-pill--${health.state}`}
            onClick={health.refresh}
            title={
              health.state === 'error'
                ? `Backend disconnected: ${health.error}. Click to retry.`
                : 'Backend health status. Click to refresh.'
            }
            aria-label={`Backend status: ${statusLabel}. Click to refresh.`}
          >
            <span className="cw-status-pill__dot" aria-hidden="true" />
            <span>{statusLabel}</span>
            {statusDetail && <span className="cw-status-pill__detail">{statusDetail}</span>}
          </button>

          <button
            type="button"
            className="cw-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setOpenForPath((prev) => (prev === location.pathname ? null : location.pathname))}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {menuOpen ? (
                <path d="M18 6L6 18M6 6l12 12" />
              ) : (
                <path d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
            <span>{menuOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
