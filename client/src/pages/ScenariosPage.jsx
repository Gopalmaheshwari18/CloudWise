import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { deleteScenario, fetchScenarios } from '../services/api.js';
import { formatInr, formatNumber } from '../utils/formatCurrency.js';
import './ScenariosPage.css';

function formatCreatedDate(isoString) {
  if (!isoString) return 'Unknown date';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function ScenariosPage() {
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', scenarios: [], error: '', errorStatus: null });
  const [selectedIds, setSelectedIds] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const dialogRef = useRef(null);

  const loadScenarios = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: '', errorStatus: null }));
    try {
      const data = await fetchScenarios();
      const list = Array.isArray(data?.scenarios) ? data.scenarios : [];
      setState({ status: 'ready', scenarios: list, error: '', errorStatus: null });
      setSelectedIds((prev) => prev.filter((id) => list.some((item) => item.id === id)));
    } catch (error) {
      setState({
        status: 'error',
        scenarios: [],
        error: error.message || 'Failed to load saved scenarios.',
        errorStatus: error.status || null,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetchScenarios()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.scenarios) ? data.scenarios : [];
        setState({ status: 'ready', scenarios: list, error: '', errorStatus: null });
      })
      .catch((error) => {
        if (!active) return;
        setState({
          status: 'error',
          scenarios: [],
          error: error.message || 'Failed to load saved scenarios.',
          errorStatus: error.status || null,
        });
      });

    return () => {
      active = false;
    };
  }, []);

  function toggleCompareSelection(id) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return prev;
      }
      return [...prev, id];
    });
  }

  function handleOpenDeleteDialog(scenario) {
    setDeleteError('');
    setPendingDelete(scenario);
    dialogRef.current?.showModal();
  }

  function handleCloseDeleteDialog() {
    if (isDeleting) return;
    dialogRef.current?.close();
    setPendingDelete(null);
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteScenario(pendingDelete.id);
      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.filter((s) => s.id !== pendingDelete.id),
      }));
      setSelectedIds((prev) => prev.filter((id) => id !== pendingDelete.id));
      dialogRef.current?.close();
      setPendingDelete(null);
    } catch (error) {
      setDeleteError(error.message || 'Failed to delete scenario.');
    } finally {
      setIsDeleting(false);
    }
  }

  function handleCompareSelected() {
    if (selectedIds.length !== 2) return;
    const params = new URLSearchParams({
      first: selectedIds[0],
      second: selectedIds[1],
    });
    navigate(`/compare?${params.toString()}`);
  }

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Phase 7 · MongoDB Persistence"
        title="Saved Scenarios"
        subtitle="Review saved CloudWise assessments stored in MongoDB Atlas, share scenario URLs, or select any two scenarios to compare side by side."
        actions={
          <>
            <Button type="button" variant="outline" onClick={loadScenarios} disabled={state.status === 'loading'}>
              Refresh List
            </Button>
            <Button to="/assessment" variant="primary">
              New Workload Assessment
            </Button>
          </>
        }
      />

      {deleteError && (
        <AlertBanner
          tone="warning"
          role="alert"
          title="Delete Failed"
          message={deleteError}
        />
      )}

      {state.status === 'loading' && (
        <Card title="Loading Saved Scenarios">
          <div className="stack-md">
            <progress aria-label="Loading saved scenarios" style={{ inlineSize: '100%' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Fetching saved scenarios from MongoDB Atlas...
            </p>
          </div>
        </Card>
      )}

      {state.status === 'error' && (
        <AlertBanner
          tone="warning"
          role="alert"
          title={state.errorStatus === 503 ? 'MongoDB Disconnected' : 'Unable to Load Scenarios'}
          message={state.error}
          action={
            <Button type="button" variant="primary" size="sm" onClick={loadScenarios}>
              Retry
            </Button>
          }
        />
      )}

      {state.status === 'ready' && state.scenarios.length === 0 && (
        <Card title="No Saved Scenarios Yet">
          <div className="stack-md">
            <p style={{ margin: 0 }}>
              Run a Workload Assessment and click <strong>Save Scenario</strong> on the Results page to persist your first scenario in MongoDB Atlas.
            </p>
            <div className="row-wrap">
              <Button to="/assessment" variant="primary">
                Start Workload Assessment
              </Button>
            </div>
          </div>
        </Card>
      )}

      {state.status === 'ready' && state.scenarios.length > 0 && (
        <>
          <div className="cw-compare-bar" role="region" aria-label="Scenario comparison selection">
            <div>
              <strong>Compare Two Scenarios:</strong>{' '}
              <span>
                {selectedIds.length === 0 && 'Select any 2 scenarios below to compare them side by side.'}
                {selectedIds.length === 1 && '1 of 2 selected. Choose 1 more scenario.'}
                {selectedIds.length === 2 && '2 scenarios selected and ready to compare.'}
              </span>
            </div>
            <div className="row-wrap">
              {selectedIds.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                  Clear Selection
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={selectedIds.length !== 2}
                onClick={handleCompareSelected}
              >
                Compare Selected ({selectedIds.length}/2) →
              </Button>
            </div>
          </div>

          <div className="cw-scenario-grid">
            {state.scenarios.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const selectionDisabled = !isSelected && selectedIds.length >= 2;

              return (
                <Card
                  key={item.id}
                  variant={isSelected ? 'highlight' : 'default'}
                  className="cw-scenario-card"
                  title={item.scenarioName}
                  subtitle={`Saved ${formatCreatedDate(item.createdAt)}`}
                  action={<Badge tone="blue">{item.serviceModel || 'N/A'}</Badge>}
                >
                  <div className="row-wrap">
                    <Badge tone="navy">{item.deploymentModel || 'N/A'}</Badge>
                    {item.users != null && (
                      <Badge tone="neutral">{formatNumber(item.users)} users</Badge>
                    )}
                    {item.peakRps != null && (
                      <Badge tone="neutral">Peak {item.peakRps} req/s</Badge>
                    )}
                  </div>

                  <div className="cw-scenario-card__meta">
                    <div>
                      <span className="cw-scenario-card__label">Application</span>
                      <strong>{item.appName || '—'}</strong>
                    </div>
                    <div>
                      <span className="cw-scenario-card__label">Cheapest Monthly Cost</span>
                      <strong className="mono">
                        {item.cheapestOption
                          ? `${formatInr(item.cheapestOption.totalCostInr)}`
                          : '—'}
                      </strong>
                      {item.cheapestOption?.name && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {item.cheapestOption.name}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="cw-scenario-card__actions">
                    <label className="cw-check-label" htmlFor={`compare-${item.id}`}>
                      <input
                        id={`compare-${item.id}`}
                        type="checkbox"
                        checked={isSelected}
                        disabled={selectionDisabled}
                        onChange={() => toggleCompareSelection(item.id)}
                      />
                      <span>Select to Compare</span>
                    </label>

                    <div className="row-wrap">
                      <Button to={`/scenario/${item.id}`} variant="primary" size="sm">
                        View Details
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDeleteDialog(item)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <dialog
        ref={dialogRef}
        className="cw-dialog"
        aria-labelledby="delete-dialog-title"
        onCancel={(e) => {
          if (isDeleting) e.preventDefault();
          else setPendingDelete(null);
        }}
      >
        <h1 id="delete-dialog-title" className="cw-dialog__title">
          Delete Saved Scenario?
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          {pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.scenarioName}" from MongoDB? This cannot be undone.`
            : ''}
        </p>
        {deleteError && (
          <p style={{ color: 'var(--danger-text)', fontWeight: 600, marginTop: '0.75rem' }}>
            {deleteError}
          </p>
        )}
        <div className="cw-dialog__actions">
          <Button
            type="button"
            variant="outline"
            autoFocus
            disabled={isDeleting}
            onClick={handleCloseDeleteDialog}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={isDeleting}
            onClick={handleConfirmDelete}
          >
            {isDeleting ? 'Deleting...' : 'Confirm Delete'}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
