import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch } from '../../api/client.js';
import { useStudentGuide } from '../../context/StudentGuideContext.jsx';

function TrailMesh({ statuses, activeIdx, reducedMotion }) {
  const markerRef = useRef();
  const count = Math.max(statuses.length, 1);

  const getStonePos = (idx) => {
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const x = -1.35 + t * 2.7;
    const z = Math.sin(t * Math.PI * 1.4) * 0.42;
    return [x, -0.45, z];
  };

  const targetPos = getStonePos(Math.min(activeIdx, count - 1));

  useFrame((state) => {
    if (!markerRef.current) return;
    const bob = reducedMotion ? 0 : Math.sin(state.clock.getElapsedTime() * 3) * 0.05;
    if (reducedMotion) {
      markerRef.current.position.set(targetPos[0], 0.05, targetPos[2]);
    } else {
      markerRef.current.position.x += (targetPos[0] - markerRef.current.position.x) * 0.12;
      markerRef.current.position.y += (0.08 + bob - markerRef.current.position.y) * 0.14;
      markerRef.current.position.z += (targetPos[2] - markerRef.current.position.z) * 0.12;
    }
  });

  return (
    <group position={[0, -0.05, 0]}>
      {/* Warm desk trail mat */}
      <mesh position={[0, -0.62, 0]} receiveShadow>
        <boxGeometry args={[3.9, 0.12, 1.8]} />
        <meshStandardMaterial color="#ECF4E6" roughness={0.85} />
      </mesh>

      {/* Stepping stones */}
      {statuses.map((st, idx) => {
        const [x, y, z] = getStonePos(idx);
        const color =
          st === 'Complete' ? '#07594A' : st === 'Next' ? '#D6A448' : '#D5E0D0';
        return (
          <group key={idx} position={[x, y, z]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.3, 0.34, 0.18, 28]} />
              <meshStandardMaterial color={color} roughness={0.55} />
            </mesh>
            {st === 'Complete' && (
              <mesh position={[0, 0.11, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.03, 20]} />
                <meshStandardMaterial color="#FFFDF5" roughness={0.5} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Animated brass & teal learning marker pin */}
      <group ref={markerRef} position={[targetPos[0], 0.08, targetPos[2]]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <sphereGeometry args={[0.18, 20, 20]} />
          <meshStandardMaterial color="#07594A" roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.0, 0]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[0.14, 0.34, 20]} />
          <meshStandardMaterial color="#B59457" metalness={0.75} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}

function TrailStillSvg({ statuses, activeIdx }) {
  return (
    <svg width="240" height="145" viewBox="0 0 240 145" aria-hidden="true">
      <rect x="12" y="28" width="216" height="94" rx="14" fill="#ECF4E6" stroke="#C9DBC0" />
      <path d="M40 82 Q120 42 200 82" fill="none" stroke="#B59457" strokeWidth="3" strokeDasharray="5 5" />
      {statuses.map((st, i) => {
        const cx = statuses.length === 1 ? 120 : 42 + (i / (statuses.length - 1)) * 156;
        const cy = 82 - Math.sin((i / Math.max(statuses.length - 1, 1)) * Math.PI) * 20;
        const fill = st === 'Complete' ? '#07594A' : st === 'Next' ? '#D6A448' : '#C9DBC0';
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r="14" fill={fill} />
            {i === activeIdx && <circle cx={cx} cy={cy - 22} r="8" fill="#07594A" stroke="#FFFDF5" strokeWidth="2" />}
          </g>
        );
      })}
    </svg>
  );
}

export default function LearningTrailModule({ roadmap: propRoadmap, onRoadmapUpdated }) {
  const [roadmap, setRoadmap] = useState(propRoadmap || null);
  const [loading, setLoading] = useState(!propRoadmap);
  const [busyId, setBusyId] = useState(null);
  const [building, setBuilding] = useState(false);
  const [feedback, setFeedback] = useState('');
  const guide = useStudentGuide();

  useEffect(() => {
    if (propRoadmap !== undefined) {
      setRoadmap(propRoadmap);
      setLoading(false);
      return;
    }
    let cancelled = false;
    apiFetch('/api/roadmaps/active')
      .then((res) => {
        if (!cancelled) setRoadmap(res.roadmap || null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [propRoadmap]);

  const milestones = roadmap?.milestones || [];
  const nextIndex = milestones.findIndex((m) => !m.is_completed);

  const statuses =
    milestones.length > 0
      ? milestones.map((m, idx) => {
          if (m.is_completed) return 'Complete';
          if (idx === nextIndex) return 'Next';
          return 'Upcoming';
        })
      : ['Next', 'Upcoming', 'Upcoming'];

  const markerIdx =
    milestones.length === 0
      ? 0
      : nextIndex === -1
      ? milestones.length - 1
      : nextIndex;

  const handleComplete = async (milestone) => {
    setBusyId(milestone.id);
    setFeedback('');
    try {
      const res = await apiFetch(`/api/roadmaps/milestones/${milestone.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: `trail-milestone-${milestone.id}`,
        }),
      });
      setRoadmap(res.roadmap);
      if (onRoadmapUpdated) onRoadmapUpdated(res.roadmap);
      setFeedback(
        res.already_completed
          ? `“${milestone.title}” was already complete — progress stayed accurate without counting twice.`
          : `Saved “${milestone.title}” as Complete and moved your Learning Trail marker forward.`
      );
    } catch (err) {
      setFeedback(err.message || 'Could not mark task complete.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveDefaultPlan = async () => {
    setBuilding(true);
    setFeedback('');
    try {
      const res = await apiFetch('/api/roadmaps/build', {
        method: 'POST',
        body: JSON.stringify({ career_slug: 'data-analyst' }),
      });
      setRoadmap(res.roadmap);
      if (onRoadmapUpdated) onRoadmapUpdated(res.roadmap);
      guide?.triggerPlanSavedNod(res.roadmap?.career_title || 'Data Analyst');
      setFeedback('Saved your Data Analyst plan. Your next unfinished task is ready below.');
    } catch (err) {
      setFeedback(err.message || 'Could not create plan.');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <article className="card-sage" id="module-learning-trail" aria-labelledby="trail-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel="3D Learning Trail with stepping stones and progress marker"
          caption={
            roadmap
              ? `${roadmap.completed_count} of ${roadmap.total_count} tasks complete`
              : 'Save a plan to track your stepping stones'
          }
          cameraPosition={[0, 2.2, 3.8]}
          sizeClass="compact"
          stillFallback={<TrailStillSvg statuses={statuses} activeIdx={markerIdx} />}
        >
          {({ reducedMotion }) => (
            <TrailMesh statuses={statuses} activeIdx={markerIdx} reducedMotion={reducedMotion} />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="trail-heading" className="section-heading" style={{ marginBottom: 4 }}>
            7. Learning Trail
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Follow your ordered tasks from <strong>Complete</strong> to <strong>Next</strong> to <strong>Upcoming</strong>. The marker moves once completion saves.
          </p>

          {loading ? (
            <div className="surface">Loading your Learning Trail...</div>
          ) : !roadmap ? (
            <div className="surface" style={{ marginBottom: 0 }}>
              <p style={{ marginTop: 0 }}>
                You do not have a saved learning plan yet. Save a plan for Data Analyst or pick any role in Explore Careers to activate your trail.
              </p>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={building}
                  onClick={handleSaveDefaultPlan}
                >
                  {building ? 'Saving plan...' : 'Save Data Analyst plan'}
                </button>
                <Link to="/explore" className="btn btn-outline">
                  Explore Careers
                </Link>
              </div>
            </div>
          ) : (
            <div className="surface" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
                <strong>{roadmap.career_title} plan</strong>
                <span className="status-tag status-mint">
                  {roadmap.completed_count} / {roadmap.total_count} complete ({roadmap.progress_percent}%)
                </span>
              </div>

              {feedback && (
                <div className="notice notice-mint" aria-live="polite">
                  {feedback}
                </div>
              )}

              <ul className="plain-list">
                {milestones.map((m, idx) => {
                  const stateLabel = statuses[idx];
                  const tagClass =
                    stateLabel === 'Complete'
                      ? 'status-mint'
                      : stateLabel === 'Next'
                      ? 'status-amber'
                      : 'status-neutral';
                  return (
                    <li key={m.id} className="plain-list-item">
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <div>
                          <span className={`status-tag ${tagClass}`} style={{ marginRight: 8 }}>
                            {stateLabel}
                          </span>
                          <strong>
                            {m.sort_order}. {m.title}
                          </strong>
                          <div className="muted-text" style={{ marginTop: 4 }}>
                            Skill: {m.skill_name} · {m.effort_minutes} min
                          </div>
                        </div>
                        <button
                          type="button"
                          className={m.is_completed ? 'btn btn-outline' : 'btn btn-primary'}
                          disabled={busyId === m.id}
                          onClick={() => handleComplete(m)}
                        >
                          {busyId === m.id
                            ? 'Saving...'
                            : m.is_completed
                            ? 'Completed (saved)'
                            : 'Mark complete'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
