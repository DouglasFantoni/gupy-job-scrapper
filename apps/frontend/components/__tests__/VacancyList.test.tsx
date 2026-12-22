import { fireEvent, render, screen } from '@testing-library/react';
import { Vacancy } from '@/lib/types';
import VacancyList from '../VacancyList';

const make = (id: number): Vacancy => ({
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

const setup = (vacancies: Vacancy[], onDeleteSelected = jest.fn()) => {
  const props = {
    onView: jest.fn(),
    onDelete: jest.fn(),
    onOpenNextUnviewed: jest.fn(),
    onDeleteSelected,
  };
  const utils = render(<VacancyList vacancies={vacancies} {...props} />);
  return { ...utils, props, rerenderWith: (v: Vacancy[]) => utils.rerender(<VacancyList vacancies={v} {...props} />) };
};

describe('VacancyList selection', () => {
  it('keeps the selection after asking to delete (e.g. when the confirmation is cancelled)', () => {
    const { props } = setup([make(1), make(2), make(3)]);

    fireEvent.click(screen.getByText('Selecionar Tudo'));
    fireEvent.click(screen.getByText(/Excluir Selecionadas \(3\)/));

    expect(props.onDeleteSelected).toHaveBeenCalledWith([1, 2, 3]);
    expect(screen.getByText(/Excluir Selecionadas \(3\)/)).toBeInTheDocument();
  });

  it('clears the selection once the vacancies are deleted, keeping the ones that failed', () => {
    const { rerenderWith } = setup([make(1), make(2), make(3)]);

    fireEvent.click(screen.getByText('Selecionar Tudo'));
    expect(screen.getByText(/Excluir Selecionadas \(3\)/)).toBeInTheDocument();

    // 1 e 3 excluídas com sucesso; 2 falhou e continua na lista
    rerenderWith([make(2)]);
    expect(screen.getByText(/Excluir Selecionadas \(1\)/)).toBeInTheDocument();

    // agora a 2 também some
    rerenderWith([]);
    expect(screen.queryByText(/Excluir Selecionadas/)).not.toBeInTheDocument();
  });
});

describe('VacancyList details modal', () => {
  it('opens as an accessible dialog, focuses close and closes on Escape', () => {
    setup([make(1)]);
    const trigger = screen.getByText('Detalhes');
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Vaga 1' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText('Fechar')).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

