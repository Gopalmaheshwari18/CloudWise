import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { useWorkload } from '../hooks/useWorkload.js';
import { getWorkloadTemplateById, WORKLOAD_TEMPLATES } from '../utils/workloadTemplates.js';
import {
  buildWorkloadPayload,
  validateHourRps,
  validateSingleField,
  validateWorkloadForm,
  WORKLOAD_LIMITS,
} from '../utils/workloadValidation.js';
import './AssessmentPage.css';

const YES_NO_QUESTIONS = [
  {
    name: 'requiresOsControl',
    legend: '4. OS-level control required',
    hint: 'Does your team need root/admin access to the operating system, custom kernel settings, or VM-level packages?',
  },
  {
    name: 'dataMustStayOnCampus',
    legend: '5. Data must stay on campus',
    hint: 'Do institutional or compliance policies require sensitive data to remain on local campus hardware?',
  },
  {
    name: 'sharedAcrossInstitutions',
    legend: '6. Shared across multiple institutions',
    hint: 'Will infrastructure and governance be shared among partner colleges, research groups, or organizations?',
  },
  {
    name: 'nonSensitivePublicCloud',
    legend: '7. Can non-sensitive workloads run on public cloud',
    hint: 'If sensitive data is kept private, can stateless or public-facing services burst onto public cloud?',
  },
];

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

export default function AssessmentPage() {
  const navigate = useNavigate();
  const {
    formValues,
    setFormValues,
    selectedTemplateId,
    setSelectedTemplateId,
    submittedAssessment,
    setSubmittedAssessment,
    estimateResult,
    estimateStatus,
    estimateError,
    runEstimate,
    resetWorkloadState,
  } = useWorkload();

  const [touchedFields, setTouchedFields] = useState({});
  const [touchedHours, setTouchedHours] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [hourlyErrors, setHourlyErrors] = useState(Array.from({ length: 24 }, () => ''));
  const [hasSubmittedAttempt, setHasSubmittedAttempt] = useState(false);
  const [bulkRpsValue, setBulkRpsValue] = useState('');
  const [bulkRpsError, setBulkRpsError] = useState('');

  const errorSummaryRef = useRef(null);
  const successRef = useRef(null);

  const activeTemplate = getWorkloadTemplateById(selectedTemplateId);

  function updateScalarField(name, value) {
    setFormValues((prev) => ({ ...prev, [name]: value }));

    if (touchedFields[name] || hasSubmittedAttempt || fieldErrors[name]) {
      const error = validateSingleField(name, value);
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (error) next[name] = error;
        else delete next[name];
        return next;
      });
    }
  }

  function handleFieldBlur(name, value) {
    setTouchedFields((prev) => ({ ...prev, [name]: true }));
    const error = validateSingleField(name, value);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (error) next[name] = error;
      else delete next[name];
      return next;
    });
  }

  function handleHourChange(hourIndex, rawValue) {
    setFormValues((prev) => {
      const nextHours = [...prev.hourlyRps];
      nextHours[hourIndex] = rawValue;
      return { ...prev, hourlyRps: nextHours };
    });

    if (touchedHours[hourIndex] || hasSubmittedAttempt || hourlyErrors[hourIndex]) {
      const err = validateHourRps(rawValue, hourIndex);
      setHourlyErrors((prev) => {
        const next = [...prev];
        next[hourIndex] = err;
        return next;
      });
    }
  }

  function handleHourBlur(hourIndex, rawValue) {
    setTouchedHours((prev) => ({ ...prev, [hourIndex]: true }));
    const err = validateHourRps(rawValue, hourIndex);
    setHourlyErrors((prev) => {
      const next = [...prev];
      next[hourIndex] = err;
      return next;
    });
  }

  function handleApplyTemplate(template) {
    setSelectedTemplateId(template.id);
    setFormValues((prev) => ({
      ...prev,
      hourlyRps: template.hourlyRps.map(String),
    }));
    setHourlyErrors(Array.from({ length: 24 }, () => ''));
    setTouchedHours({});
    setBulkRpsError('');
  }

  function handleApplyBulkRps() {
    const trimmed = bulkRpsValue.trim();
    const num = Number(trimmed);
    if (trimmed === '' || !Number.isFinite(num) || num < 0 || num > WORKLOAD_LIMITS.maxHourlyRps) {
      setBulkRpsError(
        `Enter a value between 0 and ${WORKLOAD_LIMITS.maxHourlyRps.toLocaleString('en-IN')} before applying to all 24 hours.`
      );
      return;
    }

    setBulkRpsError('');
    setSelectedTemplateId('');
    setFormValues((prev) => ({
      ...prev,
      hourlyRps: Array.from({ length: 24 }, () => trimmed),
    }));
    setHourlyErrors(Array.from({ length: 24 }, () => ''));
  }

  function handleClearHours() {
    setSelectedTemplateId('');
    setFormValues((prev) => ({
      ...prev,
      hourlyRps: Array.from({ length: 24 }, () => ''),
    }));
    setHourlyErrors(Array.from({ length: 24 }, () => ''));
    setTouchedHours({});
  }

  function handleResetForm() {
    resetWorkloadState();
    setTouchedFields({});
    setTouchedHours({});
    setFieldErrors({});
    setHourlyErrors(Array.from({ length: 24 }, () => ''));
    setHasSubmittedAttempt(false);
    setBulkRpsValue('');
    setBulkRpsError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSubmittedAttempt(true);

    const validation = validateWorkloadForm(formValues);
    setFieldErrors(validation.fieldErrors);
    setHourlyErrors(validation.hourlyErrors);

    if (!validation.isValid) {
      setSubmittedAssessment(null);
      requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return;
    }

    const payload = buildWorkloadPayload(formValues);
    setSubmittedAssessment({
      payload,
      templateUsed: activeTemplate ? activeTemplate.name : null,
      validatedAt: new Date().toISOString(),
    });

    const result = await runEstimate(payload);
    if (result) {
      navigate('/results');
    } else {
      requestAnimationFrame(() => {
        successRef.current?.focus();
      });
    }
  }

  async function handleRetryEstimate() {
    if (!submittedAssessment?.payload) return;
    const result = await runEstimate(submittedAssessment.payload);
    if (result) {
      navigate('/results');
    }
  }

  const isSubmitting = estimateStatus === 'loading';

  const invalidHourCount = hourlyErrors.filter(Boolean).length;
  const fieldErrorList = Object.entries(fieldErrors);
  const showErrorSummary =
    hasSubmittedAttempt && (fieldErrorList.length > 0 || invalidHourCount > 0);

  return (
    <div className="stack-lg">
      <PageHeader
        eyebrow="Phase 3 · Input Collection"
        title="Workload Assessment"
        subtitle="Provide your startup workload specifications, compliance boundaries, and 24-hour request traffic pattern. All inputs are validated cleanly before advisor analysis."
        actions={
          <Button to="/how-we-decide" variant="outline">
            How We Decide
          </Button>
        }
      />

      {showErrorSummary && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="cw-error-summary"
          aria-labelledby="validation-summary-title"
        >
          <h2 id="validation-summary-title" className="cw-error-summary__title">
            Please fix the highlighted fields before continuing
          </h2>
          <ul className="cw-error-summary__list">
            {fieldErrorList.map(([key, msg]) => (
              <li key={key}>{msg}</li>
            ))}
            {invalidHourCount > 0 && (
              <li>
                {invalidHourCount} hourly RPS {invalidHourCount === 1 ? 'entry requires' : 'entries require'} a valid non-negative number (00:00–23:00).
              </li>
            )}
          </ul>
        </div>
      )}

      <form className="cw-form" onSubmit={handleSubmit} noValidate aria-label="Workload Assessment Form">
        <Card
          title="Application & User Profile"
          subtitle="Core metadata about what your team is building or adopting."
        >
          <div className="stack-md">
            <div className="cw-form-grid">
              <div className="cw-field">
                <label htmlFor="appName" className="cw-label">
                  1. Startup / Application Name
                  <span className="cw-required-mark" aria-hidden="true">
                    *
                  </span>
                </label>
                <p id="appName-hint" className="cw-hint">
                  For example: CampusConnect ERP or QuickBite Delivery.
                </p>
                <input
                  id="appName"
                  name="appName"
                  type="text"
                  maxLength={100}
                  required
                  className="cw-input"
                  value={formValues.appName}
                  aria-invalid={fieldErrors.appName ? 'true' : 'false'}
                  aria-describedby={
                    fieldErrors.appName ? 'appName-hint appName-error' : 'appName-hint'
                  }
                  onChange={(e) => updateScalarField('appName', e.target.value)}
                  onBlur={(e) => handleFieldBlur('appName', e.target.value)}
                />
                {fieldErrors.appName && (
                  <p id="appName-error" className="cw-error-text">
                    {fieldErrors.appName}
                  </p>
                )}
              </div>

              <div className="cw-field">
                <label htmlFor="users" className="cw-label">
                  2. Number of Users
                  <span className="cw-required-mark" aria-hidden="true">
                    *
                  </span>
                </label>
                <p id="users-hint" className="cw-hint">
                  Whole number of active monthly users (minimum 1).
                </p>
                <input
                  id="users"
                  name="users"
                  type="text"
                  inputMode="numeric"
                  required
                  className="cw-input"
                  value={formValues.users}
                  aria-invalid={fieldErrors.users ? 'true' : 'false'}
                  aria-describedby={fieldErrors.users ? 'users-hint users-error' : 'users-hint'}
                  onChange={(e) => updateScalarField('users', e.target.value)}
                  onBlur={(e) => handleFieldBlur('users', e.target.value)}
                />
                {fieldErrors.users && (
                  <p id="users-error" className="cw-error-text">
                    {fieldErrors.users}
                  </p>
                )}
              </div>
            </div>

            <fieldset
              className="cw-fieldset"
              data-invalid={fieldErrors.appType ? 'true' : 'false'}
              aria-describedby={fieldErrors.appType ? 'appType-error' : undefined}
            >
              <legend className="cw-legend">
                3. Application Type
                <span className="cw-required-mark" aria-hidden="true">
                  *
                </span>
              </legend>
              <p className="cw-hint">
                Choose whether you need off-the-shelf software or are building and deploying custom code.
              </p>
              <div className="cw-radio-group">
                <label className="cw-radio-option" htmlFor="appType-ready">
                  <input
                    id="appType-ready"
                    name="appType"
                    type="radio"
                    value="ready_made"
                    checked={formValues.appType === 'ready_made'}
                    onChange={(e) => updateScalarField('appType', e.target.value)}
                  />
                  <span>Ready-made software</span>
                </label>
                <label className="cw-radio-option" htmlFor="appType-custom">
                  <input
                    id="appType-custom"
                    name="appType"
                    type="radio"
                    value="custom"
                    checked={formValues.appType === 'custom'}
                    onChange={(e) => updateScalarField('appType', e.target.value)}
                  />
                  <span>Custom application</span>
                </label>
              </div>
              {fieldErrors.appType && (
                <p id="appType-error" className="cw-error-text" style={{ marginBlockStart: '0.5rem' }}>
                  {fieldErrors.appType}
                </p>
              )}
            </fieldset>
          </div>
        </Card>

        <Card
          title="Control & Deployment Constraints"
          subtitle="Operational control, campus residency, and institutional sharing rules."
        >
          <div className="cw-form-grid">
            {YES_NO_QUESTIONS.map((question) => {
              const errMsg = fieldErrors[question.name];
              const errorId = `${question.name}-error`;
              const hintId = `${question.name}-hint`;

              return (
                <fieldset
                  key={question.name}
                  className="cw-fieldset"
                  data-invalid={errMsg ? 'true' : 'false'}
                  aria-describedby={errMsg ? `${hintId} ${errorId}` : hintId}
                >
                  <legend className="cw-legend">
                    {question.legend}
                    <span className="cw-required-mark" aria-hidden="true">
                      *
                    </span>
                  </legend>
                  <p id={hintId} className="cw-hint">
                    {question.hint}
                  </p>
                  <div className="cw-radio-group">
                    <label className="cw-radio-option" htmlFor={`${question.name}-yes`}>
                      <input
                        id={`${question.name}-yes`}
                        name={question.name}
                        type="radio"
                        value="yes"
                        checked={formValues[question.name] === 'yes'}
                        onChange={(e) => updateScalarField(question.name, e.target.value)}
                      />
                      <span>Yes</span>
                    </label>
                    <label className="cw-radio-option" htmlFor={`${question.name}-no`}>
                      <input
                        id={`${question.name}-no`}
                        name={question.name}
                        type="radio"
                        value="no"
                        checked={formValues[question.name] === 'no'}
                        onChange={(e) => updateScalarField(question.name, e.target.value)}
                      />
                      <span>No</span>
                    </label>
                  </div>
                  {errMsg && (
                    <p id={errorId} className="cw-error-text" style={{ marginBlockStart: '0.5rem' }}>
                      {errMsg}
                    </p>
                  )}
                </fieldset>
              );
            })}
          </div>
        </Card>

        <Card
          title="Storage & Monthly Data Transfer"
          subtitle="Used later by the backend cost engine under the ABES Cloud rate card."
        >
          <div className="cw-form-grid">
            <div className="cw-field">
              <label htmlFor="storageGb" className="cw-label">
                8. Storage Required (GB)
                <span className="cw-required-mark" aria-hidden="true">
                  *
                </span>
              </label>
              <p id="storageGb-hint" className="cw-hint">
                Persistent storage in gigabytes (0 or greater).
              </p>
              <input
                id="storageGb"
                name="storageGb"
                type="text"
                inputMode="decimal"
                required
                className="cw-input"
                value={formValues.storageGb}
                aria-invalid={fieldErrors.storageGb ? 'true' : 'false'}
                aria-describedby={
                  fieldErrors.storageGb ? 'storageGb-hint storageGb-error' : 'storageGb-hint'
                }
                onChange={(e) => updateScalarField('storageGb', e.target.value)}
                onBlur={(e) => handleFieldBlur('storageGb', e.target.value)}
              />
              {fieldErrors.storageGb && (
                <p id="storageGb-error" className="cw-error-text">
                  {fieldErrors.storageGb}
                </p>
              )}
            </div>

            <div className="cw-field">
              <label htmlFor="monthlyTransferGb" className="cw-label">
                9. Monthly Data Transfer Out (GB)
                <span className="cw-required-mark" aria-hidden="true">
                  *
                </span>
              </label>
              <p id="monthlyTransferGb-hint" className="cw-hint">
                Estimated outbound bandwidth per month in GB (0 or greater).
              </p>
              <input
                id="monthlyTransferGb"
                name="monthlyTransferGb"
                type="text"
                inputMode="decimal"
                required
                className="cw-input"
                value={formValues.monthlyTransferGb}
                aria-invalid={fieldErrors.monthlyTransferGb ? 'true' : 'false'}
                aria-describedby={
                  fieldErrors.monthlyTransferGb
                    ? 'monthlyTransferGb-hint monthlyTransferGb-error'
                    : 'monthlyTransferGb-hint'
                }
                onChange={(e) => updateScalarField('monthlyTransferGb', e.target.value)}
                onBlur={(e) => handleFieldBlur('monthlyTransferGb', e.target.value)}
              />
              {fieldErrors.monthlyTransferGb && (
                <p id="monthlyTransferGb-error" className="cw-error-text">
                  {fieldErrors.monthlyTransferGb}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card
          title="10. 24-Hour Workload Traffic (Requests Per Second)"
          subtitle="Load a simulated example template or enter all 24 hourly RPS values manually (00:00 through 23:00)."
          action={<Badge tone="warning">Templates are simulated</Badge>}
        >
          <div className="stack-md">
            <div className="stack-sm">
              <span className="cw-label">Predefined Simulated Workload Templates</span>
              <div className="cw-template-grid">
                {WORKLOAD_TEMPLATES.map((template) => {
                  const isSelected = selectedTemplateId === template.id;
                  return (
                    <button
                      key={template.id}
                      type="button"
                      className="cw-template-btn"
                      aria-pressed={isSelected}
                      onClick={() => handleApplyTemplate(template)}
                    >
                      <Badge tone="warning">{template.badge}</Badge>
                      <span className="cw-template-btn__title">{template.name}</span>
                      <span className="cw-template-btn__desc">{template.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTemplate && (
              <AlertBanner
                tone="info"
                title={`Simulated Template Loaded: ${activeTemplate.name}`}
                message="These 24 hourly RPS values are simulated example patterns for testing. You can modify any individual hour below."
              />
            )}

            <div className="cw-bulk-bar">
              <div className="cw-bulk-bar__input-wrap">
                <label htmlFor="bulk-rps-input" className="cw-label">
                  Quick Fill All 24 Hours (RPS)
                </label>
                <input
                  id="bulk-rps-input"
                  type="text"
                  inputMode="decimal"
                  className="cw-input"
                  placeholder="e.g. 100"
                  value={bulkRpsValue}
                  aria-invalid={bulkRpsError ? 'true' : 'false'}
                  aria-describedby={bulkRpsError ? 'bulk-rps-error' : undefined}
                  onChange={(e) => {
                    setBulkRpsValue(e.target.value);
                    if (bulkRpsError) setBulkRpsError('');
                  }}
                />
              </div>
              <Button type="button" variant="outline" onClick={handleApplyBulkRps}>
                Apply to All 24 Hours
              </Button>
              <Button type="button" variant="ghost" onClick={handleClearHours}>
                Clear 24h Values
              </Button>
              {bulkRpsError && (
                <p id="bulk-rps-error" className="cw-error-text" style={{ flexBasis: '100%' }}>
                  {bulkRpsError}
                </p>
              )}
            </div>

            <fieldset className="cw-fieldset">
              <legend className="cw-legend">
                Hourly Requests Per Second (00:00 – 23:00)
                <span className="cw-required-mark" aria-hidden="true">
                  *
                </span>
              </legend>
              <p className="cw-hint" style={{ marginBlockEnd: '0.75rem' }}>
                Enter 0 or a positive number for each hour of the day.
              </p>

              <div className="cw-rps-grid">
                {formValues.hourlyRps.map((val, hour) => {
                  const errMsg = hourlyErrors[hour];
                  const inputId = `rps-hour-${hour}`;
                  const errId = `rps-hour-${hour}-error`;

                  return (
                    <div
                      key={hour}
                      className="cw-rps-cell"
                      data-invalid={errMsg ? 'true' : 'false'}
                    >
                      <label htmlFor={inputId} className="cw-rps-cell__label">
                        {formatHourLabel(hour)}
                      </label>
                      <input
                        id={inputId}
                        name={`hourlyRps_${hour}`}
                        type="text"
                        inputMode="decimal"
                        required
                        className="cw-input cw-rps-cell__input"
                        value={val}
                        aria-invalid={errMsg ? 'true' : 'false'}
                        aria-describedby={errMsg ? errId : undefined}
                        onChange={(e) => handleHourChange(hour, e.target.value)}
                        onBlur={(e) => handleHourBlur(hour, e.target.value)}
                      />
                      {errMsg && (
                        <p id={errId} className="cw-error-text" style={{ fontSize: '0.76rem' }}>
                          Invalid
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </Card>

        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <Button type="button" variant="outline" onClick={handleResetForm} disabled={isSubmitting}>
            Reset All Inputs
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Analyzing Workload...' : 'Get Recommendations'}
          </Button>
        </div>
      </form>

      {estimateStatus === 'error' && (
        <div ref={successRef} tabIndex={-1} role="alert" className="cw-error-summary">
          <h2 className="cw-error-summary__title">Backend Recommendation Request Failed</h2>
          <p style={{ margin: '0 0 0.75rem' }}>{estimateError}</p>
          <div className="row-wrap">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleRetryEstimate}
              disabled={isSubmitting}
            >
              Retry Backend Request
            </Button>
            <Button to="/results" variant="outline" size="sm">
              Open Results Page
            </Button>
          </div>
        </div>
      )}

      {submittedAssessment && (
        <div tabIndex={-1} role="status" aria-live="polite">
          <Card
            variant="highlight"
            title="Latest Validated Workload Profile"
            subtitle="All 10 workload inputs passed validation and are preserved across pages."
            action={
              estimateStatus === 'success' && estimateResult ? (
                <Button to="/results" variant="primary" size="sm">
                  View Recommendations →
                </Button>
              ) : null
            }
          >
            <div className="stack-md">
              <div className="cw-summary-grid">
                <div className="cw-summary-item">
                  <span className="cw-summary-item__label">Application</span>
                  <span className="cw-summary-item__value">{submittedAssessment.payload.appName}</span>
                </div>
                <div className="cw-summary-item">
                  <span className="cw-summary-item__label">Users</span>
                  <span className="cw-summary-item__value">{submittedAssessment.payload.users}</span>
                </div>
                <div className="cw-summary-item">
                  <span className="cw-summary-item__label">App Type</span>
                  <span className="cw-summary-item__value">
                    {submittedAssessment.payload.appType === 'ready_made'
                      ? 'Ready-made software'
                      : 'Custom application'}
                  </span>
                </div>
                <div className="cw-summary-item">
                  <span className="cw-summary-item__label">Storage / Transfer</span>
                  <span className="cw-summary-item__value">
                    {submittedAssessment.payload.storageGb} GB / {submittedAssessment.payload.monthlyTransferGb} GB
                  </span>
                </div>
                <div className="cw-summary-item">
                  <span className="cw-summary-item__label">Traffic Source</span>
                  <span className="cw-summary-item__value">
                    {submittedAssessment.templateUsed
                      ? `${submittedAssessment.templateUsed} (Simulated)`
                      : 'Manual 24h Entry'}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
