import { htmlToText } from "./fetchJobPosting";

describe("htmlToText", () => {
  it("strips script and style tags entirely, including their content", () => {
    const html = `
      <html>
        <head><style>body { color: red; }</style></head>
        <body>
          <script>alert('hi')</script>
          <p>Real job posting content.</p>
        </body>
      </html>
    `;
    const text = htmlToText(html);
    expect(text).toContain("Real job posting content.");
    expect(text).not.toContain("alert");
    expect(text).not.toContain("color: red");
  });

  it("converts block-level tags into newlines instead of mashing text together", () => {
    const html = "<div>First</div><div>Second</div>";
    const text = htmlToText(html);
    expect(text).toContain("First");
    expect(text).toContain("Second");
    expect(text.split("\n").map((l) => l.trim()).filter(Boolean)).toEqual([
      "First",
      "Second",
    ]);
  });

  it("decodes common HTML entities", () => {
    const html = "<p>Tom &amp; Jerry say &quot;hi&quot; &#39;it&#39;s fun&#39;</p>";
    const text = htmlToText(html);
    expect(text).toContain("Tom & Jerry");
    expect(text).toContain('"hi"');
    expect(text).toContain("'it's fun'");
  });

  it("collapses repeated blank lines", () => {
    const html = "<p>A</p><br><br><br><br><p>B</p>";
    const text = htmlToText(html);
    expect(text).not.toMatch(/\n{3,}/);
  });
});
