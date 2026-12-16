import type { LintMdRule, LintMdRuleContext, PositionedMarkdownNode, PositionedTextNode, TextRange } from '../types.js';

type PositionedLinkLikeNode = Extract<
  PositionedMarkdownNode,
  { type: 'link' | 'linkReference' }
>;

const isHorizontalWhitespace = (character: string): boolean => character === ' ' || character === '\t';
const TRANSPARENT_MARKERS = ['**', '__', '~~', '*', '_'];
const TRANSPARENT_NODE_TYPES = new Set(['strong', 'emphasis', 'delete']);
const SELF_IDENTIFIED_REFERENCE_TYPES = new Set(['shortcut', 'collapsed']);

const isSelfIdentifiedReference = (node: PositionedLinkLikeNode): boolean =>
  node.type === 'linkReference'
  && SELF_IDENTIFIED_REFERENCE_TYPES.has(node.referenceType);

const getVisibleValueBounds = (
  ctx: LintMdRuleContext,
  node: PositionedTextNode
): TextRange => {
  const { value } = node;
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
        && ctx.sourceCode.text.slice(...ctx.sourceCode.getTextRange(node, start, start + marker.length)) === marker
        && ctx.sourceCode.text.slice(...ctx.sourceCode.getTextRange(node, end - marker.length, end)) === marker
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

const getChildren = (node: PositionedMarkdownNode): PositionedMarkdownNode[] => {
  if ('children' in node && Array.isArray(node.children)) {
    return node.children as PositionedMarkdownNode[];
  }
  return [];
};

const getBoundaryTextNode = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end',
  allowTransparent: boolean
): PositionedTextNode | null => {
  const children = getChildren(node);
  const child = side === 'start' ? children[0] : children[children.length - 1];

  if (!child) {
    return null;
  }
  if (child.type === 'text') {
    return child as PositionedTextNode;
  }
  if (allowTransparent && TRANSPARENT_NODE_TYPES.has(child.type)) {
    return getBoundaryTextNode(child, side, allowTransparent);
  }
  return null;
};

const checkAndReportTextNode = (
  ctx: LintMdRuleContext,
  node: PositionedTextNode,
  pos: 'between' | 'start-only' | 'end-only',
  allowTransparent: boolean
) => {
  if (!node || node.type !== 'text') {
    return;
  }

  const visibleBounds: TextRange = allowTransparent
    ? getVisibleValueBounds(ctx, node)
    : [0, node.value.length];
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
      // For shortcut and collapsed references, the label text itself is the
      // reference identifier. Trimming outer literal spaces preserves the
      // normalized identifier, while trimming inside formatting markers would
      // change it and break reference resolution.
      const allowTransparent = !isSelfIdentifiedReference(node);
      const startNode = getBoundaryTextNode(node, 'start', allowTransparent);
      const endNode = getBoundaryTextNode(node, 'end', allowTransparent);

      if (startNode && startNode === endNode) {
        checkAndReportTextNode(context, startNode, 'between', allowTransparent);
      }
      else {
        if (startNode) {
          checkAndReportTextNode(context, startNode, 'start-only', allowTransparent);
        }
        if (endNode) {
          checkAndReportTextNode(context, endNode, 'end-only', allowTransparent);
        }
      }
    };

    return {
      link: checkLink,
      linkReference: checkLink
    };
  }
};

export default noSpaceInLink;
