import { act, renderHook, waitFor } from '@testing-library/react';
import toast from 'react-hot-toast';
import { getLatestConfig, saveConfig, updateConfig } from '@/lib/api';
import { useConfigActions, useLatestConfig } from '../useConfig';

jest.mock('@/lib/api');
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const mockGetLatestConfig = getLatestConfig as jest.Mock;
const mockSaveConfig = saveConfig as jest.Mock;
const mockUpdateConfig = updateConfig as jest.Mock;

const data = {
  name: 'Dev',
  title_keywords: 'react',
  description_required_keywords: '',
  workplace_types: [],
  exclude_keywords: [],
};

describe('useLatestConfig', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads the latest config once', async () => {
    mockGetLatestConfig.mockResolvedValue({ id: 1, ...data });
    const { result } = renderHook(() => useLatestConfig());
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.config?.id).toBe(1);
    expect(mockGetLatestConfig).toHaveBeenCalledTimes(1);
  });

  it('exposes the error', async () => {
    mockGetLatestConfig.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useLatestConfig());
    await waitFor(() => expect(result.current.error?.message).toBe('boom'));
    expect(result.current.config).toBeNull();
  });
});

describe('useConfigActions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not fetch anything on mount', () => {
    renderHook(() => useConfigActions());
    expect(mockGetLatestConfig).not.toHaveBeenCalled();
  });

  it('saves and updates, toggling isSaving', async () => {
    mockSaveConfig.mockResolvedValue({ id: 2, ...data });
    mockUpdateConfig.mockResolvedValue({ id: 2, ...data, name: 'Novo' });
    const { result } = renderHook(() => useConfigActions());

    await act(async () => {
      expect((await result.current.save(data)).id).toBe(2);
    });
    await act(async () => {
      expect((await result.current.update(2, data)).name).toBe('Novo');
    });
    expect(mockUpdateConfig).toHaveBeenCalledWith(2, data);
    expect(result.current.isSaving).toBe(false);
    expect(toast.success).toHaveBeenCalledTimes(2);
  });

  it('rethrows and shows a toast when saving fails', async () => {
    mockSaveConfig.mockRejectedValue(new Error('fail'));
    const { result } = renderHook(() => useConfigActions());

    await act(async () => {
      await expect(result.current.save(data)).rejects.toThrow('fail');
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(result.current.isSaving).toBe(false);
  });
});
