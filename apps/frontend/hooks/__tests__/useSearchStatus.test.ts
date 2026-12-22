import { act, renderHook } from '@testing-library/react';
import { getSearchStatus } from '@/lib/api';
import { MAX_CONSECUTIVE_ERRORS, POLL_INTERVAL_MS, useSearchStatus } from '../useSearchStatus';

jest.mock('@/lib/api');
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));

const mockGetSearchStatus = getSearchStatus as jest.Mock;

const flush = async (ms = POLL_INTERVAL_MS) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

const flushTicks = async (ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    await flush();
  }
};

describe('useSearchStatus', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetSearchStatus.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('polls until the search is completed and then stops', async () => {
    mockGetSearchStatus
      .mockResolvedValueOnce({ id: 1, status: 'running' })
      .mockResolvedValueOnce({ id: 1, status: 'completed' });

    const { result } = renderHook(() => useSearchStatus(1));
    await flush(0);
    expect(result.current.isRunning).toBe(true);

    await flush();
    expect(result.current.isCompleted).toBe(true);

    await flushTicks(3);
    expect(mockGetSearchStatus).toHaveBeenCalledTimes(2);
  });

  it('treats pending as running', async () => {
    mockGetSearchStatus.mockResolvedValue({ id: 1, status: 'pending' });
    const { result } = renderHook(() => useSearchStatus(1));
    await flush(0);
    expect(result.current.isRunning).toBe(true);
  });

  it('stops polling after consecutive errors', async () => {
    mockGetSearchStatus.mockRejectedValue(new Error('network'));

    const { result } = renderHook(() => useSearchStatus(1));
    await flush(0);
    await flushTicks(MAX_CONSECUTIVE_ERRORS + 5);

    expect(mockGetSearchStatus).toHaveBeenCalledTimes(MAX_CONSECUTIVE_ERRORS);
    expect(result.current.hasError).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('resets the error counter after a success', async () => {
    for (let i = 0; i < MAX_CONSECUTIVE_ERRORS - 1; i++) {
      mockGetSearchStatus.mockRejectedValueOnce(new Error('network'));
    }
    mockGetSearchStatus.mockResolvedValueOnce({ id: 1, status: 'running' });
    for (let i = 0; i < MAX_CONSECUTIVE_ERRORS - 1; i++) {
      mockGetSearchStatus.mockRejectedValueOnce(new Error('network'));
    }
    mockGetSearchStatus.mockResolvedValue({ id: 1, status: 'completed' });

    const { result } = renderHook(() => useSearchStatus(1));
    await flush(0);
    await flushTicks(MAX_CONSECUTIVE_ERRORS * 2 + 2);

    expect(result.current.hasError).toBe(false);
    expect(result.current.isCompleted).toBe(true);
  });

  it('does not expose the status of a previous search', async () => {
    mockGetSearchStatus.mockResolvedValue({ id: 1, status: 'completed' });
    const { result, rerender } = renderHook(({ id }) => useSearchStatus(id), { initialProps: { id: 1 as number | null } });
    await flush(0);
    expect(result.current.search?.id).toBe(1);

    rerender({ id: null });
    expect(result.current.search).toBeNull();
  });

  it('keeps a single request in flight at a time', async () => {
    let resolveFirst: (v: unknown) => void = () => {};
    mockGetSearchStatus
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValue({ id: 1, status: 'completed' });

    renderHook(() => useSearchStatus(1));
    await flushTicks(3);
    expect(mockGetSearchStatus).toHaveBeenCalledTimes(1);

    await act(async () => resolveFirst({ id: 1, status: 'running' }));
    await flushTicks(1);
    expect(mockGetSearchStatus).toHaveBeenCalledTimes(2);
  });

  it('retry resumes polling after the error limit', async () => {
    mockGetSearchStatus.mockRejectedValue(new Error('network'));
    const { result } = renderHook(() => useSearchStatus(1));
    await flush(0);
    await flushTicks(MAX_CONSECUTIVE_ERRORS + 2);
    expect(result.current.hasError).toBe(true);
    const callsBefore = mockGetSearchStatus.mock.calls.length;

    mockGetSearchStatus.mockResolvedValue({ id: 1, status: 'completed' });
    await act(async () => {
      result.current.retry();
    });
    await flush(0);

    expect(mockGetSearchStatus.mock.calls.length).toBe(callsBefore + 1);
    expect(result.current.hasError).toBe(false);
    expect(result.current.isCompleted).toBe(true);
  });
});
