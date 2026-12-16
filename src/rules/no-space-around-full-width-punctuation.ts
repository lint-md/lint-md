import type {
  LintMdRule,
  PositionedMarkdownNode,
  PositionedTextNode,
  TextRange
} from '../types.js';
import { traverseMarkdown } from '../utils/traverser.js';

const DEFAULT_FULL_WIDTH_PUNCTUATION = '，。；：！？、（）【】《》';

const UNSAFE_REFERENCE_TYPES = new Set(['shortcut', 'collapsed']);
const EMPHASIS_DELIMITERS = new Set(['*', '_', '~']);

/**
 * `include` / `exclude` are character sets: every string is split into
 * characters, so `include: ['——']` enables the `—` character.
 */
const toCharacters = (value: unknown): string[] => {
  if (typeof value === 'string') {
    return Array.from(value);
  }
  if (Array.isArray(value)) {
    return value.flatMap(item => typeof item === 'string' ? Array.from(item) : []);
  }
  return [];
};

const createPunctuationSet = (options: Record<string, any>): Set<string> => {
  const punctuation = new Set(Array.from(DEFAULT_FULL_WIDTH_PUNCTUATION));

  for (const character of toCharacters(options.include)) {
    punctuation.add(character);
  }
  for (const character of toCharacters(options.exclude)) {
    punctuation.delete(character);
  }

  return punctuation;
};

const isUnsafeReference = (node: PositionedMarkdownNode): boolean => {
  return (node.type === 'linkReference' || node.type === 'imageReference')
    && UNSAFE_REFERENCE_TYPES.has(node.referenceType);
};

/**
 * A bare autolink (`https://example.com/path`, `https://example.com/path(foo)`,
 * `www.example.com`) ends at the first raw whitespace or `<` after it. Deleting
 * a terminating space would extend the URL into the following text, so the text
 * node right after a bare autolink preserves that terminator offset. Angle
 * autolinks (`<...>`) and inline / reference links start with `<` or `[`, so
 * their closing delimiter already terminates the link.
 */
const isBareAutolink = (
  node: PositionedMarkdownNode,
  sourceText: string
): boolean => {
  const segment = sourceText.slice(
    node.position.start.offset,
    node.position.end.offset
  );
  return segment.length > 0
    && !segment.startsWith('<')
    && !segment.startsWith('[');
};

const findFirstAutolinkTerminatorOffset = (
  sourceText: string,
  start: number,
  end: number
): number => {
  for (let offset = start; offset < end; offset++) {
    const character = sourceText[offset];
    if (character === '<' || /\s/u.test(character)) {
      return offset;
    }
  }
  return -1;
};

const collectBareAutolinkTextRanges = (
  ast: PositionedMarkdownNode,
  sourceText: string
): Set<string> => {
  const ranges = new Set<string>();

  traverseMarkdown(ast, {
    enter(node) {
      const children = 'children' in node
        && Array.isArray((node as { children?: unknown }).children)
        ? (node as { children: PositionedMarkdownNode[] }).children
        : [];

      children.forEach((child, index) => {
        const next = children[index + 1];
        if (child.type === 'link'
          && next?.type === 'text'
          && isBareAutolink(child, sourceText)) {
          ranges.add(
            `${next.position.start.offset}:${next.position.end.offset}`
          );
        }
      });
    }
  });

  return ranges;
};

/**
 * Text inside shortcut / collapsed reference links is the reference label.
 * Removing spaces there changes the identifier and breaks resolution, so
 * those text nodes are left untouched.
 */
const collectProtectedTextRanges = (
  ast: PositionedMarkdownNode
): Set<string> => {
  const protectedRanges = new Set<string>();
  let unsafeReferenceDepth = 0;

  traverseMarkdown(ast, {
    enter(node) {
      if (isUnsafeReference(node)) {
        unsafeReferenceDepth++;
      }
      if (unsafeReferenceDepth > 0 && node.type === 'text') {
        protectedRanges.add(
          `${node.position.start.offset}:${node.position.end.offset}`
        );
      }
    },
    leave(node) {
      if (isUnsafeReference(node)) {
        unsafeReferenceDepth--;
      }
    }
  });

  return protectedRanges;
};

const isWhitespace = (character: string | undefined): boolean => {
  return character === undefined || /\s/u.test(character);
};

const isPunctuation = (character: string | undefined): boolean => {
  return character !== undefined && /[\p{P}\p{S}]/u.test(character);
};

const isLeftFlanking = (
  before: string | undefined,
  after: string | undefined
): boolean => {
  return !isWhitespace(after)
    && (!isPunctuation(after) || isWhitespace(before) || isPunctuation(before));
};

const isRightFlanking = (
  before: string | undefined,
  after: string | undefined
): boolean => {
  return !isWhitespace(before)
    && (!isPunctuation(before) || isWhitespace(after) || isPunctuation(after));
};

const canOpen = (
  delimiter: string,
  before: string | undefined,
  after: string | undefined
): boolean => {
  const leftFlanking = isLeftFlanking(before, after);
  return delimiter === '_'
    ? leftFlanking && (!isRightFlanking(before, after) || isPunctuation(before))
    : leftFlanking;
};

const canClose = (
  delimiter: string,
  before: string | undefined,
  after: string | undefined
): boolean => {
  const rightFlanking = isRightFlanking(before, after);
  return delimiter === '_'
    ? rightFlanking && (!isLeftFlanking(before, after) || isPunctuation(after))
    : rightFlanking;
};

const changesDelimiterRole = (
  delimiter: string,
  beforeBefore: string | undefined,
  beforeAfter: string | undefined,
  afterBefore: string | undefined,
  afterAfter: string | undefined
): boolean => {
  return (!canOpen(delimiter, beforeBefore, afterBefore)
    && canOpen(delimiter, beforeAfter, afterAfter))
    || (!canClose(delimiter, beforeBefore, afterBefore)
      && canClose(delimiter, beforeAfter, afterAfter));
};

const noSpaceAroundFullWidthPunctuation: LintMdRule = {
  meta: {
    name: 'no-space-around-full-width-punctuation'
  },
  create: (context) => {
    const punctuation = createPunctuationSet(context.options);
    const protectedTextRanges = collectProtectedTextRanges(context.ast);
    const bareAutolinkTextRanges = collectBareAutolinkTextRanges(
      context.ast,
      context.sourceCode.text
    );

    const reportRange = (range: TextRange) => {
      context.report({
        range,
        message: '全角标点前后不应有空格，请删除多余空格',
        fix: fixer => fixer.removeRange(range)
      });
    };

    /**
     * Removing a space next to `*`, `_` or `~` can turn a literal delimiter
     * into emphasis / strikethrough. Skip those runs when the delimiter's
     * flanking status would change.
     */
    const changesDelimiterSemantics = (
      sourceStart: number,
      sourceEnd: number
    ): boolean => {
      const text = context.sourceCode.text;
      const left = text[sourceStart - 1];
      const right = text[sourceEnd];

      if (left !== undefined && EMPHASIS_DELIMITERS.has(left)) {
        let runStart = sourceStart;
        while (text[runStart - 1] === left) {
          runStart--;
        }
        const before = text[runStart - 1];
        if (changesDelimiterRole(left, before, before, ' ', text[sourceEnd])) {
          return true;
        }
      }

      if (right !== undefined && EMPHASIS_DELIMITERS.has(right)) {
        let runEnd = sourceEnd;
        while (text[runEnd] === right) {
          runEnd++;
        }
        const after = text[runEnd];
        if (changesDelimiterRole(right, ' ', text[sourceStart - 1], after, after)) {
          return true;
        }
      }

      return false;
    };

    return {
      text: (node: PositionedTextNode) => {
        const nodeRange = `${node.position.start.offset}:${node.position.end.offset}`;
        if (protectedTextRanges.has(nodeRange)) {
          return;
        }

        const { value } = node;
        const firstAutolinkTerminatorOffset = bareAutolinkTextRanges.has(nodeRange)
          ? findFirstAutolinkTerminatorOffset(
              context.sourceCode.text,
              node.position.start.offset,
              node.position.end.offset
            )
          : -1;

        // A `[...]` span in plain text that the parser did not resolve to a
        // link may still be an (unresolved) shortcut / collapsed / full
        // reference label, so spaces inside brackets are left untouched.
        const bracketSpans = Array.from(
          value.matchAll(/\[[^[\]]*\]/g),
          match => [match.index, match.index + match[0].length] as const
        );
        let bracketCursor = 0;
        const insideBrackets = (index: number): boolean => {
          while (
            bracketCursor < bracketSpans.length
            && bracketSpans[bracketCursor][1] <= index
          ) {
            bracketCursor++;
          }
          const span = bracketSpans[bracketCursor];
          return span !== undefined && index >= span[0] && index < span[1];
        };

        for (let index = 0; index < value.length;) {
          if (value[index] !== ' ') {
            index++;
            continue;
          }

          let runEnd = index + 1;
          while (value[runEnd] === ' ') {
            runEnd++;
          }

          if (insideBrackets(index)) {
            index = runEnd;
            continue;
          }

          const previous = index > 0 ? value[index - 1] : undefined;
          const next = runEnd < value.length ? value[runEnd] : undefined;
          const adjacentToPunctuation = (previous !== undefined && punctuation.has(previous))
            || (next !== undefined && punctuation.has(next));

          if (!adjacentToPunctuation) {
            index = runEnd;
            continue;
          }

          const literalRanges: TextRange[] = [];
          for (let cursor = index; cursor < runEnd; cursor++) {
            const [start, end] = context.sourceCode.getTextRange(node, cursor, cursor + 1);
            const isLiteralSpace = context.sourceCode.text.slice(start, end) === ' ';

            if (!isLiteralSpace) {
              continue;
            }

            const lastRange = literalRanges[literalRanges.length - 1];
            if (lastRange && lastRange[1] === start) {
              literalRanges[literalRanges.length - 1] = [lastRange[0], end];
            }
            else {
              literalRanges.push([start, end]);
            }
          }

          if (literalRanges.length > 0) {
            const sourceStart = literalRanges[0][0];
            const sourceEnd = literalRanges[literalRanges.length - 1][1];

            if (
              sourceStart !== firstAutolinkTerminatorOffset
              && !changesDelimiterSemantics(sourceStart, sourceEnd)
            ) {
              for (const range of literalRanges) {
                reportRange(range);
              }
            }
          }

          index = runEnd;
        }
      }
    };
  }
};

export default noSpaceAroundFullWidthPunctuation;
