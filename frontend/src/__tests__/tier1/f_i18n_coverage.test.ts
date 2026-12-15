import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { TRANSLATIONS } from "@/lib/i18n/translations";
import { ADMIN_MENU_ITEMS } from "@/lib/admin/admin-navigation";

const STATIC_T_RE = /\bt\(\s*"([A-Za-z0-9_]+)"\s*[,)]/g;
const STATIC_T_RE_SQ = /\bt\(\s*'([A-Za-z0-9_]+)'\s*[,)]/g;

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules") out.push(...collectSourceFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

function collectUsedKeys(srcDir: string): Set<string> {
  const used = new Set<string>();
  const dictPath = path.join(srcDir, "lib/i18n/translations.ts");
  const selfPath = __filename;
  for (const file of collectSourceFiles(srcDir)) {
    if (file === dictPath || file === selfPath) continue;
    const text = fs.readFileSync(file, "utf-8");
    for (const re of [STATIC_T_RE, STATIC_T_RE_SQ]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) used.add(m[1]);
    }
  }
  return used;
}

describe("i18n coverage", () => {
  const viKeys = new Set(Object.keys(TRANSLATIONS.VI));
  const enKeys = new Set(Object.keys(TRANSLATIONS.EN));

  it("VI and EN dictionaries have identical key sets", () => {
    expect([...viKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !viKeys.has(k))).toEqual([]);
  });

  it("every statically-used t() key exists in both dictionaries", () => {
    const srcDir = path.join(process.cwd(), "src");
    const used = collectUsedKeys(srcDir);
    const missingInVi = [...used].filter((k) => !viKeys.has(k)).sort();
    const missingInEn = [...used].filter((k) => !enKeys.has(k)).sort();
    expect(missingInVi).toEqual([]);
    expect(missingInEn).toEqual([]);
  });

  it("every dynamic nav_<id> key exists in both dictionaries", () => {
    for (const item of ADMIN_MENU_ITEMS) {
      const key = `nav_${item.id}`;
      expect(viKeys.has(key), `VI missing ${key}`).toBe(true);
      expect(enKeys.has(key), `EN missing ${key}`).toBe(true);
    }
  });
});
