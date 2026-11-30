import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MarkdownView } from "../../components/shared";

describe("Markdown 원문 표시", () => {
  const html = renderToStaticMarkup(
    <MarkdownView
      source={"## 전망\n**굵게** 26,962~31,915원\n\n| 날짜 | 가격 |\n|---|---|\n| 11/16 | 29,778 |\n\n<script>alert(1)</script>\n\n[원문](javascript:alert(1)) [기관](https://aglook.krei.re.kr)"}
    />,
  );
  it("GFM 표는 가로 스크롤 영역으로 감싼다", () => {
    expect(html).toContain("<table");
    expect(html).toContain('role="region"');
  });
  it("범위 표기의 ~ 를 취소선으로 바꾸지 않는다", () => {
    expect(html).toContain("26,962~31,915원");
    expect(html).not.toContain("<del>");
  });
  it("raw HTML은 실행하지 않고, http/https 링크만 새 탭으로 연다", () => {
    expect(html).not.toContain("<script");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://aglook.krei.re.kr/"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
