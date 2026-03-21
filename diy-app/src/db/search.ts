/**
 * Generic Search Layer
 *
 * Searches across all content: guides, manuals, videos, articles.
 * Supports keyword search, fuzzy matching, and filtering by type/category/chunk type.
 *
 * Future: plug in vector embeddings for semantic search.
 */

import { Database } from "bun:sqlite";

export interface SearchResult {
  id: number;
  source_type: "guide" | "manual" | "video" | "article" | "user_tip";
  title: string;
  url: string | null;
  brand: string | null;
  category: string | null;
  relevance: number;
  matched_chunks: MatchedChunk[];
  // Guide-specific
  difficulty?: string;
  time_estimate?: string;
  tools_required?: string[];
  safety_warnings?: string[];
  steps?: { order: number; instruction: string; tip?: string; warning?: string }[];
}

export interface MatchedChunk {
  text: string;
  chunk_type: string;
  highlight_start: number;
  highlight_end: number;
}

export interface SearchOptions {
  types?: string[];            // filter by source type
  categories?: string[];       // filter by category
  chunkTypes?: string[];       // filter by chunk type (steps, safety, troubleshooting, specs)
  brands?: string[];           // filter by brand
  limit?: number;
  includeSteps?: boolean;      // include full guide steps in results
}

/**
 * Unified search across guides + ingested content.
 * Ranks results by number of keyword hits and chunk type relevance.
 */
export function search(db: Database, query: string, options: SearchOptions = {}): SearchResult[] {
  const limit = options.limit ?? 10;
  const terms = tokenize(query);

  if (terms.length === 0) return [];

  const results: SearchResult[] = [];

  // 1. Search guides
  if (!options.types || options.types.includes("guide")) {
    const guideResults = searchGuides(db, terms, options);
    results.push(...guideResults);
  }

  // 2. Search ingested content
  const contentTypes = (options.types ?? ["manual", "video", "article", "user_tip"])
    .filter(t => t !== "guide");

  if (contentTypes.length > 0) {
    const contentResults = searchContent(db, terms, contentTypes, options);
    results.push(...contentResults);
  }

  // Sort by relevance (higher = better)
  results.sort((a, b) => b.relevance - a.relevance);

  return results.slice(0, limit);
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .split(/\s+/)
    .filter(t => t.length > 1);
}

function searchGuides(db: Database, terms: string[], options: SearchOptions): SearchResult[] {
  // Build WHERE clause for guides
  const conditions: string[] = [];
  const params: any[] = [];

  // Keyword matching across title, tags, subcategory
  const termConditions = terms.map(term => {
    params.push(`%${term}%`, `%${term}%`, `%${term}%`);
    return `(LOWER(title) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(subcategory) LIKE ?)`;
  });
  conditions.push(`(${termConditions.join(" OR ")})`);

  if (options.categories?.length) {
    const placeholders = options.categories.map(() => "?").join(",");
    conditions.push(`category IN (${placeholders})`);
    params.push(...options.categories);
  }

  const sql = `SELECT * FROM guides WHERE ${conditions.join(" AND ")}`;

  let rows: any[];
  try {
    rows = db.query(sql).all(...params) as any[];
  } catch {
    rows = [];
  }

  return rows.map(row => {
    const title = (row.title ?? "").toLowerCase();
    const tags = (row.tags ?? "").toLowerCase();
    const sub = (row.subcategory ?? "").toLowerCase();

    // Calculate relevance — title matches worth more
    let relevance = 0;
    for (const term of terms) {
      if (title.includes(term)) relevance += 3;
      if (tags.includes(term)) relevance += 2;
      if (sub.includes(term)) relevance += 1;
    }

    const result: SearchResult = {
      id: row.id,
      source_type: "guide",
      title: row.title,
      url: null,
      brand: null,
      category: row.category,
      relevance,
      matched_chunks: [],
      difficulty: row.difficulty,
      time_estimate: row.time_estimate,
      tools_required: JSON.parse(row.tools_required ?? "[]"),
      safety_warnings: JSON.parse(row.safety_warnings ?? "[]"),
    };

    if (options.includeSteps) {
      const steps = db
        .query("SELECT * FROM guide_steps WHERE guide_id = ? ORDER BY step_order")
        .all(row.id) as any[];
      result.steps = steps.map(s => ({
        order: s.step_order,
        instruction: s.instruction,
        tip: s.tip ?? undefined,
        warning: s.warning ?? undefined,
      }));
    }

    return result;
  });
}

function searchContent(
  db: Database,
  terms: string[],
  types: string[],
  options: SearchOptions
): SearchResult[] {
  const typePlaceholders = types.map(() => "?").join(",");
  const params: any[] = [...types];

  // Build chunk search
  const termLikes = terms.map(term => {
    params.push(`%${term}%`);
    return `LOWER(cc.text) LIKE ?`;
  });

  let sql = `
    SELECT DISTINCT cs.id, cs.type, cs.title, cs.url, cs.brand, cs.category
    FROM content_sources cs
    JOIN content_chunks cc ON cs.id = cc.source_id
    WHERE cs.type IN (${typePlaceholders})
    AND (${termLikes.join(" OR ")})
  `;

  if (options.categories?.length) {
    const catPlaceholders = options.categories.map(() => "?").join(",");
    sql += ` AND cs.category IN (${catPlaceholders})`;
    params.push(...options.categories);
  }

  if (options.brands?.length) {
    const brandPlaceholders = options.brands.map(() => "?").join(",");
    sql += ` AND cs.brand IN (${brandPlaceholders})`;
    params.push(...options.brands);
  }

  if (options.chunkTypes?.length) {
    const chunkPlaceholders = options.chunkTypes.map(() => "?").join(",");
    sql += ` AND cc.chunk_type IN (${chunkPlaceholders})`;
    params.push(...options.chunkTypes);
  }

  sql += ` LIMIT 20`;

  let sources: any[];
  try {
    sources = db.query(sql).all(...params) as any[];
  } catch {
    sources = [];
  }

  return sources.map(source => {
    // Get matching chunks
    const chunkParams: any[] = [source.id];
    const chunkTermLikes = terms.map(term => {
      chunkParams.push(`%${term}%`);
      return `LOWER(text) LIKE ?`;
    });

    const chunks = db
      .query(
        `SELECT text, chunk_type FROM content_chunks
         WHERE source_id = ? AND (${chunkTermLikes.join(" OR ")})
         ORDER BY chunk_index LIMIT 3`
      )
      .all(...chunkParams) as any[];

    // Calculate relevance
    let relevance = 0;
    const titleLower = (source.title ?? "").toLowerCase();
    for (const term of terms) {
      if (titleLower.includes(term)) relevance += 3;
    }
    for (const chunk of chunks) {
      const lower = chunk.text.toLowerCase();
      for (const term of terms) {
        if (lower.includes(term)) relevance += 1;
      }
      // Boost troubleshooting and steps chunks
      if (chunk.chunk_type === "troubleshooting") relevance += 2;
      if (chunk.chunk_type === "steps") relevance += 1;
    }

    return {
      id: source.id,
      source_type: source.type,
      title: source.title,
      url: source.url,
      brand: source.brand,
      category: source.category,
      relevance,
      matched_chunks: chunks.map((c: any) => ({
        text: c.text,
        chunk_type: c.chunk_type,
        highlight_start: 0,
        highlight_end: 0,
      })),
    };
  });
}

/**
 * Get all available filter options (for building UI filters)
 */
export function getFilterOptions(db: Database): {
  categories: string[];
  types: string[];
  brands: string[];
  chunkTypes: string[];
} {
  const categories = [
    ...new Set([
      ...(db.query("SELECT DISTINCT category FROM guides WHERE category IS NOT NULL").all() as any[]).map(r => r.category),
      ...(db.query("SELECT DISTINCT category FROM content_sources WHERE category IS NOT NULL").all() as any[]).map(r => r.category),
    ]),
  ].sort();

  const types = ["guide", "manual", "video", "article", "user_tip"];

  const brands = (
    db.query("SELECT DISTINCT brand FROM content_sources WHERE brand IS NOT NULL ORDER BY brand").all() as any[]
  ).map(r => r.brand);

  const chunkTypes = ["text", "steps", "specs", "safety", "troubleshooting"];

  return { categories, types, brands, chunkTypes };
}
