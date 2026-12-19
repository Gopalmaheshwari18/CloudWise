import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Card from './components/Card.jsx';
import Layout from './components/Layout.jsx';
import { WorkloadProvider } from './context/WorkloadContext.jsx';
import AboutPage from './pages/AboutPage.jsx';
import AssessmentPage from './pages/AssessmentPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import HowWeDecidePage from './pages/HowWeDecidePage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import PhasePlaceholderPage from './pages/PhasePlaceholderPage.jsx';
import ResultsPage from './pages/ResultsPage.jsx';
import ScenariosPage from './pages/ScenariosPage.jsx';

// Lazy-load Recharts-heavy pages to keep the initial landing bundle lightweight
const CostComparisonPage = lazy(() => import('./pages/CostComparisonPage.jsx'));
const ElasticityPage = lazy(() => import('./pages/ElasticityPage.jsx'));
const ScenarioDetailsPage = lazy(() => import('./pages/ScenarioDetailsPage.jsx'));
const CompareScenariosPage = lazy(() => import('./pages/CompareScenariosPage.jsx'));

const ROUTE_TITLES = {
  '/': 'Home | CloudWise',
  '/dashboard': 'Dashboard | CloudWise',
  '/assessment': 'Workload Assessment | CloudWise',
  '/results': 'Recommendation Results | CloudWise',
  '/cost-comparison': 'Monthly Cost Comparison | CloudWise',
  '/elasticity': 'Elasticity Simulator | CloudWise',
  '/scenarios': 'Saved Scenarios | CloudWise',
  '/compare': 'Compare Scenarios | CloudWise',
  '/how-we-decide': 'How We Decide | CloudWise',
  '/about': 'About CloudWise | CloudWise',
};

function DocumentTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith('/scenario/')) {
      document.title = 'Scenario Details | CloudWise';
      return;
    }
    document.title = ROUTE_TITLES[pathname] || 'CloudWise';
  }, [pathname]);

  return null;
}

function PageLoadingFallback() {
  return (
    <Card title="Loading View">
      <progress aria-label="Loading page content" style={{ inlineSize: '100%' }} />
    </Card>
  );
}

function App() {
  return (
    <BrowserRouter>
      <DocumentTitleUpdater />
      <WorkloadProvider>
        <Layout>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/assessment" element={<AssessmentPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/how-we-decide" element={<HowWeDecidePage />} />
              <Route path="/cost-comparison" element={<CostComparisonPage />} />
              <Route path="/elasticity" element={<ElasticityPage />} />
              <Route path="/scenarios" element={<ScenariosPage />} />
              <Route path="/scenario/:id" element={<ScenarioDetailsPage />} />
              <Route path="/compare" element={<CompareScenariosPage />} />
              <Route
                path="*"
                element={
                  <PhasePlaceholderPage
                    phase="Navigation"
                    title="Page Not Found"
                    subtitle="The requested CloudWise route does not exist."
                    plannedFeatures={['Use the navigation bar or return to the Dashboard to continue.']}
                  />
                }
              />
            </Routes>
          </Suspense>
        </Layout>
      </WorkloadProvider>
    </BrowserRouter>
  );
}

export default App;
