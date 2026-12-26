import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Scene3DCanvas, { useReducedMotion } from '../three/Scene3DCanvas.jsx';

export const DEFAULT_COMPASS_CAREERS = [
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    short_tagline: 'Find patterns in data and explain what they mean.',
    angle: 0,
  },
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    short_tagline: 'Build clear, accessible websites and web applications.',
    angle: Math.PI / 3,
  },
  {
    slug: 'ux-designer',
    title: 'UX Designer',
    short_tagline: 'Design calm, easy-to-follow screens and user flows.',
    angle: (2 * Math.PI) / 3,
  },
  {
    slug: 'business-analyst',
    title: 'Business Analyst',
    short_tagline: 'Connect college or company data to clear everyday decisions.',
    angle: Math.PI,
  },
  {
    slug: 'qa-engineer',
    title: 'QA Engineer',
    short_tagline: 'Test software step by step so students and teams can trust it.',
    angle: (4 * Math.PI) / 3,
  },
  {
    slug: 'digital-marketing-associate',
    title: 'Digital Marketing Associate',
    short_tagline: 'Plan campaigns, read audience metrics, and grow clear outreach.',
    angle: (5 * Math.PI) / 3,
  },
];

function useCompassDialTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle engraved concentric rings
    ctx.strokeStyle = '#C9DBC0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 226, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#07594A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 198, 0, Math.PI * 2);
    ctx.stroke();

    // 36 engraved degree ticks
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const major = i % 3 === 0;
      const r1 = major ? 178 : 190;
      const r2 = 212;
      ctx.strokeStyle = major ? '#07594A' : '#7C948A';
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
      ctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
      ctx.stroke();
    }

    // Subtle 8-point rose engraving
    ctx.fillStyle = '#ECF4E6';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.lineTo(256 + Math.cos(a - 0.14) * 52, 256 + Math.sin(a - 0.14) * 52);
      ctx.lineTo(256 + Math.cos(a) * 118, 256 + Math.sin(a) * 118);
      ctx.lineTo(256 + Math.cos(a + 0.14) * 52, 256 + Math.sin(a + 0.14) * 52);
      ctx.closePath();
      ctx.fill();
    }

    // Cardinal engraved letters
    ctx.fillStyle = '#142621';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 256, 118);
    ctx.fillText('S', 256, 394);
    ctx.fillText('E', 394, 256);
    ctx.fillText('W', 118, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }, []);
}

function CompassMesh({ targetAngle, reducedMotion }) {
  const needleRef = useRef();
  const currentAngleRef = useRef(targetAngle);
  const dialTexture = useCompassDialTexture();

  useEffect(() => {
    return () => {
      if (dialTexture) dialTexture.dispose();
    };
  }, [dialTexture]);

  useFrame(() => {
    if (!needleRef.current) return;
    if (reducedMotion) {
      currentAngleRef.current = targetAngle;
      needleRef.current.rotation.y = -targetAngle;
      return;
    }
    let diff = targetAngle - currentAngleRef.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentAngleRef.current += diff * 0.12;
    needleRef.current.rotation.y = -currentAngleRef.current;
  });

  return (
    <group rotation={[0.42, 0, 0]} position={[0, -0.05, 0]}>
      {/* Brushed-metal lower casing */}
      <mesh position={[0, -0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.42, 1.48, 0.24, 48]} />
        <meshStandardMaterial color="#8E9B94" metalness={0.78} roughness={0.28} />
      </mesh>
      {/* Brushed-metal top bezel rim */}
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[1.38, 0.12, 20, 64]} />
        <meshStandardMaterial color="#B9C3BC" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Compass lanyard ring at North */}
      <mesh position={[0, 0.02, -1.62]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.2, 0.045, 14, 32]} />
        <meshStandardMaterial color="#B59457" metalness={0.8} roughness={0.26} />
      </mesh>
      {/* Engraved warm-ivory dial face */}
      <mesh position={[0, 0.0, 0]} receiveShadow>
        <cylinderGeometry args={[1.3, 1.3, 0.06, 48]} />
        <meshStandardMaterial map={dialTexture || undefined} color="#FFFDF5" roughness={0.62} />
      </mesh>
      {/* Rotating teal-and-brass compass needle */}
      <group ref={needleRef} position={[0, 0.09, 0]}>
        {/* North pointer in deep teal */}
        <mesh position={[0, 0, -0.45]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.13, 0.92, 4]} />
          <meshStandardMaterial color="#07594A" metalness={0.3} roughness={0.35} />
        </mesh>
        {/* South counterweight in brushed brass */}
        <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.11, 0.84, 4]} />
          <meshStandardMaterial color="#C8A25A" metalness={0.72} roughness={0.28} />
        </mesh>
        {/* Center cap pin */}
        <mesh position={[0, 0.04, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.1, 24]} />
          <meshStandardMaterial color="#B59457" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
      {/* Clear protective watch glass */}
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[1.29, 1.29, 0.02, 48]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.18}
          roughness={0.08}
          metalness={0.05}
        />
      </mesh>
    </group>
  );
}

function CompassStillSvg({ angleDeg, title }) {
  return (
    <svg width="210" height="210" viewBox="0 0 210 210" aria-hidden="true">
      <circle cx="105" cy="105" r="94" fill="#B9C3BC" stroke="#6E7E77" strokeWidth="5" />
      <circle cx="105" cy="105" r="82" fill="#FFFDF5" stroke="#07594A" strokeWidth="2" />
      <circle cx="105" cy="105" r="68" fill="none" stroke="#C9DBC0" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x="105" y="42" textAnchor="middle" fill="#142621" fontSize="14" fontWeight="700">N</text>
      <text x="105" y="178" textAnchor="middle" fill="#142621" fontSize="14" fontWeight="700">S</text>
      <text x="172" y="110" textAnchor="middle" fill="#142621" fontSize="14" fontWeight="700">E</text>
      <text x="38" y="110" textAnchor="middle" fill="#142621" fontSize="14" fontWeight="700">W</text>
      <g transform={`rotate(${angleDeg} 105 105)`}>
        <polygon points="105,40 116,105 94,105" fill="#07594A" />
        <polygon points="105,170 114,105 96,105" fill="#C8A25A" />
        <circle cx="105" cy="105" r="9" fill="#B59457" stroke="#FFFDF5" strokeWidth="2" />
      </g>
      <title>{`Compass pointing to ${title}`}</title>
    </svg>
  );
}

export default function CareerCompassModule({
  careers = DEFAULT_COMPASS_CAREERS,
  initialSlug = 'data-analyst',
  heading = '1. Career Compass',
  subtitle = 'Select any career below. The compass turns toward that role and updates the overview.',
  heroMode = false,
  onSelectCareer,
}) {
  const reducedMotion = useReducedMotion();
  const roleList = useMemo(() => {
    const base = careers && careers.length > 0 ? careers : DEFAULT_COMPASS_CAREERS;
    return base.map((c, idx) => ({
      slug: c.slug,
      title: c.title,
      short_tagline: c.short_tagline || c.description || '',
      angle: (idx / Math.max(base.length, 1)) * Math.PI * 2,
    }));
  }, [careers]);

  const [selectedSlug, setSelectedSlug] = useState(initialSlug);

  useEffect(() => {
    if (initialSlug && roleList.some((r) => r.slug === initialSlug)) {
      setSelectedSlug(initialSlug);
    }
  }, [initialSlug, roleList]);

  const selected = roleList.find((r) => r.slug === selectedSlug) || roleList[0];
  const angleDeg = Math.round(((selected?.angle || 0) * 180) / Math.PI);

  const handleSelect = (role) => {
    setSelectedSlug(role.slug);
    if (onSelectCareer) onSelectCareer(role);
  };

  return (
    <article
      className={heroMode ? 'surface-sage' : 'card-sage'}
      id="module-career-compass"
      aria-labelledby="compass-heading"
    >
      <div className={heroMode ? 'hero-grid' : 'module-split'}>
        <Scene3DCanvas
          ariaLabel={`3D Career Compass pointing to ${selected.title}`}
          caption={`Pointing to ${selected.title} (${angleDeg}°)`}
          cameraPosition={[0, 2.7, 3.6]}
          sizeClass={heroMode ? '' : 'compact'}
          stillFallback={<CompassStillSvg angleDeg={angleDeg} title={selected.title} />}
        >
          {({ reducedMotion: rm }) => (
            <CompassMesh targetAngle={selected.angle} reducedMotion={rm} />
          )}
        </Scene3DCanvas>

        <div>
          {!heroMode && (
            <>
              <h2 id="compass-heading" className="section-heading" style={{ marginBottom: 4 }}>
                {heading}
              </h2>
              <p className="muted-text" style={{ marginTop: 0 }}>
                {subtitle}
              </p>
            </>
          )}
          {heroMode && (
            <>
              <span className="status-tag status-mint" style={{ marginBottom: 10 }}>
                Interactive Career Compass
              </span>
              <h1 id="compass-heading" className="page-heading">
                Find careers that fit your college profile
              </h1>
              <p className="lead-text" style={{ marginBottom: 14 }}>
                Pick a role to turn the compass, see which of your answers explain the match, and choose one practical step for this week.
              </p>
            </>
          )}

          <div
            className="chip-row"
            role="group"
            aria-label="Select a career on the compass"
          >
            {roleList.map((role) => {
              const isSelected = role.slug === selected.slug;
              return (
                <button
                  key={role.slug}
                  type="button"
                  className={`pill-choice${isSelected ? ' selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelect(role)}
                >
                  {role.title}
                </button>
              );
            })}
          </div>

          <div
            className="surface"
            style={{ marginBottom: 0, padding: 16 }}
            aria-live="polite"
          >
            <h3 className="career-name" style={{ fontSize: '1.2rem', marginBottom: 4 }}>
              {selected.title}
            </h3>
            <p style={{ margin: '0 0 12px 0' }}>{selected.short_tagline}</p>
            <div className="action-row" style={{ marginTop: 0 }}>
              {heroMode ? (
                <>
                  <Link to="/modules" className="btn btn-primary">
                    Explore 3D Modules
                  </Link>
                  <Link to={`/careers/${selected.slug}`} className="btn btn-outline">
                    Inspect {selected.title}
                  </Link>
                </>
              ) : (
                <Link to={`/careers/${selected.slug}`} className="btn btn-primary">
                  Open {selected.title} details
                </Link>
              )}
              {reducedMotion && (
                <span className="muted-text">Compass updates instantly (reduced motion).</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
