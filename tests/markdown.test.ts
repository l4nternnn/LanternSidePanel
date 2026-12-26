import { expect, test } from 'vitest';
import { stripMarkdownPreview } from '../src/shared/markdown';

test.each([
  ['## 标题 ##\r\n> **重点** 和 *强调*\n> > __粗体__、_斜体_、~~删除~~', '标题 重点 和 强调 粗体、斜体、删除'],
  ['- [x] first\n* second\n+ third\n1. fourth\n2) last', 'first second third fourth last'],
  ['[**Docs**](https://example.org/a_(b)) ![示例](example.png "Image") [03:20]', 'Docs 示例 [03:20]'],
  ['> - **Run `a*b*c`** and ~~*skip*~~ `[example](url)`', 'Run a*b*c and skip [example](url)'],
  ['`a * b` and `snake_case_id`\n```py\n# comment\nprint(x)\n```\n~~~js\nx++\n~~~', 'a * b and snake_case_id # comment print(x) x++'],
  ['\tTitle\n=====\n\n  a   b \n---\n* * *\n___\n\t c  ', 'Title a b c'],
  ['C# uses foo_bar_baz, 2 * 3 > 4', 'C# uses foo_bar_baz, 2 * 3 > 4'],
  ['  \n\t', ''],
])('cleans Markdown previews: %s', (markdown, plain) => {
  expect(stripMarkdownPreview(markdown)).toBe(plain);
});
