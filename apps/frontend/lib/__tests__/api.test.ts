/**
 * Testes para frontend/lib/api
 * 
 * Nota: Estes testes verificam principalmente a lógica de parsing de respostas paginadas
 * e a estrutura das chamadas de API. Para testes mais completos, considere usar
 * MSW (Mock Service Worker) ou testar com um servidor de teste real.
 */

// Mock axios - DEVE vir antes de qualquer importação do módulo api
jest.mock('axios', () => {
  const mockAxiosInstance = {
    get: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
  };
  
  const mockCreate = jest.fn(() => mockAxiosInstance);
  const mockAxios = jest.fn(() => mockAxiosInstance);
  (mockAxios as any).create = mockCreate;
  (mockAxios as any).isAxiosError = jest.fn((error: any) => error?.isAxiosError);
  
  // Exportar a instância para uso nos testes
  (mockAxios as any).__mockInstance = mockAxiosInstance;
  
  return {
    __esModule: true,
    default: mockAxios,
    isAxiosError: jest.fn((error) => error?.isAxiosError),
  };
});

import axios from 'axios';
import {
  deleteConfig,
  deleteVacancy,
  getConfigs,
  getLatestConfig,
  getSearchStatus,
  getSearches,
  getUnviewedUrls,
  getVacancies,
  MAX_VACANCY_PAGES,
  markVacancyViewed,
  saveConfig,
  startSearch
} from '../api';

// Obter a instância mockada
const getMockInstance = () => (axios.create as jest.Mock)();

describe('api', () => {
  let mockInstance: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockInstance = getMockInstance();
  });

  describe('Config APIs', () => {
    it('should save config', async () => {
      const configData = {
        name: 'Teste',
        title_keywords: 'python',
        description_required_keywords: 'django',
        workplace_types: ['remote'],
        exclude_keywords: []
      };
      const mockResponse = { data: { id: 1, ...configData } };
      mockInstance.post.mockResolvedValue(mockResponse);

      const result = await saveConfig(configData);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.post).toHaveBeenCalledWith('/configs/', configData);
    });

    it('should get configs with paginated response', async () => {
      const mockResponse = { data: { results: [{ id: 1 }] } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getConfigs();
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([{ id: 1 }]);
    });

    it('should get configs with array response', async () => {
      const mockResponse = { data: [{ id: 1 }, { id: 2 }] };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getConfigs();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(2);
    });

    it('should get latest config', async () => {
      const mockResponse = { data: { id: 1 } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getLatestConfig();
      expect(result).toEqual(mockResponse.data);
    });

    it('should return null when latest config not found', async () => {
      const error = { response: { status: 404 }, isAxiosError: true };
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      mockInstance.get.mockRejectedValue(error);

      const result = await getLatestConfig();
      expect(result).toBeNull();
    });

    it('should delete config', async () => {
      mockInstance.delete.mockResolvedValue({ data: {} });

      await deleteConfig(1);
      expect(mockInstance.delete).toHaveBeenCalledWith('/configs/1/');
    });
  });

  describe('Search APIs', () => {
    it('should start search', async () => {
      const mockResponse = { data: { id: 1, status: 'pending' } };
      mockInstance.post.mockResolvedValue(mockResponse);

      const result = await startSearch(1);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.post).toHaveBeenCalledWith('/searches/', { config: 1 });
    });

    it('should get search status', async () => {
      const mockResponse = { data: { id: 1, status: 'running' } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getSearchStatus(1);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.get).toHaveBeenCalledWith('/searches/1/status/');
    });

    it('should get searches with pagination', async () => {
      const mockResponse = { data: { results: [{ id: 1 }] } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getSearches();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('Vacancy APIs', () => {
    it('should get vacancies with search_id', async () => {
      const mockResponse = { data: { results: [{ id: 1 }] } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getVacancies(1);
      expect(Array.isArray(result)).toBe(true);
      expect(mockInstance.get).toHaveBeenCalledWith('/vacancies/', {
        params: { search_id: '1', exclude_deleted: 'true', page: '1' }
      });
    });

    it('should fetch every page of vacancies', async () => {
      mockInstance.get
        .mockResolvedValueOnce({ data: { next: 'http://x/?page=2', results: [{ id: 1 }, { id: 2 }] } })
        .mockResolvedValueOnce({ data: { next: 'http://x/?page=3', results: [{ id: 3 }] } })
        .mockResolvedValueOnce({ data: { next: null, results: [{ id: 4 }] } });

      const result = await getVacancies(1);
      expect(result.map((v) => v.id)).toEqual([1, 2, 3, 4]);
      expect(mockInstance.get).toHaveBeenCalledTimes(3);
      expect(mockInstance.get).toHaveBeenLastCalledWith('/vacancies/', {
        params: { search_id: '1', exclude_deleted: 'true', page: '3' }
      });
    });

    it('should ask the API to order by score', async () => {
      mockInstance.get.mockResolvedValue({ data: { results: [] } });

      await getVacancies(1, true, 'score');
      expect(mockInstance.get).toHaveBeenCalledWith('/vacancies/', {
        params: { search_id: '1', exclude_deleted: 'true', ordering: 'score', page: '1' }
      });
    });

    it('should dedupe vacancies by id and stop at the page limit', async () => {
      mockInstance.get.mockImplementation(async () => ({
        data: { next: 'http://x/?page=n', results: [{ id: 1 }, { id: 2 }] },
      }));

      const result = await getVacancies(1);
      expect(result.map((v) => v.id)).toEqual([1, 2]);
      expect(mockInstance.get).toHaveBeenCalledTimes(MAX_VACANCY_PAGES);
    });

    it('should get vacancies without search_id', async () => {
      const mockResponse = { data: { results: [{ id: 1 }] } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getVacancies();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should mark vacancy viewed', async () => {
      const mockResponse = { data: { id: 1, is_viewed: true } };
      mockInstance.post.mockResolvedValue(mockResponse);

      const result = await markVacancyViewed(1);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.post).toHaveBeenCalledWith('/vacancies/1/view/');
    });

    it('should delete vacancy', async () => {
      const mockResponse = { data: { id: 1 } };
      mockInstance.post.mockResolvedValue(mockResponse);

      const result = await deleteVacancy(1);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.post).toHaveBeenCalledWith('/vacancies/1/delete/');
    });

    it('should get unviewed urls', async () => {
      const mockResponse = { data: { urls: ['http://example.com'], count: 1 } };
      mockInstance.get.mockResolvedValue(mockResponse);

      const result = await getUnviewedUrls(1);
      expect(result).toEqual(mockResponse.data);
      expect(mockInstance.get).toHaveBeenCalledWith('/vacancies/open-all-unviewed/', {
        params: { search_id: '1' }
      });
    });
  });
});

