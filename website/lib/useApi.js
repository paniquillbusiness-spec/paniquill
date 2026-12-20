'use client';
import { useCallback, useEffect, useState } from 'react';
import { call } from './api';

// Small data hook for signed in pages: { data, error, loading, reload }.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const load = useCallback(async () => {
    if (!path) return;
    try { setState({ data: await call(path), error: '', loading: false }); }
    catch (e) { setState({ data: null, error: e.message, loading: false }); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
