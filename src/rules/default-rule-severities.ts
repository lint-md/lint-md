import { RULE_SEVERITY } from '../types.js';

export const DEFAULT_RULE_SEVERITIES: Readonly<
  Partial<Record<string, RULE_SEVERITY>>
> = {
  'require-trailing-spaces': RULE_SEVERITY.OFF,
  'space-around-link': RULE_SEVERITY.OFF,
  'space-around-inline-code': RULE_SEVERITY.OFF,
  'no-multiple-blank-lines': RULE_SEVERITY.OFF,
  'no-space-around-full-width-punctuation': RULE_SEVERITY.OFF
};
