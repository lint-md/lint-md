import { createFixer } from '../../utils/test-utils';
import noSpaceInLink from '../../../src/rules/no-space-in-link';
import { fixMdx } from '../../../src/mdx';
import { RULE_SEVERITY } from '../../../src/types';

const fixer = createFixer([{
  rule: noSpaceInLink
}]);

describe('test no-space-in-link', () => {
  test('fix applied (复杂内容)', () => {
    const md = '[ JavaScript 高级程序设计, **前端** ](https://book.douban.com/subject/10546125)';
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toBe('[JavaScript 高级程序设计, **前端**](https://book.douban.com/subject/10546125)');
    expect(lintResult.reports.length).toStrictEqual(2);
  });

  test('fix applied (仅左侧)', () => {
    const md = '[       JavaScript 高级程序设计](https://book.douban.com/subject/10546125)';
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toBe('[JavaScript 高级程序设计](https://book.douban.com/subject/10546125)');
    expect(lintResult.reports.length).toStrictEqual(1);
  });

  test('fix applied (仅右侧)', () => {
    const md = '[JavaScript 高级程序设计    ](https://book.douban.com/subject/10546125)';
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toBe('[JavaScript 高级程序设计](https://book.douban.com/subject/10546125)');
    expect(lintResult.reports.length).toStrictEqual(1);
  });

  test('fix issue #98', () => {
    const md = 'only recalculate with [`hotReload` enabled](../../config/theme/basic.md#hotreload)';
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toStrictEqual('only recalculate with [`hotReload` enabled](../../config/theme/basic.md#hotreload)');
    expect(lintResult.reports.length).toStrictEqual(0);
  });

  test.each([
    ['HTML entities', '[ A &amp; B ](https://example.com)', '[A &amp; B](https://example.com)'],
    ['escaped Markdown', '[ A \\*B\\* ](https://example.com)', '[A \\*B\\*](https://example.com)'],
    ['reference links', '[ 链接 ][ref]\n\n[ref]: https://example.com', '[链接][ref]\n\n[ref]: https://example.com'],
    ['full reference links with formatting', '[** 粗体 **][ref]\n\n[ref]: https://example.com', '[**粗体**][ref]\n\n[ref]: https://example.com'],
    ['collapsed reference links', '[ ref ][]\n\n[ref]: /target', '[ref][]\n\n[ref]: /target'],
    ['shortcut reference links', '[ ref ]\n\n[ref]: /target', '[ref]\n\n[ref]: /target'],
    ['collapsed reference links with outer spaces around formatting', '[ ** ref ** ][]\n\n[** ref **]: /target', '[** ref **][]\n\n[** ref **]: /target'],
    ['shortcut reference links with outer spaces around formatting', '[ ** ref ** ]\n\n[** ref **]: /target', '[** ref **]\n\n[** ref **]: /target'],
    ['nested formatting', '[** 粗体 **](https://example.com)', '[**粗体**](https://example.com)'],
    ['Markdown braces', '[ {name} ](https://example.com)', '[{name}](https://example.com)']
  ])('preserves source syntax for %s', (_name, md, expected) => {
    const { fixedResult } = fixer(md);
    expect(fixedResult?.result).toBe(expected);

    const secondPass = fixer(fixedResult!.result);
    expect(secondPass.lintResult.reports).toHaveLength(0);
  });

  test.each([
    '[&nbsp;A](https://example.com)',
    '[&#32;A](https://example.com)',
    '[A\n](https://example.com)',
    '[\\* A \\*](https://example.com)',
    '[![logo](logo.png) 官网](https://example.com)'
  ])('keeps non-literal boundary whitespace in %s', (md) => {
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toBe(md);
    expect(lintResult.reports).toHaveLength(0);
  });

  test.each([
    ['collapsed reference links', '[** ref **][]\n\n[** ref **]: /target'],
    ['shortcut reference links', '[** ref **]\n\n[** ref **]: /target']
  ])('preserves formatting-marker whitespace in %s', (_name, md) => {
    const { fixedResult, lintResult } = fixer(md);
    expect(fixedResult?.result).toBe(md);
    expect(lintResult.reports).toHaveLength(0);
  });

  test('reports whitespace-only link content once', () => {
    const { fixedResult, lintResult } = fixer('[   ](https://example.com)');
    expect(fixedResult?.result).toBe('[](https://example.com)');
    expect(lintResult.reports).toHaveLength(1);
  });

  test('fixes spaces around an actual MDX expression', () => {
    const mdx = '[ {name} ](https://example.com)';
    const result = fixMdx(mdx, {
      rules: { 'no-space-in-link': RULE_SEVERITY.ERROR }
    });

    expect(result.fixedResult.result).toBe('[{name}](https://example.com)');
    expect(result.remainingDiagnostics).toHaveLength(0);
  });
});
