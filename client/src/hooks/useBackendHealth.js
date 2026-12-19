import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHealthStatus } from '../services/api.js';

const CONNECTING_RETRY_MS = 3000;
const MAX_CONNECTING_RETRIES = 4;

/**
 * Fetches live backend status from GET /health, auto-refreshes briefly
 * while MongoDB is in a transient 'connecting' state, and exposes manual refresh.
 */
export function useBackendHealth() {
  const [health, setHealth] = useState({
    state: 'checking',
    data: null,
    error: null,
  });

  const retryTimerRef = useRef(null);
  const retriesRef = useRef(0);

  const clearPendingRetry = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const checkHealth = useCallback(
    (isMountedRef) => {
      retriesRef.current = 0;
      clearPendingRetry();

      function executeCheck() {
        fetchHealthStatus()
          .then((data) => {
            if (isMountedRef && !isMountedRef.current) return;
            setHealth({ state: 'connected', data, error: null });

            if (
              data?.database?.status === 'connecting' &&
              retriesRef.current < MAX_CONNECTING_RETRIES
            ) {
              retriesRef.current += 1;
              clearPendingRetry();
              retryTimerRef.current = setTimeout(executeCheck, CONNECTING_RETRY_MS);
            }
          })
          .catch((error) => {
            if (isMountedRef && !isMountedRef.current) return;
            setHealth({ state: 'error', data: null, error: error.message });
          });
      }

      executeCheck();
    },
    [clearPendingRetry]
  );

  const refresh = useCallback(() => {
    setHealth((prev) => ({ ...prev, state: 'checking', error: null }));
    checkHealth(null);
  }, [checkHealth]);

  useEffect(() => {
    const isMountedRef = { current: true };
    checkHealth(isMountedRef);

    return () => {
      isMountedRef.current = false;
      clearPendingRetry();
    };
  }, [checkHealth, clearPendingRetry]);

  return { ...health, refresh };
}
