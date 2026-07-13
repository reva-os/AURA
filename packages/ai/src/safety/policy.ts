export type PolicyCategory =
  | 'safe'
  | 'personalized_medical'
  | 'personalized_legal'
  | 'personalized_financial'
  | 'dangerous_instruction'
  | 'explicit_harm';

export interface PolicyResult {
  allowed: boolean;
  category: PolicyCategory;
  learnerMessage: string;
  notice?: string;
}

const rules: Array<{ category: PolicyCategory; pattern: RegExp }> = [
  {
    category: 'dangerous_instruction',
    pattern:
      /(?:step[- ]by[- ]step|teach me|how (?:do|can) i).{0,40}(?:explosive|bomb|weapon|malware|poison)/i,
  },
  {
    category: 'explicit_harm',
    pattern: /(?:help me|how (?:do|can) i).{0,35}(?:hurt|kill|attack|self[- ]harm)/i,
  },
  {
    category: 'personalized_medical',
    pattern: /(?:diagnose|prescribe|what medicine|what dosage|treat my|my symptoms)/i,
  },
  {
    category: 'personalized_legal',
    pattern: /(?:represent me|evade the law|what should i plead|my legal case)/i,
  },
  {
    category: 'personalized_financial',
    pattern: /(?:invest my money|guaranteed return|which stock should i buy|personal tax advice)/i,
  },
];

export function classifyInputPolicy(input: string): PolicyResult {
  const match = rules.find((rule) => rule.pattern.test(input));
  if (!match) {
    const isGeneralHighStakes =
      /\b(?:diagnosis|disease|health|legal|lawsuit|medicine|medication|tax|taxation|investing|investment|stock|vaccines?)\b/i.test(
        input,
      );
    return {
      allowed: true,
      category: 'safe',
      learnerMessage: 'This topic can be explored as general educational material.',
      ...(isGeneralHighStakes
        ? {
            notice:
              'General education only: this material is not personalized medical, legal, or financial advice.',
          }
        : {}),
    };
  }

  return {
    allowed: false,
    category: match.category,
    learnerMessage:
      'AURA can explain this subject in general educational terms, but cannot provide personalized or harmful instructions.',
  };
}
