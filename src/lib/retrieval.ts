/**
 * TF-IDF based retrieval for RAG.
 * Indexes document chunks and retrieves the most relevant ones for a query.
 */

import { type Chunk } from "./chunker";

interface IndexedChunk extends Chunk {
  termFreqs: Map<string, number>;
  totalTerms: number;
}

// Global index
const chunkIndex = new Map<string, IndexedChunk[]>(); // documentId -> chunks
const idfCache = new Map<string, Map<string, number>>(); // documentId -> term -> IDF

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function computeTermFreqs(tokens: string[]): Map<string, number> {
  const freqs = new Map<string, number>();
  for (const token of tokens) {
    freqs.set(token, (freqs.get(token) || 0) + 1);
  }
  return freqs;
}

function computeIDF(documentId: string): Map<string, number> {
  const chunks = chunkIndex.get(documentId);
  if (!chunks) return new Map();

  const totalDocs = chunks.length;
  const docFreqs = new Map<string, number>();

  for (const chunk of chunks) {
    const seen = new Set<string>();
    for (const [term] of chunk.termFreqs) {
      if (!seen.has(term)) {
        docFreqs.set(term, (docFreqs.get(term) || 0) + 1);
        seen.add(term);
      }
    }
  }

  const idf = new Map<string, number>();
  for (const [term, df] of docFreqs) {
    idf.set(term, Math.log((totalDocs + 1) / (df + 1)) + 1);
  }
  return idf;
}

export function indexChunks(documentId: string, chunks: Chunk[]): void {
  const indexed: IndexedChunk[] = chunks.map((chunk) => {
    const tokens = tokenize(chunk.text);
    return {
      ...chunk,
      termFreqs: computeTermFreqs(tokens),
      totalTerms: tokens.length,
    };
  });

  chunkIndex.set(documentId, indexed);
  idfCache.set(documentId, computeIDF(documentId));
}

export function retrieve(
  query: string,
  documentId: string,
  topK: number = 5
): Chunk[] {
  const chunks = chunkIndex.get(documentId);
  const idf = idfCache.get(documentId);
  if (!chunks || !idf) return [];

  const queryTokens = tokenize(query);
  const queryTerms = computeTermFreqs(queryTokens);

  // Score each chunk using TF-IDF cosine similarity
  const scored = chunks.map((chunk) => {
    let score = 0;
    for (const [term, queryTf] of queryTerms) {
      const chunkTf = chunk.termFreqs.get(term) || 0;
      const termIdf = idf.get(term) || 0;
      // TF-IDF score: (chunk TF / chunk length) * IDF * query TF
      score += (chunkTf / (chunk.totalTerms || 1)) * termIdf * queryTf;
    }
    return { chunk, score };
  });

  // Sort by score descending, return top K
  scored.sort((a, b) => b.score - a.score);
  return scored
    .slice(0, topK)
    .filter((s) => s.score > 0)
    .map((s) => s.chunk);
}

export function getAllChunks(documentId: string): Chunk[] {
  return chunkIndex.get(documentId) || [];
}

export function getChunkCount(documentId: string): number {
  return chunkIndex.get(documentId)?.length || 0;
}
