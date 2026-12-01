import { describe, it, expect } from 'vitest';
import { parsePagination, parseLimit, listEnvelope, pageOffset } from '../src/api/pagination';
import { parseSort, filterValue } from '../src/api/sort-filter';

const url = (qs: string) => new URL('http://x/api/stories' + (qs ? `?${qs}` : ''));

describe('parsePagination', () => {
  it('applies defaults when no params', () => {
    expect(parsePagination(url(''), { defaultLimit: 10 })).toEqual({ page: 1, limit: 10 });
  });
  it('reads limit and page', () => {
    expect(parsePagination(url('page=3&limit=25'), { defaultLimit: 10, maxLimit: 100 }))
      .toEqual({ page: 3, limit: 25 });
  });
  it('keeps the pageSize alias working (transitional)', () => {
    expect(parsePagination(url('pageSize=40'), { defaultLimit: 10, maxLimit: 100 }).limit).toBe(40);
  });
  it('clamps limit to maxLimit (limit=99999 -> 100)', () => {
    expect(parsePagination(url('limit=99999'), { defaultLimit: 10, maxLimit: 100 }).limit).toBe(100);
  });
  it('rejects non-numeric / zero / negative -> fallback', () => {
    expect(parsePagination(url('limit=abc'), { defaultLimit: 20 }).limit).toBe(20);
    expect(parsePagination(url('limit=0'), { defaultLimit: 20 }).limit).toBe(20);
    expect(parsePagination(url('page=-5'), { defaultLimit: 10 }).page).toBe(1);
  });
});

describe('parseLimit', () => {
  it('clamps to max and defaults', () => {
    expect(parseLimit(url(''), 10, 100)).toBe(10);
    expect(parseLimit(url('limit=500'), 10, 100)).toBe(100);
    expect(parseLimit(url('limit=3'), 10, 100)).toBe(3);
  });
});

describe('listEnvelope', () => {
  it('computes has_more / next_page / last_page from total', () => {
    const e = listEnvelope(['a', 'b'], 42, { page: 2, limit: 20 });
    expect(e).toMatchObject({
      items: ['a', 'b'], total: 42, page: 2, limit: 20,
      has_more: true, next_page: 3, last_page: 3,
    });
  });
  it('is a strict superset of { items, total } (back-compat)', () => {
    const e = listEnvelope([1], 1, { page: 1, limit: 10 });
    expect(e.items).toEqual([1]);
    expect(e.total).toBe(1);
    expect(e.has_more).toBe(false);
    expect(e.next_page).toBeNull();
  });
  it('guards empty result (total=0)', () => {
    const e = listEnvelope([], 0, { page: 1, limit: 10 });
    expect(e).toMatchObject({ items: [], total: 0, has_more: false, next_page: null, last_page: 1 });
  });
});

describe('pageOffset', () => {
  it('1-based page -> 0-based offset', () => {
    expect(pageOffset(1, 20)).toBe(0);
    expect(pageOffset(2, 20)).toBe(20);
    expect(pageOffset(5, 50)).toBe(200);
  });
});

describe('parseSort', () => {
  const allow = { newest: 'created_at.desc', popular: 'views.desc', alphabet: 'title.asc' };
  it('resolves a known alias to its exact field.dir (preserves asc)', () => {
    expect(parseSort('popular', allow, 'newest')).toBe('views.desc');
    expect(parseSort('alphabet', allow, 'newest')).toBe('title.asc');
  });
  it('falls back to the default alias for unknown values', () => {
    expect(parseSort('hacker', allow, 'newest')).toBe('created_at.desc');
    expect(parseSort(null, allow, 'newest')).toBe('created_at.desc');
  });
  it('never trusts an unknown field/direction', () => {
    expect(parseSort('secret=eq.1', allow, 'newest')).toBe('created_at.desc');
  });
});

describe('filterValue', () => {
  it('strips PostgREST structural characters ( ) , &', () => {
    const out = filterValue('x,or=(secret=eq.1)');
    for (const ch of ['(', ')', ',', '&']) expect(out).not.toContain(ch);
    expect(filterValue('  a b  ')).toBe('a b');
  });
});
