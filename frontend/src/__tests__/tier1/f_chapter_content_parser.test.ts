import { describe, it, expect } from 'vitest';
import { parseChapterContent } from '@/lib/r2/chapter-content';

describe('parseChapterContent', () => {
  it('parses a JSON-array string of image URLs', () => {
    const result = parseChapterContent(
      JSON.stringify(['https://r2.test/a.webp', 'https://r2.test/b.webp']),
    );
    expect(result.imageUrls).toEqual(['https://r2.test/a.webp', 'https://r2.test/b.webp']);
    expect(result.isCbz).toBe(false);
    expect(result.cbzUrl).toBeNull();
  });

  it('splits a comma-separated string', () => {
    const result = parseChapterContent('https://r2.test/a.jpg, https://r2.test/b.jpg');
    expect(result.imageUrls).toEqual(['https://r2.test/a.jpg', 'https://r2.test/b.jpg']);
  });

  it('detects a bare .cbz URL string', () => {
    const result = parseChapterContent('https://r2.test/chapter-5.cbz');
    expect(result.isCbz).toBe(true);
    expect(result.cbzUrl).toBe('https://r2.test/chapter-5.cbz');
    expect(result.imageUrls).toEqual(['https://r2.test/chapter-5.cbz']);
  });

  it('detects a cbz URL inside an image array', () => {
    const result = parseChapterContent(
      JSON.stringify(['https://r2.test/a.webp', 'https://r2.test/chapter-5.cbz']),
    );
    expect(result.isCbz).toBe(true);
    expect(result.cbzUrl).toBe('https://r2.test/chapter-5.cbz');
  });

  it('accepts an array input directly', () => {
    const result = parseChapterContent(['https://r2.test/a.webp']);
    expect(result.imageUrls).toEqual(['https://r2.test/a.webp']);
  });

  it('does not crash on encrypted (ENCv1) content', () => {
    const result = parseChapterContent('ENCv1:AAAA:BBBB');
    expect(Array.isArray(result.imageUrls)).toBe(true);
    expect(result.isCbz).toBe(false);
  });

  it('does not crash on empty or null content', () => {
    expect(parseChapterContent(null).imageUrls).toEqual([]);
    expect(parseChapterContent('').imageUrls).toEqual([]);
    expect(parseChapterContent(undefined).imageUrls).toEqual([]);
  });

  it('ignores prose text content instead of treating it as an image URL', () => {
    // Observed seeded shape: plain prose paragraphs. Feeding this downstream as
    // an <img> src (via proxiedR2ImageUrl -> gateway media URL) crashed the
    // reader with the next/image unconfigured-host error boundary.
    const prose =
      'Lâm Phong sinh ra trong một gia đình nông dân nghèo ở thôn nhỏ dưới chân núi Thanh Vân. Từ nhỏ, cậu đã mang trong mình một tia linh căn mỏng manh.\n\nMùa hạ năm ấy, khi cậu mười sáu tuổi, một vị tiên sư từ tông môn trên núi xuống thu đồ đệ.';
    const result = parseChapterContent(prose);
    expect(result.imageUrls).toEqual([]);
    expect(result.isCbz).toBe(false);
  });

  it('keeps real image URLs and drops prose entries mixed into an array', () => {
    const result = parseChapterContent([
      'https://r2.test/a.webp',
      'Một câu văn bình thường không phải URL',
      'https://r2.test/b.webp',
    ]);
    expect(result.imageUrls).toEqual(['https://r2.test/a.webp', 'https://r2.test/b.webp']);
  });
});
