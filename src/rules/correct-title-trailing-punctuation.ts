import type { LintMdRule, PositionedTextNode } from '../types.js';
import { getTextNodes } from '../utils/get-text-nodes.js';

const FORBIDDEN_PUNCTUATIONS = ['.', ',', ';', ':', '。', '，', '；', '：', '~', '*', '`'];

const correctTitleTrailingPunctuation: LintMdRule = {
  meta: {
    name: 'correct-title-trailing-punctuation',
  },
  create: (context) => {
    return {
      heading: (node) => {
        const lastTextNode = getTextNodes(node)
          .filter((item): item is PositionedTextNode => item.type !== 'inlineCode')
          .reverse()
          .find(item => item.value.trimEnd().length > 0);
        if (lastTextNode) {
          const val: string = lastTextNode.value.trimEnd();

          let endPos: number;

          for (endPos = val.length - 1; endPos >= 0; endPos--) {
            const currentCharacter = val[endPos];

            if (!FORBIDDEN_PUNCTUATIONS.includes(currentCharacter)) {
              // 当前字符是标点，且合法，退出循环
              break;
            }
          }

          if (endPos < val.length - 1) {
            context.report({
              loc: node.position,
              message: '标题末尾不允许出现不规范的标点符号',
              // 只删除末尾标点对应的原文，保留标题中的转义与 HTML 实体
              fix: fixer => fixer.removeRange(
                context.sourceCode.getTextRange(lastTextNode, endPos + 1, lastTextNode.value.length)
              )
            });
          }
        }
      }
    };
  }
};

export default correctTitleTrailingPunctuation;
