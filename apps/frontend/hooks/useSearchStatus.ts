'use client';

import { getSearchStatus } from '@/lib/api';
import { Search } from '@/lib/types';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export const POLL_INTERVAL_MS = 3000;
export const MAX_CONSECUTIVE_ERRORS = 10;

export function useSearchStatus(searchId: number | null, enabled: boolean = true) {
  const [search, setSearch] = useState<Search | null>(null);
  const [failedSearchId, setFailedSearchId] = useState<number | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!searchId || !enabled) {
      return;
    }

    let cancelled = false;
    let consecutiveErrors = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    // Polling encadeado: só há uma requisição em voo por vez, então uma resposta
    // lenta nunca sobrescreve uma mais nova nem duplica o toast de erro.
    const poll = async () => {
      try {
        const data = await getSearchStatus(searchId);
        if (cancelled) return;

        consecutiveErrors = 0;
        setSearch(data);

        if (data.status === 'completed' || data.status === 'error') {
          return;
        }
      } catch (error) {
        if (cancelled) return;

        console.error('Erro ao buscar status:', error);
        consecutiveErrors += 1;

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          setFailedSearchId(searchId);
          toast.error('Não foi possível acompanhar o status da busca.');
          return;
        }
      }

      timeoutId = setTimeout(poll, POLL_INTERVAL_MS);
    };

    poll();

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [searchId, enabled, retryToken]);

  const retry = useCallback(() => {
    setFailedSearchId(null);
    setRetryToken((token) => token + 1);
  }, []);

  // Só vale o status da busca atual (evita reutilizar dados de outra busca)
  const current = searchId && search?.id === searchId ? search : null;
  const hasError = searchId !== null && failedSearchId === searchId;
  const isLoading = Boolean(searchId && enabled && current === null && !hasError);

  return {
    search: current,
    isLoading,
    hasError,
    retry,
    isRunning: current?.status === 'running' || current?.status === 'pending',
    isCompleted: current?.status === 'completed',
  };
}
