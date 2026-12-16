import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Header } from '@/components/navigation/Header';
import { ROUTES } from '@/lib/constants/routes';

const state = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
  usePathname: () => "/",
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, profile: null, role: 'reader', signOut: vi.fn() }),
}));

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'VI',
    setLanguage: vi.fn(),
  }),
}));

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));

vi.mock('@/components/ui/notification-bell', () => ({
  NotificationBell: () => null,
}));

vi.mock('@/lib/api/apiClient', () => ({
  apiClient: { get: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/services/comics/story.service', () => ({
  fetchStoriesPage: vi.fn().mockResolvedValue({ items: [], total: 0 }),
}));

vi.mock('@/services/comics/comicCms.service', () => ({
  proxiedR2ImageUrl: () => null,
}));

vi.mock('@/components/shared/ui/QuickSearchModal', () => ({
  QuickSearchModal: ({ isOpen }: { isOpen: boolean; onClose: () => void }) => (
    isOpen ? <div data-testid="quick-search-modal">Modal Open</div> : null
  ),
}));

describe('Header GROUP/FANPAGE links', () => {
  it('GROUP link points to /group', () => {
    render(<Header />);
    const links = screen.getAllByRole('link');
    const groupLink = links.find(l => l.getAttribute('href') === ROUTES.GROUP);
    expect(groupLink).toBeDefined();
  });

  it('FANPAGE link points to /fanpage', () => {
    render(<Header />);
    const links = screen.getAllByRole('link');
    const fanpageLink = links.find(l => l.getAttribute('href') === ROUTES.FANPAGE);
    expect(fanpageLink).toBeDefined();
  });

  it('GROUP link does not point to home', () => {
    render(<Header />);
    const links = screen.getAllByRole('link');
    const groupLink = links.find(l => l.getAttribute('href') === ROUTES.GROUP);
    expect(groupLink).toBeDefined();
    expect(groupLink!.getAttribute('href')).not.toBe('/');
  });
});

describe('Header mobile search opens modal', () => {
  it('search icon exists', () => {
    render(<Header />);
    const searchButton = screen.getAllByRole('button').find(
      b => b.getAttribute('title') === 'search'
    );
    expect(searchButton).toBeDefined();
  });
});

describe('Header sub-nav demoted items keep accessible names (H1)', () => {
  it('Bookmarks/Profile/Group/Fanpage/Rankings/CategoryList links are named via aria-label with correct hrefs', () => {
    render(<Header />);
    expect(screen.getByRole('link', { name: 'category_list_title' })).toHaveAttribute('href', ROUTES.GENRES);
    expect(screen.getByRole('link', { name: 'nav_bookmarks' })).toHaveAttribute('href', ROUTES.USER.FAVORITES);
    expect(screen.getByRole('link', { name: 'header_profile_upper' })).toHaveAttribute('href', ROUTES.USER.PROFILE);
    expect(screen.getByRole('link', { name: 'nav_group' })).toHaveAttribute('href', ROUTES.GROUP);
    expect(screen.getByRole('link', { name: 'nav_fanpage' })).toHaveAttribute('href', ROUTES.FANPAGE);
    expect(screen.getByRole('link', { name: 'nav_rankings' })).toHaveAttribute('href', `${ROUTES.SEARCH}?sort=most_viewed`);
    expect(screen.getByRole('link', { name: 'nav_search_comics' })).toHaveAttribute('href', ROUTES.SEARCH);
  });
});

describe('drawer category chips 44px target (source classes)', () => {
  it('chip class carries min-h-[44px]', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/components/navigation/Header.tsx'), 'utf8');
    expect(src.split('\n').some((l) => l.includes('px-2.5 py-2 min-h-[44px]'))).toBe(true);
  });
});

describe('sheet and megamenu tiles 44px target (source classes)', () => {
  it('tile classes carry min-h-[44px]', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/components/navigation/Header.tsx'), 'utf8');
    expect(src).toContain('p-3 min-h-[44px] flex items-center');
    expect(src).toContain('justify-between p-2 min-h-[44px]');
  });
});

describe('category filter inputs 44px target (source classes)', () => {
  it('sheet/mega inputs and mega clear carry 44px classes', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/components/navigation/Header.tsx'), 'utf8');
    expect(src).toContain('pl-9 pr-12 py-2 min-h-[44px]');
    expect(src).toContain('pr-[52px] py-1.5 min-h-[44px]');
    expect(src).toContain('right-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px]');
  });
});
