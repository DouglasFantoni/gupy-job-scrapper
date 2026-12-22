import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  deleteVacancy,
  getLatestConfig,
  getLatestSearchByConfig,
  getSearchStatus,
  getVacancies,
} from '@/lib/api';
import { POLL_INTERVAL_MS } from '@/hooks/useSearchStatus';
import { Config, Search, Vacancy } from '@/lib/types';
import Home from '../page';

jest.mock('@/lib/api');
jest.mock('react-hot-toast', () => {
  const toast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: toast };
});
// O painel de configuração tem testes próprios; aqui ele só troca de busca.
jest.mock('@/components/SearchConfigTabs', () => ({
  __esModule: true,
  default: ({ onConfigSelect }: { onConfigSelect: (config: Config | null, searchId?: number) => void }) => (
    <div>
      <button onClick={() => onConfigSelect(config, 1)}>abrir busca 1</button>
      <button onClick={() => onConfigSelect(config, 2)}>abrir busca 2</button>
    </div>
  ),
}));

const mockGetLatestConfig = getLatestConfig as jest.Mock;
const mockGetLatestSearchByConfig = getLatestSearchByConfig as jest.Mock;
const mockGetSearchStatus = getSearchStatus as jest.Mock;
const mockGetVacancies = getVacancies as jest.Mock;
const mockDeleteVacancy = deleteVacancy as jest.Mock;

const config: Config = {
  id: 7,
  name: 'Dev',
  title_keywords: 'react',
  description_required_keywords: '',
  workplace_types: [],
  exclude_keywords: [],
};

const makeSearch = (id: number, status: Search['status'], error_message?: string): Search => ({
  id,
  config: 7,
  config_snapshot: {
    name: 'Dev',
    title_keywords: 'react',
    date_start: null,
    description_required_keywords: '',
    workplace_types: [],
    exclude_keywords: [],
  },
  status,
  error_message,
  created_at: '2026-01-01T00:00:00Z',
});

const makeVacancy = (id: number): Vacancy => ({
  id,
  job_id: `j${id}`,
  company_id: 'c',
  name: `Vaga ${id}`,
  description: '',
  career_page_name: 'Empresa',
  type: 'x',
  published_date: '2026-01-01T00:00:00Z',
  workplace_types: [],
  city: '',
  state: '',
  country: '',
  job_url: 'http://x',
  is_viewed: false,
  is_deleted: false,
  created_at: '',
  updated_at: '',
});

const vacanciesBySearch: Record<number, Vacancy[]> = {
  1: [makeVacancy(1), makeVacancy(2)],
  // a vaga 1 também aparece na busca 2 (vagas são compartilhadas entre buscas)
  2: [makeVacancy(1), makeVacancy(3)],
};

describe('Home', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetLatestConfig.mockResolvedValue(config);
    mockGetLatestSearchByConfig.mockResolvedValue(makeSearch(1, 'completed'));
    mockGetSearchStatus.mockImplementation(async (id: number) => makeSearch(id, 'completed'));
    mockGetVacancies.mockImplementation(async (id: number) => vacanciesBySearch[id] ?? []);
    mockDeleteVacancy.mockResolvedValue({});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('loads the vacancies of an already completed search only once', async () => {
    render(<Home />);

    expect(await screen.findByText('Vaga 1')).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(mockGetVacancies).toHaveBeenCalledTimes(1);
  });

  it('reloads the vacancies once when a running search completes', async () => {
    jest.useFakeTimers();
    mockGetSearchStatus
      .mockResolvedValueOnce(makeSearch(1, 'running'))
      .mockResolvedValue(makeSearch(1, 'completed'));

    render(<Home />);
    await waitFor(() => expect(mockGetVacancies).toHaveBeenCalledTimes(1));

    await act(async () => {
      jest.advanceTimersByTime(POLL_INTERVAL_MS);
    });

    await waitFor(() => expect(mockGetVacancies).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Vaga 1')).toBeInTheDocument();
    await act(async () => {
      jest.advanceTimersByTime(POLL_INTERVAL_MS * 2);
    });
    expect(mockGetVacancies).toHaveBeenCalledTimes(2);
  });

  it('asks for confirmation before deleting a vacancy', async () => {
    render(<Home />);
    const row = (await screen.findByText('Vaga 2')).closest('tr')!;

    fireEvent.click(within(row).getByText('Excluir'));
    let dialog = screen.getByRole('alertdialog', { name: 'Excluir vaga' });
    expect(dialog).toHaveTextContent('"Vaga 2"');
    expect(within(dialog).getByText('Cancelar')).toHaveFocus();

    // Cancelar (ou Esc) não exclui
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockDeleteVacancy).not.toHaveBeenCalled();

    fireEvent.click(within(row).getByText('Excluir'));
    dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByText('Excluir'));

    await waitFor(() => expect(screen.queryByText('Vaga 2')).not.toBeInTheDocument());
    expect(mockDeleteVacancy).toHaveBeenCalledWith(2);
    expect(screen.getByText('Vaga 1')).toBeInTheDocument();
  });

  it('confirms deleting the selected vacancies in batch', async () => {
    render(<Home />);
    await screen.findByText('Vaga 1');

    fireEvent.click(screen.getByText('Selecionar Tudo'));
    fireEvent.click(screen.getByText(/Excluir Selecionadas \(2\)/));
    const dialog = screen.getByRole('alertdialog', { name: 'Excluir vagas' });
    expect(dialog).toHaveTextContent('Deseja excluir 2 vagas?');
    fireEvent.click(within(dialog).getByText('Excluir'));

    await waitFor(() => expect(mockDeleteVacancy).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/Nenhuma vaga encontrada/)).toBeInTheDocument();
  });

  it('shows a banner when the search completed with failures', async () => {
    mockGetSearchStatus.mockResolvedValue(makeSearch(1, 'completed', 'página 3 falhou'));
    render(<Home />);

    const banner = await screen.findByText('Busca concluída com falhas:');
    expect(banner.closest('[role="alert"]')).toHaveTextContent('página 3 falhou');
  });

  it('does not carry the selection over to another search', async () => {
    render(<Home />);
    await screen.findByText('Vaga 2');

    fireEvent.click(screen.getByLabelText('Selecionar vaga Vaga 1'));
    expect(screen.getByText(/Excluir Selecionadas \(1\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('abrir busca 2'));
    expect(await screen.findByText('Vaga 3')).toBeInTheDocument();
    expect(screen.queryByText(/Excluir Selecionadas/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Selecionar vaga Vaga 1')).not.toBeChecked();
  });

  it('shows an error with retry when the vacancies fail to load', async () => {
    mockGetVacancies.mockRejectedValueOnce(new Error('boom'));
    render(<Home />);

    const alert = (await screen.findByText('Não foi possível carregar as vagas.')).closest('[role="alert"]')!;
    fireEvent.click(within(alert as HTMLElement).getByText('Tentar novamente'));

    expect(await screen.findByText('Vaga 1')).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível carregar as vagas.')).not.toBeInTheDocument();
  });
});

