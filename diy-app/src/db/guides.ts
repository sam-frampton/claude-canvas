import { Database } from "bun:sqlite";
import { join } from "path";

const DB_PATH = join(import.meta.dir, "../../data/guides.sqlite");

export interface Guide {
  id: number;
  slug: string;
  title: string;
  category: string;
  subcategory: string;
  difficulty: "easy" | "medium" | "hard" | "call-a-pro";
  time_estimate: string;
  tools_required: string[];
  parts_required: string[];
  safety_warnings: string[];
  steps: GuideStep[];
  tags: string[];
  uk_specific: boolean;
}

export interface GuideStep {
  order: number;
  instruction: string;
  tip?: string;
  warning?: string;
}

export function initDB(): Database {
  const db = new Database(DB_PATH, { create: true });

  db.run("PRAGMA journal_mode = WAL");
  db.run("PRAGMA foreign_keys = ON");

  db.run(`
    CREATE TABLE IF NOT EXISTS guides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('easy','medium','hard','call-a-pro')),
      time_estimate TEXT NOT NULL,
      tools_required TEXT NOT NULL DEFAULT '[]',
      parts_required TEXT NOT NULL DEFAULT '[]',
      safety_warnings TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '[]',
      uk_specific INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS guide_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guide_id INTEGER NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
      step_order INTEGER NOT NULL,
      instruction TEXT NOT NULL,
      tip TEXT,
      warning TEXT
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_guides_category ON guides(category)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_guides_tags ON guides(tags)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_guide_steps_guide ON guide_steps(guide_id, step_order)
  `);

  return db;
}

export function getGuideBySlug(db: Database, slug: string): Guide | null {
  const row = db.query("SELECT * FROM guides WHERE slug = ?").get(slug) as any;
  if (!row) return null;

  const steps = db
    .query("SELECT * FROM guide_steps WHERE guide_id = ? ORDER BY step_order")
    .all(row.id) as any[];

  return {
    ...row,
    tools_required: JSON.parse(row.tools_required),
    parts_required: JSON.parse(row.parts_required),
    safety_warnings: JSON.parse(row.safety_warnings),
    tags: JSON.parse(row.tags),
    uk_specific: Boolean(row.uk_specific),
    steps: steps.map((s) => ({
      order: s.step_order,
      instruction: s.instruction,
      tip: s.tip,
      warning: s.warning,
    })),
  };
}

export function searchGuides(
  db: Database,
  query: string,
  category?: string
): Guide[] {
  let sql = `SELECT * FROM guides WHERE (
    title LIKE ? OR tags LIKE ? OR subcategory LIKE ?
  )`;
  const params: string[] = [`%${query}%`, `%${query}%`, `%${query}%`];

  if (category) {
    sql += ` AND category = ?`;
    params.push(category);
  }

  sql += ` ORDER BY title LIMIT 10`;

  const rows = db.query(sql).all(...params) as any[];

  return rows.map((row) => {
    const steps = db
      .query("SELECT * FROM guide_steps WHERE guide_id = ? ORDER BY step_order")
      .all(row.id) as any[];

    return {
      ...row,
      tools_required: JSON.parse(row.tools_required),
      parts_required: JSON.parse(row.parts_required),
      safety_warnings: JSON.parse(row.safety_warnings),
      tags: JSON.parse(row.tags),
      uk_specific: Boolean(row.uk_specific),
      steps: steps.map((s) => ({
        order: s.step_order,
        instruction: s.instruction,
        tip: s.tip,
        warning: s.warning,
      })),
    };
  });
}

export function getGuidesByCategory(db: Database, category: string): Guide[] {
  const rows = db
    .query("SELECT * FROM guides WHERE category = ? ORDER BY title")
    .all(category) as any[];

  return rows.map((row) => ({
    ...row,
    tools_required: JSON.parse(row.tools_required),
    parts_required: JSON.parse(row.parts_required),
    safety_warnings: JSON.parse(row.safety_warnings),
    tags: JSON.parse(row.tags),
    uk_specific: Boolean(row.uk_specific),
    steps: [],
  }));
}

export function getAllCategories(db: Database): string[] {
  const rows = db
    .query("SELECT DISTINCT category FROM guides ORDER BY category")
    .all() as any[];
  return rows.map((r) => r.category);
}
