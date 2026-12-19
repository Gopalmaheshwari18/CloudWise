import { Link } from 'react-router-dom';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import Navbar from './Navbar.jsx';
import './Layout.css';

export default function Layout({ children }) {
  const health = useBackendHealth();

  return (
    <div className="cw-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar health={health} />

      <main id="main-content" className="cw-main container" tabIndex={-1}>
        {children}
      </main>

      <footer className="cw-footer">
        <div className="container cw-footer__inner">
          <div>
            <span className="cw-footer__brand">CloudWise</span> · Problem 2 — Cloud Service Model &amp; Cost Optimization Advisor (ABES Cloud Rate Card)
          </div>
          <div className="cw-footer__links">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/assessment">Workload Assessment</Link>
            <Link to="/how-we-decide">How We Decide</Link>
            <Link to="/about">About CloudWise</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
