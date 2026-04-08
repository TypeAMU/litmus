/**
 * Document chunking for RAG retrieval.
 * Splits text into overlapping chunks that preserve paragraph boundaries.
 */

export interface Chunk {
  id: string;
  documentId: string;
  text: string;
  index: number;
}

const CHUNK_SIZE = 800; // ~800 chars ≈ ~200 tokens
const CHUNK_OVERLAP = 150;

export function chunkDocument(documentId: string, text: string): Chunk[] {
  // First, split into paragraphs to preserve natural boundaries
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const chunks: Chunk[] = [];
  let currentChunk = "";
  let chunkIndex = 0;

  for (const para of paragraphs) {
    // If adding this paragraph exceeds chunk size, save current and start new
    if (currentChunk.length + para.length > CHUNK_SIZE && currentChunk.length > 0) {
      chunks.push({
        id: `${documentId}-chunk-${chunkIndex}`,
        documentId,
        text: currentChunk.trim(),
        index: chunkIndex,
      });
      chunkIndex++;

      // Keep overlap from end of previous chunk
      const words = currentChunk.split(/\s+/);
      const overlapWords = words.slice(-Math.floor(CHUNK_OVERLAP / 5));
      currentChunk = overlapWords.join(" ") + "\n\n" + para;
    } else {
      currentChunk += (currentChunk ? "\n\n" : "") + para;
    }
  }

  // Don't forget the last chunk
  if (currentChunk.trim().length > 0) {
    chunks.push({
      id: `${documentId}-chunk-${chunkIndex}`,
      documentId,
      text: currentChunk.trim(),
      index: chunkIndex,
    });
  }

  return chunks;
}
