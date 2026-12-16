import type { PositionedMarkdownNode } from '../types.js';

export const TRANSPARENT_NODE_TYPES = new Set(['strong', 'emphasis', 'delete']);
export const TRANSPARENT_MARKERS = ['**', '__', '~~', '*', '_'];
export const TRANSPARENT_MARKER_CHARACTER = /[*_~]/u;

export interface InlineTreeIndex {
  parents: WeakMap<PositionedMarkdownNode, PositionedMarkdownNode | null>
  previousSiblings: WeakMap<PositionedMarkdownNode, PositionedMarkdownNode>
  nextSiblings: WeakMap<PositionedMarkdownNode, PositionedMarkdownNode>
}

export interface InlineBoundary {
  start: number
  end: number
  previousSibling: PositionedMarkdownNode | undefined
  nextSibling: PositionedMarkdownNode | undefined
}

export type AdjacentBoundary =
  | { kind: 'text'; character: string }
  | { kind: 'leaf' };

const isWordCharacter = (character: string | undefined): boolean => {
  return character !== undefined && /[\p{L}\p{N}]/u.test(character);
};

export const needsInlineSpace = (character: string): boolean => {
  return !/[\s\p{P}]/u.test(character);
};

export const getNodeChildren = (
  node: PositionedMarkdownNode
): PositionedMarkdownNode[] => {
  if ('children' in node && Array.isArray(node.children)) {
    return node.children as PositionedMarkdownNode[];
  }
  return [];
};

export const createInlineTreeIndex = (): InlineTreeIndex => ({
  parents: new WeakMap(),
  previousSiblings: new WeakMap(),
  nextSiblings: new WeakMap()
});

export const recordInlineTreeNode = (
  tree: InlineTreeIndex,
  node: PositionedMarkdownNode,
  parent: PositionedMarkdownNode | null
): void => {
  tree.parents.set(node, parent);

  const children = getNodeChildren(node);
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (index > 0) {
      tree.previousSiblings.set(child, children[index - 1]);
    }
    if (index + 1 < children.length) {
      tree.nextSiblings.set(child, children[index + 1]);
    }
  }
};

const climbTransparentBoundary = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end',
  parents: WeakMap<PositionedMarkdownNode, PositionedMarkdownNode | null>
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

export const resolveInlineBoundary = (
  node: PositionedMarkdownNode,
  tree: InlineTreeIndex,
  sourceText: string
): InlineBoundary => {
  const startNode = climbTransparentBoundary(node, 'start', tree.parents);
  const endNode = climbTransparentBoundary(node, 'end', tree.parents);
  let start = startNode.position.start.offset;
  let end = endNode.position.end.offset;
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

  return {
    start,
    end,
    previousSibling: tree.previousSiblings.get(startNode),
    nextSibling: tree.nextSiblings.get(endNode)
  };
};

const readTextEdgeCharacter = (
  rawValue: string,
  side: 'start' | 'end'
): string | undefined => {
  let value = rawValue;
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

export const getAdjacentBoundary = (
  node: PositionedMarkdownNode,
  side: 'start' | 'end',
  includeNonTextLeaf = false
): AdjacentBoundary | undefined => {
  if (node.type === 'image' || node.type === 'break') {
    return undefined;
  }

  if (node.type === 'text') {
    const character = readTextEdgeCharacter(node.value, side);
    return character === undefined ? undefined : { kind: 'text', character };
  }

  const children = getNodeChildren(node);
  if (children.length === 0) {
    return includeNonTextLeaf ? { kind: 'leaf' } : undefined;
  }

  if (side === 'start') {
    for (let index = children.length - 1; index >= 0; index--) {
      const boundary = getAdjacentBoundary(children[index], side, includeNonTextLeaf);
      if (boundary !== undefined) {
        return boundary;
      }
    }
    return undefined;
  }

  for (let index = 0; index < children.length; index++) {
    const boundary = getAdjacentBoundary(children[index], side, includeNonTextLeaf);
    if (boundary !== undefined) {
      return boundary;
    }
  }

  return undefined;
};

export const readRawBoundaryCharacter = (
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
