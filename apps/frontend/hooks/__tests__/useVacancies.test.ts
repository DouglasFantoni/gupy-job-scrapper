import { act, renderHook, waitFor } from '@testing-library/react';
import toast from 'react-hot-toast';
import { deleteVacancy, getVacancies, markVacancyViewed } from '@/lib/api';
import { DELETE_BATCH_SIZE, useVacancies } from '../useVacancies';

jest.mock('@/lib/api');
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const mockGetVacancies = getVacancies as jest.Mock;
const mockDeleteVacancy = deleteVacancy as jest.Mock;
const mockMarkVacancyViewed = markVacancyViewed as jest.Mock;

const vacancies = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe('useVacancies', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetVacancies.mockResolvedValue(vacancies);
  });

  afterEach(() => jest.restoreAllMocks());

  it('loads vacancies for a search', async () => {
    const { result } = renderHook(() => useVacancies(10));
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.vacancies).toHaveLength(3);
    expect(mockGetVacancies).toHaveBeenCalledWith(10, true, undefined);
  });

  it('returns nothing without a search', () => {
    const { result } = renderHook(() => useVacancies(null));
    expect(result.current.vacancies).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(mockGetVacancies).not.toHaveBeenCalled();
  });

  it('exposes the error when loading fails', async () => {
    mockGetVacancies.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.error?.message).toBe('boom'));
    expect(result.current.vacancies).toEqual([]);
  });

  it('deleteMany removes only the vacancies deleted successfully and reports one toast', async () => {
    mockDeleteVacancy.mockImplementation((id: number) =>
      id === 2 ? Promise.reject(new Error('fail')) : Promise.resolve({ id })
    );
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.vacancies).toHaveLength(3));

    await act(async () => {
      await result.current.deleteMany([1, 2, 3]);
    });

    expect(result.current.vacancies.map((v) => v.id)).toEqual([2]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('deleteMany shows a single success toast', async () => {
    mockDeleteVacancy.mockResolvedValue({});
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.vacancies).toHaveLength(3));

    await act(async () => {
      await result.current.deleteMany([1, 2]);
    });

    expect(result.current.vacancies.map((v) => v.id)).toEqual([3]);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('deleteMany runs the requests in batches', async () => {
    const total = DELETE_BATCH_SIZE * 2 + 3;
    mockGetVacancies.mockResolvedValue(Array.from({ length: total }, (_, i) => ({ id: i + 1 })));
    let inFlight = 0;
    let maxInFlight = 0;
    mockDeleteVacancy.mockImplementation(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      return {};
    });
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.vacancies).toHaveLength(total));

    await act(async () => {
      await result.current.deleteMany(Array.from({ length: total }, (_, i) => i + 1));
    });

    expect(mockDeleteVacancy).toHaveBeenCalledTimes(total);
    expect(maxInFlight).toBeLessThanOrEqual(DELETE_BATCH_SIZE);
    expect(result.current.vacancies).toEqual([]);
  });

  it('markViewed marks the vacancy without a success toast', async () => {
    mockMarkVacancyViewed.mockResolvedValue({});
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.vacancies).toHaveLength(3));

    await act(async () => {
      await result.current.markViewed(2);
    });

    expect(mockMarkVacancyViewed).toHaveBeenCalledWith(2);
    expect(result.current.vacancies.find((v) => v.id === 2)?.is_viewed).toBe(true);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('markViewed reports an error toast when it fails', async () => {
    mockMarkVacancyViewed.mockRejectedValue(new Error('fail'));
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.vacancies).toHaveLength(3));

    await act(async () => {
      await result.current.markViewed(2);
    });

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(result.current.vacancies.find((v) => v.id === 2)?.is_viewed).toBeUndefined();
  });

  it('refresh reloads the list', async () => {
    const { result } = renderHook(() => useVacancies(10));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.refresh());
    await waitFor(() => expect(mockGetVacancies).toHaveBeenCalledTimes(2));
  });

  it('changing sortMode refetches and ignores the stale response', async () => {
    let resolveRecent: (value: unknown) => void = () => {};
    mockGetVacancies.mockImplementation((_id: number, _all: boolean, ordering?: string) =>
      ordering === 'score'
        ? Promise.resolve([{ id: 9 }])
        : new Promise((resolve) => {
            resolveRecent = resolve;
          })
    );

    const { result, rerender } = renderHook(({ sort }) => useVacancies(10, sort), {
      initialProps: { sort: 'recent' as 'recent' | 'score' },
    });
    expect(result.current.isLoading).toBe(true);

    rerender({ sort: 'score' });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetVacancies).toHaveBeenLastCalledWith(10, true, 'score');
    expect(result.current.vacancies.map((v) => v.id)).toEqual([9]);

    // a resposta da ordenação anterior chega depois e é descartada
    await act(async () => {
      resolveRecent([{ id: 1 }, { id: 2 }]);
    });
    expect(result.current.vacancies.map((v) => v.id)).toEqual([9]);
    expect(result.current.isLoading).toBe(false);
  });
});
