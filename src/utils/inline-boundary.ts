import type { PositionedMarkdownNode } from '../types.js';
import { traverseMarkdown } from './traverser.js';

export const TRANSPARENT_NODE_TYPES = new Set(['strong', 'emphasis', 'delete']);
export const TRANSPARENT_MARKERS = ['**', '__', '~~', '*', '_'];
export const TRANSPARENT_MARKER_CHARACTER = /[*_~]/u;

const UNSAFE_REFERENCE_TYPES = new Set(['shortcut', 'collapsed']);

export const needsInlineSpace = (character: string): boolean => {
  return !/[\s\p{P}]/u.test(character);
};

const isWordCharacter = (character: string | undefined): boolean => {
  return character !== undefined && /[\p{L}\p{N}]/u.test(character);
};

export const getNodeChildren = (
  node: PositionedMarkdownNode
): PositionedMarkdownNode[] => {
  if ('children' in node && Array.isArray(node.children)) {
    return node.children as PositionedMarkdownNode[];
  }
  return [];
};

export const isUnsafeReferenceNode = (
  node: PositionedMarkdownNode
): boolean => {
  return (node.type === 'linkReference' || node.type === 'imageReference')
    && UNSAFE_REFERENCE_TYPES.has(node.referenceType);
};

export const getVisibleTextCharacter = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end',
  leafFallback?: string
): string | undefined => {
  if (node.type === 'image' || node.type === 'break') {
    return undefined;
  }

  if (node.type !== 'text') {
    const children = getNodeChildren(node);

    if (children.length > 0) {
      const orderedChildren = side === 'start'
        ? [...children].reverse()
        : children;

      for (const child of orderedChildren) {
        const character = getVisibleTextCharacter(child, side, leafFallback);

        if (character !== undefined) {
          return character;
        }
      }

      return undefined;
    }

    return leafFallback;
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

export const getRawBoundaryCharacter = (
  sourceText: string,
  side: 'start' | 'end',
  offset: number
): string | undefined => {
  const text = side === 'start'
    ? sourceText.slice(Math.max(0, offset - 2), offset)
    : sourceText.slice(offset, offset + 2);
  const characters = Array.from(text);

  return side === 'start' ? characters.at(-1) : characters[0];
};

export const createInlineBoundaryIndex = (
  ast: PositionedMarkdownNode,
  sourceText: string,
  onEnter?: (node: PositionedMarkdownNode) => void
) => {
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

  traverseMarkdown(ast, {
    enter(node, parent) {
      parents.set(node, parent);

      const children = getNodeChildren(node);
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

      onEnter?.(node);
    }
  });

  const getBoundaryNode = (
    node: PositionedMarkdownNode,
    side: 'start' | 'end'
  ): PositionedMarkdownNode => {
    let boundary = node;
    let parent = parents.get(boundary);

    while (parent && TRANSPARENT_NODE_TYPES.has(parent.type)) {
      const children = getNodeChildren(parent);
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

  const getBoundaryRange = (node: PositionedMarkdownNode) => {
    let start = getBoundaryNode(node, 'start').position.start.offset;
    let end = getBoundaryNode(node, 'end').position.end.offset;
    let expanded = true;

    while (expanded) {
      expanded = false;

      for (const marker of TRANSPARENT_MARKERS) {
        const isIntrawordUnderscore = marker.includes('_')
          && (
            isWordCharacter(sourceText[start - marker.length - 1])
            || isWordCharacter(sourceText[end + marker.length])
          );

        if (
          !isIntrawordUnderscore
          && sourceText.slice(start - marker.length, start) === marker
          && sourceText.slice(end, end + marker.length) === marker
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
    node: PositionedMarkdownNode,
    side: 'start' | 'end'
  ): PositionedMarkdownNode | undefined => {
    const boundary = getBoundaryNode(node, side);
    return side === 'start'
      ? previousSiblings.get(boundary)
      : nextSiblings.get(boundary);
  };

  const isInsideUnsafeReference = (node: PositionedMarkdownNode): boolean => {
    let current = parents.get(node);

    while (current) {
      if (isUnsafeReferenceNode(current)) {
        return true;
      }
      current = parents.get(current);
    }

    return false;
  };

  return {
    getBoundaryNode,
    getBoundaryRange,
    getAdjacentNode,
    isInsideUnsafeReference
  };
};
