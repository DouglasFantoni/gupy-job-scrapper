'use client';

import { getSearchStatus } from '@/lib/api';
import { Search } from '@/lib/types';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export const POLL_INTERVAL_MS = 3000;
export const MAX_CONSECUTIVE_ERRORS = 10;

export function useSearchStatus(searchId: number | null, enabled: boolean = true) {
  const [search, setSearch] = useState<Search | null>(null);
  const [failedSearchId, setFailedSearchId] = useState<number | null>(null);

  useEffect(() => {
    if (!searchId || !enabled) {
      return;
    }

    let cancelled = false;
    let consecutiveErrors = 0;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const fetchStatus = async () => {
      try {
        const data = await getSearchStatus(searchId);
        if (cancelled) return;

        consecutiveErrors = 0;
        setSearch(data);

        if (data.status === 'completed' || data.status === 'error') {
          stopPolling();
        }
      } catch (error) {
        if (cancelled) return;

        console.error('Erro ao buscar status:', error);
        consecutiveErrors += 1;

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          stopPolling();
          setFailedSearchId(searchId);
          toast.error('Não foi possível acompanhar o status da busca. Recarregue a página para tentar novamente.');
        }
      }
    };

    fetchStatus();
    intervalId = setInterval(fetchStatus, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [searchId, enabled]);

  // Só vale o status da busca atual (evita reutilizar dados de outra busca)
  const current = searchId && search?.id === searchId ? search : null;
  const hasError = searchId !== null && failedSearchId === searchId;
  const isLoading = Boolean(searchId && enabled && current === null && !hasError);

  return {
    search: current,
    isLoading,
    hasError,
    isRunning: current?.status === 'running' || current?.status === 'pending',
    isCompleted: current?.status === 'completed',
  };
}
