import type {
  LintMdRule,
  PositionedMarkdownNode
} from '../types.js';
import { traverseMarkdown } from '../utils/traverser.js';

type PositionedInlineCodeNode = Extract<
  PositionedMarkdownNode,
  { type: 'inlineCode' }
>;

const TRANSPARENT_NODE_TYPES = new Set(['strong', 'emphasis', 'delete']);
const TRANSPARENT_MARKERS = ['**', '__', '~~', '*', '_'];
const TRANSPARENT_MARKER_CHARACTER = /[*_~]/u;

const needsSpace = (character: string): boolean => {
  return !/[\s\p{P}]/u.test(character);
};

const isWordCharacter = (character: string | undefined): boolean => {
  return character !== undefined && /[\p{L}\p{N}]/u.test(character);
};

const getChildren = (node: PositionedMarkdownNode): PositionedMarkdownNode[] => {
  if ('children' in node && Array.isArray(node.children)) {
    return node.children as PositionedMarkdownNode[];
  }
  return [];
};

const spaceAroundInlineCode: LintMdRule = {
  meta: {
    name: 'space-around-inline-code'
  },
  create(context) {
    const inlineCodeStarts = new Set<number>();
    const inlineCodeEnds = new Set<number>();
    const inlineCodes: PositionedInlineCodeNode[] = [];
    const parents = new WeakMap<
      PositionedMarkdownNode,
      PositionedMarkdownNode | null
    >();
    const previousSiblings = new WeakMap<
      PositionedMarkdownNode,
      PositionedMarkdownNode
    >();
    const nextSiblings = new WeakMap<
      PositionedMarkdownNode,
      PositionedMarkdownNode
    >();
    const reportedOffsets = new Set<number>();

    traverseMarkdown(context.ast, {
      enter(node, parent) {
        parents.set(node, parent);

        const children = getChildren(node);
        for (let index = 0; index < children.length; index++) {
          const child = children[index];
          const previousSibling = children[index - 1];
          const nextSibling = children[index + 1];

          if (previousSibling) {
            previousSiblings.set(child, previousSibling);
          }
          if (nextSibling) {
            nextSiblings.set(child, nextSibling);
          }
        }

        if (node.type === 'inlineCode') {
          inlineCodes.push(node);
        }
      }
    });

    const getBoundaryNode = (
      node: PositionedMarkdownNode,
      side: 'start' | 'end'
    ): PositionedMarkdownNode => {
      let boundary = node;
      let parent = parents.get(boundary);

      while (parent && TRANSPARENT_NODE_TYPES.has(parent.type)) {
        const children = getChildren(parent);
        const edgeChild = side === 'start'
          ? children[0]
          : children[children.length - 1];

        if (edgeChild !== boundary) {
          break;
        }

        boundary = parent;
        parent = parents.get(boundary);
      }

      return boundary;
    };

    const getBoundaryRange = (node: PositionedInlineCodeNode) => {
      let start = getBoundaryNode(node, 'start').position.start.offset;
      let end = getBoundaryNode(node, 'end').position.end.offset;
      let expanded = true;

      while (expanded) {
        expanded = false;

        for (const marker of TRANSPARENT_MARKERS) {
          const isIntrawordUnderscore = marker.includes('_')
            && (
              isWordCharacter(context.sourceCode.text[start - marker.length - 1])
              || isWordCharacter(context.sourceCode.text[end + marker.length])
            );

          if (
            !isIntrawordUnderscore
            && context.sourceCode.text.slice(start - marker.length, start) === marker
            && context.sourceCode.text.slice(end, end + marker.length) === marker
          ) {
            start -= marker.length;
            end += marker.length;
            expanded = true;
            break;
          }
        }
      }

      return { start, end };
    };

    const getAdjacentNode = (
      node: PositionedInlineCodeNode,
      side: 'start' | 'end'
    ): PositionedMarkdownNode | undefined => {
      const boundary = getBoundaryNode(node, side);
      return side === 'start'
        ? previousSiblings.get(boundary)
        : nextSiblings.get(boundary);
    };

    const getVisibleTextCharacter = (
      node: PositionedMarkdownNode,
      side: 'start' | 'end'
    ): string | undefined => {
      if (node.type === 'image' || node.type === 'break') {
        return undefined;
      }

      if (node.type !== 'text') {
        const children = getChildren(node);

        if (children.length > 0) {
          const orderedChildren = side === 'start'
            ? [...children].reverse()
            : children;

          for (const child of orderedChildren) {
            const character = getVisibleTextCharacter(child, side);

            if (character !== undefined) {
              return character;
            }
          }

          return undefined;
        }

        // Unknown/MDX/JSX nodes without textual children: do not guess a text boundary.
        return undefined;
      }

      let value = node.value;
      let stripped = true;

      while (stripped) {
        stripped = false;

        for (const marker of TRANSPARENT_MARKERS) {
          if (
            value.length > marker.length * 2
            && value.startsWith(marker)
            && value.endsWith(marker)
          ) {
            value = value.slice(marker.length, -marker.length);
            stripped = true;
            break;
          }
        }
      }

      if (value.length === 0) {
        return undefined;
      }

      if (side === 'end') {
        return String.fromCodePoint(value.codePointAt(0)!);
      }

      let index = value.length - 1;
      const last = value.charCodeAt(index);
      if (index > 0 && last >= 0xDC00 && last <= 0xDFFF) {
        const previous = value.charCodeAt(index - 1);
        if (previous >= 0xD800 && previous <= 0xDBFF) {
          index--;
        }
      }

      return String.fromCodePoint(value.codePointAt(index)!);
    };

    const getRawBoundaryCharacter = (
      side: 'start' | 'end',
      offset: number
    ): string | undefined => {
      const text = side === 'start'
        ? context.sourceCode.text.slice(Math.max(0, offset - 2), offset)
        : context.sourceCode.text.slice(offset, offset + 2);
      const characters = Array.from(text);

      return side === 'start' ? characters.at(-1) : characters[0];
    };

    const getBoundaryCharacter = (
      node: PositionedInlineCodeNode,
      side: 'start' | 'end',
      offset: number
    ): string => {
      const adjacentNode = getAdjacentNode(node, side);
      const visibleCharacter = adjacentNode
        ? getVisibleTextCharacter(adjacentNode, side)
        : undefined;

      if (visibleCharacter !== undefined) {
        if (TRANSPARENT_MARKER_CHARACTER.test(visibleCharacter)) {
          return getRawBoundaryCharacter(side, offset) ?? visibleCharacter;
        }
        return visibleCharacter;
      }

      if (adjacentNode) {
        // Adjacent non-text node (e.g. MDX expression/JSX) with no visible text boundary.
        // Treat as already-safe boundary to avoid breaking MDX syntax.
        return ' ';
      }

      return getRawBoundaryCharacter(side, offset) ?? '';
    };

    for (const inlineCode of inlineCodes) {
      const { start, end } = getBoundaryRange(inlineCode);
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
      const { start, end } = getBoundaryRange(node);

      if (
        start > 0
        && (
          inlineCodeEnds.has(start)
          || needsSpace(getBoundaryCharacter(node, 'start', start))
        )
      ) {
        report(start);
      }

      if (
        end < context.sourceCode.text.length
        && (
          inlineCodeStarts.has(end)
          || needsSpace(getBoundaryCharacter(node, 'end', end))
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
