import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch, getApiDownloadUrl } from '../../api/client.js';

const SHELF_FILES = [
  {
    filename: 'students.csv',
    title: 'students.csv',
    kind: 'Sample dataset (CSV)',
    description: 'Fictional Indian college enrollment table across MCA, BCA, BSc, and BCom.',
    bookColor: '#07594A',
  },
  {
    filename: 'departments.csv',
    title: 'departments.csv',
    kind: 'Sample dataset (CSV)',
    description: 'Five college departments, including BA Economics which has zero enrolled students.',
    bookColor: '#6E9B84',
  },
  {
    filename: 'sql-joins-quick-guide.md',
    title: 'SQL Joins Quick Guide',
    kind: 'Offline reference guide',
    description: 'Step-by-step guide explaining INNER JOIN vs LEFT JOIN and COUNT(s.student_id) vs COUNT(*).',
    bookColor: '#C59A52',
  },
];

function BookshelfMesh({ activeIndex, reducedMotion }) {
  const bookRefs = useRef([]);

  useFrame(() => {
    bookRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const targetZ = idx === activeIndex ? 0.24 : 0;
      const targetRotX = idx === activeIndex ? 0.14 : 0;
      if (reducedMotion) {
        mesh.position.z = targetZ;
        mesh.rotation.x = targetRotX;
      } else {
        mesh.position.z += (targetZ - mesh.position.z) * 0.15;
        mesh.rotation.x += (targetRotX - mesh.rotation.x) * 0.15;
      }
    });
  });

  return (
    <group position={[0, -0.15, 0]}>
      {/* Warm wooden shelf plank */}
      <mesh position={[0, -0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.9, 0.14, 1.05]} />
        <meshStandardMaterial color="#B58E62" roughness={0.68} />
      </mesh>
      {/* Left & right dark-teal bookends */}
      <mesh position={[-1.24, -0.22, 0]} castShadow>
        <boxGeometry args={[0.1, 0.68, 0.72]} />
        <meshStandardMaterial color="#18362F" roughness={0.5} />
      </mesh>
      <mesh position={[1.24, -0.22, 0]} castShadow>
        <boxGeometry args={[0.1, 0.68, 0.72]} />
        <meshStandardMaterial color="#18362F" roughness={0.5} />
      </mesh>

      {/* Three upright cloth-bound books + extra reference volumes */}
      {[
        { x: -0.78, h: 1.24, w: 0.34, color: SHELF_FILES[0].bookColor },
        { x: -0.24, h: 1.14, w: 0.34, color: SHELF_FILES[1].bookColor },
        { x: 0.32, h: 1.32, w: 0.38, color: SHELF_FILES[2].bookColor },
      ].map((b, idx) => (
        <group
          key={idx}
          ref={(el) => {
            bookRefs.current[idx] = el;
          }}
          position={[b.x, -0.55 + b.h / 2, 0]}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, 0.82]} />
            <meshStandardMaterial color={b.color} roughness={0.58} />
          </mesh>
          {/* Ivory spine label */}
          <mesh position={[0, 0.22, 0.42]}>
            <boxGeometry args={[b.w * 0.72, 0.24, 0.02]} />
            <meshStandardMaterial color="#FFFDF5" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Decorative small field manual leaning slightly on the right */}
      <mesh position={[0.84, -0.08, 0]} rotation={[0, 0, -0.14]} castShadow>
        <boxGeometry args={[0.26, 0.96, 0.78]} />
        <meshStandardMaterial color="#ECF4E6" roughness={0.7} />
      </mesh>
    </group>
  );
}

function BookshelfStillSvg({ activeIndex }) {
  return (
    <svg width="220" height="160" viewBox="0 0 220 160" aria-hidden="true">
      <rect x="18" y="124" width="184" height="14" rx="4" fill="#B58E62" />
      <rect x="34" y={activeIndex === 0 ? 32 : 40} width="36" height="84" rx="4" fill="#07594A" />
      <rect x="76" y={activeIndex === 1 ? 40 : 48} width="36" height="76" rx="4" fill="#6E9B84" />
      <rect x="118" y={activeIndex === 2 ? 26 : 34} width="40" height="90" rx="4" fill="#C59A52" />
      <rect x="164" y="54" width="24" height="70" rx="3" fill="#ECF4E6" stroke="#C9DBC0" strokeWidth="2" />
    </svg>
  );
}

export default function ResourceShelfModule() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [guideText, setGuideText] = useState('');
  const [loadingGuide, setLoadingGuide] = useState(false);

  const handleDownload = async (filename, idx) => {
    setActiveIndex(idx);
    setDownloadStatus('');
    try {
      const url = getApiDownloadUrl(`/api/roadmaps/exercises/sql-joins/files/${filename}`);
      const token = localStorage.getItem('ca_token');
      const res = await fetch(url, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      setDownloadStatus(`Downloaded ${filename} (${blob.size} bytes).`);
    } catch (err) {
      setDownloadStatus(err.message || `Could not download ${filename}.`);
    }
  };

  const handleToggleGuidePreview = async () => {
    setActiveIndex(2);
    if (guideText) {
      setGuideText('');
      return;
    }
    setLoadingGuide(true);
    try {
      const content = await apiFetch('/api/roadmaps/exercises/sql-joins/files/sql-joins-quick-guide.md');
      setGuideText(typeof content === 'string' ? content : JSON.stringify(content));
    } catch (err) {
      setDownloadStatus(err.message || 'Could not load the SQL joins quick guide.');
    } finally {
      setLoadingGuide(false);
    }
  };

  return (
    <article className="card-sage" id="module-resource-shelf" aria-labelledby="resource-shelf-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel="3D Resource Shelf with downloadable study datasets and SQL guide"
          caption={`Selected: ${SHELF_FILES[activeIndex].title}`}
          cameraPosition={[0, 1.3, 4.0]}
          sizeClass="compact"
          stillFallback={<BookshelfStillSvg activeIndex={activeIndex} />}
        >
          {({ reducedMotion }) => (
            <BookshelfMesh activeIndex={activeIndex} reducedMotion={reducedMotion} />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="resource-shelf-heading" className="section-heading" style={{ marginBottom: 4 }}>
            9. Resource Shelf
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Offline study files for the{' '}
            <Link to="/practice#module-skill-lab">Join two college datasets</Link> exercise.
          </p>

          <ul className="plain-list">
            {SHELF_FILES.map((file, idx) => (
              <li key={file.filename} className="plain-list-item">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                  <div style={{ flex: '1 1 220px' }}>
                    <div style={{ fontWeight: 700 }}>{file.title}</div>
                    <div className="muted-text">{file.kind} — {file.description}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleDownload(file.filename, idx)}
                    >
                      Download {file.filename}
                    </button>
                    {file.filename === 'sql-joins-quick-guide.md' && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={loadingGuide}
                        onClick={handleToggleGuidePreview}
                      >
                        {guideText ? 'Hide guide' : loadingGuide ? 'Loading...' : 'Read guide'}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {downloadStatus && (
            <div className="notice notice-mint" style={{ marginTop: 12 }} aria-live="polite">
              {downloadStatus}
            </div>
          )}

          {guideText && (
            <div className="surface" style={{ marginTop: 12, marginBottom: 0 }}>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.94rem',
                  lineHeight: 1.55,
                }}
              >
                {guideText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
