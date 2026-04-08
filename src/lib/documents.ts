// Document store with chunking and RAG support

import { chunkDocument, type Chunk } from "./chunker";
import { indexChunks, retrieve, getChunkCount } from "./retrieval";

export interface Document {
  id: string;
  name: string;
  content: string;
  chunkCount: number;
  uploadedAt: Date;
}

const documents = new Map<string, Document>();

export function addDocument(id: string, name: string, content: string): Document {
  // Chunk and index for RAG retrieval
  const chunks = chunkDocument(id, content);
  indexChunks(id, chunks);

  const doc: Document = {
    id,
    name,
    content,
    chunkCount: chunks.length,
    uploadedAt: new Date(),
  };
  documents.set(id, doc);
  return doc;
}

export function getDocument(id: string): Document | undefined {
  return documents.get(id);
}

export function getAllDocuments(): Document[] {
  return Array.from(documents.values());
}

export function getLatestDocumentId(): string | undefined {
  const docs = getAllDocuments();
  if (docs.length === 0) return undefined;
  return docs[docs.length - 1].id;
}

/**
 * RAG retrieval: get the most relevant chunks for a query.
 * Falls back to returning full content for small documents.
 */
export function retrieveContext(
  documentId: string,
  query: string,
  topK: number = 6
): string {
  const doc = documents.get(documentId);
  if (!doc) return "";

  const chunkCount = getChunkCount(documentId);

  // For small documents (< 8 chunks), just return the full text
  // This avoids RAG overhead when the full doc fits easily in context
  if (chunkCount <= 8) {
    return doc.content;
  }

  // RAG retrieval for larger documents
  const relevantChunks = retrieve(query, documentId, topK);

  if (relevantChunks.length === 0) {
    // Fallback: return first portion of document
    return doc.content.slice(0, 4000);
  }

  // Sort retrieved chunks by original position to maintain document flow
  relevantChunks.sort((a, b) => a.index - b.index);

  return relevantChunks
    .map((c, i) => `[Section ${i + 1}]\n${c.text}`)
    .join("\n\n---\n\n");
}
