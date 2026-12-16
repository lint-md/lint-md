import type {
  LintMdRule,
  PositionedInlineCodeNode,
  PositionedMarkdownNode
} from '../types.js';
import type { InlineBoundary } from '../utils/inline-boundary.js';
import {
  TRANSPARENT_MARKER_CHARACTER,
  TRANSPARENT_NODE_TYPES,
  createInlineTreeIndex,
  getAdjacentBoundary,
  getNodeChildren,
  needsInlineSpace,
  readRawBoundaryCharacter,
  recordInlineTreeNode,
  resolveInlineBoundary
} from '../utils/inline-boundary.js';
import { traverseMarkdown } from '../utils/traverser.js';

const UNSAFE_REFERENCE_TYPES = new Set(['shortcut', 'collapsed']);

const isUnsafeReference = (node: PositionedMarkdownNode): boolean => {
  return (node.type === 'linkReference' || node.type === 'imageReference')
    && UNSAFE_REFERENCE_TYPES.has(node.referenceType);
};

const isLinkBoundary = (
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

const needsInlineCodeBoundarySpace = (
  sibling: PositionedMarkdownNode | undefined,
  side: 'start' | 'end',
  offset: number,
  sourceText: string
): boolean => {
  // At container edges (table cell, blockquote, heading, link), raw characters
  // belong to Markdown structure rather than adjacent prose.
  // Defer inlineCode/link boundaries to space-around-link to avoid duplicate
  // diagnostics and same-offset fix conflicts.
  if (!sibling || isLinkBoundary(sibling, side)) {
    return false;
  }

  const edge = getAdjacentBoundary(sibling, side);
  if (edge?.kind !== 'text') {
    return false;
  }

  const character = TRANSPARENT_MARKER_CHARACTER.test(edge.character)
    ? (readRawBoundaryCharacter(sourceText, side, offset) ?? edge.character)
    : edge.character;

  return needsInlineSpace(character);
};

const spaceAroundInlineCode: LintMdRule = {
  meta: {
    name: 'space-around-inline-code'
  },
  create(context) {
    const sourceText = context.sourceCode.text;
    const tree = createInlineTreeIndex();
    const inlineCodes: PositionedInlineCodeNode[] = [];
    let unsafeReferenceDepth = 0;

    traverseMarkdown(context.ast, {
      enter(node, parent) {
        recordInlineTreeNode(tree, node, parent);
        if (isUnsafeReference(node)) {
          unsafeReferenceDepth++;
          return;
        }
        if (unsafeReferenceDepth === 0 && node.type === 'inlineCode') {
          inlineCodes.push(node);
        }
      },
      leave(node) {
        if (isUnsafeReference(node)) {
          unsafeReferenceDepth--;
        }
      }
    });

    const boundaries = new WeakMap<PositionedInlineCodeNode, InlineBoundary>();
    const inlineCodeStarts = new Set<number>();
    const inlineCodeEnds = new Set<number>();

    for (const inlineCode of inlineCodes) {
      const boundary = resolveInlineBoundary(inlineCode, tree, sourceText);
      boundaries.set(inlineCode, boundary);
      inlineCodeStarts.add(boundary.start);
      inlineCodeEnds.add(boundary.end);
    }

    const reportedOffsets = new Set<number>();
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
      const boundary = boundaries.get(node);
      if (!boundary) {
        return;
      }

      const { start, end, previousSibling, nextSibling } = boundary;

      if (
        start > 0
        && (
          inlineCodeEnds.has(start)
          || needsInlineCodeBoundarySpace(previousSibling, 'start', start, sourceText)
        )
      ) {
        report(start);
      }

      if (
        end < sourceText.length
        && (
          inlineCodeStarts.has(end)
          || needsInlineCodeBoundarySpace(nextSibling, 'end', end, sourceText)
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
