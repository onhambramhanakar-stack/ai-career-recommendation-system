import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import AptitudeCheckModule from '../components/modules/AptitudeCheckModule.jsx';
import SkillLabModule from '../components/modules/SkillLabModule.jsx';
import ProjectStudioModule from '../components/modules/ProjectStudioModule.jsx';
import ResourceShelfModule from '../components/modules/ResourceShelfModule.jsx';

export default function PracticePage() {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <AppShell>
      <header style={{ marginBottom: 24 }}>
        <h1 ref={headingRef} tabIndex={-1} className="page-heading">
          Practice &amp; Skill Studio
        </h1>
        <p className="lead-text" style={{ marginBottom: 14 }}>
          Build real evidence step by step: warm up with aptitude questions, run the offline SQL joins exercise, track project checklists, and download study files.
        </p>
        <div className="action-row" style={{ marginTop: 0 }}>
          <Link to="/assessments" className="btn btn-primary">
            Open full graded assessments
          </Link>
          <Link to="/resources" className="btn btn-outline">
            Browse full resource catalog
          </Link>
        </div>
      </header>

      <SkillLabModule />
      <AptitudeCheckModule />
      <ProjectStudioModule />
      <ResourceShelfModule />
    </AppShell>
  );
}
