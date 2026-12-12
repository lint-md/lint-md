import type { LintMdRule, PositionedTextNode, TextRange } from '../types.js';

const DEFAULT_FULL_WIDTH_PUNCTUATION = '，。；：！？、（）【】《》';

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
  const additions = [
    ...toCharacters(options.include),
    ...toCharacters(options.punctuation),
    ...toCharacters(options.additionalPunctuation)
  ];
  const exclusions = [
    ...toCharacters(options.exclude),
    ...toCharacters(options.excludePunctuation)
  ];

  for (const character of additions) {
    punctuation.add(character);
  }
  for (const character of exclusions) {
    punctuation.delete(character);
  }

  return punctuation;
};

const noSpaceAroundFullWidthPunctuation: LintMdRule = {
  meta: {
    name: 'no-space-around-full-width-punctuation'
  },
  create: (context) => {
    const punctuation = createPunctuationSet(context.options);

    const reportRange = (range: TextRange) => {
      context.report({
        range,
        message: '全角标点前后不应有空格，请删除多余空格',
        fix: fixer => fixer.removeRange(range)
      });
    };

    return {
      text: (node: PositionedTextNode) => {
        const { value } = node;

        for (let index = 0; index < value.length;) {
          if (value[index] !== ' ') {
            index++;
            continue;
          }

          let runEnd = index + 1;
          while (value[runEnd] === ' ') {
            runEnd++;
          }

          const previous = index > 0 ? value[index - 1] : undefined;
          const next = runEnd < value.length ? value[runEnd] : undefined;
          const adjacentToPunctuation = (previous !== undefined && punctuation.has(previous))
            || (next !== undefined && punctuation.has(next));

          if (!adjacentToPunctuation) {
            index = runEnd;
            continue;
          }

          let currentRange: TextRange | null = null;
          for (let cursor = index; cursor < runEnd; cursor++) {
            const [start, end] = context.sourceCode.getTextRange(node, cursor, cursor + 1);
            const isLiteralSpace = context.sourceCode.text.slice(start, end) === ' ';

            if (!isLiteralSpace) {
              if (currentRange) {
                reportRange(currentRange);
                currentRange = null;
              }
              continue;
            }

            if (currentRange && currentRange[1] === start) {
              currentRange = [currentRange[0], end];
            }
            else {
              if (currentRange) {
                reportRange(currentRange);
              }
              currentRange = [start, end];
            }
          }

          if (currentRange) {
            reportRange(currentRange);
          }

          index = runEnd;
        }
      }
    };
  }
};

export default noSpaceAroundFullWidthPunctuation;
