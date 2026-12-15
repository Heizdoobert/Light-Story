import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProfilePageContent } from '@/components/user/ProfilePageContent';
import { ROUTES } from '@/lib/constants/routes';

const state = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
}));

vi.mock('@/hooks/presenters/useProfilePresenter', () => ({
  useProfilePresenter: () => ({
    user: null,
    profile: null,
    isEditModalOpen: false,
    setIsEditModalOpen: vi.fn(),
  }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, profile: null, role: 'reader', signOut: vi.fn() }),
}));

vi.mock('@/context/LanguageContext', async () => {
  const { TRANSLATIONS } = await import('@/lib/i18n/translations');
  return {
    useLanguage: () => ({
      t: (key: string) => TRANSLATIONS.EN[key] ?? key,
      language: 'EN',
      setLanguage: () => {},
    }),
  };
});

vi.mock('@/components/user/EditUserProfileModal', () => ({
  EditUserProfileModal: () => null,
}));

vi.mock('@/lib/security/security-utils', () => ({
  sanitizeImageUrl: (url: string) => url,
  getFallbackAvatar: (name: string) => `https://fallback/${name}`,
  proxyAvatarUrl: (url: string | null | undefined) => url ?? null,
}));

vi.mock('@/components/reader/AdRenderer', () => ({
  AdRenderer: () => null,
}));

describe('ProfilePageContent i18n', () => {
  it('shows localized heading for not signed in state', () => {
    render(<ProfilePageContent />);
    expect(screen.getByText('Not signed in')).toBeInTheDocument();
  });

  it('shows localized sign-in prompt', () => {
    render(<ProfilePageContent />);
    expect(screen.getByText('Sign in to view and manage your profile.')).toBeInTheDocument();
  });

  it('shows localized sign in button', () => {
    render(<ProfilePageContent />);
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('navigates to login on sign in click', () => {
    state.push.mockReset();
    render(<ProfilePageContent />);
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(state.push).toHaveBeenCalledWith(ROUTES.LOGIN);
  });
});

describe('ProfilePageContent brand colors', () => {
  it('uses orange gradient for banner', () => {
    const { container } = render(<ProfilePageContent />);
    const banner = container.querySelector('[class*="from-orange-500"]');
    expect(banner).toBeInTheDocument();
  });

  it('uses orange gradient for avatar fallback', () => {
    const { container } = render(<ProfilePageContent />);
    const avatar = container.querySelector('[class*="from-orange-500"][class*="to-amber-600"]');
    expect(avatar).toBeInTheDocument();
  });
});
