import { z } from 'zod';

export const careerRegionSchema = z.enum(['INDIA', 'INTERNATIONAL']);

export const careerRoleSchema = z.object({
  courseSkillMatches: z.array(z.string()),
  id: z.string().min(1),
  jobDescription: z.string().min(20),
  responsibilities: z.array(z.string().min(5)).min(2).max(5),
  skills: z.array(z.string().min(1)).min(3).max(10),
  skillsToBuild: z.array(z.string()),
  title: z.string().min(2),
});

export const careerCompanyRecommendationSchema = z.object({
  careersUrl: z.url(),
  companyFocus: z.string().min(10),
  fit: z.enum(['STRONG', 'RELEVANT']),
  fitReason: z.string().min(20),
  headquarters: z.string().min(2),
  id: z.string().min(1),
  name: z.string().min(2),
  region: careerRegionSchema,
  roles: z.array(careerRoleSchema).min(1).max(4),
});

export const courseCareerRecommendationsResponseSchema = z.object({
  catalogReviewedAt: z.iso.date(),
  companies: z.array(careerCompanyRecommendationSchema),
  course: z.object({
    id: z.uuid(),
    level: z.string(),
    subject: z.string(),
    title: z.string(),
  }),
  courseSkills: z.array(z.string()),
  matchedDomain: z.object({
    id: z.enum([
      'CYBER_SECURITY',
      'SOFTWARE_ENGINEERING',
      'DATA_AI',
      'CLOUD_DEVOPS',
      'GENERAL_TECHNOLOGY',
    ]),
    label: z.string(),
  }),
  notice: z.string(),
});

export type CourseCareerRecommendationsResponse = z.infer<
  typeof courseCareerRecommendationsResponseSchema
>;
