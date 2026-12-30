import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FilterMenu } from '@/components/comics/FilterMenu';

const apiState = vi.hoisted(() => ({
  get: vi.fn().mockResolvedValue([
    { id: '1', name: 'Action' },
    { id: '2', name: 'Drama' },
  ]),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/lib/api/apiClient', () => ({
  apiClient: { get: apiState.get },
}));

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'VI' as const,
    setLanguage: vi.fn(),
    t: (key: string) => {
      const dict: Record<string, string> = {
        search_label: 'Tìm kiếm',
        search_placeholder: 'Nhập từ khóa...',
        filter_clear_search: 'Xóa tìm kiếm',
        category_label: 'Thể loại',
        clear_selection: 'Xóa',
        quick_search_category: 'Tìm nhanh thể loại',
        unnamed: 'Không tên',
        filter_no_results_for: 'Không có kết quả cho',
        show_less: 'Thu gọn',
        see_all: 'Xem tất cả',
        sort_by_label: 'Sắp xếp theo',
        sort_newest: 'Mới nhất',
        sort_most_viewed: 'Xem nhiều nhất',
        sort_oldest: 'Cũ nhất',
        apply_filter: 'Áp dụng bộ lọc',
      };
      return dict[key] || key;
    },
  }),
}));

describe('FilterMenu accessibility', () => {
  beforeEach(() => {
    apiState.get.mockClear();
  });

  it('exposes category chips as toggle buttons with aria-pressed', async () => {
    render(<FilterMenu />);
    const actionChip = await screen.findByRole('button', { name: 'Action' });
    expect(actionChip.className).toContain('min-h-[44px]');
    expect(actionChip).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(actionChip);
    expect(actionChip).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(actionChip);
    expect(actionChip).toHaveAttribute('aria-pressed', 'false');
  });

  it('sort trigger is a real button with listbox semantics and selects on click', async () => {
    render(<FilterMenu />);
    const trigger = await screen.findByRole('button', {
      name: 'Sắp xếp theo Mới nhất',
    });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    const option = await screen.findByRole('option', { name: 'Cũ nhất' });
    expect(option).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(option);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Sắp xếp theo Cũ nhất' }),
      ).toBeInTheDocument();
    });
  });

  it('clear controls and show-all have 44px targets', async () => {
    apiState.get.mockResolvedValueOnce(
      Array.from({ length: 13 }, (_, i) => ({ id: String(i + 1), name: `Cat${i + 1}` })),
    );
    render(<FilterMenu />);
    const searchInput = await screen.findByPlaceholderText('Nhập từ khóa...');
    fireEvent.change(searchInput, { target: { value: 'abc' } });
    const quickCategoryInput = screen.getByPlaceholderText('Tìm nhanh thể loại');
    expect(quickCategoryInput.className).toContain('min-h-[44px]');
    expect(quickCategoryInput.className).toContain('py-2.5');
    const clearSearch = screen.getByRole('button', { name: 'Xóa tìm kiếm' });
    expect(clearSearch.className).toContain('min-h-[44px]');
    expect(clearSearch.className).toContain('min-w-[44px]');
    const chip = await screen.findByRole('button', { name: 'Cat1' });
    fireEvent.click(chip);
    const clearSelection = screen.getByRole('button', { name: /^Xóa$/ });
    expect(clearSelection.className).toContain('min-h-[44px]');
    expect(clearSelection.className).toContain('min-w-[44px]');
    const showAll = screen.getByRole('button', { name: /Xem tất cả/ });
    expect(showAll.className).toContain('min-h-[44px]');
    expect(showAll.className).toContain('min-w-[44px]');
  });

  it('sort listbox supports arrow-key navigation and Enter selection', async () => {
    render(<FilterMenu />);
    const trigger = await screen.findByRole('button', {
      name: 'Sắp xếp theo Mới nhất',
    });

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const options = await screen.findAllByRole('option');
    await waitFor(() => expect(options[0]).toHaveFocus());

    fireEvent.keyDown(options[0], { key: 'ArrowDown' });
    expect(options[1]).toHaveFocus();

    fireEvent.keyDown(options[1], { key: 'Enter' });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Sắp xếp theo Xem nhiều nhất' }),
      ).toBeInTheDocument();
    });
  });
});
