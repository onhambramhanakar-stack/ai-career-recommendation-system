import { useEffect, useRef, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { apiFetch } from '../api/client.js';
import CareerCompassModule from '../components/modules/CareerCompassModule.jsx';
import InterestLensModule from '../components/modules/InterestLensModule.jsx';
import AptitudeCheckModule from '../components/modules/AptitudeCheckModule.jsx';
import SkillLabModule from '../components/modules/SkillLabModule.jsx';
import SkillBridgeModule, { SKILL_ASSESSMENT_MAP } from '../components/modules/SkillBridgeModule.jsx';
import ProjectStudioModule from '../components/modules/ProjectStudioModule.jsx';
import LearningTrailModule from '../components/modules/LearningTrailModule.jsx';
import ProgressJournalModule from '../components/modules/ProgressJournalModule.jsx';
import ResourceShelfModule from '../components/modules/ResourceShelfModule.jsx';
import { StudentGuideModuleCard } from '../components/modules/StudentGuideWidget.jsx';

const FILTERS = [
  { key: 'all', label: 'All Modules' },
  { key: 'explore', label: 'Explore' },
  { key: 'practice', label: 'Practice' },
  { key: 'plan', label: 'Plan' },
];

export default function ModulesGalleryPage() {
  const [filter, setFilter] = useState('all');
  const [careers, setCareers] = useState([]);
  const [roadmap, setRoadmap] = useState(undefined);
  const [progress, setProgress] = useState(undefined);
  const [bridgeSkills, setBridgeSkills] = useState(null);
  const [bridgeCareerTitle, setBridgeCareerTitle] = useState('Data Analyst');
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
    Promise.all([
      apiFetch('/api/roadmaps/active').catch(() => ({ roadmap: null })),
      apiFetch('/api/progress').catch(() => null),
      apiFetch('/api/recommendations/current').catch(() => null),
    ]).then(([rmRes, progRes, recRes]) => {
      const evals = recRes?.all_evaluations || [];
      setCareers(
        evals.map((e) => ({
          slug: e.career_slug,
          title: e.title,
          short_tagline: e.short_tagline,
        }))
      );
      setRoadmap(rmRes?.roadmap || null);
      setProgress(progRes || null);

      const lead =
        recRes?.ranked_matches?.[0] ||
        evals.find((e) => e.career_slug === 'data-analyst') ||
        evals[0];
      if (lead) {
        setBridgeCareerTitle(lead.title || 'Data Analyst');
        const rawSkillItems = Array.isArray(lead.raw_evidence?.skills?.skills)
          ? lead.raw_evidence.skills.skills
          : [];
        const combined = [
          ...(lead.what_to_practice || []),
          ...(lead.quick_checks || []),
          ...rawSkillItems,
        ].map((sk) => ({
          skill_slug: sk.skill_slug,
          skill_name: sk.skill_name,
          demonstrated_level: sk.demonstrated_level ?? null,
          self_reported_level: sk.self_reported_level ?? null,
          target_level: sk.target_level ?? 3,
          reassessment_slug:
            sk.recheck_assessment_slug ||
            SKILL_ASSESSMENT_MAP[sk.skill_slug] ||
            'technical-skills',
          practice_title:
            sk.skill_slug === 'sql-joins'
              ? 'Join two college datasets (25 min)'
              : `Practice ${sk.skill_name}`,
          practice_path: '/practice#module-skill-lab',
        }));
        const unique = [];
        const seen = new Set();
        for (const item of combined) {
          if (item.skill_slug && !seen.has(item.skill_slug)) {
            seen.add(item.skill_slug);
            unique.push(item);
          }
        }
        if (unique.length > 0) setBridgeSkills(unique);
      }
    });
  }, []);

  const showExplore = filter === 'all' || filter === 'explore';
  const showPractice = filter === 'all' || filter === 'practice';
  const showPlan = filter === 'all' || filter === 'plan';

  return (
    <AppShell hideGuideDock={filter === 'all'}>
      <header style={{ marginBottom: 24 }}>
        <h1 ref={headingRef} tabIndex={-1} className="page-heading">
          3D Modules Gallery
        </h1>
        <p className="lead-text" style={{ marginBottom: 14 }}>
          Every Career Atlas tool is built around a familiar study object with a working action, a visible result, and a calm still mode when reduced motion is enabled.
        </p>

        <div className="tab-bar" role="tablist" aria-label="Filter 3D modules by category">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`tab-btn${active ? ' active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <p className="muted-text" style={{ marginTop: -8 }}>
          Showing{' '}
          {filter === 'all'
            ? 'all 10 interactive modules (9 study modules + Student Guide)'
            : filter === 'explore'
            ? '3 Explore modules (Career Compass, Interest Lens, Skill Bridge)'
            : filter === 'practice'
            ? '4 Practice modules (Aptitude Check, Skill Lab, Project Studio, Resource Shelf)'
            : '3 Plan modules (Learning Trail, Progress Journal, Student Guide)'}
          .
        </p>
      </header>

      {showExplore && (
        <>
          <CareerCompassModule careers={careers} />
          <InterestLensModule />
        </>
      )}

      {showPractice && (
        <>
          <AptitudeCheckModule />
          <SkillLabModule />
        </>
      )}

      {showExplore && (
        <SkillBridgeModule
          skills={bridgeSkills || undefined}
          careerTitle={bridgeCareerTitle}
        />
      )}

      {showPractice && <ProjectStudioModule />}

      {showPlan && (
        <>
          <LearningTrailModule roadmap={roadmap} onRoadmapUpdated={setRoadmap} />
          <ProgressJournalModule progress={progress} />
        </>
      )}

      {showPractice && <ResourceShelfModule />}

      {(filter === 'all' || filter === 'plan') && <StudentGuideModuleCard />}
    </AppShell>
  );
}
