import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';
import { apiFetch } from '../../api/client.js';

function OpenJournalMesh({ entriesCount, reducedMotion }) {
  const ribbonRef = useRef();

  useFrame((state) => {
    if (!ribbonRef.current || reducedMotion) return;
    ribbonRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 1.4) * 0.05;
  });

  const leftRows = Math.min(Math.max(entriesCount, 1), 4);

  return (
    <group position={[0, -0.1, 0]} rotation={[0.42, 0, 0]}>
      {/* Deep teal hardcover binding (left & right boards) */}
      <mesh position={[-0.88, -0.1, 0]} rotation={[0, 0, 0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.1, 1.95]} />
        <meshStandardMaterial color="#07594A" roughness={0.62} />
      </mesh>
      <mesh position={[0.88, -0.1, 0]} rotation={[0, 0, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.1, 1.95]} />
        <meshStandardMaterial color="#07594A" roughness={0.62} />
      </mesh>
      {/* Cream open page spreads */}
      <mesh position={[-0.82, 0.0, 0]} rotation={[0, 0, 0.08]} receiveShadow>
        <boxGeometry args={[1.5, 0.1, 1.78]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.85} />
      </mesh>
      <mesh position={[0.82, 0.0, 0]} rotation={[0, 0, -0.08]} receiveShadow>
        <boxGeometry args={[1.5, 0.1, 1.78]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.85} />
      </mesh>
      {/* Left page ruled task entries */}
      {Array.from({ length: leftRows }).map((_, idx) => (
        <mesh key={idx} position={[-0.82, 0.09, -0.48 + idx * 0.32]} rotation={[0, 0, 0.08]}>
          <boxGeometry args={[1.08, 0.015, 0.08]} />
          <meshStandardMaterial color="#07594A" roughness={0.5} />
        </mesh>
      ))}
      {/* Right page skill verification bars */}
      {[0, 1, 2].map((idx) => (
        <mesh key={idx} position={[0.82, 0.09, -0.38 + idx * 0.36]} rotation={[0, 0, -0.08]}>
          <boxGeometry args={[1.05 - idx * 0.16, 0.015, 0.1]} />
          <meshStandardMaterial color={idx < 2 ? '#7FA993' : '#D6A448'} roughness={0.55} />
        </mesh>
      ))}
      {/* Woven bookmark ribbon */}
      <mesh ref={ribbonRef} position={[0.04, 0.08, 0.48]}>
        <boxGeometry args={[0.12, 0.02, 1.35]} />
        <meshStandardMaterial color="#B59457" roughness={0.65} />
      </mesh>
    </group>
  );
}

function JournalStillSvg({ entriesCount }) {
  return (
    <svg width="230" height="160" viewBox="0 0 230 160" aria-hidden="true">
      <rect x="16" y="24" width="198" height="112" rx="10" fill="#07594A" />
      <rect x="26" y="32" width="84" height="96" rx="4" fill="#FFFDF5" />
      <rect x="120" y="32" width="84" height="96" rx="4" fill="#FFFDF5" />
      <rect x="112" y="32" width="6" height="114" rx="2" fill="#B59457" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="36" y={50 + i * 22} width="60" height="7" rx="2" fill={i < entriesCount ? '#07594A' : '#C9DBC0'} />
          <rect x="130" y={50 + i * 22} width={60 - i * 10} height="7" rx="2" fill="#7FA993" />
        </g>
      ))}
    </svg>
  );
}

export default function ProgressJournalModule({ progress: propProgress }) {
  const [progress, setProgress] = useState(propProgress || null);
  const [loading, setLoading] = useState(!propProgress);
  const [reviewAttemptId, setReviewAttemptId] = useState(null);
  const [reviewData, setReviewData] = useState(null);
  const [loadingReview, setLoadingReview] = useState(false);

  useEffect(() => {
    if (propProgress !== undefined) {
      setProgress(propProgress);
      setLoading(false);
      return;
    }
    let cancelled = false;
    apiFetch('/api/progress')
      .then((res) => {
        if (!cancelled) setProgress(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [propProgress]);

  const handleReviewAttempt = async (attemptId) => {
    if (reviewAttemptId === attemptId) {
      setReviewAttemptId(null);
      setReviewData(null);
      return;
    }
    setReviewAttemptId(attemptId);
    setLoadingReview(true);
    try {
      const data = await apiFetch(`/api/assessments/attempts/${attemptId}`);
      setReviewData(data);
    } catch {
      setReviewData(null);
    } finally {
      setLoadingReview(false);
    }
  };

  const completedActivities = progress?.completed_activities || [];
  const attempts = progress?.attempts || [];
  const skills = progress?.skills || [];
  const demonstratedSkills = skills.filter((s) => s.demonstrated_level !== null);
  const needsCheckSkills = skills.filter((s) => s.demonstrated_level === null);

  return (
    <article className="card-sage" id="module-progress-journal" aria-labelledby="journal-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel="3D open Progress Journal showing completed activities and verified skills"
          caption={`${completedActivities.length} completed · ${attempts.length} submitted checks`}
          cameraPosition={[0, 2.3, 3.8]}
          sizeClass="compact"
          stillFallback={
            <JournalStillSvg entriesCount={completedActivities.length + attempts.length} />
          }
        >
          {({ reducedMotion }) => (
            <OpenJournalMesh
              entriesCount={completedActivities.length + attempts.length}
              reducedMotion={reducedMotion}
            />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="journal-heading" className="section-heading" style={{ marginBottom: 4 }}>
            8. Progress Journal
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Track completed practice tasks separately from demonstrated skills verified through assessments.
          </p>

          {loading ? (
            <div className="surface">Loading your Progress Journal...</div>
          ) : (
            <div className="surface" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <span className="status-tag status-mint">
                  Completed tasks: {completedActivities.length}
                </span>
                <span className="status-tag status-mint">
                  Demonstrated skills: {demonstratedSkills.length}
                </span>
                <span className="status-tag status-amber">
                  Still need a check: {needsCheckSkills.length}
                </span>
              </div>

              <h3 className="career-name" style={{ fontSize: '1.1rem', marginBottom: 6 }}>
                Demonstrated vs. unchecked skills
              </h3>
              <div className="cards-grid-2" style={{ marginBottom: 16 }}>
                <div className="surface-subtle" style={{ marginBottom: 0 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>Demonstrated skills</div>
                  {demonstratedSkills.length === 0 ? (
                    <p className="muted-text" style={{ margin: 0 }}>
                      None verified yet. Complete a skill check to record demonstrated levels.
                    </p>
                  ) : (
                    <ul className="bullet-list" style={{ marginBottom: 0 }}>
                      {demonstratedSkills.map((sk) => (
                        <li key={sk.slug}>
                          <strong>{sk.name}</strong>: Level {sk.demonstrated_level}/{sk.max_level}
                          {sk.self_reported_level !== null
                            ? ` (self-reported ${sk.self_reported_level}/${sk.max_level})`
                            : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="surface-subtle" style={{ marginBottom: 0 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>Still need a skill check</div>
                  {needsCheckSkills.length === 0 ? (
                    <p className="muted-text" style={{ margin: 0 }}>
                      Every catalog skill has measured evidence.
                    </p>
                  ) : (
                    <ul className="bullet-list" style={{ marginBottom: 0 }}>
                      {needsCheckSkills.slice(0, 6).map((sk) => (
                        <li key={sk.slug}>
                          {sk.name}{' '}
                          {sk.self_reported_level !== null
                            ? `(self-reported ${sk.self_reported_level}/${sk.max_level} — not verified)`
                            : '(not assessed)'}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ marginTop: 8 }}>
                    <Link to="/assessments/technical-skills" className="text-link-action">
                      Verify skills in Technical Skills check
                    </Link>
                  </div>
                </div>
              </div>

              <h3 className="career-name" style={{ fontSize: '1.1rem', marginBottom: 6 }}>
                Completed tasks ({completedActivities.length})
              </h3>
              {completedActivities.length === 0 ? (
                <p className="muted-text" style={{ marginTop: 0 }}>
                  No saved plan tasks marked complete yet.
                </p>
              ) : (
                <ul className="bullet-list">
                  {completedActivities.map((act) => (
                    <li key={`${act.milestone_id}-${act.completed_at}`}>
                      <strong>{act.milestone_title}</strong> ({act.career_title})
                    </li>
                  ))}
                </ul>
              )}

              <h3 className="career-name" style={{ fontSize: '1.1rem', marginBottom: 6 }}>
                Assessment history ({attempts.length})
              </h3>
              {attempts.length === 0 ? (
                <p className="muted-text" style={{ marginBottom: 0 }}>
                  No submitted assessments yet.
                </p>
              ) : (
                <ul className="plain-list">
                  {attempts.slice(0, 6).map((att) => (
                    <li key={att.id} className="plain-list-item">
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <div>
                          <strong>{att.assessment_title}</strong>
                          <div className="muted-text">
                            {att.score_percent !== null
                              ? `Score: ${Math.round(att.score_percent)}%`
                              : 'Preferences recorded'}{' '}
                            · {new Date(att.submitted_at).toLocaleDateString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => handleReviewAttempt(att.id)}
                        >
                          {reviewAttemptId === att.id ? 'Hide answers' : 'Review answers'}
                        </button>
                      </div>

                      {reviewAttemptId === att.id && (
                        <div className="surface-subtle" style={{ marginTop: 10, marginBottom: 0 }}>
                          {loadingReview ? (
                            <p className="muted-text" style={{ margin: 0 }}>Loading attempt details...</p>
                          ) : reviewData?.answer_review?.length ? (
                            <ul className="bullet-list" style={{ marginBottom: 0 }}>
                              {reviewData.answer_review.map((item) => (
                                <li key={item.question_id}>
                                  <strong>{item.prompt}</strong>
                                  <div className="muted-text">
                                    Your answer: {item.selected_option_label || 'Skipped'}
                                    {item.correct_option_label && (
                                      <>
                                        {' '}· {item.is_correct ? 'Correct' : `Expected: ${item.correct_option_label}`}
                                      </>
                                    )}
                                  </div>
                                  {item.explanation && (
                                    <div style={{ fontSize: '0.92rem' }}>{item.explanation}</div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="muted-text" style={{ margin: 0 }}>
                              Submitted attempt recorded.
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
