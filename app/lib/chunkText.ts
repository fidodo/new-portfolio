// app/lib/chunkText.ts
// Splits portfolio-data.txt into chunks for embedding. Extracted from
// scripts/ingest-data.ts so it's unit-testable without running the full
// ingestion pipeline (which has import-time side effects: loading env vars,
// connecting Prisma, etc).
//
// Why 800 characters? Small enough to fit within model context limits,
// large enough to keep meaningful context — about 200 tokens.
const DEFAULT_MAX_CHUNK_SIZE = 800;
const OVERLAP_SIZE = 100;

export function chunkText(
  text: string,
  maxChunkSize: number = DEFAULT_MAX_CHUNK_SIZE,
): string[] {
  const chunks: string[] = [];

  // Split by paragraphs first (preserves structure)
  const paragraphs = text.split("\n\n").filter((p) => p.trim().length > 0);

  let currentChunk = "";

  for (const paragraph of paragraphs) {
    // If adding this paragraph exceeds max size, save current chunk
    if (
      currentChunk.length + paragraph.length > maxChunkSize &&
      currentChunk.length > 0
    ) {
      chunks.push(currentChunk.trim());
      currentChunk = "";
    }

    // If paragraph itself is too long, split it
    if (paragraph.length > maxChunkSize) {
      // Split by sentences. match() only returns text up to the last
      // ./!/? it finds — anything after that (common here, since lines
      // like "Backend: Node.js, ..." have periods early on but not at the
      // end) would otherwise be silently dropped, so append the unmatched
      // tail back as a final "sentence" instead of losing it.
      let sentences: string[] = paragraph.match(/[^.!?]+[.!?]+/g) || [paragraph];
      const matchedLength = sentences.join("").length;
      if (matchedLength < paragraph.length) {
        sentences.push(paragraph.slice(matchedLength));
      }

      // A "sentence" can itself exceed maxChunkSize (e.g. a long
      // punctuation-free line) — hard-slice it into fixed-size pieces
      // rather than letting one chunk grow unbounded.
      sentences = sentences.flatMap((sentence) => {
        if (sentence.length <= maxChunkSize) return [sentence];
        const pieces: string[] = [];
        for (let i = 0; i < sentence.length; i += maxChunkSize) {
          pieces.push(sentence.slice(i, i + maxChunkSize));
        }
        return pieces;
      });

      for (const sentence of sentences) {
        if (
          currentChunk.length + sentence.length > maxChunkSize &&
          currentChunk.length > 0
        ) {
          chunks.push(currentChunk.trim());
          currentChunk = "";
        }
        currentChunk += sentence + " ";
      }
    } else {
      currentChunk += paragraph + "\n\n";
    }
  }

  // Add the last chunk if it exists
  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }

  // Add a small trailing-context overlap from the previous chunk so a fact
  // split across a chunk boundary still has surrounding context on both
  // sides. This can push a chunk slightly past maxChunkSize — an
  // acceptable tradeoff for retrieval quality.
  return chunks.map((chunk, i) => {
    if (i === 0) return chunk;
    const prevTail = chunks[i - 1].slice(-OVERLAP_SIZE);
    return `${prevTail} ${chunk}`;
  });
}
