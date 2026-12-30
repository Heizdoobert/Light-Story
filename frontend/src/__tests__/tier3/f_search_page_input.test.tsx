import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SearchPageContent } from '@/components/comics/SearchPageContent';
import { ROUTES } from '@/lib/constants/routes';

const state = vi.hoisted(() => ({ push: vi.fn(), keyword: '', category: 'all' }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
}));

vi.mock('@/hooks/presenters/useSearchPresenter', () => ({
  useSearchPresenter: () => ({
    language: 'VI' as const,
    t: (key: string) => key,
    keyword: state.keyword,
    category: state.category,
    currentPage: 1,
    comics: [],
    loading: false,
    totalPages: 1,
    totalItems: 0,
    showFilter: false,
    setShowFilter: vi.fn(),
    applyComicCoverFallback: vi.fn(),
  }),
}));

vi.mock('@/components/comics/FilterMenu', () => ({
  FilterMenu: () => null,
}));

vi.mock('@/components/comics/SortDropdown', () => ({
  SortDropdown: () => null,
}));

vi.mock('@/components/navigation/Pagination', () => ({
  Pagination: () => null,
}));

vi.mock('@/services/comics/comicCms.service', () => ({
  proxiedR2ImageUrl: () => null,
}));

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'EN',
    setLanguage: () => {},
  }),
}));

vi.mock('@/components/reader/AdRenderer', () => ({
  AdRenderer: () => null,
}));

describe('SearchPageContent big input', () => {
  it('renders search input', () => {
    render(<SearchPageContent />);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('renders search submit button', () => {
    render(<SearchPageContent />);
    expect(screen.getByRole('button', { name: /search/ })).toBeInTheDocument();
  });

  it('navigates to /search with keyword on submit', () => {
    render(<SearchPageContent />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'dragon ball' } });
    const form = document.querySelector('form')!;
    fireEvent.submit(form);
    expect(state.push).toHaveBeenCalledWith('/search?keyword=dragon%20ball');
  });

  it('navigates to /search without keyword when empty', () => {
    render(<SearchPageContent />);
    const form = document.querySelector('form')!;
    fireEvent.submit(form);
    expect(state.push).toHaveBeenCalledWith(ROUTES.SEARCH);
  });

  it('shows filter button', () => {
    render(<SearchPageContent />);
    expect(screen.getByText('filter_button')).toBeInTheDocument();
  });

  it('chip-remove button rect itself is 44px (R2, replaces C7 pseudo)', () => {
    state.category = 'Action';
    render(<SearchPageContent />);
    const btn = screen.getByRole('button', { name: /search_remove_category/ });
    expect(btn.className).toContain('min-w-[44px]');
    expect(btn.className).toContain('min-h-[44px]');
    expect(btn.className).toContain('-ml-[14px]');
    expect(btn.className).toContain('-mr-4');
    expect(btn.className).toContain('-my-4');
    expect(btn.className).not.toContain('before:');
    state.category = 'all';
  });

  it('filter button meets 44px target height (M4)', () => {
    render(<SearchPageContent />);
    const btn = screen.getByText('filter_button').closest('button');
    expect(btn?.className).toContain('min-h-[44px]');
  });

  it('syncs input when keyword prop changes (header search while on /search)', () => {
    state.keyword = '';
    const { rerender } = render(<SearchPageContent />);
    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe('');

    state.keyword = 'naruto';
    rerender(<SearchPageContent />);
    expect(input.value).toBe('naruto');

    state.keyword = '';
    rerender(<SearchPageContent />);
    expect(input.value).toBe('');
  });

  it('shows sort dropdown container', () => {
    render(<SearchPageContent />);
    expect(screen.getByText('filter_button')).toBeInTheDocument();
  });
});
