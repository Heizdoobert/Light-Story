import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NotificationBell } from '@/components/ui/notification-bell';

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));

vi.mock('@/hooks/features/use-user', () => ({
  useUser: () => ({ role: 'reader' }),
}));

vi.mock('@/lib/api/apiClient', () => ({
  apiClient: { get: vi.fn(async () => ({ notifications: [] })) },
}));

describe('NotificationBell Escape layering (R4)', () => {
  it('panel open: Escape closes panel, stops propagation to window, focuses trigger', () => {
    render(<NotificationBell />);
    const trigger = screen.getByRole('button', { name: 'notifications' });
    fireEvent.click(trigger);
    expect(screen.getByRole('region', { name: 'notifications' })).toBeInTheDocument();
    const windowSpy = vi.fn();
    window.addEventListener('keydown', windowSpy);
    fireEvent.keyDown(document, { key: 'Escape' });
    window.removeEventListener('keydown', windowSpy);
    expect(screen.queryByRole('region', { name: 'notifications' })).not.toBeInTheDocument();
    expect(windowSpy).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it('panel closed: Escape does not steal focus or stop propagation', () => {
    render(<NotificationBell />);
    const trigger = screen.getByRole('button', { name: 'notifications' });
    const windowSpy = vi.fn();
    window.addEventListener('keydown', windowSpy);
    fireEvent.keyDown(document, { key: 'Escape' });
    window.removeEventListener('keydown', windowSpy);
    expect(windowSpy).toHaveBeenCalledTimes(1);
    expect(trigger).not.toHaveFocus();
    expect(screen.queryByRole('region', { name: 'notifications' })).not.toBeInTheDocument();
  });
});
