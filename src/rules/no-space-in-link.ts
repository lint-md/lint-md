import type { LintMdRule, LintMdRuleContext, PositionedMarkdownNode, PositionedTextNode, TextRange } from '../types.js';
import {
  TRANSPARENT_MARKERS,
  TRANSPARENT_NODE_TYPES,
  getNodeChildren
} from '../utils/inline-boundary.js';

type PositionedLinkLikeNode = Extract<
  PositionedMarkdownNode,
  { type: 'link' | 'linkReference' }
>;

const SELF_IDENTIFIED_REFERENCE_TYPES = new Set(['shortcut', 'collapsed']);

const isHorizontalWhitespace = (character: string): boolean => character === ' ' || character === '\t';

const isSelfIdentifiedReference = (node: PositionedLinkLikeNode): boolean =>
  node.type === 'linkReference'
  && SELF_IDENTIFIED_REFERENCE_TYPES.has(node.referenceType);

const isLiteralHorizontalWhitespace = (
  sourceText: string,
  start: number,
  end: number
): boolean => {
  for (let index = start; index < end; index++) {
    if (!isHorizontalWhitespace(sourceText[index])) {
      return false;
    }
  }
  return start < end;
};

const getVisibleValueBounds = (
  ctx: LintMdRuleContext,
  node: PositionedTextNode,
  allowTransparent: boolean
): TextRange => {
  const { value } = node;
  if (!allowTransparent) {
    return [0, value.length];
  }

  const sourceText = ctx.sourceCode.text;
  let start = 0;
  let end = value.length;
  let stripped = true;

  while (stripped) {
    stripped = false;
    for (const marker of TRANSPARENT_MARKERS) {
      if (
        end - start > marker.length * 2
        && value.startsWith(marker, start)
        && value.startsWith(marker, end - marker.length)
        && sourceText.slice(...ctx.sourceCode.getTextRange(node, start, start + marker.length)) === marker
        && sourceText.slice(...ctx.sourceCode.getTextRange(node, end - marker.length, end)) === marker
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
  [visibleStart, visibleEnd]: TextRange
): TextRange | null => {
  const sourceText = ctx.sourceCode.text;
  let start = side === 'start' ? visibleStart : visibleEnd;
  let end = start;

  while (side === 'start' ? end < visibleEnd : start > visibleStart) {
    const characterIndex = side === 'start' ? end : start - 1;
    if (!isHorizontalWhitespace(node.value[characterIndex])) {
      break;
    }

    const [rawStart, rawEnd] = ctx.sourceCode.getTextRange(node, characterIndex, characterIndex + 1);
    // Keep whitespace written as an entity or escape. Only literal spaces and
    // tabs at the visible boundary of the link should be removed.
    if (!isLiteralHorizontalWhitespace(sourceText, rawStart, rawEnd)) {
      break;
    }

    if (side === 'start') {
      end++;
    }
    else {
      start--;
    }
  }

  return start === end ? null : ctx.sourceCode.getTextRange(node, start, end);
};

const getBoundaryTextNode = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end',
  allowTransparent: boolean
): PositionedTextNode | null => {
  let current: PositionedMarkdownNode | undefined = node;

  while (current) {
    const children = getNodeChildren(current);
    const child = side === 'start' ? children[0] : children[children.length - 1];

    if (child?.type === 'text') {
      return child;
    }
    current = child && allowTransparent && TRANSPARENT_NODE_TYPES.has(child.type)
      ? child
      : undefined;
  }

  return null;
};

const noSpaceInLink: LintMdRule = {
  meta: {
    name: 'no-space-in-link'
  },
  create: (context) => {
    const reportWhitespace = (range: TextRange) => {
      context.report({
        range,
        message: '链接内容前后不能有空格，请删除链接中的前后空格',
        fix: fixer => fixer.replaceTextRange(range, '')
      });
    };

    const checkLink = (node: PositionedLinkLikeNode) => {
      // For shortcut and collapsed references, the label text itself is the
      // reference identifier. Trimming outer literal spaces preserves the
      // normalized identifier, while trimming inside formatting markers would
      // change it and break reference resolution.
      const allowTransparent = !isSelfIdentifiedReference(node);
      const startNode = getBoundaryTextNode(node, 'start', allowTransparent);
      const endNode = getBoundaryTextNode(node, 'end', allowTransparent);

      let startRange: TextRange | null = null;
      let endRange: TextRange | null = null;

      if (startNode) {
        const bounds = getVisibleValueBounds(context, startNode, allowTransparent);
        startRange = getLiteralWhitespaceRange(context, startNode, 'start', bounds);
        if (endNode === startNode) {
          endRange = getLiteralWhitespaceRange(context, startNode, 'end', bounds);
        }
      }
      if (endNode && endNode !== startNode) {
        const bounds = getVisibleValueBounds(context, endNode, allowTransparent);
        endRange = getLiteralWhitespaceRange(context, endNode, 'end', bounds);
      }

      if (startRange) {
        reportWhitespace(startRange);
      }
      // A whitespace-only node produces the same range from both directions.
      if (
        endRange
        && (!startRange || endRange[0] !== startRange[0] || endRange[1] !== startRange[1])
      ) {
        reportWhitespace(endRange);
      }
    };

    return {
      link: checkLink,
      linkReference: checkLink
    };
  }
};

export default noSpaceInLink;
