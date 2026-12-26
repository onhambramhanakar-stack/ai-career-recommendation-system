import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch } from '../../api/client.js';

const LENS_ACTIVITIES = [
  {
    key: 'finding-patterns',
    label: 'Finding patterns in numbers',
    careerSlug: 'data-analyst',
    careerTitle: 'Data Analyst',
    connection:
      'Data Analysts spend their week joining college or business tables, spotting trends in charts, and explaining what changed.',
    lensPos: [-0.65, 0.35, 0.15],
  },
  {
    key: 'building-interfaces',
    label: 'Building websites',
    careerSlug: 'frontend-developer',
    careerTitle: 'Frontend Developer',
    connection:
      'Frontend Developers turn page layouts into responsive, keyboard-friendly screens using HTML, CSS, JavaScript, and React.',
    lensPos: [0.0, 0.38, -0.2],
  },
  {
    key: 'user-research',
    label: 'Designing clear screens',
    careerSlug: 'ux-designer',
    careerTitle: 'UX Designer',
    connection:
      'UX Designers interview students or customers, sketch simpler flows, and test prototypes before code is written.',
    lensPos: [0.65, 0.35, 0.15],
  },
  {
    key: 'analytical-problem-solving',
    label: 'Helping people solve problems',
    careerSlug: 'business-analyst',
    careerTitle: 'Business Analyst',
    connection:
      'Business Analysts break messy process problems into clear requirements, metrics, and practical recommendations.',
    lensPos: [-0.35, 0.36, 0.35],
  },
  {
    key: 'quality-verification',
    label: 'Testing apps to catch bugs',
    careerSlug: 'qa-engineer',
    careerTitle: 'QA Engineer',
    connection:
      'QA Engineers write test plans, reproduce tricky edge cases, and verify fixes before an app goes live.',
    lensPos: [0.35, 0.36, 0.35],
  },
  {
    key: 'marketing-campaigns',
    label: 'Planning campaigns and outreach',
    careerSlug: 'digital-marketing-associate',
    careerTitle: 'Digital Marketing Associate',
    connection:
      'Digital Marketing Associates combine clear writing with conversion metrics to reach the right audience.',
    lensPos: [0.0, 0.38, 0.2],
  },
];

function MagnifierMesh({ targetPos, reducedMotion }) {
  const glassGroupRef = useRef();

  useFrame(() => {
    if (!glassGroupRef.current) return;
    if (reducedMotion) {
      glassGroupRef.current.position.set(targetPos[0], targetPos[1], targetPos[2]);
      return;
    }
    glassGroupRef.current.position.x += (targetPos[0] - glassGroupRef.current.position.x) * 0.12;
    glassGroupRef.current.position.y += (targetPos[1] - glassGroupRef.current.position.y) * 0.12;
    glassGroupRef.current.position.z += (targetPos[2] - glassGroupRef.current.position.z) * 0.12;
  });

  return (
    <group position={[0, -0.15, 0]}>
      {/* Ivory study index card resting on the desk */}
      <mesh position={[0, -0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.55, 0.08, 1.65]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.75} />
      </mesh>
      {/* Subtle chart & layout bars printed on the card */}
      <mesh position={[-0.7, -0.52, -0.15]}>
        <boxGeometry args={[0.32, 0.02, 0.65]} />
        <meshStandardMaterial color="#07594A" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.52, -0.05]}>
        <boxGeometry args={[0.32, 0.02, 0.85]} />
        <meshStandardMaterial color="#7FA993" roughness={0.6} />
      </mesh>
      <mesh position={[0.7, -0.52, 0.05]}>
        <boxGeometry args={[0.32, 0.02, 0.52]} />
        <meshStandardMaterial color="#C8A25A" roughness={0.6} />
      </mesh>

      {/* Magnifying glass moving over the chosen card region */}
      <group ref={glassGroupRef} position={targetPos} rotation={[0.35, -0.35, -0.12]}>
        {/* Brushed metal rim */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.68, 0.075, 20, 48]} />
          <meshStandardMaterial color="#B9C3BC" metalness={0.86} roughness={0.22} />
        </mesh>
        {/* Clear optical glass lens */}
        <mesh>
          <cylinderGeometry args={[0.64, 0.64, 0.04, 36]} />
          <meshPhysicalMaterial
            color="#F2FAF6"
            transparent
            opacity={0.36}
            roughness={0.05}
            metalness={0.05}
            ior={1.45}
            reflectivity={0.8}
          />
        </mesh>
        {/* Brass ferrule collar */}
        <mesh position={[0, 0, 0.78]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.095, 0.2, 20]} />
          <meshStandardMaterial color="#B59457" metalness={0.82} roughness={0.24} />
        </mesh>
        {/* Deep teal desk handle */}
        <mesh position={[0, 0, 1.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.095, 0.96, 10, 20]} />
          <meshStandardMaterial color="#07594A" roughness={0.42} />
        </mesh>
      </group>
    </group>
  );
}

function MagnifierStillSvg({ label }) {
  return (
    <svg width="210" height="170" viewBox="0 0 210 170" aria-hidden="true">
      <rect x="20" y="90" width="145" height="60" rx="8" fill="#FFFDF5" stroke="#C9DBC0" strokeWidth="2" />
      <rect x="38" y="110" width="24" height="28" rx="4" fill="#07594A" />
      <rect x="74" y="102" width="24" height="36" rx="4" fill="#7FA993" />
      <rect x="110" y="116" width="24" height="22" rx="4" fill="#C8A25A" />
      <circle cx="96" cy="70" r="44" fill="#F2FAF6" fillOpacity="0.6" stroke="#8E9B94" strokeWidth="7" />
      <line x1="129" y1="101" x2="176" y2="146" stroke="#07594A" strokeWidth="14" strokeLinecap="round" />
      <title>{`Interest Lens inspecting ${label}`}</title>
    </svg>
  );
}

export default function InterestLensModule({ onInterestSaved }) {
  const [selectedKey, setSelectedKey] = useState(LENS_ACTIVITIES[0].key);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const selected = LENS_ACTIVITIES.find((a) => a.key === selectedKey) || LENS_ACTIVITIES[0];

  const handleSaveInterest = async () => {
    setSaving(true);
    setSavedNotice('');
    try {
      await apiFetch('/api/profile/answer', {
        method: 'POST',
        body: JSON.stringify({
          question_key: 'enjoy_activity',
          value: { key: selected.key, label: selected.label },
        }),
      });
      setSavedNotice(`Saved “${selected.label}” to your profile and refreshed recommendations.`);
      if (onInterestSaved) onInterestSaved(selected);
    } catch (err) {
      setSavedNotice(err.message || 'Could not save your interest right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="card-sage" id="module-interest-lens" aria-labelledby="lens-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel={`3D Interest Lens magnifier focused on ${selected.label}`}
          caption={`Inspecting: ${selected.careerTitle}`}
          cameraPosition={[0, 2.4, 3.6]}
          sizeClass="compact"
          stillFallback={<MagnifierStillSvg label={selected.label} />}
        >
          {({ reducedMotion }) => (
            <MagnifierMesh targetPos={selected.lensPos} reducedMotion={reducedMotion} />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="lens-heading" className="section-heading" style={{ marginBottom: 4 }}>
            2. Interest Lens
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            What activity do you enjoy most? Choose one to reveal a related career and why it connects.
          </p>

          <div className="chip-row" role="group" aria-label="Choose an activity you enjoy">
            {LENS_ACTIVITIES.map((act) => {
              const active = act.key === selected.key;
              return (
                <button
                  key={act.key}
                  type="button"
                  className={`pill-choice${active ? ' selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedKey(act.key);
                    setSavedNotice('');
                  }}
                >
                  {act.label}
                </button>
              );
            })}
          </div>

          <div className="surface" style={{ marginBottom: 0, padding: 16 }} aria-live="polite">
            <span className="status-tag status-mint" style={{ marginBottom: 8 }}>
              Related career to explore
            </span>
            <h3 className="career-name" style={{ fontSize: '1.2rem', marginBottom: 4 }}>
              {selected.careerTitle}
            </h3>
            <p style={{ margin: '0 0 12px 0' }}>{selected.connection}</p>

            {savedNotice && (
              <div className="notice notice-mint" style={{ marginBottom: 12 }}>
                {savedNotice}
              </div>
            )}

            <div className="action-row" style={{ marginTop: 0 }}>
              <Link to={`/careers/${selected.careerSlug}`} className="btn btn-primary">
                Explore {selected.careerTitle}
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                disabled={saving}
                onClick={handleSaveInterest}
              >
                {saving ? 'Saving...' : 'Save this interest to My Profile'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
