'use client';

import { deleteVacancy, getVacancies, markVacancyViewed } from '@/lib/api';
import { Vacancy } from '@/lib/types';
import { ensureArray, type VacancySortMode } from '@/lib/utils';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export const DELETE_BATCH_SIZE = 15;

interface FetchResult {
  searchId: number;
  requestId: number;
  sortMode: VacancySortMode;
  vacancies: Vacancy[];
  error: Error | null;
}

export function useVacancies(searchId: number | null, sortMode: VacancySortMode = 'recent') {
  const [result, setResult] = useState<FetchResult | null>(null);
  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    if (!searchId) {
      return;
    }

    let cancelled = false;

    getVacancies(searchId, true, sortMode === 'score' ? 'score' : undefined)
      .then((data) => {
        if (cancelled) return;
        setResult({ searchId, requestId, sortMode, vacancies: ensureArray(data), error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        const error = err instanceof Error ? err : new Error('Erro ao buscar vagas');
        setResult({ searchId, requestId, sortMode, vacancies: [], error });
      });

    return () => {
      cancelled = true;
    };
  }, [searchId, requestId, sortMode]);

  // O resultado só vale para a busca e a requisição atuais; enquanto isso não
  // acontece, o hook está carregando (sem precisar de setState dentro do efeito).
  // Em um refresh, a lista anterior da mesma busca continua visível.
  const current =
    searchId && result && result.searchId === searchId && result.requestId === requestId && result.sortMode === sortMode ? result : null;
  const vacancies = searchId && result?.searchId === searchId ? result.vacancies : [];
  const isLoading = searchId !== null && current === null;
  const error = current?.error ?? null;

  const updateVacancies = useCallback((updater: (prev: Vacancy[]) => Vacancy[]) => {
    setResult((prev) => (prev ? { ...prev, vacancies: updater(prev.vacancies) } : prev));
  }, []);

  const handleMarkViewed = useCallback(async (vacancyId: number) => {
    try {
      await markVacancyViewed(vacancyId);
      updateVacancies((prev) => prev.map((v: Vacancy) =>
        v.id === vacancyId
          ? { ...v, is_viewed: true, viewed_at: new Date().toISOString() }
          : v
      ));
      toast.success('Vaga marcada como visualizada');
    } catch (err) {
      console.error('Erro ao marcar vaga como vista:', err);
      toast.error('Erro ao marcar vaga como visualizada');
    }
  }, [updateVacancies]);

  const handleDelete = useCallback(async (vacancyId: number) => {
    try {
      await deleteVacancy(vacancyId);
      updateVacancies((prev) => prev.filter((v: Vacancy) => v.id !== vacancyId));
      toast.success('Vaga excluída com sucesso');
    } catch (err) {
      console.error('Erro ao excluir vaga:', err);
      toast.error('Erro ao excluir vaga');
    }
  }, [updateVacancies]);

  const handleDeleteMany = useCallback(async (ids: number[]) => {
    // Em lotes, para não disparar centenas de requisições de uma vez.
    const okIds = new Set<number>();
    for (let i = 0; i < ids.length; i += DELETE_BATCH_SIZE) {
      const batch = ids.slice(i, i + DELETE_BATCH_SIZE);
      const results = await Promise.allSettled(batch.map((id) => deleteVacancy(id)));
      batch.forEach((id, index) => {
        if (results[index].status === 'fulfilled') okIds.add(id);
      });
    }

    if (okIds.size > 0) {
      updateVacancies((prev) => prev.filter((v: Vacancy) => !okIds.has(v.id)));
    }

    const failed = ids.length - okIds.size;
    if (failed === 0) {
      toast.success(`${okIds.size} vaga(s) excluída(s) com sucesso`);
    } else {
      toast.error(`${failed} de ${ids.length} vaga(s) não puderam ser excluídas`);
    }
  }, [updateVacancies]);

  const refresh = useCallback(() => {
    setRequestId((id) => id + 1);
  }, []);

  return {
    vacancies,
    isLoading,
    error,
    markViewed: handleMarkViewed,
    deleteVacancy: handleDelete,
    deleteMany: handleDeleteMany,
    refresh,
  };
}
