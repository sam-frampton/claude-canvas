/**
 * Content Ingestion Layer
 *
 * Ingests content from multiple sources into a unified knowledge base
 * that the AI can reference when diagnosing problems.
 *
 * Sources:
 * - Product manuals (PDF text extraction)
 * - YouTube video transcripts
 * - Web articles / how-to guides
 * - User-submitted tips
 */

import { Database } from "bun:sqlite";
import { join } from "path";

const DB_PATH = join(import.meta.dir, "../../data/guides.sqlite");

export function initContentDB(db: Database) {
  db.run(`
    CREATE TABLE IF NOT EXISTS content_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('manual','video','article','user_tip')),
      title TEXT NOT NULL,
      url TEXT,
      file_path TEXT,
      raw_text TEXT NOT NULL,
      summary TEXT,
      category TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      product_names TEXT NOT NULL DEFAULT '[]',
      brand TEXT,
      model_number TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Chunks table for RAG — break long docs into searchable pieces
  db.run(`
    CREATE TABLE IF NOT EXISTS content_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL REFERENCES content_sources(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      text TEXT NOT NULL,
      heading TEXT,
      chunk_type TEXT DEFAULT 'text' CHECK(chunk_type IN ('text','steps','specs','safety','troubleshooting'))
    )
  `);

  db.run(
    `CREATE INDEX IF NOT EXISTS idx_content_type ON content_sources(type)`
  );
  db.run(
    `CREATE INDEX IF NOT EXISTS idx_content_category ON content_sources(category)`
  );
  db.run(
    `CREATE INDEX IF NOT EXISTS idx_content_brand ON content_sources(brand)`
  );
  db.run(
    `CREATE INDEX IF NOT EXISTS idx_chunks_source ON content_chunks(source_id)`
  );
}

// ── Chunking ──

function chunkText(text: string, maxChunkSize = 500): string[] {
  // Split on double newlines (paragraph breaks) first
  const paragraphs = text.split(/\n\s*\n/);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if ((current + "\n\n" + para).length > maxChunkSize && current) {
      chunks.push(current.trim());
      current = para;
    } else {
      current = current ? current + "\n\n" + para : para;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks;
}

function classifyChunk(
  text: string
): "text" | "steps" | "specs" | "safety" | "troubleshooting" {
  const lower = text.toLowerCase();
  if (
    /warning|caution|danger|do not|never|safety/i.test(lower) &&
    lower.length < 1000
  )
    return "safety";
  if (/step\s*\d|^\d+\.\s|instructions|how to|procedure/im.test(lower))
    return "steps";
  if (
    /specification|dimensions|weight|voltage|watt|model|rated/i.test(lower)
  )
    return "specs";
  if (/troubleshoot|problem|solution|if.*not working|fault|error/i.test(lower))
    return "troubleshooting";
  return "text";
}

// ── Ingest Functions ──

export interface IngestManualInput {
  title: string;
  brand?: string;
  modelNumber?: string;
  category?: string;
  tags?: string[];
  productNames?: string[];
  filePath?: string;
  text: string;
}

export function ingestManual(db: Database, input: IngestManualInput): number {
  const result = db
    .query(
      `
    INSERT INTO content_sources (type, title, file_path, raw_text, category, tags, product_names, brand, model_number)
    VALUES ('manual', ?, ?, ?, ?, ?, ?, ?, ?)
  `
    )
    .run(
      input.title,
      input.filePath ?? null,
      input.text,
      input.category ?? null,
      JSON.stringify(input.tags ?? []),
      JSON.stringify(input.productNames ?? []),
      input.brand ?? null,
      input.modelNumber ?? null
    );

  const sourceId = Number(result.lastInsertRowid);

  // Chunk the manual text
  const chunks = chunkText(input.text);
  const insertChunk = db.prepare(`
    INSERT INTO content_chunks (source_id, chunk_index, text, chunk_type)
    VALUES (?, ?, ?, ?)
  `);

  chunks.forEach((chunk, i) => {
    insertChunk.run(sourceId, i, chunk, classifyChunk(chunk));
  });

  return sourceId;
}

export interface IngestVideoInput {
  title: string;
  url: string;
  transcript: string;
  category?: string;
  tags?: string[];
  productNames?: string[];
}

export function ingestVideo(db: Database, input: IngestVideoInput): number {
  const result = db
    .query(
      `
    INSERT INTO content_sources (type, title, url, raw_text, category, tags, product_names)
    VALUES ('video', ?, ?, ?, ?, ?, ?)
  `
    )
    .run(
      input.title,
      input.url,
      input.transcript,
      input.category ?? null,
      JSON.stringify(input.tags ?? []),
      JSON.stringify(input.productNames ?? [])
    );

  const sourceId = Number(result.lastInsertRowid);
  const chunks = chunkText(input.transcript, 400);

  const insertChunk = db.prepare(`
    INSERT INTO content_chunks (source_id, chunk_index, text, chunk_type)
    VALUES (?, ?, ?, ?)
  `);

  chunks.forEach((chunk, i) => {
    insertChunk.run(sourceId, i, chunk, classifyChunk(chunk));
  });

  return sourceId;
}

export interface IngestArticleInput {
  title: string;
  url: string;
  text: string;
  category?: string;
  tags?: string[];
}

export function ingestArticle(db: Database, input: IngestArticleInput): number {
  const result = db
    .query(
      `
    INSERT INTO content_sources (type, title, url, raw_text, category, tags)
    VALUES ('article', ?, ?, ?, ?, ?)
  `
    )
    .run(
      input.title,
      input.url,
      input.text,
      input.category ?? null,
      JSON.stringify(input.tags ?? [])
    );

  const sourceId = Number(result.lastInsertRowid);
  const chunks = chunkText(input.text);

  const insertChunk = db.prepare(`
    INSERT INTO content_chunks (source_id, chunk_index, text, chunk_type)
    VALUES (?, ?, ?, ?)
  `);

  chunks.forEach((chunk, i) => {
    insertChunk.run(sourceId, i, chunk, classifyChunk(chunk));
  });

  return sourceId;
}

// ── Search ──

export function searchContent(
  db: Database,
  query: string,
  options?: { type?: string; category?: string; chunkType?: string; limit?: number }
): Array<{
  source: { id: number; type: string; title: string; url: string | null; brand: string | null };
  chunks: Array<{ text: string; chunk_type: string }>;
}> {
  const limit = options?.limit ?? 5;
  let sql = `
    SELECT DISTINCT cs.id, cs.type, cs.title, cs.url, cs.brand
    FROM content_sources cs
    JOIN content_chunks cc ON cs.id = cc.source_id
    WHERE cc.text LIKE ?
  `;
  const params: any[] = [`%${query}%`];

  if (options?.type) {
    sql += ` AND cs.type = ?`;
    params.push(options.type);
  }
  if (options?.category) {
    sql += ` AND cs.category = ?`;
    params.push(options.category);
  }
  if (options?.chunkType) {
    sql += ` AND cc.chunk_type = ?`;
    params.push(options.chunkType);
  }

  sql += ` LIMIT ?`;
  params.push(limit);

  const sources = db.query(sql).all(...params) as any[];

  return sources.map((source) => {
    const chunks = db
      .query(
        `SELECT text, chunk_type FROM content_chunks
         WHERE source_id = ? AND text LIKE ?
         ORDER BY chunk_index LIMIT 3`
      )
      .all(source.id, `%${query}%`) as any[];

    return { source, chunks };
  });
}

// ── YouTube Transcript Fetcher ──

/**
 * Fetches a YouTube video transcript using the public timedtext API.
 * Falls back to yt-dlp if available.
 */
export async function fetchYouTubeTranscript(
  videoUrl: string
): Promise<string | null> {
  // Extract video ID
  const match = videoUrl.match(
    /(?:v=|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/
  );
  if (!match) return null;
  const videoId = match[1];

  // Try yt-dlp for subtitles (most reliable)
  try {
    const proc = Bun.spawn(
      [
        "yt-dlp",
        "--skip-download",
        "--write-auto-sub",
        "--sub-lang",
        "en",
        "--sub-format",
        "vtt",
        "--output",
        `/tmp/yt-${videoId}`,
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      { stdout: "pipe", stderr: "pipe" }
    );
    await proc.exited;

    const vttPath = `/tmp/yt-${videoId}.en.vtt`;
    const file = Bun.file(vttPath);
    if (await file.exists()) {
      const vtt = await file.text();
      // Strip VTT headers and timestamps, keep just the text
      return vtt
        .split("\n")
        .filter(
          (line) =>
            line.trim() &&
            !line.startsWith("WEBVTT") &&
            !line.startsWith("Kind:") &&
            !line.startsWith("Language:") &&
            !line.match(/^\d{2}:\d{2}/) &&
            !line.match(/^[\d]+$/)
        )
        .join(" ")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
    }
  } catch {
    // yt-dlp not available, continue
  }

  return null;
}

// ── PDF Text Extraction ──

/**
 * Extracts text from a PDF file.
 * Uses pdftotext (poppler-utils) if available.
 */
export async function extractPDFText(
  filePath: string
): Promise<string | null> {
  try {
    const proc = Bun.spawn(["pdftotext", "-layout", filePath, "-"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const text = await new Response(proc.stdout).text();
    await proc.exited;
    return text.trim() || null;
  } catch {
    return null;
  }
}
