import { lintMarkdown } from '../../../src';
import { RULE_SEVERITY } from '../../../src/types';
import spaceAroundInlineCode from '../../../src/rules/space-around-inline-code';
import { createFixer } from '../../utils/test-utils';
import { fixMdx } from '../../../src/mdx';

const fixer = createFixer([{
  rule: spaceAroundInlineCode
}]);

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

  test('与 space-around-link 协同时不重复插空格', () => {
    const markdown = '查看[`foo`](https://example.com)文档';
    const { fixedResult, lintResult } = fixer(markdown);

    expect(fixedResult?.result).toBe(markdown);
    expect(lintResult.reports).toHaveLength(0);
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

  test('MDX 中不在表达式或 JSX 相邻处破坏语法', () => {
    const source = '文本`code`{value}和`code`<Tag />';
    const result = fixMdx(source, {
      rules: {
        'space-around-inline-code': RULE_SEVERITY.ERROR
      }
    });

    expect(result.fixedResult.result).toBe('文本 `code`{value}和 `code`<Tag />');
  });
});
