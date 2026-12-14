import type {
  LintMdRule,
  PositionedMarkdownNode
} from '../types.js';
import {
  TRANSPARENT_MARKER_CHARACTER,
  TRANSPARENT_NODE_TYPES,
  createInlineBoundaryIndex,
  getNodeChildren,
  getRawBoundaryCharacter,
  getVisibleTextCharacter,
  needsInlineSpace
} from '../utils/inline-boundary.js';

type PositionedInlineCodeNode = Extract<
  PositionedMarkdownNode,
  { type: 'inlineCode' }
>;

const isLinkLikeBoundary = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end'
): boolean => {
  let current: PositionedMarkdownNode | undefined = node;

  while (current) {
    if (current.type === 'link' || current.type === 'linkReference') {
      return true;
    }
    if (!TRANSPARENT_NODE_TYPES.has(current.type)) {
      return false;
    }
    const children = getNodeChildren(current);
    current = side === 'start'
      ? children[children.length - 1]
      : children[0];
  }

  return false;
};

const spaceAroundInlineCode: LintMdRule = {
  meta: {
    name: 'space-around-inline-code'
  },
  create(context) {
    const inlineCodeStarts = new Set<number>();
    const inlineCodeEnds = new Set<number>();
    const inlineCodes: PositionedInlineCodeNode[] = [];
    const reportedOffsets = new Set<number>();

    const boundary = createInlineBoundaryIndex(
      context.ast,
      context.sourceCode.text,
      (node) => {
        if (node.type === 'inlineCode') {
          inlineCodes.push(node);
        }
      }
    );

    const getBoundaryCharacter = (
      node: PositionedInlineCodeNode,
      side: 'start' | 'end',
      offset: number
    ): string | undefined => {
      const adjacentNode = boundary.getAdjacentNode(node, side);
      if (!adjacentNode) {
        // At a container edge (e.g. table cell, blockquote, heading, link),
        // raw characters belong to Markdown structure rather than adjacent prose.
        return undefined;
      }

      if (isLinkLikeBoundary(adjacentNode, side)) {
        // Defer inlineCode/link boundaries to space-around-link to avoid duplicate
        // diagnostics and same-offset fix conflicts when both rules are enabled.
        return undefined;
      }

      const visibleCharacter = getVisibleTextCharacter(adjacentNode, side);
      if (visibleCharacter !== undefined) {
        if (TRANSPARENT_MARKER_CHARACTER.test(visibleCharacter)) {
          return getRawBoundaryCharacter(context.sourceCode.text, side, offset)
            ?? visibleCharacter;
        }
        return visibleCharacter;
      }

      // Adjacent non-text node (e.g. MDX expression/JSX) with no visible text boundary.
      return undefined;
    };

    for (const inlineCode of inlineCodes) {
      if (boundary.isInsideUnsafeReference(inlineCode)) {
        continue;
      }
      const { start, end } = boundary.getBoundaryRange(inlineCode);
      inlineCodeStarts.add(start);
      inlineCodeEnds.add(end);
    }

    const report = (offset: number) => {
      if (reportedOffsets.has(offset)) {
        return;
      }
      reportedOffsets.add(offset);
      context.report({
        range: [offset, offset],
        message: '行内代码与正文之间需要添加空格',
        fix: fixer => fixer.insertTextAt(offset, ' ')
      });
    };

    const checkInlineCode = (node: PositionedInlineCodeNode) => {
      if (boundary.isInsideUnsafeReference(node)) {
        return;
      }

      const { start, end } = boundary.getBoundaryRange(node);
      const startCharacter = start > 0
        ? getBoundaryCharacter(node, 'start', start)
        : undefined;

      if (
        start > 0
        && (
          inlineCodeEnds.has(start)
          || (startCharacter !== undefined && needsInlineSpace(startCharacter))
        )
      ) {
        report(start);
      }

      const endCharacter = end < context.sourceCode.text.length
        ? getBoundaryCharacter(node, 'end', end)
        : undefined;

      if (
        end < context.sourceCode.text.length
        && (
          inlineCodeStarts.has(end)
          || (endCharacter !== undefined && needsInlineSpace(endCharacter))
        )
      ) {
        report(end);
      }
    };

    return {
      inlineCode: checkInlineCode
    };
  }
};

export default spaceAroundInlineCode;
