'use client';

import { getLatestConfig, saveConfig, updateConfig } from '@/lib/api';
import { Config } from '@/lib/types';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

type ConfigData = Omit<Config, 'id' | 'created_at' | 'updated_at'>;

/**
 * Carrega a configuração mais recente uma única vez (usada para abrir a última busca).
 */
export function useLatestConfig() {
  const [config, setConfig] = useState<Config | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    getLatestConfig()
      .then((data) => {
        if (!cancelled) setConfig(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err : new Error('Erro ao buscar configuração'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { config, isLoading, error };
}

/**
 * Salvar e atualizar configurações. Não busca nada ao montar: antes, cada
 * componente que usava o hook disparava um GET da configuração mais recente.
 */
export function useConfigActions() {
  const [isSaving, setIsSaving] = useState(false);

  const save = useCallback(async (configData: ConfigData) => {
    try {
      setIsSaving(true);
      const saved = await saveConfig(configData);
      toast.success('Configuração salva com sucesso!');
      return saved;
    } catch (err) {
      toast.error('Erro ao salvar configuração. Tente novamente.');
      throw err instanceof Error ? err : new Error('Erro ao salvar configuração');
    } finally {
      setIsSaving(false);
    }
  }, []);

  const update = useCallback(async (configId: number, configData: ConfigData) => {
    try {
      setIsSaving(true);
      const updated = await updateConfig(configId, configData);
      toast.success('Configuração atualizada com sucesso!');
      return updated;
    } catch (err) {
      toast.error('Erro ao atualizar configuração. Tente novamente.');
      throw err instanceof Error ? err : new Error('Erro ao atualizar configuração');
    } finally {
      setIsSaving(false);
    }
  }, []);

  return { isSaving, save, update };
}
