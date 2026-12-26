import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch } from '../../api/client.js';

const WORKED_SQL = `SELECT d.department_name, COUNT(s.student_id) AS enrolled_students
FROM departments d
LEFT JOIN students s ON d.department_id = s.department_id
GROUP BY d.department_id, d.department_name
ORDER BY d.department_id`;

const DEFAULT_DEPARTMENTS_PREVIEW = [
  { department_id: 1, department_name: 'MCA Computer Applications' },
  { department_id: 2, department_name: 'BCA Computer Applications' },
  { department_id: 3, department_name: 'BSc Data Science' },
  { department_id: 4, department_name: 'BCom Analytics' },
  { department_id: 5, department_name: 'BA Economics' },
];

const DEFAULT_STUDENTS_PREVIEW = [
  { student_id: 101, student_name: 'Aditi Sharma', department_id: 1 },
  { student_id: 102, student_name: 'Rohan Verma', department_id: 2 },
  { student_id: 103, student_name: 'Neha Nair', department_id: 1 },
  { student_id: 104, student_name: 'Vikram Patel', department_id: 3 },
];

function LaptopDatasetMesh({ joined, reducedMotion }) {
  const leftTileRef = useRef();
  const rightTileRef = useRef();

  useFrame(() => {
    const targetLeftX = joined ? -0.34 : -1.25;
    const targetRightX = joined ? 0.34 : 1.25;
    const targetZ = joined ? 1.02 : 1.15;

    if (leftTileRef.current && rightTileRef.current) {
      if (reducedMotion) {
        leftTileRef.current.position.set(targetLeftX, -0.45, targetZ);
        rightTileRef.current.position.set(targetRightX, -0.45, targetZ);
      } else {
        leftTileRef.current.position.x += (targetLeftX - leftTileRef.current.position.x) * 0.12;
        leftTileRef.current.position.z += (targetZ - leftTileRef.current.position.z) * 0.12;
        rightTileRef.current.position.x += (targetRightX - rightTileRef.current.position.x) * 0.12;
        rightTileRef.current.position.z += (targetZ - rightTileRef.current.position.z) * 0.12;
      }
    }
  });

  return (
    <group position={[0, -0.1, 0]}>
      {/* Laptop aluminum base */}
      <mesh position={[0, -0.52, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.1, 1.38]} />
        <meshStandardMaterial color="#B7C2BB" metalness={0.68} roughness={0.3} />
      </mesh>
      {/* Keyboard well */}
      <mesh position={[0, -0.46, -0.25]}>
        <boxGeometry args={[1.76, 0.02, 0.72]} />
        <meshStandardMaterial color="#233732" roughness={0.6} />
      </mesh>
      {/* Individual keyboard key rows */}
      {[-0.45, -0.28, -0.11].map((z, idx) => (
        <mesh key={idx} position={[0, -0.445, z]}>
          <boxGeometry args={[1.64, 0.015, 0.11]} />
          <meshStandardMaterial color="#3A524B" roughness={0.5} />
        </mesh>
      ))}
      {/* Trackpad */}
      <mesh position={[0, -0.46, 0.3]}>
        <boxGeometry args={[0.64, 0.015, 0.36]} />
        <meshStandardMaterial color="#9CA9A1" metalness={0.5} roughness={0.35} />
      </mesh>

      {/* Hinged laptop display */}
      <group position={[0, 0.18, -0.82]} rotation={[-0.22, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.1, 1.32, 0.07]} />
          <meshStandardMaterial color="#223530" metalness={0.35} roughness={0.42} />
        </mesh>
        {/* Screen inner bezel */}
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[1.92, 1.14, 0.015]} />
          <meshStandardMaterial color={joined ? '#ECF4E6' : '#FFFDF5'} roughness={0.55} />
        </mesh>
        {/* SQL result rows on laptop screen */}
        {[0, 1, 2, 3, 4].map((rowIdx) => (
          <mesh key={rowIdx} position={[0, 0.34 - rowIdx * 0.17, 0.055]}>
            <boxGeometry args={[1.55, 0.09, 0.01]} />
            <meshStandardMaterial
              color={
                joined
                  ? rowIdx === 4
                    ? '#C88D2B'
                    : '#07594A'
                  : '#C9DBC0'
              }
              roughness={0.5}
            />
          </mesh>
        ))}
      </group>

      {/* Left dataset tile: departments.csv */}
      <group ref={leftTileRef} position={[-1.25, -0.45, 1.15]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.66, 0.14, 0.44]} />
          <meshStandardMaterial color="#07594A" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[0.48, 0.02, 0.24]} />
          <meshStandardMaterial color="#FFFDF5" roughness={0.7} />
        </mesh>
      </group>

      {/* Right dataset tile: students.csv */}
      <group ref={rightTileRef} position={[1.25, -0.45, 1.15]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.66, 0.14, 0.44]} />
          <meshStandardMaterial color="#7FA993" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[0.48, 0.02, 0.24]} />
          <meshStandardMaterial color="#FFFDF5" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

function LaptopStillSvg({ joined }) {
  return (
    <svg width="230" height="170" viewBox="0 0 230 170" aria-hidden="true">
      <rect x="44" y="18" width="142" height="84" rx="6" fill="#223530" />
      <rect x="52" y="25" width="126" height="68" rx="3" fill={joined ? '#ECF4E6' : '#FFFDF5'} />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x="64"
          y={33 + i * 11}
          width="102"
          height="6"
          rx="2"
          fill={joined ? (i === 4 ? '#C88D2B' : '#07594A') : '#C9DBC0'}
        />
      ))}
      <polygon points="32,108 198,108 212,124 18,124" fill="#B7C2BB" />
      <rect x={joined ? 62 : 24} y="132" width="52" height="22" rx="5" fill="#07594A" />
      <rect x={joined ? 116 : 154} y="132" width="52" height="22" rx="5" fill="#7FA993" />
    </svg>
  );
}

export default function SkillLabModule({
  initialCompleted = false,
  onSampleCompleted,
}) {
  const [sql, setSql] = useState(WORKED_SQL);
  const [showHint, setShowHint] = useState(false);
  const [showSampleData, setShowSampleData] = useState(false);
  const [joined, setJoined] = useState(false);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [sampleCompleted, setSampleCompleted] = useState(initialCompleted);
  const [sampleMessage, setSampleMessage] = useState('');
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    setSampleCompleted(initialCompleted);
  }, [initialCompleted]);

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/practice/state')
      .then((st) => {
        if (!cancelled && st?.completed_samples?.['sql-joins-sample']) {
          setSampleCompleted(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRunSql = async (queryText = sql) => {
    setRunning(true);
    setError('');
    try {
      const res = await apiFetch('/api/roadmaps/exercises/sql-joins/verify', {
        method: 'POST',
        body: JSON.stringify({ sql: queryText }),
      });
      setResult(res);
      setJoined(true);
    } catch (err) {
      setError(err.message || 'Could not run your SQL query.');
    } finally {
      setRunning(false);
    }
  };

  const handleMarkSampleComplete = async () => {
    setMarking(true);
    setSampleMessage('');
    try {
      const res = await apiFetch('/api/practice/sample-complete', {
        method: 'POST',
        body: JSON.stringify({ practice_slug: 'sql-joins-sample' }),
      });
      setSampleCompleted(true);
      setSampleMessage(
        res.already_completed
          ? 'Already marked complete once — progress does not count twice.'
          : 'Sample SQL practice marked complete. Take the short SQL Joins reassessment when ready to update your demonstrated skill level.'
      );
      if (onSampleCompleted) onSampleCompleted(res);
    } catch (err) {
      setSampleMessage(err.message || 'Could not save completion.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <article className="card-sage" id="module-skill-lab" aria-labelledby="skill-lab-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel={
            joined
              ? '3D Skill Lab laptop with joined college dataset tiles'
              : '3D Skill Lab laptop beside departments.csv and students.csv tiles'
          }
          caption={joined ? 'Datasets joined (LEFT JOIN)' : 'Two separate CSV tiles ready to join'}
          cameraPosition={[0, 2.1, 4.1]}
          sizeClass="compact"
          stillFallback={<LaptopStillSvg joined={joined} />}
        >
          {({ reducedMotion }) => (
            <LaptopDatasetMesh joined={joined} reducedMotion={reducedMotion} />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="skill-lab-heading" className="section-heading" style={{ marginBottom: 4 }}>
            4. Skill Lab — Join two college datasets
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            <strong>Skill:</strong> SQL joins · <strong>Time:</strong> 25 min ·{' '}
            <strong>Prerequisites:</strong> Basic SELECT queries.
          </p>
          <p style={{ marginTop: 0 }}>
            <strong>How you know you are finished:</strong> Return one row per department showing how many students enrolled, including <strong>BA Economics with 0 students</strong>.
          </p>

          <div className="action-row" style={{ marginTop: 0, marginBottom: 12 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShowSampleData((v) => !v)}
            >
              {showSampleData ? 'Hide sample data' : 'View sample data'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShowHint((v) => !v)}
            >
              {showHint ? 'Hide hint' : 'Show hint'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setSql(WORKED_SQL)}
            >
              Load worked query
            </button>
          </div>

          {showSampleData && (
            <div className="surface-subtle">
              <p style={{ margin: '0 0 8px 0', fontWeight: 600 }}>
                Sample rows from departments.csv &amp; students.csv
              </p>
              <div className="cards-grid-2">
                <div>
                  <div className="muted-text" style={{ fontWeight: 600 }}>departments.csv</div>
                  <ul className="bullet-list" style={{ marginBottom: 0 }}>
                    {DEFAULT_DEPARTMENTS_PREVIEW.map((d) => (
                      <li key={d.department_id}>
                        {d.department_id}: {d.department_name}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="muted-text" style={{ fontWeight: 600 }}>students.csv (first 4 rows)</div>
                  <ul className="bullet-list" style={{ marginBottom: 0 }}>
                    {DEFAULT_STUDENTS_PREVIEW.map((s) => (
                      <li key={s.student_id}>
                        {s.student_name} (dept {s.department_id})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {showHint && (
            <div className="notice notice-amber">
              Start with <code>FROM departments d</code> and use <code>LEFT JOIN students s ON d.department_id = s.department_id</code>, then count <code>s.student_id</code> (not <code>*</code>) so departments with no matches return <code>0</code>.
            </div>
          )}

          <div className="field-group" style={{ marginBottom: 10 }}>
            <label htmlFor="skill-lab-sql" className="field-label">
              SQL query
            </label>
            <textarea
              id="skill-lab-sql"
              className="textarea"
              rows={4}
              value={sql}
              onChange={(e) => setSql(e.target.value)}
            />
          </div>

          {error && <div className="notice notice-danger">{error}</div>}

          <div className="action-row" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={running}
              onClick={() => handleRunSql(sql)}
            >
              {running ? 'Running join...' : 'Run example join'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={marking}
              onClick={handleMarkSampleComplete}
            >
              {sampleCompleted ? 'Sample practice completed' : 'Mark sample practice complete'}
            </button>
          </div>

          {sampleMessage && (
            <div className="notice notice-mint" style={{ marginTop: 12 }} aria-live="polite">
              {sampleMessage}
            </div>
          )}

          {result && (
            <div className="surface" style={{ marginTop: 14, marginBottom: 0 }} aria-live="polite">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <span className={`status-tag ${result.passed ? 'status-mint' : 'status-amber'}`}>
                  {result.passed ? 'Worked result verified' : 'Check output'}
                </span>
                <span className="muted-text">{result.feedback}</span>
              </div>

              {result.rows && result.rows.length > 0 && (
                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Enrolled students</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r) => (
                      <tr key={r.department_name}>
                        <td data-label="Department">{r.department_name}</td>
                        <td data-label="Enrolled students">
                          <strong>{r.enrolled_students}</strong>
                          {Number(r.enrolled_students) === 0 ? ' (zero-enrollment row included)' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="action-row">
                <Link to="/assessments/sql-joins-reassessment" className="text-link-action">
                  Verify your SQL joins skill with a quick check
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
