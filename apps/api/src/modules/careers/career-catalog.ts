import type { CourseCareerRecommendationsResponse } from '@aura/shared';

type CareerDomain = CourseCareerRecommendationsResponse['matchedDomain']['id'];
type CareerRegion = CourseCareerRecommendationsResponse['companies'][number]['region'];

interface CourseCareerInput {
  description: string;
  id: string;
  lessons: Array<{ summary: string; title: string }>;
  level: string;
  modules: Array<{ summary: string; title: string }>;
  subject: string;
  title: string;
  topics: string[];
}

interface RoleTemplate {
  id: string;
  jobDescription: string;
  responsibilities: string[];
  skills: string[];
  title: string;
}

interface CatalogCompany {
  careersUrl: string;
  companyFocus: string;
  domains: CareerDomain[];
  headquarters: string;
  id: string;
  name: string;
  region: CareerRegion;
  roleIds?: Partial<Record<CareerDomain, string[]>>;
  specialistDomains?: CareerDomain[];
}

const catalogReviewedAt = '2026-08-13';

const domainDefinitions: Array<{
  foundationalSkills: string[];
  id: CareerDomain;
  keywords: string[];
  label: string;
}> = [
  {
    foundationalSkills: [
      'Cryptography',
      'Network security',
      'TCP/IP',
      'Identity and access management',
      'Linux',
      'Threat analysis',
    ],
    id: 'CYBER_SECURITY',
    keywords: [
      'cryptography',
      'cybersecurity',
      'cyber security',
      'network security',
      'encryption',
      'security protocol',
      'ethical hacking',
      'penetration testing',
      'malware',
      'firewall',
      'threat',
      'vulnerability',
      'public key',
    ],
    label: 'Cybersecurity and network defence',
  },
  {
    foundationalSkills: [
      'Programming fundamentals',
      'Data structures',
      'Algorithms',
      'Git',
      'Testing',
      'API design',
    ],
    id: 'SOFTWARE_ENGINEERING',
    keywords: [
      'software engineering',
      'programming',
      'python',
      'java',
      'javascript',
      'typescript',
      'golang',
      'web development',
      'mobile development',
      'data structure',
      'algorithm',
      'database',
      'api',
    ],
    label: 'Software engineering',
  },
  {
    foundationalSkills: [
      'Python',
      'SQL',
      'Statistics',
      'Data modelling',
      'Machine learning',
      'Data visualization',
    ],
    id: 'DATA_AI',
    keywords: [
      'data science',
      'machine learning',
      'artificial intelligence',
      'generative ai',
      'deep learning',
      'analytics',
      'statistics',
      'data engineering',
      'neural network',
      'natural language processing',
      'computer vision',
      'sql',
    ],
    label: 'Data and artificial intelligence',
  },
  {
    foundationalSkills: [
      'Linux',
      'Cloud fundamentals',
      'Containers',
      'Kubernetes',
      'CI/CD',
      'Infrastructure as code',
    ],
    id: 'CLOUD_DEVOPS',
    keywords: [
      'cloud computing',
      'devops',
      'kubernetes',
      'docker',
      'container',
      'virtualization',
      'site reliability',
      'distributed system',
      'aws',
      'azure',
      'google cloud',
      'terraform',
      'ci cd',
    ],
    label: 'Cloud and platform engineering',
  },
  {
    foundationalSkills: [
      'Problem solving',
      'Technical communication',
      'Programming fundamentals',
      'Data literacy',
      'Testing',
      'Version control',
    ],
    id: 'GENERAL_TECHNOLOGY',
    keywords: [],
    label: 'Technology and digital careers',
  },
];

const roleTemplates: Record<CareerDomain, RoleTemplate[]> = {
  CYBER_SECURITY: [
    {
      id: 'security-analyst',
      jobDescription:
        'Monitor security signals, investigate suspicious activity, assess vulnerabilities, and support incident response across enterprise systems.',
      responsibilities: [
        'Triage alerts and document security incidents',
        'Assess vulnerabilities and recommend remediation',
        'Review logs and network activity for unusual behaviour',
      ],
      skills: ['Network security', 'TCP/IP', 'SIEM', 'Linux', 'Incident response', 'Scripting'],
      title: 'Cybersecurity analyst',
    },
    {
      id: 'network-security-engineer',
      jobDescription:
        'Design, configure, and troubleshoot controls that protect networks, remote access, cloud connections, and application traffic.',
      responsibilities: [
        'Configure firewalls, VPNs, and secure network policies',
        'Investigate connectivity and security events',
        'Harden network services and validate control effectiveness',
      ],
      skills: ['TCP/IP', 'Network security', 'Firewalls', 'VPN', 'IDS/IPS', 'Zero trust'],
      title: 'Network security engineer',
    },
    {
      id: 'cryptography-engineer',
      jobDescription:
        'Build and review systems that use encryption, digital signatures, secure protocols, certificates, and protected key storage.',
      responsibilities: [
        'Implement cryptographic protocols using established libraries',
        'Design certificate and key-management workflows',
        'Review systems for unsafe cryptographic usage',
      ],
      skills: ['Cryptography', 'PKI', 'TLS', 'Key management', 'Secure coding', 'C/C++ or Rust'],
      title: 'Cryptography engineer',
    },
    {
      id: 'security-consultant',
      jobDescription:
        'Assess client environments, translate business risks into security controls, and guide security architecture and remediation programmes.',
      responsibilities: [
        'Perform security assessments and gap analysis',
        'Recommend controls aligned with risk and compliance needs',
        'Present findings to technical and business stakeholders',
      ],
      skills: [
        'Security architecture',
        'Risk assessment',
        'Identity and access management',
        'Cloud security',
        'Technical communication',
      ],
      title: 'Security consultant',
    },
  ],
  SOFTWARE_ENGINEERING: [
    {
      id: 'software-engineer',
      jobDescription:
        'Design, implement, test, and maintain reliable software features while collaborating through code review and iterative delivery.',
      responsibilities: [
        'Translate product requirements into maintainable code',
        'Write automated tests and review changes',
        'Diagnose production issues and improve reliability',
      ],
      skills: [
        'Programming fundamentals',
        'Data structures',
        'Algorithms',
        'Git',
        'Testing',
        'API design',
      ],
      title: 'Software engineer',
    },
    {
      id: 'backend-engineer',
      jobDescription:
        'Develop APIs, services, and data workflows that power products securely and reliably at increasing scale.',
      responsibilities: [
        'Build and document service APIs',
        'Model data and optimize application queries',
        'Add observability, tests, and failure handling',
      ],
      skills: [
        'API design',
        'Databases',
        'Distributed systems',
        'Testing',
        'Cloud fundamentals',
        'Git',
      ],
      title: 'Backend engineer',
    },
  ],
  DATA_AI: [
    {
      id: 'data-analyst',
      jobDescription:
        'Turn business questions into trustworthy analysis, clear metrics, and visual explanations that support decisions.',
      responsibilities: [
        'Clean and query data from multiple sources',
        'Define metrics and validate analytical results',
        'Communicate findings through reports and visualizations',
      ],
      skills: [
        'SQL',
        'Statistics',
        'Data visualization',
        'Python',
        'Spreadsheets',
        'Technical communication',
      ],
      title: 'Data analyst',
    },
    {
      id: 'machine-learning-engineer',
      jobDescription:
        'Develop, evaluate, and operate machine-learning systems that solve measurable product or business problems.',
      responsibilities: [
        'Prepare datasets and train reproducible models',
        'Evaluate model quality, bias, and failure cases',
        'Deploy and monitor model-backed services',
      ],
      skills: [
        'Python',
        'Machine learning',
        'Statistics',
        'Data modelling',
        'Model evaluation',
        'MLOps',
      ],
      title: 'Machine learning engineer',
    },
  ],
  CLOUD_DEVOPS: [
    {
      id: 'cloud-engineer',
      jobDescription:
        'Build and operate secure cloud infrastructure, automate repeatable environments, and support scalable application delivery.',
      responsibilities: [
        'Provision cloud resources through automation',
        'Monitor reliability, cost, and security controls',
        'Support application deployment and incident recovery',
      ],
      skills: [
        'Cloud fundamentals',
        'Linux',
        'Infrastructure as code',
        'Networking',
        'Containers',
        'Observability',
      ],
      title: 'Cloud engineer',
    },
    {
      id: 'site-reliability-engineer',
      jobDescription:
        'Improve service reliability through automation, observability, capacity planning, and disciplined incident response.',
      responsibilities: [
        'Define and monitor service reliability objectives',
        'Automate operational work and deployment controls',
        'Investigate incidents and prevent recurrence',
      ],
      skills: ['Linux', 'Kubernetes', 'CI/CD', 'Scripting', 'Observability', 'Incident response'],
      title: 'Site reliability engineer',
    },
  ],
  GENERAL_TECHNOLOGY: [
    {
      id: 'technology-analyst',
      jobDescription:
        'Investigate business and technical requirements, support solution delivery, and communicate clearly across project teams.',
      responsibilities: [
        'Document requirements and evaluate solution options',
        'Analyze data and support testing',
        'Coordinate findings with technical stakeholders',
      ],
      skills: [
        'Problem solving',
        'Data literacy',
        'Testing',
        'Technical communication',
        'Programming fundamentals',
      ],
      title: 'Technology analyst',
    },
    {
      id: 'graduate-engineer',
      jobDescription:
        'Contribute to software or digital-delivery teams while developing practical engineering, testing, and collaboration skills.',
      responsibilities: [
        'Implement scoped changes with guidance',
        'Test work and document technical decisions',
        'Learn team tools and delivery practices',
      ],
      skills: [
        'Programming fundamentals',
        'Git',
        'Testing',
        'Problem solving',
        'Technical communication',
      ],
      title: 'Graduate technology engineer',
    },
  ],
};

const companies: CatalogCompany[] = [
  {
    careersUrl: 'https://www.tcs.com/careers/india',
    companyFocus:
      'Enterprise technology services spanning cybersecurity, cloud, data, and software engineering.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Mumbai, India',
    id: 'tcs',
    name: 'Tata Consultancy Services',
    region: 'INDIA',
    roleIds: { CYBER_SECURITY: ['security-consultant', 'security-analyst'] },
  },
  {
    careersUrl: 'https://www.infosys.com/careers/',
    companyFocus:
      'Digital consulting and engineering work across security, cloud, data, and enterprise platforms.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Bengaluru, India',
    id: 'infosys',
    name: 'Infosys',
    region: 'INDIA',
    roleIds: { CYBER_SECURITY: ['security-consultant', 'network-security-engineer'] },
  },
  {
    careersUrl: 'https://www.hcltech.com/careers',
    companyFocus:
      'Engineering and managed services for digital workplaces, networks, cloud platforms, and cybersecurity.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Noida, India',
    id: 'hcltech',
    name: 'HCLTech',
    region: 'INDIA',
    roleIds: { CYBER_SECURITY: ['security-analyst', 'network-security-engineer'] },
  },
  {
    careersUrl: 'https://careers.wipro.com/',
    companyFocus:
      'Consulting and technology delivery across cybersecurity, engineering, cloud, and analytics.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Bengaluru, India',
    id: 'wipro',
    name: 'Wipro',
    region: 'INDIA',
    roleIds: { CYBER_SECURITY: ['security-consultant', 'security-analyst'] },
  },
  {
    careersUrl: 'https://www.quickheal.co.in/careers',
    companyFocus:
      'Cybersecurity product development, threat research, endpoint protection, and enterprise security.',
    domains: ['CYBER_SECURITY'],
    headquarters: 'Pune, India',
    id: 'quick-heal',
    name: 'Quick Heal Technologies',
    region: 'INDIA',
    roleIds: { CYBER_SECURITY: ['security-analyst', 'cryptography-engineer'] },
    specialistDomains: ['CYBER_SECURITY'],
  },
  {
    careersUrl: 'https://www.ltimindtree.com/careers/',
    companyFocus:
      'Digital engineering services involving cloud modernization, data, software, and enterprise security.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Mumbai, India',
    id: 'ltimindtree',
    name: 'LTIMindtree',
    region: 'INDIA',
  },
  {
    careersUrl: 'https://www.zoho.com/careers/',
    companyFocus:
      'Product engineering for a broad suite of cloud business applications and developer platforms.',
    domains: ['SOFTWARE_ENGINEERING', 'DATA_AI', 'CLOUD_DEVOPS', 'GENERAL_TECHNOLOGY'],
    headquarters: 'Chennai, India',
    id: 'zoho',
    name: 'Zoho',
    region: 'INDIA',
    specialistDomains: ['SOFTWARE_ENGINEERING'],
  },
  {
    careersUrl: 'https://fractal.ai/careers/',
    companyFocus:
      'Applied artificial intelligence, analytics, decision science, and data engineering.',
    domains: ['DATA_AI', 'SOFTWARE_ENGINEERING', 'GENERAL_TECHNOLOGY'],
    headquarters: 'Mumbai, India',
    id: 'fractal',
    name: 'Fractal',
    region: 'INDIA',
    specialistDomains: ['DATA_AI'],
  },
  {
    careersUrl: 'https://jobs.cisco.com/',
    companyFocus:
      'Networking, secure infrastructure, observability, and cybersecurity products and services.',
    domains: ['CYBER_SECURITY', 'SOFTWARE_ENGINEERING', 'CLOUD_DEVOPS', 'GENERAL_TECHNOLOGY'],
    headquarters: 'San Jose, United States',
    id: 'cisco',
    name: 'Cisco',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['network-security-engineer', 'security-analyst'] },
    specialistDomains: ['CYBER_SECURITY'],
  },
  {
    careersUrl: 'https://www.cloudflare.com/careers/',
    companyFocus:
      'Internet security, application protection, secure networking, and edge cloud infrastructure.',
    domains: ['CYBER_SECURITY', 'SOFTWARE_ENGINEERING', 'CLOUD_DEVOPS'],
    headquarters: 'San Francisco, United States',
    id: 'cloudflare',
    name: 'Cloudflare',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['cryptography-engineer', 'network-security-engineer'] },
    specialistDomains: ['CYBER_SECURITY', 'CLOUD_DEVOPS'],
  },
  {
    careersUrl: 'https://jobs.paloaltonetworks.com/',
    companyFocus:
      'Network, cloud, and security-operations products focused on preventing cyber threats.',
    domains: ['CYBER_SECURITY', 'CLOUD_DEVOPS', 'SOFTWARE_ENGINEERING'],
    headquarters: 'Santa Clara, United States',
    id: 'palo-alto-networks',
    name: 'Palo Alto Networks',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['security-analyst', 'network-security-engineer'] },
    specialistDomains: ['CYBER_SECURITY'],
  },
  {
    careersUrl: 'https://careers.microsoft.com/v2/global/en/home.html',
    companyFocus:
      'Global product engineering across security, cloud platforms, developer tools, data, and AI.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Redmond, United States',
    id: 'microsoft',
    name: 'Microsoft',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['cryptography-engineer', 'security-analyst'] },
  },
  {
    careersUrl: 'https://www.ibm.com/careers',
    companyFocus:
      'Enterprise software, hybrid cloud, security consulting, infrastructure, and artificial intelligence.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Armonk, United States',
    id: 'ibm',
    name: 'IBM',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['security-consultant', 'cryptography-engineer'] },
  },
  {
    careersUrl: 'https://www.amazon.jobs/content/en/teams/amazon-web-services',
    companyFocus:
      'Cloud infrastructure and managed services spanning compute, data, security, networking, and AI.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Seattle, United States',
    id: 'aws',
    name: 'Amazon Web Services',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['security-analyst', 'cryptography-engineer'] },
    specialistDomains: ['CLOUD_DEVOPS'],
  },
  {
    careersUrl: 'https://www.google.com/about/careers/applications/',
    companyFocus:
      'Product and infrastructure engineering across software, cloud, security, data, and AI research.',
    domains: [
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ],
    headquarters: 'Mountain View, United States',
    id: 'google',
    name: 'Google',
    region: 'INTERNATIONAL',
    roleIds: { CYBER_SECURITY: ['cryptography-engineer', 'security-analyst'] },
  },
  {
    careersUrl: 'https://www.databricks.com/company/careers',
    companyFocus: 'Data engineering, analytics, machine learning, and large-scale AI platforms.',
    domains: ['DATA_AI', 'SOFTWARE_ENGINEERING', 'CLOUD_DEVOPS'],
    headquarters: 'San Francisco, United States',
    id: 'databricks',
    name: 'Databricks',
    region: 'INTERNATIONAL',
    specialistDomains: ['DATA_AI'],
  },
];

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replaceAll(/[^a-z0-9+#.]+/g, ' ')
    .trim();

const hasRelatedText = (left: string, right: string) => {
  const normalizedLeft = normalize(left);
  const normalizedRight = normalize(right);
  if (normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft))
    return true;
  const leftWords = new Set(normalizedLeft.split(' ').filter((word) => word.length > 3));
  return normalizedRight
    .split(' ')
    .filter((word) => word.length > 3)
    .some((word) => leftWords.has(word));
};

const unique = (values: string[]) => [
  ...new Set(values.map((value) => value.trim()).filter(Boolean)),
];

const selectDomain = (haystack: string) => {
  let best = domainDefinitions.at(-1)!;
  let bestScore = 0;
  for (const domain of domainDefinitions.slice(0, -1)) {
    const score = domain.keywords.reduce(
      (total, keyword) =>
        total + (haystack.includes(normalize(keyword)) ? keyword.split(' ').length : 0),
      0,
    );
    if (score > bestScore) {
      best = domain;
      bestScore = score;
    }
  }
  return best;
};

const selectRoleTemplates = (company: CatalogCompany, domain: CareerDomain) => {
  const preferredIds = company.roleIds?.[domain];
  const templates = roleTemplates[domain];
  if (!preferredIds) return templates.slice(0, 2);
  return preferredIds
    .map((id) => templates.find((template) => template.id === id))
    .filter((template): template is RoleTemplate => Boolean(template));
};

export function buildCareerRecommendations(
  course: CourseCareerInput,
): CourseCareerRecommendationsResponse {
  const sourceParts = [
    course.title,
    course.subject,
    course.description,
    ...course.modules.flatMap((module) => [module.title, module.summary]),
    ...course.lessons.flatMap((lesson) => [lesson.title, lesson.summary]),
    ...course.topics,
  ];
  const haystack = normalize(sourceParts.join(' '));
  const domain = selectDomain(haystack);
  const inferredSkills = domain.foundationalSkills.filter((skill) =>
    domain.keywords.some(
      (keyword) => hasRelatedText(skill, keyword) && haystack.includes(normalize(keyword)),
    ),
  );
  const courseSkills = unique([...course.topics, ...inferredSkills]).slice(0, 10);
  const effectiveCourseSkills = courseSkills.length
    ? courseSkills
    : domain.foundationalSkills.slice(0, 6);

  const matchingCompanies = companies
    .filter((company) => company.domains.includes(domain.id))
    .sort((left, right) => {
      const specialistDifference =
        Number(Boolean(right.specialistDomains?.includes(domain.id))) -
        Number(Boolean(left.specialistDomains?.includes(domain.id)));
      if (specialistDifference) return specialistDifference;
      return left.name.localeCompare(right.name);
    });
  const balancedCompanies = (['INDIA', 'INTERNATIONAL'] as const).flatMap((region) =>
    matchingCompanies.filter((company) => company.region === region).slice(0, 5),
  );

  return {
    catalogReviewedAt,
    companies: balancedCompanies.map((company) => {
      const specialist = Boolean(company.specialistDomains?.includes(domain.id));
      return {
        careersUrl: company.careersUrl,
        companyFocus: company.companyFocus,
        fit: specialist ? 'STRONG' : 'RELEVANT',
        fitReason: specialist
          ? `${company.name} has a focused ${domain.label.toLowerCase()} practice that aligns directly with this course.`
          : `${company.name} hires across ${domain.label.toLowerCase()} work where this course provides useful foundations.`,
        headquarters: company.headquarters,
        id: company.id,
        name: company.name,
        region: company.region,
        roles: selectRoleTemplates(company, domain.id).map((role) => {
          const courseSkillMatches = role.skills.filter((skill) =>
            effectiveCourseSkills.some((courseSkill) => hasRelatedText(skill, courseSkill)),
          );
          return {
            courseSkillMatches,
            id: role.id,
            jobDescription: role.jobDescription,
            responsibilities: role.responsibilities,
            skills: role.skills,
            skillsToBuild: role.skills.filter((skill) => !courseSkillMatches.includes(skill)),
            title: role.title,
          };
        }),
      };
    }),
    course: {
      id: course.id,
      level: course.level,
      subject: course.subject,
      title: course.title,
    },
    courseSkills: effectiveCourseSkills,
    matchedDomain: { id: domain.id, label: domain.label },
    notice:
      'These are course-to-career matches, not confirmed vacancies. Role descriptions summarize common work in this field; verify current openings and requirements on each official careers site.',
  };
}
