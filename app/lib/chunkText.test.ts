import { chunkText } from "./chunkText";

describe("chunkText", () => {
  it("keeps short text as a single chunk", () => {
    const chunks = chunkText("A short paragraph.", 800);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe("A short paragraph.");
  });

  it("does not drop trailing text after the last sentence-ending punctuation (regression test)", () => {
    // Mirrors the real bug: a long paragraph whose periods only appear
    // early on (e.g. "Node.js", "Next.js"), with everything after the
    // last period having no terminator at all. Count 'x' occurrences
    // rather than asserting an unbroken substring, since the hard-cap
    // slicer can legitimately split a long run across chunk boundaries.
    const xCount = 50;
    const paragraph = `Backend: Node.js, Express.js, plus a long list: ${"x".repeat(xCount)}`;
    const chunks = chunkText(paragraph, 50);
    // >= rather than ===: chunk overlap deliberately duplicates a little
    // text at chunk boundaries, so some 'x's may be counted twice — the
    // bug this guards against is *losing* them, not duplicating them.
    const reconstructedXCount = (chunks.join("").match(/x/g) || []).length;
    expect(reconstructedXCount).toBeGreaterThanOrEqual(xCount);
  });

  it("hard-caps a single punctuation-free sentence that exceeds maxChunkSize", () => {
    const longLine = "nospacesorpunctuation".repeat(10); // 210 chars, no . ! ?
    const chunks = chunkText(longLine, 50);
    expect(chunks.length).toBeGreaterThan(1);
    // Chunk 0 has no overlap prepended, so it directly reflects the cap.
    expect(chunks[0].length).toBeLessThanOrEqual(50);
    // No data lost across the hard-sliced pieces (overlap can only add
    // characters via intentional duplication, never remove them).
    expect(chunks.join("").length).toBeGreaterThanOrEqual(longLine.length);
  });

  it("adds overlap between adjacent chunks", () => {
    // Two paragraphs, each its own chunk under this maxChunkSize — the
    // first chunk carries no overlap (nothing precedes it), so it stays
    // exactly as-is, which makes the second chunk's expected prefix
    // predictable.
    const paragraph1 = "First paragraph content here, nothing else.";
    const paragraph2 = "Second paragraph content here, nothing else.";
    const chunks = chunkText(`${paragraph1}\n\n${paragraph2}`, 50);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toBe(paragraph1);
    expect(chunks[1].startsWith(paragraph1.slice(-100))).toBe(true);
    expect(chunks[1]).toContain(paragraph2);
  });

  it("refuses nothing for empty input but returns no chunks", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\n   ")).toEqual([]);
  });
});
