import { describe, expect, it } from 'vitest';
import { buildCareerRecommendations } from './career-catalog.js';

const cryptographyCourse = {
  description: 'Learn encryption, secure protocols, and practical network defence.',
  id: '11111111-1111-4111-8111-111111111111',
  lessons: [
    { summary: 'Apply public key encryption and signatures.', title: 'Public key cryptography' },
    { summary: 'Protect traffic and inspect threats.', title: 'Network security controls' },
  ],
  level: 'advanced',
  modules: [{ summary: 'Build secure communication systems.', title: 'Cryptography foundations' }],
  subject: 'Cryptography and Network Security',
  title: 'Cryptography and Network Security',
  topics: ['Encryption', 'Public key cryptography', 'Network security'],
};

describe('course career recommendation matching', () => {
  it('maps a cryptography course to balanced cybersecurity company recommendations', () => {
    const result = buildCareerRecommendations(cryptographyCourse);

    expect(result.matchedDomain.id).toBe('CYBER_SECURITY');
    expect(result.courseSkills).toContain('Network security');
    expect(result.companies.filter((company) => company.region === 'INDIA')).toHaveLength(5);
    expect(result.companies.filter((company) => company.region === 'INTERNATIONAL')).toHaveLength(
      5,
    );
    expect(result.companies.map((company) => company.name)).toEqual(
      expect.arrayContaining(['Quick Heal Technologies', 'Cisco', 'Cloudflare']),
    );
  });

  it('shows course skill matches and remaining role skills separately', () => {
    const result = buildCareerRecommendations(cryptographyCourse);
    const cloudflare = result.companies.find((company) => company.id === 'cloudflare');
    const cryptographyRole = cloudflare?.roles.find((role) => role.id === 'cryptography-engineer');

    expect(cryptographyRole?.courseSkillMatches).toContain('Cryptography');
    expect(cryptographyRole?.skillsToBuild).toContain('PKI');
    expect(cryptographyRole?.skillsToBuild).not.toContain('Cryptography');
  });

  it('falls back to broad technology pathways when no specialist domain is detected', () => {
    const result = buildCareerRecommendations({
      ...cryptographyCourse,
      description: 'Build confidence with useful digital tools.',
      lessons: [],
      modules: [],
      subject: 'Digital foundations',
      title: 'Digital foundations',
      topics: [],
    });

    expect(result.matchedDomain.id).toBe('GENERAL_TECHNOLOGY');
    expect(result.courseSkills).toContain('Problem solving');
    expect(result.companies.length).toBeGreaterThanOrEqual(8);
  });
});
