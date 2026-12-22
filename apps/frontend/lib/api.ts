import axios from 'axios';
import { Config, Search, UnviewedUrlsResponse, Vacancy } from './types';

// Get API URL from environment or use default
const getApiUrl = () => {
  // Always use the environment variable if set
  // This works both in browser (from NEXT_PUBLIC_API_URL) and in Docker
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  
  if (apiUrl) {
    return apiUrl;
  }
  
  // Default fallback for local development
  return 'http://localhost:8000';
};

const api = axios.create({
  baseURL: `${getApiUrl()}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Helper para extrair resultados de resposta paginada da API
 * A API pode retornar dados paginados com estrutura { count, next, previous, results: [] }
 * ou diretamente um array
 */
function extractPaginatedResults<T>(data: { results?: T[] } | T[]): T[] {
  // Se já for um array, retornar diretamente
  if (Array.isArray(data)) {
    return data;
  }
  
  // Se for objeto paginado, extrair results
  if (data && typeof data === 'object' && 'results' in data) {
    const paginatedData = data as { results: T[] };
    return Array.isArray(paginatedData.results) ? paginatedData.results : [];
  }
  
  return [];
}

// Config APIs
export const saveConfig = async (config: Omit<Config, 'id' | 'created_at' | 'updated_at'>): Promise<Config> => {
  const response = await api.post<Config>('/configs/', config);
  return response.data;
};

export const updateConfig = async (configId: number, config: Omit<Config, 'id' | 'created_at' | 'updated_at'>): Promise<Config> => {
  const response = await api.put<Config>(`/configs/${configId}/`, config);
  return response.data;
};

export const getConfigs = async (): Promise<Config[]> => {
  const response = await api.get<{ count: number; next: string | null; previous: string | null; results: Config[] } | Config[]>('/configs/');
  return extractPaginatedResults(response.data);
};

export const getLatestConfig = async (): Promise<Config | null> => {
  try {
    const response = await api.get<Config>('/configs/latest/');
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

export const getLatestSearchByConfig = async (configId: number): Promise<Search | null> => {
  try {
    const response = await api.get<Search>(`/configs/${configId}/latest_search/`);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

export const deleteConfig = async (configId: number): Promise<void> => {
  await api.delete(`/configs/${configId}/`);
};

// Search APIs
export const startSearch = async (configId: number): Promise<Search> => {
  const response = await api.post<Search>('/searches/', { config: configId });
  return response.data;
};

export const getSearchStatus = async (searchId: number): Promise<Search> => {
  const response = await api.get<Search>(`/searches/${searchId}/status/`);
  return response.data;
};

export const getSearches = async (): Promise<Search[]> => {
  const queryParams = { ordering: '-created_at' };
  const response = await api.get<{ count: number; next: string | null; previous: string | null; results: Search[] } | Search[]>('/searches/', {
    params: queryParams
  });
  return extractPaginatedResults(response.data);
};

// Vacancy APIs
export const MAX_VACANCY_PAGES = 50;

/**
 * Busca todas as vagas, percorrendo todas as páginas da API.
 */
export const getVacancies = async (
  searchId?: number,
  excludeDeleted: boolean = true,
  ordering?: 'score'
): Promise<Vacancy[]> => {
  const queryParams: Record<string, string> = {};
  if (ordering) {
    // A API pagina (500 por página): ordenar no servidor garante que a primeira
    // página traga as vagas de maior nota, e não só as mais recentes.
    queryParams.ordering = ordering;
  }
  if (searchId) {
    queryParams.search_id = searchId.toString();
  }
  if (excludeDeleted) {
    queryParams.exclude_deleted = 'true';
  }

  const byId = new Map<number, Vacancy>();
  let page = 1;

  // Teto de páginas: evita laço infinito caso `next` venha sempre preenchido.
  for (; page <= MAX_VACANCY_PAGES; page++) {
    const response = await api.get<{ count: number; next: string | null; previous: string | null; results: Vacancy[] } | Vacancy[]>('/vacancies/', {
      params: { ...queryParams, page: page.toString() },
    });
    for (const vacancy of extractPaginatedResults(response.data)) {
      byId.set(vacancy.id, vacancy);
    }

    const data = response.data;
    if (Array.isArray(data) || !data?.next) {
      break;
    }
  }

  return Array.from(byId.values());
};

export const markVacancyViewed = async (vacancyId: number): Promise<Vacancy> => {
  const response = await api.post<Vacancy>(`/vacancies/${vacancyId}/view/`);
  return response.data;
};

export const deleteVacancy = async (vacancyId: number): Promise<Vacancy> => {
  const response = await api.post<Vacancy>(`/vacancies/${vacancyId}/delete/`);
  return response.data;
};

export const getUnviewedUrls = async (searchId: number): Promise<UnviewedUrlsResponse> => {
  const queryParams = { search_id: searchId.toString() };
  const response = await api.get<UnviewedUrlsResponse>('/vacancies/open-all-unviewed/', {
    params: queryParams,
  });
  return response.data;
};

