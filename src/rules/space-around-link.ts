import type {
  LintMdRule,
  PositionedMarkdownNode
} from '../types.js';
import {
  TRANSPARENT_MARKER_CHARACTER,
  createInlineBoundaryIndex,
  getRawBoundaryCharacter,
  getVisibleTextCharacter,
  needsInlineSpace
} from '../utils/inline-boundary.js';

type PositionedLinkLikeNode = Extract<
  PositionedMarkdownNode,
  { type: 'link' | 'linkReference' }
>;

const spaceAroundLink: LintMdRule = {
  meta: {
    name: 'space-around-link'
  },
  create(context) {
    const linkStarts = new Set<number>();
    const linkEnds = new Set<number>();
    const links: PositionedLinkLikeNode[] = [];
    const reportedOffsets = new Set<number>();

    const boundary = createInlineBoundaryIndex(
      context.ast,
      context.sourceCode.text,
      (node) => {
        if (node.type === 'link' || node.type === 'linkReference') {
          links.push(node);
        }
      }
    );

    const getBoundaryCharacter = (
      link: PositionedLinkLikeNode,
      side: 'start' | 'end',
      offset: number
    ): string => {
      const adjacentNode = boundary.getAdjacentNode(link, side);
      const visibleCharacter = adjacentNode
        ? getVisibleTextCharacter(adjacentNode, side, 'a')
        : undefined;

      if (
        visibleCharacter !== undefined
        && !TRANSPARENT_MARKER_CHARACTER.test(visibleCharacter)
      ) {
        return visibleCharacter;
      }

      return getRawBoundaryCharacter(context.sourceCode.text, side, offset)
        ?? visibleCharacter
        ?? '';
    };

    for (const link of links) {
      const { start, end } = boundary.getBoundaryRange(link);
      linkStarts.add(start);
      linkEnds.add(end);
    }

    const report = (offset: number) => {
      if (reportedOffsets.has(offset)) {
        return;
      }
      reportedOffsets.add(offset);
      context.report({
        range: [offset, offset],
        message: '链接与正文之间需要添加空格',
        fix: fixer => fixer.insertTextAt(offset, ' ')
      });
    };

    const checkLink = (node: PositionedLinkLikeNode) => {
      const { start, end } = boundary.getBoundaryRange(node);

      if (
        start > 0
        && (
          linkEnds.has(start)
          || needsInlineSpace(getBoundaryCharacter(node, 'start', start))
        )
      ) {
        report(start);
      }

      if (
        end < context.sourceCode.text.length
        && (
          linkStarts.has(end)
          || needsInlineSpace(getBoundaryCharacter(node, 'end', end))
        )
      ) {
        report(end);
      }
    };

    return {
      link: checkLink,
      linkReference: checkLink
    };
  }
};

export default spaceAroundLink;
