import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../services/api';

/**
 * Runs an async function and tracks { data, loading, error }.
 * Re-runs whenever a value in `deps` changes. `retry` lets error states
 * offer a "Try again" button.
 */
export default function useFetch(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    run()
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((err) => !cancelled && setState({ data: null, loading: false, error: getErrorMessage(err) }));

    return () => {
      cancelled = true;
    };
  }, [run, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
