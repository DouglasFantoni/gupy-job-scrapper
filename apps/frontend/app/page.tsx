'use client';

import ConfirmModal from '@/components/ConfirmModal';
import SearchConfigTabs from '@/components/SearchConfigTabs';
import SkeletonLoader from '@/components/SkeletonLoader';
import VacancyList from '@/components/VacancyList';
import { useLatestConfig } from '@/hooks/useConfig';
import { useSearchStatus } from '@/hooks/useSearchStatus';
import { useVacancies } from '@/hooks/useVacancies';
import { getLatestSearchByConfig, startSearch } from '@/lib/api';
import { Config, Vacancy } from '@/lib/types';
import { parseKeywords, type VacancySortMode } from '@/lib/utils';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';

export default function Home() {
  const [currentSearchId, setCurrentSearchId] = useState<number | null>(null);
  const [selectedConfig, setSelectedConfig] = useState<Config | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<number[] | null>(null);
  const { config: latestConfig } = useLatestConfig();

  const { search, isLoading: searchLoading, hasError: statusError, retry: retryStatus, isRunning, isCompleted } = useSearchStatus(
    currentSearchId,
    currentSearchId !== null
  );
  const [sortMode, setSortMode] = useState<VacancySortMode>('score');
  const { vacancies, isLoading: vacanciesLoading, error: vacanciesError, markViewed, deleteVacancy, deleteMany, refresh } = useVacancies(
    currentSearchId,
    sortMode
  );
  
  const lastToastStatusRef = useRef<string | null>(null);
  // Busca que vimos em andamento: só ela precisa recarregar as vagas ao concluir.
  // Uma busca que já chega concluída foi carregada pelo próprio useVacancies.
  const runningSearchRef = useRef<number | null>(null);
  const hasLoadedInitialSearchRef = useRef<boolean>(false);

  const handleLoadSearch = (config: Config | null, searchId?: number) => {
    setSelectedConfig(config);
    setCurrentSearchId(searchId || null);
  };

  const handleSearch = async (configId?: number) => {
    const configIdToUse = configId || selectedConfig?.id;
    
    if (!configIdToUse) {
      toast.error('Por favor, salve uma configuração primeiro');
      return;
    }

    try {
      const newSearch = await startSearch(configIdToUse);
      setCurrentSearchId(newSearch.id);
    } catch (error) {
      console.error('Erro ao iniciar busca:', error);
      toast.error('Erro ao iniciar busca. Tente novamente.');
    }
  };

  const handleConfigSaved = () => {
    setCurrentSearchId(null);
  };

  const handleViewVacancy = (vacancyId: number) => {
    markViewed(vacancyId);
  };

  const handleDeleteVacancy = (vacancyId: number) => {
    setPendingDeleteIds([vacancyId]);
  };

  const handleDeleteSelected = (vacancyIds: number[]) => {
    if (vacancyIds.length === 0) {
      toast('Nenhuma vaga selecionada', { icon: 'ℹ️' });
      return;
    }
    setPendingDeleteIds(vacancyIds);
  };

  const handleConfirmDelete = async () => {
    const ids = pendingDeleteIds;
    setPendingDeleteIds(null);
    if (!ids || ids.length === 0) return;

    if (ids.length === 1) {
      await deleteVacancy(ids[0]);
    } else {
      await deleteMany(ids);
    }
  };

  const pendingDeleteVacancy =
    pendingDeleteIds?.length === 1 ? vacancies.find((v) => v.id === pendingDeleteIds[0]) : undefined;
  const deleteMessage =
    pendingDeleteIds && pendingDeleteIds.length > 1
      ? `Deseja excluir ${pendingDeleteIds.length} vagas? Essa ação não pode ser desfeita.`
      : `Deseja excluir a vaga${pendingDeleteVacancy?.name ? ` "${pendingDeleteVacancy.name}"` : ''}? Essa ação não pode ser desfeita.`;

  const handleOpenNextUnviewed = async (vacancy: Vacancy) => {
    if (!vacancy || !vacancy.job_url) {
      toast.error('Vaga inválida');
      return;
    }

    try {
      window.open(vacancy.job_url, '_blank', 'noopener,noreferrer');
      
      if (!vacancy.is_viewed) {
        markViewed(vacancy.id);
      }
    } catch (error) {
      console.error('Erro ao abrir vaga:', error);
      toast.error('Erro ao abrir vaga');
    }
  };

  const showSkeleton = !statusError && (isRunning || (searchLoading && currentSearchId !== null));

  const configSnapshot = search?.config_snapshot;

  const keywords = useMemo(() => {
    const keywordsList: string[] = [];
    
    if (configSnapshot) {
      const snapshot = configSnapshot;
      if (snapshot.title_keywords) {
        keywordsList.push(...parseKeywords(snapshot.title_keywords));
      }
      if (snapshot.description_required_keywords) {
        keywordsList.push(...parseKeywords(snapshot.description_required_keywords));
      }
    } else {
      const configToUse = selectedConfig;
      if (configToUse) {
        if (configToUse.title_keywords) {
          keywordsList.push(...parseKeywords(configToUse.title_keywords));
        }
        if (configToUse.description_required_keywords) {
          keywordsList.push(...parseKeywords(configToUse.description_required_keywords));
        }
      }
    }
    
    const uniqueKeywords = Array.from(new Set(keywordsList.map(k => k.toLowerCase())))
      .map(lowerKey => {
        return keywordsList.find(k => k.toLowerCase() === lowerKey) || lowerKey;
      });
    
    return uniqueKeywords;
  }, [configSnapshot, selectedConfig]);

  // Declarado antes dos efeitos que dependem dele: os efeitos rodam na ordem
  // em que aparecem, então a troca de busca zera os refs antes de serem lidos.
  useEffect(() => {
    lastToastStatusRef.current = null;
    runningSearchRef.current = null;
  }, [currentSearchId]);

  useEffect(() => {
    if (!currentSearchId) return;
    if (isRunning) {
      runningSearchRef.current = currentSearchId;
    } else if (isCompleted && runningSearchRef.current === currentSearchId) {
      runningSearchRef.current = null;
      refresh();
    }
  }, [isRunning, isCompleted, currentSearchId, refresh]);

  useEffect(() => {
    if (!search || !currentSearchId) return;

    const statusKey = `${currentSearchId}-${search.status}`;
    
    if (lastToastStatusRef.current === statusKey) return;

    if (search.status === 'error' && search.error_message) {
      toast.error(
        `Erro na busca: ${search.error_message}`,
        { duration: 6000 }
      );
      lastToastStatusRef.current = statusKey;
    } else if (search.status === 'completed' && search.error_message) {
      toast(
        `Busca concluída com falhas: ${search.error_message}`,
        { icon: '⚠️', duration: 8000 }
      );
      lastToastStatusRef.current = statusKey;
    }
  }, [search, currentSearchId]);

  useEffect(() => {
    if (hasLoadedInitialSearchRef.current || !latestConfig?.id) {
      return;
    }

    const loadInitialSearch = async () => {
      try {
        hasLoadedInitialSearchRef.current = true;
        const latestSearch = await getLatestSearchByConfig(latestConfig.id!);
        if (latestSearch) {
          setSelectedConfig(latestConfig);
          setCurrentSearchId(latestSearch.id);
        } else {
          setSelectedConfig(latestConfig);
        }
      } catch (error) {
        console.error('Erro ao carregar última busca:', error);
        setSelectedConfig(latestConfig);
      }
    };

    loadInitialSearch();
  }, [latestConfig]);

  return (
    <div className="h-full flex flex-col py-2 px-2 sm:py-4 sm:px-4 lg:py-4 lg:px-6">
      <div className="max-w-[1850px] w-full mx-auto flex flex-col flex-1 overflow-hidden">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 mb-2 sm:mb-4 text-center shrink-0">
          Gupy Job Scraper
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-[500px_1fr] gap-2 sm:gap-4 lg:gap-6 flex-1 overflow-hidden min-h-0">
          <div className="flex flex-col overflow-hidden min-h-0">
            <div className="flex-1 overflow-hidden min-h-0">
              <SearchConfigTabs
                onSearch={handleSearch}
                onConfigSelect={handleLoadSearch}
                selectedConfig={selectedConfig}
                onConfigSaved={handleConfigSaved}
              />
            </div>
          </div>

          <div className="flex flex-col overflow-hidden min-h-0">
            {isCompleted && search?.error_message && (
              <div role="alert" className="mb-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs sm:text-sm text-amber-900 shrink-0">
                <span className="font-semibold">Busca concluída com falhas:</span> {search.error_message}
              </div>
            )}
            {statusError && (
              <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs sm:text-sm text-red-900 shrink-0">
                <span>Não foi possível acompanhar o status da busca.</span>
                <button
                  onClick={retryStatus}
                  className="rounded-md bg-red-600 px-3 py-1 text-white hover:bg-red-700 focus:outline-hidden focus:ring-2 focus:ring-red-500"
                >
                  Tentar novamente
                </button>
              </div>
            )}
            {vacanciesError && !showSkeleton && (
              <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs sm:text-sm text-red-900 shrink-0">
                <span>Não foi possível carregar as vagas.</span>
                <button
                  onClick={refresh}
                  className="rounded-md bg-red-600 px-3 py-1 text-white hover:bg-red-700 focus:outline-hidden focus:ring-2 focus:ring-red-500"
                >
                  Tentar novamente
                </button>
              </div>
            )}
            <div className="flex-1 overflow-hidden">
              {showSkeleton ? (
                <SkeletonLoader />
              ) : (
                <VacancyList
                  key={currentSearchId ?? 'none'}
                  vacancies={vacancies}
                  onView={handleViewVacancy}
                  onDelete={handleDeleteVacancy}
                  onOpenNextUnviewed={handleOpenNextUnviewed}
                  onDeleteSelected={handleDeleteSelected}
                  keywords={keywords}
                  isLoading={vacanciesLoading && !isCompleted}
                  sortMode={sortMode}
                  onSortModeChange={setSortMode}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={pendingDeleteIds !== null}
        onClose={() => setPendingDeleteIds(null)}
        onConfirm={handleConfirmDelete}
        title={pendingDeleteIds && pendingDeleteIds.length > 1 ? 'Excluir vagas' : 'Excluir vaga'}
        message={deleteMessage}
        confirmText="Excluir"
        cancelText="Cancelar"
      />
    </div>
  );
}

