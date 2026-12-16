import type {
  LintMdRule,
  PositionedMarkdownNode
} from '../types.js';
import type { InlineBoundary } from '../utils/inline-boundary.js';
import {
  TRANSPARENT_MARKER_CHARACTER,
  createInlineTreeIndex,
  getAdjacentBoundary,
  needsInlineSpace,
  readRawBoundaryCharacter,
  recordInlineTreeNode,
  resolveInlineBoundary
} from '../utils/inline-boundary.js';
import { traverseMarkdown } from '../utils/traverser.js';

type PositionedLinkLikeNode = Extract<
  PositionedMarkdownNode,
  { type: 'link' | 'linkReference' }
>;

const needsLinkBoundarySpace = (
  sibling: PositionedMarkdownNode | undefined,
  side: 'start' | 'end',
  offset: number,
  sourceText: string
): boolean => {
  const edge = sibling ? getAdjacentBoundary(sibling, side, true) : undefined;

  if (edge?.kind === 'leaf') {
    return true;
  }

  if (
    edge?.kind === 'text'
    && !TRANSPARENT_MARKER_CHARACTER.test(edge.character)
  ) {
    return needsInlineSpace(edge.character);
  }

  const raw = readRawBoundaryCharacter(sourceText, side, offset)
    ?? edge?.character
    ?? '';
  return needsInlineSpace(raw);
};

const spaceAroundLink: LintMdRule = {
  meta: {
    name: 'space-around-link'
  },
  create(context) {
    const sourceText = context.sourceCode.text;
    const tree = createInlineTreeIndex();
    const links: PositionedLinkLikeNode[] = [];

    traverseMarkdown(context.ast, {
      enter(node, parent) {
        recordInlineTreeNode(tree, node, parent);
        if (node.type === 'link' || node.type === 'linkReference') {
          links.push(node);
        }
      }
    });

    const boundaries = new WeakMap<PositionedLinkLikeNode, InlineBoundary>();
    const linkStarts = new Set<number>();
    const linkEnds = new Set<number>();

    for (const link of links) {
      const boundary = resolveInlineBoundary(link, tree, sourceText);
      boundaries.set(link, boundary);
      linkStarts.add(boundary.start);
      linkEnds.add(boundary.end);
    }

    const reportedOffsets = new Set<number>();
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
      const boundary = boundaries.get(node);
      if (!boundary) {
        return;
      }

      const { start, end, previousSibling, nextSibling } = boundary;

      if (
        start > 0
        && (
          linkEnds.has(start)
          || needsLinkBoundarySpace(previousSibling, 'start', start, sourceText)
        )
      ) {
        report(start);
      }

      if (
        end < sourceText.length
        && (
          linkStarts.has(end)
          || needsLinkBoundarySpace(nextSibling, 'end', end, sourceText)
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
