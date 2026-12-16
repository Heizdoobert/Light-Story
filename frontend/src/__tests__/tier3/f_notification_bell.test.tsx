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

describe('NotificationBell dynamic panel top (R3)', () => {
  const setMatchMedia = (matches: boolean) => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    });
  };

  it('mobile (<640px): panel inline top = trigger bottom + 12', () => {
    setMatchMedia(true);
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        x: 153,
        y: 129,
        width: 44,
        height: 44,
        top: 129,
        right: 197,
        bottom: 173,
        left: 153,
        toJSON: () => ({}),
      } as DOMRect);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole('button', { name: 'notifications' }));
    const panel = screen.getByRole('region', { name: 'notifications' });
    expect((panel as HTMLElement).style.top).toBe('185px');
    expect(panel.className).toContain('max-sm:top-[185px]');
    rectSpy.mockRestore();
  });

  it('desktop (>=640px): no inline top, class fallback intact', () => {
    setMatchMedia(false);
    render(<NotificationBell />);
    fireEvent.click(screen.getByRole('button', { name: 'notifications' }));
    const panel = screen.getByRole('region', { name: 'notifications' });
    expect((panel as HTMLElement).style.top).toBe('');
    expect(panel.className).toContain('max-sm:top-[185px]');
  });
});
