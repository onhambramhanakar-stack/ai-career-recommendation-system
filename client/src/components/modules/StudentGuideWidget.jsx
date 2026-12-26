import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas, { useReducedMotion } from '../three/Scene3DCanvas.jsx';
import { useStudentGuide } from '../../context/StudentGuideContext.jsx';

function GuideCharacterMesh({ pose, reducedMotion }) {
  const headRef = useRef();
  const armRef = useRef();
  const rootRef = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (reducedMotion) {
      if (headRef.current) headRef.current.rotation.x = 0;
      if (armRef.current) armRef.current.rotation.z = pose === 'wave' ? 0.55 : -0.15;
      if (rootRef.current) rootRef.current.position.y = -0.15;
      return;
    }

    if (rootRef.current) {
      rootRef.current.position.y = -0.15 + Math.sin(t * 1.6) * 0.025;
    }

    if (headRef.current) {
      const targetX = pose === 'nod' ? Math.sin(t * 9) * 0.24 : 0;
      headRef.current.rotation.x += (targetX - headRef.current.rotation.x) * 0.18;
    }

    if (armRef.current) {
      const targetZ = pose === 'wave' ? 0.7 + Math.sin(t * 10) * 0.35 : -0.18;
      armRef.current.rotation.z += (targetZ - armRef.current.rotation.z) * 0.18;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.15, 0]}>
      {/* Warm ivory desk stand */}
      <mesh position={[0, -0.72, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.78, 0.85, 0.12, 32]} />
        <meshStandardMaterial color="#ECF4E6" roughness={0.65} />
      </mesh>
      {/* Torso (college sweater in deep teal) */}
      <mesh position={[0, -0.18, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.44, 0.85, 24]} />
        <meshStandardMaterial color="#07594A" roughness={0.55} />
      </mesh>
      {/* Woven sage campus scarf */}
      <mesh position={[0, 0.24, 0]} castShadow>
        <torusGeometry args={[0.3, 0.085, 16, 32]} />
        <meshStandardMaterial color="#B9D7B0" roughness={0.7} />
      </mesh>
      {/* Left resting arm holding notebook */}
      <mesh position={[-0.46, -0.14, 0.08]} rotation={[0.2, 0, 0.2]} castShadow>
        <capsuleGeometry args={[0.095, 0.44, 8, 16]} />
        <meshStandardMaterial color="#07594A" roughness={0.55} />
      </mesh>
      {/* Mini study notebook in left hand */}
      <mesh position={[-0.48, -0.34, 0.24]} rotation={[0.3, 0.25, 0]} castShadow>
        <boxGeometry args={[0.28, 0.34, 0.05]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.5} />
      </mesh>
      {/* Articulated right arm (waves on first visit) */}
      <group ref={armRef} position={[0.42, 0.14, 0]}>
        <mesh position={[0.14, -0.22, 0]} rotation={[0, 0, 0.28]} castShadow>
          <capsuleGeometry args={[0.095, 0.44, 8, 16]} />
          <meshStandardMaterial color="#07594A" roughness={0.55} />
        </mesh>
        <mesh position={[0.24, -0.46, 0]} castShadow>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshStandardMaterial color="#E5B993" roughness={0.55} />
        </mesh>
      </group>
      {/* Head (nods when plan is saved) */}
      <group ref={headRef} position={[0, 0.56, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.31, 24, 24]} />
          <meshStandardMaterial color="#E5B993" roughness={0.55} />
        </mesh>
        {/* Hair cap */}
        <mesh position={[0, 0.07, -0.04]} castShadow>
          <sphereGeometry args={[0.315, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshStandardMaterial color="#1F2B28" roughness={0.8} />
        </mesh>
        {/* Glasses rims */}
        <mesh position={[-0.1, 0.02, 0.28]}>
          <torusGeometry args={[0.065, 0.012, 10, 20]} />
          <meshStandardMaterial color="#152824" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[0.1, 0.02, 0.28]}>
          <torusGeometry args={[0.065, 0.012, 10, 20]} />
          <meshStandardMaterial color="#152824" metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function StudentGuideStill({ pose }) {
  return (
    <svg width="150" height="140" viewBox="0 0 150 140" aria-hidden="true">
      <ellipse cx="75" cy="126" rx="46" ry="8" fill="#DCECE3" />
      <rect x="46" y="70" width="58" height="52" rx="18" fill="#07594A" />
      <rect x="48" y="66" width="54" height="12" rx="6" fill="#B9D7B0" />
      <circle cx="75" cy="44" r="22" fill="#E5B993" />
      <path d="M53 42c0-14 10-22 22-22s22 8 22 22c-6-6-13-8-22-8s-16 2-22 8Z" fill="#1F2B28" />
      <circle cx="67" cy="46" r="5" fill="none" stroke="#152824" strokeWidth="2" />
      <circle cx="83" cy="46" r="5" fill="none" stroke="#152824" strokeWidth="2" />
      <path d="M68 55c4 3 10 3 14 0" fill="none" stroke="#152824" strokeWidth="2" strokeLinecap="round" />
      <path
        d={pose === 'wave' ? 'M102 82 L124 54' : 'M102 82 L116 106'}
        stroke="#07594A"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StudentGuideModuleCard() {
  const { hidden, pose, message, setGuideHidden, triggerWave, triggerPlanSavedNod } = useStudentGuide();
  const reducedMotion = useReducedMotion();

  return (
    <article className="card-sage" id="module-student-guide" aria-labelledby="guide-mod-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div>
          <h2 id="guide-mod-heading" className="section-heading" style={{ marginBottom: 2 }}>
            10. Student Guide
          </h2>
          <p className="muted-text" style={{ margin: 0 }}>
            Optional 3D guide that waves on your first visit and nods when you save a plan.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setGuideHidden(!hidden)}
        >
          {hidden ? 'Show guide' : 'Hide guide'}
        </button>
      </div>

      {hidden ? (
        <div className="surface" style={{ marginBottom: 0 }}>
          <p style={{ margin: 0 }}>
            Student Guide is hidden across pages. Select <strong>Show guide</strong> whenever you want it back.
          </p>
        </div>
      ) : (
        <div className="module-split">
          <Scene3DCanvas
            ariaLabel={`3D Student Guide character (${pose} pose)`}
            caption={
              reducedMotion
                ? 'Still pose'
                : pose === 'wave'
                ? 'Waving hello'
                : pose === 'nod'
                ? 'Nodding — plan saved'
                : 'Ready to help'
            }
            sizeClass="compact"
            cameraPosition={[0, 0.4, 3.2]}
            stillFallback={<StudentGuideStill pose={pose} />}
          >
            {({ reducedMotion: rm }) => <GuideCharacterMesh pose={pose} reducedMotion={rm} />}
          </Scene3DCanvas>

          <div>
            <p style={{ marginTop: 0 }}>{message}</p>
            <p className="muted-text">
              {reducedMotion
                ? 'Reduced motion is active, so the guide stays in a calm still pose.'
                : 'Test both motions below or hide the guide permanently from any page.'}
            </p>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => triggerWave('Hello! Ready to check which careers fit your profile.')}
              >
                Wave hello
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => triggerPlanSavedNod('Data Analyst')}
              >
                Preview plan-saved nod
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export default function StudentGuideDock() {
  const { hidden, pose, message, setGuideHidden } = useStudentGuide();
  const reducedMotion = useReducedMotion();

  if (hidden) {
    return (
      <div className="student-guide-dock">
        <button
          type="button"
          className="text-link-action"
          onClick={() => setGuideHidden(false)}
        >
          Show Student Guide
        </button>
      </div>
    );
  }

  return (
    <aside className="student-guide-dock" aria-label="Student Guide">
      <div className="student-guide-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 260px' }}>
          <div style={{ width: 92, height: 84, flexShrink: 0 }}>
            <Scene3DCanvas
              ariaLabel="Student Guide character"
              sizeClass="mini"
              cameraPosition={[0, 0.35, 3.3]}
              stillFallback={<StudentGuideStill pose={pose} />}
              forceStill={reducedMotion}
            >
              {({ reducedMotion: rm }) => <GuideCharacterMesh pose={pose} reducedMotion={rm} />}
            </Scene3DCanvas>
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
              Student Guide{' '}
              <span className="muted-text" style={{ fontWeight: 500 }}>
                ({reducedMotion ? 'still pose' : pose === 'wave' ? 'waving' : pose === 'nod' ? 'nodding' : 'here to help'})
              </span>
            </div>
            <p className="muted-text" style={{ margin: '2px 0 0' }}>
              {message}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setGuideHidden(true)}
        >
          Hide guide
        </button>
      </div>
    </aside>
  );
}
