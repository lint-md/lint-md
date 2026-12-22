import { createFixer } from '../../utils/test-utils';
import { fixMdx } from '../../../src/mdx';
import { RULE_SEVERITY } from '../../../src/types';
import correctTitleTrailingPunctuation from '../../../src/rules/correct-title-trailing-punctuation';

const fixer = createFixer([{
  rule: correctTitleTrailingPunctuation
}]);

describe('test correct-title-trailing-punctuation', () => {
  test('fix applied (普通文本)', () => {
    const mdToFix = `
# 我爱前端！******~~~~~~

## JavaScript 疑难杂症……

### 你真的懂 React 开发吗？

##### 这是个不符合规范的标题啦~
`;

    const fixedMd = `
# 我爱前端！

## JavaScript 疑难杂症……

### 你真的懂 React 开发吗？

##### 这是个不符合规范的标题啦
`;

    const { fixedResult, lintResult } = fixer(mdToFix.trim());
    expect(lintResult.reports.length).toStrictEqual(2);
    expect(fixedResult?.result).toStrictEqual(fixedMd.trim());
  });

  test('fix applied (复杂内容物)', () => {
    const { fixedResult, lintResult } = fixer('# 这就是 ~~删除线~~ ![12312313](213213) **啦啦啦**<div>~~123123~~!<a>测试测试</a></div> [123123123~](12312313)');
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual('# 这就是 ~~删除线~~ ![12312313](213213) **啦啦啦**<div>~~123123~~!<a>测试测试</a></div> [123123123](12312313)');
  });

  test('do not remove punctuation from trailing inline code', () => {
    const md = '#### 强调符号 `#` 和 `~`';
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(0);
    expect(fixedResult?.result).toStrictEqual(md);
  });

  test('still report trailing punctuation before trailing inline code', () => {
    const md = '# 这是一个错误标题。`code`';
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual('# 这是一个错误标题`code`');
  });

  test('still report trailing punctuation in link text before trailing inline code', () => {
    const md = '# foo [bar~](x) `code`';
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual('# foo [bar](x) `code`');
  });

  test('still report trailing punctuation in strong text before trailing inline code', () => {
    const md = '# foo **bar~** `code`';
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual('# foo **bar** `code`');
  });

  test.each([
    ['escapes', '# 使用 \\*args\\* 参数。', '# 使用 \\*args\\* 参数'],
    ['an escaped hash', '# \\#:', '# \\#'],
    ['an escaped backslash', '# 标题\\\\:', '# 标题\\\\'],
    ['entities', '# &lt;div&gt; 标签：', '# &lt;div&gt; 标签'],
    ['link text', '# [A &amp; B:](x)', '# [A &amp; B](x)'],
    ['bold text', '# **A \\* B:**', '# **A \\* B**'],
    ['text before inline code', '# A &amp; B。`code`', '# A &amp; B`code`'],
    ['text before an image', '# A &amp; B: ![图](x)', '# A &amp; B![图](x)'],
    ['a setext heading', 'A \\* B:\n===', 'A \\* B\n==='],
    ['closing hashes', '# A &amp; B: #', '# A &amp; B #']
  ])('keep the source of %s when fixing', (_name, md, expected) => {
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual(expected);

    const again = fixer(expected);
    expect(again.lintResult.reports.length).toStrictEqual(0);
    expect(again.fixedResult?.result).toStrictEqual(expected);
  });

  test.each([
    ['an escape', '# 标题\\.'],
    ['a decimal entity', '# 标题&#46;'],
    ['a hex entity', '# 标题&#x3002;']
  ])('remove punctuation written as %s', (_name, md) => {
    const { fixedResult, lintResult } = fixer(md);
    expect(lintResult.reports.length).toStrictEqual(1);
    expect(fixedResult?.result).toStrictEqual('# 标题');
  });

  test('keep escapes and entities in MDX headings', () => {
    const md = '# {name} \\{A\\} &amp; B:';
    const { fixedResult } = fixMdx(md, { rules: { 'correct-title-trailing-punctuation': RULE_SEVERITY.ERROR } });
    expect(fixedResult?.result).toStrictEqual('# {name} \\{A\\} &amp; B');
  });
});
