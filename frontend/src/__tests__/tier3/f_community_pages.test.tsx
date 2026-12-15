import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import FanpagePage from '@/app/(public)/fanpage/page';
import GroupPage from '@/app/(public)/group/page';

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'VI' as const,
    setLanguage: vi.fn(),
    t: (key: string) => {
      const dict: Record<string, string> = {
        nav_fanpage: 'FANPAGE',
        nav_group: 'GROUP',
        nav_rankings: 'XẾP HẠNG',
        nav_home: 'TRANG CHỦ',
        footer_about:
          'Nền tảng đọc truyện tranh bản quyền. Cập nhật liên tục các bộ Manga, Manhwa, Webtoon với chất lượng hình ảnh sắc nét và tốc độ tải trang siêu tốc.',
        fanpage_description:
          'Fanpage chính thức của LightStory — nơi cập nhật chương mới, thông báo và sự kiện dành cho độc giả.',
        fanpage_feature_1:
          'Cập nhật truyện mới và lịch ra chương nhanh nhất ngay khi phát hành.',
        fanpage_feature_2:
          'Thông báo sự kiện, minigame và ưu đãi dành riêng cho người theo dõi.',
        fanpage_feature_3: 'Giải đáp thắc mắc và tiếp nhận góp ý của độc giả.',
        group_description:
          'Cộng đồng độc giả LightStory — cùng thảo luận, chia sẻ cảm nhận và khám phá truyện hay.',
        group_feature_1: 'Thảo luận về các bộ truyện đang theo dõi và gợi ý truyện mới.',
        group_feature_2: 'Chia sẻ review, meme và khoảnh khắc yêu thích trong truyện.',
        group_feature_3: 'Kết nối với độc giả có cùng sở thích trên khắp cả nước.',
      };
      return dict[key] || key;
    },
  }),
}));

describe('FanpagePage (real content, not placeholder)', () => {
  it('renders heading, description and brand copy', () => {
    render(<FanpagePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'FANPAGE' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Fanpage chính thức của LightStory — nơi cập nhật chương mới, thông báo và sự kiện dành cho độc giả.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nền tảng đọc truyện tranh bản quyền/)).toBeInTheDocument();
  });

  it('lists three features and real internal CTAs, with no placeholder text', () => {
    render(<FanpagePage />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(
      screen.getByText('Cập nhật truyện mới và lịch ra chương nhanh nhất ngay khi phát hành.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'XẾP HẠNG' })).toHaveAttribute(
      'href',
      '/search?sort=most_viewed',
    );
    expect(screen.getByRole('link', { name: 'TRANG CHỦ' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('under_construction_description')).not.toBeInTheDocument();
  });
});

describe('GroupPage (real content, not placeholder)', () => {
  it('renders heading, description and brand copy', () => {
    render(<GroupPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'GROUP' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Cộng đồng độc giả LightStory — cùng thảo luận, chia sẻ cảm nhận và khám phá truyện hay.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nền tảng đọc truyện tranh bản quyền/)).toBeInTheDocument();
  });

  it('lists three features and real internal CTAs, with no placeholder text', () => {
    render(<GroupPage />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(
      screen.getByText('Thảo luận về các bộ truyện đang theo dõi và gợi ý truyện mới.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'XẾP HẠNG' })).toHaveAttribute(
      'href',
      '/search?sort=most_viewed',
    );
    expect(screen.getByRole('link', { name: 'TRANG CHỦ' })).toHaveAttribute('href', '/');
    expect(screen.queryByText('under_construction_description')).not.toBeInTheDocument();
  });
});
