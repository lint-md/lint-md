import { spaceAroundInlineCode as exportedSpaceAroundInlineCode, lintMarkdown } from '../../../src';
import { RULE_SEVERITY } from '../../../src/types';
import spaceAroundInlineCode from '../../../src/rules/space-around-inline-code';
import spaceAroundLink from '../../../src/rules/space-around-link';
import { createFixer } from '../../utils/test-utils';
import { fixMdx } from '../../../src/mdx';

const fixer = createFixer([{
  rule: spaceAroundInlineCode
}]);

const combinedFixer = createFixer([
  { rule: spaceAroundLink },
  { rule: spaceAroundInlineCode }
]);

describe('space-around-inline-code', () => {
  test('在行内代码与正文之间添加空格', () => {
    const markdown = '使用`foo`函数';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe('使用 `foo` 函数');
    expect(lintResult.reports).toHaveLength(2);
  });

  test('格式包装外添加空格', () => {
    const markdown = '调用**`foo`**方法';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe('调用 **`foo`** 方法');
    expect(lintResult.reports).toHaveLength(2);
  });

  test.each([
    [
      '链接内仅含行内代码',
      '查看[`foo`](https://example.com)文档',
      '查看[`foo`](https://example.com)文档',
      0
    ],
    [
      '链接文本内部的行内代码',
      '查看[前缀`foo`后缀](https://example.com)文档',
      '查看[前缀 `foo` 后缀](https://example.com)文档',
      2
    ],
    [
      '行内代码在普通链接左侧',
      '查看`foo`[链接](https://example.com)文档',
      '查看 `foo`[链接](https://example.com)文档',
      1
    ],
    [
      '行内代码在普通链接右侧',
      '查看[链接](https://example.com)`foo`文档',
      '查看[链接](https://example.com)`foo` 文档',
      1
    ],
    [
      '加粗行内代码在链接左侧',
      '查看**`foo`**[链接](https://example.com)文档',
      '查看 **`foo`**[链接](https://example.com)文档',
      1
    ],
    [
      '行内代码在加粗链接左侧',
      '查看`foo`**[链接](https://example.com)**文档',
      '查看 `foo`**[链接](https://example.com)**文档',
      1
    ],
    [
      '行内代码在加粗链接右侧',
      '查看**[链接](https://example.com)**`foo`文档',
      '查看**[链接](https://example.com)**`foo` 文档',
      1
    ],
    [
      '行内代码在引用链接左侧',
      '查看`foo`[ref][id]\n\n[id]: https://example.com',
      '查看 `foo`[ref][id]\n\n[id]: https://example.com',
      1
    ]
  ])('仅启用 space-around-inline-code：%s', (_name, markdown, expected, expectedReports) => {
    const first = fixer(markdown);
    expect(first.fixedResult?.result).toBe(expected);
    expect(first.lintResult.reports).toHaveLength(expectedReports);
    expect(first.fixedResult?.notAppliedFixes).toHaveLength(0);

    const second = fixer(first.fixedResult!.result);
    expect(second.fixedResult?.result).toBe(expected);
    expect(second.lintResult.reports).toHaveLength(0);
  });

  test('从主入口导出 spaceAroundInlineCode 规则对象', () => {
    expect(exportedSpaceAroundInlineCode).toBe(spaceAroundInlineCode);
    expect(exportedSpaceAroundInlineCode.meta.name).toBe('space-around-inline-code');
  });

  test.each([
    [
      '链接内仅含行内代码',
      '查看[`foo`](https://example.com)文档',
      '查看 [`foo`](https://example.com) 文档'
    ],
    [
      '链接文本内部的行内代码',
      '查看[前缀`foo`后缀](https://example.com)文档',
      '查看 [前缀 `foo` 后缀](https://example.com) 文档'
    ],
    [
      '行内代码在普通链接左侧',
      '查看`foo`[链接](https://example.com)文档',
      '查看 `foo` [链接](https://example.com) 文档'
    ],
    [
      '行内代码在普通链接右侧',
      '查看[链接](https://example.com)`foo`文档',
      '查看 [链接](https://example.com) `foo` 文档'
    ],
    [
      '左侧已有空格的加粗行内代码与链接',
      '查看 **`foo`**[链接](https://example.com)文档',
      '查看 **`foo`** [链接](https://example.com) 文档'
    ],
    [
      '加粗行内代码与链接',
      '查看**`foo`**[链接](https://example.com)文档',
      '查看 **`foo`** [链接](https://example.com) 文档'
    ],
    [
      '行内代码与加粗链接',
      '查看`foo`**[链接](https://example.com)**文档',
      '查看 `foo` **[链接](https://example.com)** 文档'
    ],
    [
      '加粗链接与行内代码',
      '查看**[链接](https://example.com)**`foo`文档',
      '查看 **[链接](https://example.com)** `foo` 文档'
    ]
  ])('与 space-around-link 同时启用：%s', (_name, markdown, expected) => {
    const first = combinedFixer(markdown);
    const offsets = first.lintResult.reports.map(
      report => `${report.range.start.offset}:${report.range.end.offset}`
    );
    expect(new Set(offsets).size).toBe(offsets.length);
    expect(first.fixedResult?.result).toBe(expected);
    expect(first.fixedResult?.notAppliedFixes).toHaveLength(0);

    const second = combinedFixer(first.fixedResult!.result);
    expect(second.fixedResult?.result).toBe(expected);
    expect(second.fixedResult?.notAppliedFixes).toHaveLength(0);
    expect(second.lintResult.reports).toHaveLength(0);
  });

  test('不修改 shortcut 与 collapsed 引用链接标识符内的空格', () => {
    const collapsed = '查看[中文`foo`][]\n\n[中文`foo`]: https://example.com';
    const collapsedRes = fixer(collapsed);
    expect(collapsedRes.fixedResult?.result).toBe(collapsed);
    expect(collapsedRes.lintResult.reports).toHaveLength(0);

    const shortcut = '查看[中文`foo`]\n\n[中文`foo`]: https://example.com';
    const shortcutRes = fixer(shortcut);
    expect(shortcutRes.fixedResult?.result).toBe(shortcut);
    expect(shortcutRes.lintResult.reports).toHaveLength(0);

    const full = '查看[中文`foo`][ref]\n\n[ref]: https://example.com';
    const fullRes = fixer(full);
    expect(fullRes.fixedResult?.result)
      .toBe('查看[中文 `foo`][ref]\n\n[ref]: https://example.com');
    expect(fullRes.lintResult.reports).toHaveLength(1);
  });

  test('GFM 表格单元格与引用块结构边界不误插空格', () => {
    const table = [
      '| Col1 | Col2 |',
      '| --- | --- |',
      '|`foo`|`bar`|',
      '|中文`foo`中文|`bar`中文|'
    ].join('\n');
    const tableExpected = [
      '| Col1 | Col2 |',
      '| --- | --- |',
      '|`foo`|`bar`|',
      '|中文 `foo` 中文|`bar` 中文|'
    ].join('\n');
    const tableRes = fixer(table);
    expect(tableRes.fixedResult?.result).toBe(tableExpected);
    expect(tableRes.lintResult.reports).toHaveLength(3);

    const blockquote = '>`foo`\n>`bar`中文\n>中文`baz`';
    const blockquoteExpected = '>`foo`\n>`bar` 中文\n>中文 `baz`';
    const blockquoteRes = fixer(blockquote);
    expect(blockquoteRes.fixedResult?.result).toBe(blockquoteExpected);
    expect(blockquoteRes.lintResult.reports).toHaveLength(2);
  });

  test('全角标点与行内代码之间不添加空格', () => {
    const markdown = '`foo`，以及（`foo`）还有，`foo`。';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('常见半角标点与行内代码之间不添加空格', () => {
    const markdown = '`foo`, `foo`. (`foo`) `foo`: `foo`;';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('emoji 代理对与补充平面标点边界按可见字符处理', () => {
    const emojiRes = fixer('😀`foo`😀');
    expect(emojiRes.fixedResult?.result).toBe('😀 `foo` 😀');
    expect(emojiRes.lintResult.reports).toHaveLength(2);

    const punctuationRes = fixer('𐄀`foo`𐄀');
    expect(punctuationRes.fixedResult?.result).toBe('𐄀`foo`𐄀');
    expect(punctuationRes.lintResult.reports).toHaveLength(0);
  });

  test('行首行尾和软换行分隔不添加空格', () => {
    const markdown = '行尾 `foo`\n下一行';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('连续行内代码且已有空格时不修改', () => {
    const markdown = '`a` `b`';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('相邻独立行内代码之间只添加一个空格', () => {
    const { fixedResult, lintResult } = fixer('**`a`**`b`');

    expect(fixedResult?.result).toBe('**`a`** `b`');
    expect(lintResult.reports).toHaveLength(1);
  });

  test('连续行内代码粘连时不误拆分已解析节点', () => {
    const markdown = '`a``b`';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('单侧已有空格时只补另一侧', () => {
    const markdown = 'a`foo` b';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe('a `foo` b');
    expect(lintResult.reports).toHaveLength(1);
  });

  test('默认关闭', () => {
    const result = lintMarkdown(
      '使用`foo`函数',
      {},
      false
    );

    expect(result.lintResult).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'space-around-inline-code' })
      ])
    );
  });

  test('可通过配置启用', () => {
    const result = lintMarkdown(
      '使用`foo`函数',
      { 'space-around-inline-code': RULE_SEVERITY.ERROR },
      true
    );

    expect(result.fixedResult.result).toBe('使用 `foo` 函数');
    expect(result.fixableErrorCount).toBe(2);
  });

  test('autofix 幂等', () => {
    const once = fixer('调用**`foo`**方法和`bar`函数');
    const twice = fixer(once.fixedResult!.result);

    expect(twice.fixedResult?.result).toBe(once.fixedResult?.result);
    expect(twice.lintResult.reports).toHaveLength(0);
  });

  test('格式包装内含行内 HTML 时仍检测后续正文边界', () => {
    const right = fixer('`foo`**<span>正文</span>**');
    expect(right.fixedResult?.result).toBe('`foo` **<span>正文</span>**');
    expect(right.lintResult.reports).toHaveLength(1);

    const left = fixer('**<span>正文</span>**`foo`');
    expect(left.fixedResult?.result).toBe('**<span>正文</span>** `foo`');
    expect(left.lintResult.reports).toHaveLength(1);
  });

  test('MDX 中不在表达式或 JSX 相邻处破坏语法', () => {
    const source = '文本`code`{value}和`code`<Tag />';
    const result = fixMdx(source, {
      rules: {
        'space-around-inline-code': RULE_SEVERITY.ERROR
      }
    });

    expect(result.fixedResult.result).toBe('文本 `code`{value}和 `code`<Tag />');

    const wrapped = fixMdx('`foo`**{value}正文**', {
      rules: {
        'space-around-inline-code': RULE_SEVERITY.ERROR
      }
    });
    expect(wrapped.fixedResult.result).toBe('`foo` **{value}正文**');
    expect(wrapped.initialDiagnostics).toHaveLength(1);
  });
});
