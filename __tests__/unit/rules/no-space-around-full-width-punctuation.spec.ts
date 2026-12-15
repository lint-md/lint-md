import { RULE_SEVERITY, fixMarkdown, lintMarkdown } from '../../../src';
import { lintMarkdownInternal } from '../../../src/core/lint-markdown';
import { fixMdx } from '../../../src/mdx';
import noSpaceAroundFullWidthPunctuation from '../../../src/rules/no-space-around-full-width-punctuation';
import type { LintMdRuleWithOptions } from '../../../src/types';
import { createFixer } from '../../utils/test-utils';

const ruleConfig: LintMdRuleWithOptions = {
  rule: noSpaceAroundFullWidthPunctuation
};
const fixer = createFixer([ruleConfig]);

const fix = (markdown: string) => {
  const result = fixer(markdown);
  expect(result.executionErrors).toHaveLength(0);
  return result;
};

describe('test no-space-around-full-width-punctuation', () => {
  test.each([
    ['plain punctuation', '你好 ， 世界 。', '你好，世界。'],
    ['parentheses', '请参考 （ 附录 A ） 。', '请参考（附录 A）。'],
    ['multiple spaces', '中文  ，  世界  。', '中文，世界。'],
    ['all default punctuation', '甲 ， 乙 。 丙 ； 丁 ： 戊 ！ 己 ？ 庚 、 辛 （ 壬 ） 【 癸 】 《 子 》', '甲，乙。丙；丁：戊！己？庚、辛（壬）【癸】《子》']
  ])('%s', (_name, input, expected) => {
    const { fixedResult, lintResult } = fix(input);

    expect(lintResult.reports.length).toBeGreaterThan(0);
    expect(fixedResult?.result).toBe(expected);
  });

  test.each([
    ['strong', '中文 **粗体** ，下一句', '中文 **粗体**，下一句'],
    ['link', '中文 [链接](https://example.com) ，下一句', '中文 [链接](https://example.com)，下一句'],
    ['inlineCode', '中文 `code` ，下一句', '中文 `code`，下一句'],
    ['space after punctuation before strong', '中文， **粗体**', '中文，**粗体**'],
    ['space after punctuation before inlineCode', '中文， `code`', '中文，`code`']
  ])('removes spaces across inline nodes: %s', (_name, input, expected) => {
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe(expected);
  });

  test.each([
    ['numeric space entity', '中文 ，&#32;世界', '中文，&#32;世界'],
    ['non-breaking space entity', '中文 ，&nbsp; 世界', '中文，&nbsp; 世界'],
    ['escaped space keeps the backslash', '中文 ，\\ 世界', '中文，\\ 世界']
  ])('only removes literal spaces: %s', (_name, input, expected) => {
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe(expected);
  });

  test.each([
    ['fenced code block', '```\n中文 ， 世界 。\n```'],
    ['indented code block', '    中文 ， 世界 。'],
    ['inline code', '`中文 ， 世界 。`'],
    ['link destination', '[链接](<https://example.com/中文 ， 世界>)'],
    ['image destination', '![图片](<https://example.com/中文 ， 世界>)']
  ])('does not touch protected content: %s', (_name, input) => {
    const { fixedResult, lintResult } = fix(input);

    expect(lintResult.reports).toHaveLength(0);
    expect(fixedResult?.result).toBe(input);
  });

  test.each([
    ['hard break with two spaces', '中文，  \n下一句'],
    ['hard break after removed space', '中文 ，  \n下一句', '中文，  \n下一句']
  ])('preserves hard breaks: %s', (_name, input, expected = input) => {
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe(expected);
  });

  test.each([
    ['blockquote', '> 中文 ， 世界 。', '> 中文，世界。'],
    ['blockquote continuations', '> 中文 ，\n>   世界 。', '> 中文，\n>   世界。'],
    ['list indentation', '- 中文 ， 世界 。\n  下一行 ， 好', '- 中文，世界。\n  下一行，好'],
    ['table cells', '| 列 ， 行 |\n| --- |\n| 值 ， 好 |', '| 列，行 |\n| --- |\n| 值，好 |']
  ])('preserves container syntax: %s', (_name, input, expected) => {
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe(expected);
  });

  test.each([
    ['shortcut reference label', '[中文 ， 世界]\n\n[中文 ， 世界]: https://example.com'],
    ['collapsed reference label', '[中文 ， 世界][]\n\n[中文 ， 世界]: https://example.com'],
    ['reference definition', '[中文 ， 世界]: https://example.com'],
    ['unresolved shortcut reference', '[中文 ， 世界]'],
    ['unresolved collapsed reference', '[中文 ， 世界][]'],
    ['unresolved full reference label', '[中文 ， 世界][a ， b]'],
    ['image shortcut reference', '![中文 ， 世界]\n\n[中文 ， 世界]: https://example.com/image.png'],
    ['image collapsed reference', '![中文 ， 世界][]\n\n[中文 ， 世界]: https://example.com/image.png'],
    ['shortcut with nested emphasis', '[*中文 ， 世界*]\n\n[*中文 ， 世界*]: https://example.com']
  ])('does not change reference identifiers: %s', (_name, input) => {
    const { fixedResult, lintResult } = fix(input);

    expect(lintResult.reports).toHaveLength(0);
    expect(fixedResult?.result).toBe(input);
  });

  test('fixes full reference text and keeps the reference target', () => {
    const input = '[中文 ， 世界][label]\n\n[label]: https://example.com';
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe('[中文，世界][label]\n\n[label]: https://example.com');
  });

  test('fixes full reference text but preserves a punctuation label', () => {
    const input = '[中文 ， 世界][a ， b]\n\n[a ， b]: https://example.com';
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe('[中文，世界][a ， b]\n\n[a ， b]: https://example.com');
  });

  test.each([
    ['strong closer would become valid', '**中文， **'],
    ['single emphasis closer would become valid', '*中文， *'],
    ['strikethrough closer would become valid', '~~删除， ~~'],
    ['emphasis closer would become valid', '_中文， _'],
    ['strong opener would become valid', '中文 ** ，后续**'],
    ['emphasis opener would become valid', '中文 _ ，后续_']
  ])('does not change delimiter semantics: %s', (_name, input) => {
    const { fixedResult, lintResult } = fix(input);

    expect(lintResult.reports).toHaveLength(0);
    expect(fixedResult?.result).toBe(input);
  });

  test('still removes spaces next to delimiters when parsing is unchanged', () => {
    expect(fix('中文 **粗体** ，下一句').fixedResult?.result).toBe('中文 **粗体**，下一句');
    expect(fix('中文， **粗体**').fixedResult?.result).toBe('中文，**粗体**');
    expect(fix('中文 _强调_ ，下一句').fixedResult?.result).toBe('中文 _强调_，下一句');
    // `**中文，**后续` stays literal text, so removing the space is safe.
    expect(fix('**中文， **后续').fixedResult?.result).toBe('**中文，**后续');
  });

  test.each([
    ['bare autolink keeps the space that terminates its URL', '访问 https://example.com/path ，了解详情', '访问 https://example.com/path ，了解详情'],
    ['bare autolink with balanced parentheses keeps its terminating space', 'https://example.com/path(foo) ，后续', 'https://example.com/path(foo) ，后续'],
    ['bare autolink with balanced parentheses still fixes spaces after punctuation', 'https://example.com/path(foo) ， 后续', 'https://example.com/path(foo) ，后续'],
    ['unterminated angle autolink keeps its terminating space', '<https://example.com/中文 ， 世界>', '<https://example.com/中文 ，世界>'],
    ['space after an earlier space still applies after a bare autolink', 'https://example.com 后续 ，世界', 'https://example.com 后续，世界'],
    ['newline terminates bare autolink before next line punctuation', 'https://example.com/path\n你好 ，世界', 'https://example.com/path\n你好，世界'],
    ['tab terminates bare autolink before punctuation', 'https://example.com/path\t你好 ，世界', 'https://example.com/path\t你好，世界'],
    ['entity before space after bare autolink keeps terminating space', 'https://example.com/path&nbsp; ，世界', 'https://example.com/path&nbsp; ，世界'],
    ['angle bracket terminates bare autolink before punctuation', 'https://example.com/path<foo ，世界', 'https://example.com/path<foo，世界'],
    ['angle autolink punctuation spacing still applies', '<https://example.com> ，下一句', '<https://example.com>，下一句']
  ])('autolink boundaries: %s', (_name, input, expected) => {
    const { fixedResult } = fix(input);

    expect(fixedResult?.result).toBe(expected);
  });

  test('is idempotent', () => {
    const first = fix('中文 **粗体** ，下一句 。');
    expect(first.fixedResult?.result).toBe('中文 **粗体**，下一句。');

    const second = fix(first.fixedResult!.result);
    expect(second.lintResult.reports).toHaveLength(0);
    expect(second.fixedResult?.result).toBe(first.fixedResult!.result);
  });

  test('is off by default', () => {
    const result = lintMarkdown('你好 ， 世界 。');

    expect(result.diagnostics).toHaveLength(0);
    expect(result.fixedResult?.result).toBe('你好 ， 世界 。');
  });

  test('explicit configuration enables the rule as an error', () => {
    const result = lintMarkdown('你好 ， 世界 。', {
      'no-space-around-full-width-punctuation': RULE_SEVERITY.ERROR
    });

    expect(result.diagnostics).toHaveLength(3);
    expect(result.diagnostics.every(
      item => item.ruleId === 'no-space-around-full-width-punctuation'
    )).toBe(true);
    expect(result.diagnostics.every(
      item => item.severity === RULE_SEVERITY.ERROR
    )).toBe(true);
    expect(result.fixedResult?.result).toBe('你好，世界。');
  });

  test('include adds special punctuation', () => {
    const config: LintMdRuleWithOptions = {
      rule: noSpaceAroundFullWidthPunctuation,
      options: { include: ['“', '”', '「', '」', '—'] }
    };
    const result = lintMarkdownInternal(
      '中文 “ 引号 ” 「 书名 」 —— 破折号',
      [config],
      true
    );

    expect(result.fixedResult?.result).toBe('中文“引号”「书名」——破折号');
  });

  test('include is a character set, so a sequence enables each character', () => {
    const config: LintMdRuleWithOptions = {
      rule: noSpaceAroundFullWidthPunctuation,
      options: { include: ['——'] }
    };
    const result = lintMarkdownInternal('中文 — 破折号', [config], true);

    expect(result.fixedResult?.result).toBe('中文—破折号');
  });

  test('special punctuation is not enabled by default', () => {
    const { fixedResult, lintResult } = fix('中文 “ 引号 ” 「 书名 」 —— 破折号');

    expect(lintResult.reports).toHaveLength(0);
    expect(fixedResult?.result).toBe('中文 “ 引号 ” 「 书名 」 —— 破折号');
  });

  test('exclude removes punctuation from the default set', () => {
    const config: LintMdRuleWithOptions = {
      rule: noSpaceAroundFullWidthPunctuation,
      options: { exclude: ['，'] }
    };
    const result = lintMarkdownInternal('你好 ， 世界 。', [config], true);

    expect(result.fixedResult?.result).toBe('你好 ， 世界。');
  });

  test('supports include and exclude options through fixMarkdown tuple config', () => {
    const result = fixMarkdown('中文 “ 引号 ” 与你好 ， 世界 。', {
      rules: {
        'no-space-around-full-width-punctuation': [
          RULE_SEVERITY.ERROR,
          { include: ['“', '”'], exclude: ['，'] }
        ]
      }
    });

    expect(result.executionErrors).toHaveLength(0);
    expect(result.fixedResult.result).toBe('中文“引号”与你好 ， 世界。');
  });

  test.each([
    [
      'JSX attributes are untouched',
      '<Card title="你好 ， 世界">你好 ， 世界</Card>',
      '<Card title="你好 ， 世界">你好，世界</Card>'
    ],
    [
      'JSX expressions are untouched',
      '你好 { "，" } 世界',
      '你好 { "，" } 世界'
    ],
    [
      'ESM is untouched',
      'export const x = "你好 ， 世界"\n\n你好 ， 世界',
      'export const x = "你好 ， 世界"\n\n你好，世界'
    ]
  ])('MDX: %s', (_name, input, expected) => {
    const result = fixMdx(input, {
      rules: {
        'no-space-around-full-width-punctuation': RULE_SEVERITY.ERROR
      }
    });

    expect(result.executionErrors).toHaveLength(0);
    expect(result.fixedResult?.result).toBe(expected);
  });
});
