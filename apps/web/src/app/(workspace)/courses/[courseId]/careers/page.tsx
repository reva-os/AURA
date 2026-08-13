'use client';

import { courseCareerRecommendationsResponseSchema } from '@aura/shared';
import type { CourseCareerRecommendationsResponse } from '@aura/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  ExternalLink,
  Globe2,
  LoaderCircle,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageFrame } from '../../../../../components/page-frame';
import { useAuth } from '../../../../../features/auth/auth-context';

type RegionFilter = 'ALL' | 'INDIA' | 'INTERNATIONAL';
type Company = CourseCareerRecommendationsResponse['companies'][number];

const regionLabels: Record<RegionFilter, string> = {
  ALL: 'All companies',
  INDIA: 'India',
  INTERNATIONAL: 'International',
};

function CompanyRecommendation({
  company,
  expandFirstRole,
}: {
  company: Company;
  expandFirstRole: boolean;
}) {
  return (
    <article className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-white">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--cloud)] font-bold text-[var(--teal)]">
            {company.name
              .split(' ')
              .slice(0, 2)
              .map((word) => word[0])
              .join('')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.025em]">{company.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--muted)]">
                  <MapPin size={14} aria-hidden="true" />
                  {company.headquarters}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  company.fit === 'STRONG'
                    ? 'bg-[var(--saffron)]/20 text-[#7b5618]'
                    : 'bg-[var(--cloud)] text-[var(--teal)]'
                }`}
              >
                {company.fit === 'STRONG' ? 'Strong match' : 'Relevant match'}
              </span>
            </div>
            <p className="mt-4 leading-6 text-[var(--muted)]">{company.companyFocus}</p>
          </div>
        </div>

        <div className="mt-5 border-l-2 border-[var(--teal)] pl-4">
          <p className="utility-type text-[0.68rem] uppercase tracking-[0.13em] text-[var(--teal)]">
            Why AURA matched it
          </p>
          <p className="mt-1.5 text-sm leading-6">{company.fitReason}</p>
        </div>
      </div>

      <div className="border-t border-[var(--line)] px-5 sm:px-6">
        {company.roles.map((role, index) => (
          <details
            className="group border-b border-[var(--line)] last:border-b-0"
            key={role.id}
            open={expandFirstRole && index === 0}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold marker:content-none">
              <span className="flex items-center gap-2.5">
                <BriefcaseBusiness size={17} className="text-[var(--indigo)]" aria-hidden="true" />
                {role.title}
              </span>
              <ChevronDown
                size={17}
                className="shrink-0 text-[var(--muted)] transition group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="pb-5 pl-0 sm:pl-7">
              <p className="text-sm leading-6 text-[var(--muted)]">{role.jobDescription}</p>

              <p className="mt-4 text-sm font-semibold">Typical responsibilities</p>
              <ul className="mt-2 space-y-2 text-sm text-[var(--muted)]">
                {role.responsibilities.map((responsibility) => (
                  <li className="flex gap-2" key={responsibility}>
                    <Check
                      size={15}
                      className="mt-0.5 shrink-0 text-[var(--teal)]"
                      aria-hidden="true"
                    />
                    {responsibility}
                  </li>
                ))}
              </ul>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="utility-type text-[0.68rem] uppercase tracking-[0.12em] text-[var(--teal)]">
                    Covered by this course
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {role.courseSkillMatches.length ? (
                      role.courseSkillMatches.map((skill) => (
                        <span
                          className="rounded-full bg-[var(--cloud)] px-2.5 py-1 text-xs font-semibold text-[var(--teal)]"
                          key={skill}
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-[var(--muted)]">Foundational course match</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="utility-type text-[0.68rem] uppercase tracking-[0.12em] text-[#9a681a]">
                    Skills to build next
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {role.skillsToBuild.map((skill) => (
                      <span
                        className="rounded-full border border-[var(--saffron)]/45 px-2.5 py-1 text-xs font-semibold text-[#7b5618]"
                        key={skill}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </details>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-[var(--line)] bg-[var(--cloud)]/55 px-5 py-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
          {company.region === 'INDIA' ? <Building2 size={14} /> : <Globe2 size={14} />}
          {company.region === 'INDIA' ? 'India' : 'International'}
        </span>
        <a
          href={company.careersUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-sm font-bold text-[var(--indigo)] hover:text-[var(--teal)]"
        >
          Open official careers <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export default function CourseCareersPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { request } = useAuth();
  const [region, setRegion] = useState<RegionFilter>('ALL');
  const [search, setSearch] = useState('');
  const recommendations = useQuery({
    queryFn: async () =>
      courseCareerRecommendationsResponseSchema.parse(
        await request(`/courses/${courseId}/career-recommendations`),
      ),
    queryKey: ['course', courseId, 'career-recommendations'],
  });

  const filteredCompanies = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (recommendations.data?.companies ?? []).filter((company) => {
      if (region !== 'ALL' && company.region !== region) return false;
      if (!query) return true;
      return [
        company.name,
        company.companyFocus,
        company.headquarters,
        ...company.roles.flatMap((role) => [role.title, ...role.skills]),
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [recommendations.data?.companies, region, search]);

  if (recommendations.isLoading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-[var(--muted)]" role="status">
        <span className="flex items-center gap-3">
          <LoaderCircle className="animate-spin" /> Mapping course skills to careers…
        </span>
      </div>
    );
  }

  if (!recommendations.data) {
    return (
      <PageFrame eyebrow="Career map" title="Career recommendations unavailable">
        <p className="text-[var(--danger)]">{recommendations.error?.message}</p>
        <Link
          className="mt-5 inline-flex items-center gap-2 font-bold text-[var(--indigo)]"
          href={`/courses/${courseId}`}
        >
          <ArrowLeft size={16} /> Back to course
        </Link>
      </PageFrame>
    );
  }

  const data = recommendations.data;
  return (
    <PageFrame
      eyebrow="Course career map"
      title={`Where ${data.course.title} can lead`}
      description="Explore companies and role families connected to the skills in this course."
      action={
        <Link
          href={`/courses/${courseId}`}
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--line)] bg-white px-3.5 text-sm font-bold text-[var(--indigo)]"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Course
        </Link>
      }
    >
      <section
        className="relative overflow-hidden rounded-[var(--radius-md)] bg-[var(--indigo-deep)] px-5 py-6 text-white sm:px-7"
        aria-labelledby="career-signal-title"
      >
        <div
          className="absolute bottom-0 left-0 top-0 w-1.5 bg-[var(--saffron)]"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="utility-type flex items-center gap-2 text-xs uppercase tracking-[0.13em] text-white/60">
              <Sparkles size={15} className="text-[var(--saffron)]" aria-hidden="true" />
              Course signal
            </p>
            <h2 className="mt-2 text-2xl font-semibold" id="career-signal-title">
              {data.matchedDomain.label}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">
              AURA matched the course subject, modules, lessons, and topic graph to this career
              field.
            </p>
          </div>
          <div className="lg:max-w-md">
            <p className="utility-type text-[0.68rem] uppercase tracking-[0.12em] text-white/55">
              Skills detected in your course
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {data.courseSkills.map((skill) => (
                <span
                  className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white"
                  key={skill}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-7" aria-labelledby="company-matches-title">
        <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="utility-type text-xs uppercase tracking-[0.14em] text-[var(--teal)]">
              India + global
            </p>
            <h2
              className="mt-2 text-2xl font-semibold tracking-[-0.03em]"
              id="company-matches-title"
            >
              Company and role matches
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {filteredCompanies.length} of {data.companies.length} companies shown
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div
              className="inline-flex rounded-[var(--radius-sm)] border border-[var(--line)] bg-white p-1"
              aria-label="Filter companies by region"
            >
              {(Object.keys(regionLabels) as RegionFilter[]).map((option) => (
                <button
                  className={`rounded-[0.35rem] px-3 py-2 text-sm font-semibold ${
                    region === option
                      ? 'bg-[var(--indigo)] text-white'
                      : 'text-[var(--muted)] hover:bg-[var(--cloud)]'
                  }`}
                  key={option}
                  onClick={() => setRegion(option)}
                  type="button"
                  aria-pressed={region === option}
                >
                  {regionLabels[option]}
                </button>
              ))}
            </div>
            <label className="relative block min-w-56">
              <span className="sr-only">Search companies, roles, or skills</span>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                size={16}
                aria-hidden="true"
              />
              <input
                className="h-full min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-white py-2 pl-9 pr-3 text-sm"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search roles or skills"
                type="search"
                value={search}
              />
            </label>
          </div>
        </div>

        {filteredCompanies.length ? (
          <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
            {filteredCompanies.map((company, index) => (
              <CompanyRecommendation
                company={company}
                expandFirstRole={index === 0}
                key={company.id}
              />
            ))}
          </div>
        ) : (
          <div className="mt-5 border border-dashed border-[var(--line)] bg-white p-8 text-center">
            <h3 className="font-semibold">No matches in this view</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">Try another region or search term.</p>
          </div>
        )}
      </section>

      <aside className="mt-7 flex gap-3 border-t border-[var(--line)] pt-5 text-sm leading-6 text-[var(--muted)]">
        <Globe2 className="mt-0.5 shrink-0 text-[var(--teal)]" size={18} aria-hidden="true" />
        <p>
          {data.notice} Catalog links reviewed{' '}
          {new Date(`${data.catalogReviewedAt}T00:00:00`).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
          .
        </p>
      </aside>
    </PageFrame>
  );
}
