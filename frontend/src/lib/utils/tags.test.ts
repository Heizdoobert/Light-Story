import { describe, expect, it } from "vitest";
import { normalizeTags } from "@/lib/utils/tags";

describe("normalizeTags", () => {
  it("passes through gateway array shape (stories_with_tags text[])", () => {
    expect(normalizeTags(["Hệ thống", "Tu tiên"])).toEqual(["Hệ thống", "Tu tiên"]);
    expect(normalizeTags(["Trọng sinh"])).toEqual(["Trọng sinh"]);
  });

  it("trims array entries and drops empties", () => {
    expect(normalizeTags([" Hot ", "", "  ", "New"])).toEqual(["Hot", "New"]);
  });

  it("splits legacy comma-joined string shape", () => {
    expect(normalizeTags("Hệ thống,Tu tiên")).toEqual(["Hệ thống", "Tu tiên"]);
    expect(normalizeTags("Hot, New")).toEqual(["Hot", "New"]);
  });

  it("handles null/undefined/empty inputs", () => {
    expect(normalizeTags(null)).toEqual([]);
    expect(normalizeTags(undefined)).toEqual([]);
    expect(normalizeTags("")).toEqual([]);
    expect(normalizeTags([])).toEqual([]);
    expect(normalizeTags(" , ,")).toEqual([]);
  });

  it("filters non-string array entries defensively", () => {
    expect(normalizeTags(["Hot", 42 as unknown as string, "New"])).toEqual(["Hot", "New"]);
  });
});
