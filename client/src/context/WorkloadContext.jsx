import { useCallback, useState } from 'react';
import { estimateWorkload } from '../services/api.js';
import { INITIAL_WORKLOAD_FORM } from '../utils/workloadValidation.js';
import { WorkloadContext } from './workloadContextInstance.js';

/**
 * Holds the current workload form state, latest validated submission,
 * and backend estimation state across route transitions.
 */
export function WorkloadProvider({ children }) {
  const [formValues, setFormValues] = useState(INITIAL_WORKLOAD_FORM);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [submittedAssessment, setSubmittedAssessment] = useState(null);
  const [estimateResult, setEstimateResult] = useState(null);
  const [estimateStatus, setEstimateStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [estimateError, setEstimateError] = useState('');

  const runEstimate = useCallback(async (payload) => {
    setEstimateStatus('loading');
    setEstimateError('');
    setEstimateResult(null);

    try {
      const result = await estimateWorkload(payload);
      setEstimateResult(result);
      setEstimateStatus('success');
      return result;
    } catch (error) {
      setEstimateStatus('error');
      setEstimateError(error.message || 'Failed to get recommendations from the backend.');
      return null;
    }
  }, []);

  const resetWorkloadState = useCallback(() => {
    setFormValues(INITIAL_WORKLOAD_FORM);
    setSelectedTemplateId('');
    setSubmittedAssessment(null);
    setEstimateResult(null);
    setEstimateStatus('idle');
    setEstimateError('');
  }, []);

  return (
    <WorkloadContext.Provider
      value={{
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
      }}
    >
      {children}
    </WorkloadContext.Provider>
  );
}
