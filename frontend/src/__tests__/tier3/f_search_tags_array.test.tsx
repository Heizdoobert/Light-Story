import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SearchPageContent } from "@/components/comics/SearchPageContent";

// Regression: gateway `/api/stories` returns `tags` as string[] (stories_with_tags
// view). SearchPageContent used to call `comic.tags.split(",")` on it, crashing
// /search with "TypeError: comic.tags.split is not a function" whenever a
// category had seeded/tagged stories. The mock below feeds the real array shape
// (cast through the presenter exactly like production) plus a legacy string-tags
// comic to prove both shapes render.
const comicsFixture = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    title: "Tu Tiên Truyền Kỳ",
    author: "Nguyệt Hạ",
    status: "published",
    cover_url: "",
    // gateway shape: string[] from stories_with_tags view
    tags: ["Hệ thống", "Tu tiên"],
    updated_at: "2026-12-16T03:07:45.461+00:00",
  },
  {
    id: "legacy-string-tags",
    title: "Legacy Story",
    author: "Anon",
    status: "published",
    cover_url: "",
    // legacy shape: comma-joined string
    tags: "Hot, New",
    updated_at: "2026-12-16T03:07:45.461+00:00",
  },
];

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/hooks/presenters/useSearchPresenter", () => ({
  useSearchPresenter: () => ({
    t: (key: string) => key,
    keyword: "",
    category: "all",
    currentPage: 1,
    comics: comicsFixture,
    loading: false,
    totalPages: 1,
    totalItems: comicsFixture.length,
    showFilter: false,
    setShowFilter: vi.fn(),
    applyComicCoverFallback: vi.fn(),
    getVietnameseStatus: () => "Published",
    language: "vi",
  }),
}));

vi.mock("@/components/comics/FilterMenu", () => ({
  FilterMenu: () => null,
}));

vi.mock("@/components/comics/SortDropdown", () => ({
  SortDropdown: () => null,
}));

vi.mock("@/components/navigation/Pagination", () => ({
  Pagination: () => null,
}));

vi.mock("@/services/comics/comicCms.service", () => ({
  proxiedR2ImageUrl: () => null,
}));

describe("SearchPageContent tags (array + legacy string)", () => {
  it("renders gateway array-tags comic without crashing and shows chips", () => {
    render(<SearchPageContent />);
    expect(screen.getByText("Tu Tiên Truyền Kỳ")).toBeInTheDocument();
    expect(screen.getByText("Hệ thống")).toBeInTheDocument();
    expect(screen.getByText("Tu tiên")).toBeInTheDocument();
  });

  it("renders legacy string-tags comic chips identically", () => {
    render(<SearchPageContent />);
    expect(screen.getByText("Legacy Story")).toBeInTheDocument();
    expect(screen.getByText("Hot")).toBeInTheDocument();
    expect(screen.getByText("New")).toBeInTheDocument();
  });
});
