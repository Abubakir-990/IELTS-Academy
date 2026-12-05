import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "@/components/ui/markdown";

const html = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe("Markdown", () => {
  it("renders common structures", () => {
    const out = html("## Title\n\nSome **bold** and *italic* and `code`.\n\n- one\n- two\n\n1. first\n2. second");
    expect(out).toContain('role="heading"');
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>italic</em>");
    expect(out).toContain("<code");
    expect(out).toContain("<ul");
    expect(out).toContain("<ol");
  });

  it("renders tables", () => {
    const out = html("| Word | Meaning |\n|---|---|\n| cogent | convincing |");
    expect(out).toContain("<table");
    expect(out).toContain("<td");
  });

  it("never emits raw HTML from the text", () => {
    const out = html('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
  });
});
