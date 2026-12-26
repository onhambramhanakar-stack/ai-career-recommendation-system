import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';

export const SKILL_ASSESSMENT_MAP = {
  'sql-joins': 'sql-joins-reassessment',
  'data-storytelling': 'data-storytelling-check',
  'requirements-analysis': 'requirements-check',
  'react-ui': 'react-ui-check',
  'software-testing': 'qa-testing-check',
  'ui-wireframing': 'ux-wireframing-check',
  'campaign-analytics': 'marketing-analytics-check',
};

const DEFAULT_BRIDGE_SKILLS = [
  {
    skill_slug: 'sql-joins',
    skill_name: 'SQL joins',
    demonstrated_level: 1,
    self_reported_level: 2,
    target_level: 3,
    reassessment_slug: 'sql-joins-reassessment',
    practice_title: 'Join two college datasets (25 min)',
    practice_path: '/practice#module-skill-lab',
  },
  {
    skill_slug: 'spreadsheets',
    skill_name: 'Spreadsheets & pivot tables',
    demonstrated_level: 3,
    self_reported_level: 3,
    target_level: 3,
    reassessment_slug: 'technical-skills',
    practice_title: 'Build a college enrollment summary table',
    practice_path: '/practice#module-project-studio',
  },
  {
    skill_slug: 'data-storytelling',
    skill_name: 'Data storytelling',
    demonstrated_level: null,
    self_reported_level: null,
    target_level: 2,
    reassessment_slug: 'data-storytelling-check',
    practice_title: 'Try a quick Data Storytelling check',
    practice_path: '/assessments/data-storytelling-check',
  },
];

function BridgeMesh({ filledPlanks, totalPlanks, isUnknown, reducedMotion }) {
  const plankRefs = useRef([]);

  useFrame(() => {
    plankRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const shouldBeUp = !isUnknown && idx < filledPlanks;
      const targetY = shouldBeUp ? 0.02 : -0.22;
      if (reducedMotion) {
        mesh.position.y = targetY;
      } else {
        mesh.position.y += (targetY - mesh.position.y) * 0.14;
      }
    });
  });

  const count = Math.max(totalPlanks, 1);

  return (
    <group position={[0, -0.1, 0]}>
      {/* Sage valley base */}
      <mesh position={[0, -0.68, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.24, 1.8]} />
        <meshStandardMaterial color="#D9E7D3" roughness={0.85} />
      </mesh>
      {/* Left stone pier (Your demonstrated level) */}
      <mesh position={[-1.45, -0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.85, 1.1]} />
        <meshStandardMaterial color="#7C948A" roughness={0.75} />
      </mesh>
      {/* Right stone pier (Career target level) */}
      <mesh position={[1.45, -0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.85, 1.1]} />
        <meshStandardMaterial color="#07594A" roughness={0.62} />
      </mesh>
      {/* Curved side arch cables */}
      {[-0.44, 0.44].map((z, idx) => (
        <mesh key={idx} position={[0, -0.04, z]} rotation={[0, 0, 0]} castShadow>
          <torusGeometry args={[1.18, 0.04, 12, 32, Math.PI]} />
          <meshStandardMaterial color="#B59457" metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      {/* Bridge planks proportional to target level */}
      {Array.from({ length: count }).map((_, idx) => {
        const x = -0.82 + (idx / Math.max(count - 1, 1)) * 1.64;
        const filled = !isUnknown && idx < filledPlanks;
        return (
          <mesh
            key={idx}
            ref={(el) => {
              plankRefs.current[idx] = el;
            }}
            position={[x, filled ? 0.02 : -0.22, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.52 / count, 0.1, 0.88]} />
            <meshStandardMaterial
              color={isUnknown ? '#D8DFD4' : filled ? '#07594A' : '#E2BA6F'}
              roughness={0.55}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function BridgeStillSvg({ demonstrated, target }) {
  const isUnknown = demonstrated === null || demonstrated === undefined;
  return (
    <svg width="230" height="150" viewBox="0 0 230 150" aria-hidden="true">
      <rect x="14" y="66" width="38" height="62" rx="4" fill="#7C948A" />
      <rect x="178" y="66" width="38" height="62" rx="4" fill="#07594A" />
      <path d="M52 68 Q115 24 178 68" fill="none" stroke="#B59457" strokeWidth="4" />
      {Array.from({ length: Math.max(target, 1) }).map((_, i) => {
        const w = 114 / Math.max(target, 1) - 4;
        const x = 56 + i * (114 / Math.max(target, 1));
        const fill = isUnknown ? '#D8DFD4' : i < demonstrated ? '#07594A' : '#E2BA6F';
        return <rect key={i} x={x} y="66" width={w} height="12" rx="3" fill={fill} />;
      })}
    </svg>
  );
}

export default function SkillBridgeModule({
  skills = DEFAULT_BRIDGE_SKILLS,
  careerTitle = 'Data Analyst',
}) {
  const skillList = skills && skills.length > 0 ? skills : DEFAULT_BRIDGE_SKILLS;
  const [selectedSlug, setSelectedSlug] = useState(skillList[0].skill_slug);

  const selected = skillList.find((s) => s.skill_slug === selectedSlug) || skillList[0];
  const isUnknown =
    selected.demonstrated_level === null || selected.demonstrated_level === undefined;
  const target = Number(selected.target_level || 3);
  const demonstrated = isUnknown ? 0 : Number(selected.demonstrated_level);
  const gap = isUnknown ? null : Math.max(0, target - demonstrated);

  return (
    <article className="card-sage" id="module-skill-bridge" aria-labelledby="skill-bridge-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel={`3D Skill Bridge for ${selected.skill_name}`}
          caption={
            isUnknown
              ? `${selected.skill_name}: level unknown (target ${target}/4)`
              : `${selected.skill_name}: demonstrated ${demonstrated}/4 → target ${target}/4`
          }
          cameraPosition={[0, 1.5, 4.1]}
          sizeClass="compact"
          stillFallback={<BridgeStillSvg demonstrated={selected.demonstrated_level} target={target} />}
        >
          {({ reducedMotion }) => (
            <BridgeMesh
              filledPlanks={Math.min(demonstrated, target)}
              totalPlanks={target}
              isUnknown={isUnknown}
              reducedMotion={reducedMotion}
            />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="skill-bridge-heading" className="section-heading" style={{ marginBottom: 4 }}>
            5. Skill Bridge
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Compare your demonstrated level against the {careerTitle} target for each required skill.
          </p>

          <div className="chip-row" role="group" aria-label="Select a skill to inspect">
            {skillList.map((sk) => {
              const active = sk.skill_slug === selected.skill_slug;
              return (
                <button
                  key={sk.skill_slug}
                  type="button"
                  className={`pill-choice${active ? ' selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setSelectedSlug(sk.skill_slug)}
                >
                  {sk.skill_name}
                </button>
              );
            })}
          </div>

          <div className="surface" style={{ marginBottom: 0, padding: 16 }} aria-live="polite">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span className={`status-tag ${isUnknown ? 'status-neutral' : gap === 0 ? 'status-mint' : 'status-amber'}`}>
                {isUnknown
                  ? 'Demonstrated level: Not assessed yet'
                  : gap === 0
                  ? `Target met (${demonstrated}/${target})`
                  : `Practice gap (${demonstrated}/${target} demonstrated)`}
              </span>
              {selected.self_reported_level != null && (
                <span className="status-tag status-neutral">
                  Self-reported: {selected.self_reported_level}/4
                </span>
              )}
            </div>

            {isUnknown ? (
              <>
                <p style={{ margin: '0 0 12px 0' }}>
                  We do not have a measured assessment for <strong>{selected.skill_name}</strong> yet. Take a short skill check so Career Atlas can verify your level.
                </p>
                <div className="action-row" style={{ marginTop: 0 }}>
                  <Link
                    to={`/assessments/${selected.reassessment_slug || 'technical-skills'}`}
                    className="btn btn-primary"
                  >
                    Try a quick check
                  </Link>
                </div>
              </>
            ) : gap > 0 ? (
              <>
                <p style={{ margin: '0 0 12px 0' }}>
                  Your demonstrated level is <strong>{demonstrated}/4</strong> and {careerTitle} targets <strong>{target}/4</strong>. Practice first, then verify your improvement with a quick reassessment.
                </p>
                <div className="action-row" style={{ marginTop: 0 }}>
                  <Link
                    to={selected.practice_path || '/practice#module-skill-lab'}
                    className="btn btn-primary"
                  >
                    {selected.practice_title || `Practice ${selected.skill_name}`}
                  </Link>
                  <Link
                    to={`/assessments/${selected.reassessment_slug || 'technical-skills'}`}
                    className="btn btn-outline"
                  >
                    Take skill reassessment
                  </Link>
                </div>
              </>
            ) : (
              <p style={{ margin: 0 }}>
                You already meet the {careerTitle} target ({demonstrated}/{target}) for{' '}
                <strong>{selected.skill_name}</strong> based on your saved assessment evidence.
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
