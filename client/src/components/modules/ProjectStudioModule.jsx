import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch } from '../../api/client.js';

export const PROJECT_STUDIO_BRIEFS = [
  {
    slug: 'college-enrollment-dashboard',
    title: 'College Enrollment Dashboard',
    careerTag: 'Data Analyst',
    effort: '45 min',
    goal: 'Combine department and enrollment tables so college faculty can spot courses with zero or growing admissions in one view.',
    deliverables: [
      'A LEFT JOIN query returning all 5 departments including BA Economics (0 students).',
      'A clean summary table showing total enrollments and percentage share per department.',
      'A short three-bullet note explaining which department needs outreach next semester.',
    ],
    checklist: [
      { id: 'ced-1', label: 'Download students.csv and departments.csv from the Resource Shelf' },
      { id: 'ced-2', label: 'Run the LEFT JOIN query and confirm BA Economics appears with 0' },
      { id: 'ced-3', label: 'Calculate total students and department shares' },
      { id: 'ced-4', label: 'Write a 3-sentence plain-English takeaway for faculty' },
    ],
  },
  {
    slug: 'responsive-campus-page',
    title: 'Responsive Campus Page',
    careerTag: 'Frontend Developer',
    effort: '40 min',
    goal: 'Build a clean single-page college club notice board that stays readable at 360 px mobile width and desktop width without horizontal scrolling.',
    deliverables: [
      'Semantic HTML landmarks (header, nav, main, footer) with visible keyboard focus.',
      'Responsive card stack that shifts from 1 column on phones to 2 columns on desktop.',
      'Accessible event registration form with persistent labels and 44 px buttons.',
    ],
    checklist: [
      { id: 'rcp-1', label: 'Structure headings and landmarks cleanly from h1 to h3' },
      { id: 'rcp-2', label: 'Test layout at 360 px and 1280 px with zero horizontal overflow' },
      { id: 'rcp-3', label: 'Verify every button and link works with Tab and Enter keys' },
      { id: 'rcp-4', label: 'Check color contrast for body text and status tags' },
    ],
  },
  {
    slug: 'registration-test-plan',
    title: 'Registration Test Plan',
    careerTag: 'QA Engineer',
    effort: '35 min',
    goal: 'Write and execute a repeatable test checklist for a college semester registration flow so broken edge cases are caught before launch.',
    deliverables: [
      'Positive and negative test cases for duplicate email, blank grading scale, and skipped steps.',
      'A clear bug report template with exact steps to reproduce, expected result, and actual result.',
      'A regression pass confirming saved drafts survive a browser refresh.',
    ],
    checklist: [
      { id: 'rtp-1', label: 'List 5 happy-path and 5 negative validation cases' },
      { id: 'rtp-2', label: 'Test skipping optional profile steps and resuming after refresh' },
      { id: 'rtp-3', label: 'Confirm idempotent form submission does not double-count records' },
      { id: 'rtp-4', label: 'Document one reproducible issue with clear severity and evidence' },
    ],
  },
];

function NotebookMesh({ checkedCount, totalCount, reducedMotion }) {
  const pencilRef = useRef();

  useFrame(() => {
    if (!pencilRef.current) return;
    const progress = totalCount > 0 ? checkedCount / totalCount : 0;
    const targetZ = -0.35 + progress * 0.72;
    if (reducedMotion) {
      pencilRef.current.position.z = targetZ;
    } else {
      pencilRef.current.position.z += (targetZ - pencilRef.current.position.z) * 0.14;
    }
  });

  return (
    <group position={[0, -0.05, 0]} rotation={[0.42, -0.22, 0]}>
      {/* Deep teal linen notebook cover */}
      <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.14, 2.2]} />
        <meshStandardMaterial color="#07594A" roughness={0.65} />
      </mesh>
      {/* Cream ruled page block */}
      <mesh position={[0.05, 0.01, 0]} receiveShadow>
        <boxGeometry args={[1.76, 0.12, 2.02]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.85} />
      </mesh>
      {/* Metallic spiral binding rings */}
      {[-0.78, -0.46, -0.15, 0.16, 0.47, 0.78].map((z, idx) => (
        <mesh key={idx} position={[-0.96, 0.02, z]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.12, 0.025, 10, 20]} />
          <meshStandardMaterial color="#AEB9B2" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      {/* Checklist lines turning deep teal as checked */}
      {Array.from({ length: totalCount }).map((_, idx) => {
        const done = idx < checkedCount;
        const z = -0.55 + idx * 0.36;
        return (
          <group key={idx} position={[0, 0.085, z]}>
            <mesh position={[-0.52, 0, 0]}>
              <boxGeometry args={[0.16, 0.02, 0.16]} />
              <meshStandardMaterial color={done ? '#07594A' : '#C9DBC0'} roughness={0.5} />
            </mesh>
            <mesh position={[0.14, 0, 0]}>
              <boxGeometry args={[0.96, 0.015, 0.06]} />
              <meshStandardMaterial color={done ? '#07594A' : '#8FA39A'} roughness={0.6} />
            </mesh>
          </group>
        );
      })}
      {/* Wooden study pencil resting along the checklist */}
      <group ref={pencilRef} position={[1.18, 0.08, -0.35]} rotation={[0, 0.12, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 1.35, 6]} />
          <meshStandardMaterial color="#D4A352" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow>
          <coneGeometry args={[0.055, 0.22, 12]} />
          <meshStandardMaterial color="#EBD6B3" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.72, 0]}>
          <cylinderGeometry args={[0.056, 0.056, 0.14, 16]} />
          <meshStandardMaterial color="#D98B8B" roughness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

function NotebookStillSvg({ checkedCount, totalCount }) {
  return (
    <svg width="190" height="175" viewBox="0 0 190 175" aria-hidden="true">
      <rect x="28" y="16" width="128" height="146" rx="8" fill="#07594A" />
      <rect x="40" y="24" width="108" height="130" rx="4" fill="#FFFDF5" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(52, ${42 + i * 26})`}>
          <rect width="14" height="14" rx="3" fill={i < checkedCount ? '#07594A' : '#C9DBC0'} />
          <rect x="22" y="4" width="60" height="6" rx="2" fill={i < checkedCount ? '#07594A' : '#8FA39A'} />
        </g>
      ))}
      <title>{`Project notebook: ${checkedCount} of ${totalCount} checked`}</title>
    </svg>
  );
}

export default function ProjectStudioModule() {
  const [selectedSlug, setSelectedSlug] = useState(PROJECT_STUDIO_BRIEFS[0].slug);
  const [checklists, setChecklists] = useState({});
  const [savingSlug, setSavingSlug] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/practice/state')
      .then((res) => {
        if (!cancelled && res?.checklists) {
          setChecklists(res.checklists);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const brief =
    PROJECT_STUDIO_BRIEFS.find((b) => b.slug === selectedSlug) || PROJECT_STUDIO_BRIEFS[0];
  const checkedItems = checklists[brief.slug] || [];

  const handleToggleItem = async (itemId) => {
    const next = checkedItems.includes(itemId)
      ? checkedItems.filter((id) => id !== itemId)
      : [...checkedItems, itemId];

    setChecklists((prev) => ({ ...prev, [brief.slug]: next }));
    setSavingSlug(brief.slug);
    setStatusMsg('');
    try {
      const res = await apiFetch(`/api/practice/projects/${brief.slug}/checklist`, {
        method: 'PUT',
        body: JSON.stringify({ checked_items: next }),
      });
      setChecklists((prev) => ({ ...prev, [brief.slug]: res.checked_items }));
      setStatusMsg(
        `Saved checklist (${res.checked_items.length} of ${brief.checklist.length} done).`
      );
    } catch (err) {
      setStatusMsg(err.message || 'Could not save checklist change.');
    } finally {
      setSavingSlug('');
    }
  };

  return (
    <article className="card-sage" id="module-project-studio" aria-labelledby="project-studio-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel={`3D college notebook for ${brief.title}`}
          caption={`${brief.title}: ${checkedItems.length}/${brief.checklist.length} checked`}
          cameraPosition={[0, 2.3, 3.8]}
          sizeClass="compact"
          stillFallback={
            <NotebookStillSvg
              checkedCount={checkedItems.length}
              totalCount={brief.checklist.length}
            />
          }
        >
          {({ reducedMotion }) => (
            <NotebookMesh
              checkedCount={checkedItems.length}
              totalCount={brief.checklist.length}
              reducedMotion={reducedMotion}
            />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="project-studio-heading" className="section-heading" style={{ marginBottom: 4 }}>
            6. Project Studio
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Pick a practical college project brief. Your finishing checklist saves automatically.
          </p>

          <div className="chip-row" role="group" aria-label="Choose a project brief">
            {PROJECT_STUDIO_BRIEFS.map((b) => {
              const active = b.slug === brief.slug;
              return (
                <button
                  key={b.slug}
                  type="button"
                  className={`pill-choice${active ? ' selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedSlug(b.slug);
                    setStatusMsg('');
                  }}
                >
                  {b.title}
                </button>
              );
            })}
          </div>

          <div className="surface" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <span className="status-tag status-mint">{brief.careerTag}</span>
              <span className="status-tag status-neutral">Estimated time: {brief.effort}</span>
              <span className="status-tag status-neutral">
                Checklist: {checkedItems.length}/{brief.checklist.length}
              </span>
            </div>

            <h3 className="career-name" style={{ fontSize: '1.2rem', marginBottom: 6 }}>
              {brief.title}
            </h3>
            <p style={{ marginTop: 0 }}>
              <strong>Goal:</strong> {brief.goal}
            </p>

            <p style={{ margin: '0 0 6px 0', fontWeight: 600 }}>Deliverables</p>
            <ul className="bullet-list">
              {brief.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>

            <p style={{ margin: '0 0 8px 0', fontWeight: 600 }}>Checklist for finishing</p>
            <div>
              {brief.checklist.map((item) => {
                const isChecked = checkedItems.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`checklist-item${isChecked ? ' checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={savingSlug === brief.slug}
                      onChange={() => handleToggleItem(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>

            {statusMsg && (
              <p className="muted-text" style={{ margin: '8px 0 0' }} aria-live="polite">
                {statusMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
