import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoginForm } from '@/components/auth/LoginForm';
import { AuthFormShell, AuthField, authFooterLinkClass } from '@/components/auth/AuthFormShell';
import { LogIn } from 'lucide-react';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));

vi.mock('@/hooks/features/use-user', () => ({
  useUser: () => ({
    signIn: vi.fn(),
    signInWithEmail: vi.fn(),
    signInWithPassword: vi.fn(),
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe('LoginForm accessibility attributes', () => {
  it('email field has explicit id, name and autocomplete', () => {
    render(<LoginForm />);
    const email = screen.getByLabelText('auth_email_address');
    expect(email).toHaveAttribute('id', 'login-email');
    expect(email).toHaveAttribute('name', 'email');
    expect(email).toHaveAttribute('autoComplete', 'email');
  });

  it('password field has explicit id, name and current-password autocomplete', () => {
    render(<LoginForm />);
    const password = screen.getByLabelText('auth_password');
    expect(password).toHaveAttribute('id', 'login-password');
    expect(password).toHaveAttribute('name', 'password');
    expect(password).toHaveAttribute('autoComplete', 'current-password');
  });
});

describe('AuthFormShell single document scroller (H2)', () => {
  it('card has no internal scroll region and shell does not center-clip', () => {
    render(
      <AuthFormShell
        title="T"
        subtitle="S"
        submitLabel="Go"
        submitIcon={LogIn}
        isSubmitting={false}
        onSubmit={vi.fn()}
        footer={<span>f</span>}
      >
        <div>field</div>
      </AuthFormShell>,
    );
    const heading = screen.getByRole('heading', { name: 'T' });
    const card = heading.parentElement!.parentElement!;
    const outer = card.parentElement!;
    expect(card.className).not.toContain('max-h-[90vh]');
    expect(card.className).not.toContain('overflow-y-auto');
    expect(card.className).toContain('my-auto');
    expect(outer.className).not.toContain('items-center');
  });
  it('inputs use 16px font on mobile to prevent iOS zoom (H2a)', () => {
    render(<AuthField label="Email" id="x-email" />);
    expect(screen.getByLabelText('Email').className).toContain('text-base');
  });

});

describe('Auth footer links meet 44px target (R1)', () => {
  it('shared footer link class carries 44px height + inline-flex', () => {
    expect(authFooterLinkClass).toContain('min-h-[44px]');
    expect(authFooterLinkClass).toContain('inline-flex');
    expect(authFooterLinkClass).toContain('items-center');
  });

  it('login footer links use the 44px target class', () => {
    render(<LoginForm />);
    for (const name of ['auth_register', 'auth_forgot_password']) {
      const link = screen.getByRole('link', { name });
      expect(link.className).toContain('min-h-[44px]');
      expect(link.className).toContain('inline-flex');
      expect(link.className).toContain('items-center');
    }
  });
});
