import type { LintMdRule, LintMdRuleContext, PositionedMarkdownNode, PositionedTextNode, TextRange } from '../types.js';
import { getTextNodes } from '../utils/get-text-nodes.js';

type PositionedLinkLikeNode = Extract<
  PositionedMarkdownNode,
  { type: 'link' | 'linkReference' }
>;

const isHorizontalWhitespace = (character: string): boolean => character === ' ' || character === '\t';
const TRANSPARENT_MARKERS = ['**', '__', '~~', '*', '_'];

const getVisibleValueBounds = (value: string): TextRange => {
  let start = 0;
  let end = value.length;
  let stripped = true;

  while (stripped) {
    stripped = false;
    for (const marker of TRANSPARENT_MARKERS) {
      if (
        end - start > marker.length * 2
        && value.startsWith(marker, start)
        && value.slice(start, end).endsWith(marker)
      ) {
        start += marker.length;
        end -= marker.length;
        stripped = true;
        break;
      }
    }
  }

  return [start, end];
};

const getLiteralWhitespaceRange = (
  ctx: LintMdRuleContext,
  node: PositionedTextNode,
  side: 'start' | 'end',
  visibleBounds: TextRange
): TextRange | null => {
  const [visibleStart, visibleEnd] = visibleBounds;
  let start = side === 'start' ? visibleStart : visibleEnd;
  let end = start;

  while (side === 'start' ? end < visibleEnd : start > visibleStart) {
    const characterIndex = side === 'start' ? end : start - 1;
    if (!isHorizontalWhitespace(node.value[characterIndex])) {
      break;
    }

    const sourceRange = ctx.sourceCode.getTextRange(node, characterIndex, characterIndex + 1);
    const rawCharacter = ctx.sourceCode.text.slice(sourceRange[0], sourceRange[1]);

    // Keep whitespace written as an entity or escape. Only literal spaces and
    // tabs at the visible boundary of the link should be removed.
    if (![...rawCharacter].every(isHorizontalWhitespace)) {
      break;
    }

    if (side === 'start') {
      end++;
    }
    else {
      start--;
    }
  }

  if (start === end) {
    return null;
  }

  return ctx.sourceCode.getTextRange(node, start, end);
};

const checkAndReportTextNode = (ctx: LintMdRuleContext, node: PositionedTextNode, pos: 'between' | 'start-only' | 'end-only') => {
  if (!node || node.type !== 'text') {
    return;
  }

  const visibleBounds = getVisibleValueBounds(node.value);
  const ranges: TextRange[] = [];
  if (pos !== 'end-only') {
    const range = getLiteralWhitespaceRange(ctx, node, 'start', visibleBounds);
    if (range)
      ranges.push(range);
  }
  if (pos !== 'start-only') {
    const range = getLiteralWhitespaceRange(ctx, node, 'end', visibleBounds);
    if (range)
      ranges.push(range);
  }

  // A whitespace-only node produces the same range from both directions.
  const uniqueRanges = ranges.filter((range, index) =>
    ranges.findIndex(other => other[0] === range[0] && other[1] === range[1]) === index
  );

  for (const range of uniqueRanges) {
    ctx.report({
      range,
      message: '链接内容前后不能有空格，请删除链接中的前后空格',
      fix: fixer => fixer.replaceTextRange(range, '')
    });
  }
};

const noSpaceInLink: LintMdRule = {
  meta: {
    name: 'no-space-in-link'
  },
  create: (context) => {
    const checkLink = (node: PositionedLinkLikeNode) => {
      const childTextNodeList = getTextNodes(node);

      // 1. 空文本，不处理
      if (childTextNodeList.length === 1) {
        // 2. 内部只有纯文本，例如 [ 你好世界 ]，此时只有一个 text 孩子节点
        checkAndReportTextNode(context, childTextNodeList[0] as PositionedTextNode, 'between');
      }
      else if (childTextNodeList.length > 1) {
        // 3. 内部有文本和其他节点，例如 [ 你好**世界** ]()，但一旦出现空格则开头和结尾必然是 text 节点，我们取出开头结尾的 text 节点，然后判断是否有空格即可
        const startItem = childTextNodeList[0];
        const endItem = childTextNodeList[childTextNodeList.length - 1];
        checkAndReportTextNode(context, startItem as PositionedTextNode, 'start-only');
        checkAndReportTextNode(context, endItem as PositionedTextNode, 'end-only');
      }
    };

    return {
      link: checkLink,
      linkReference: checkLink
    };
  }
};

export default noSpaceInLink;
