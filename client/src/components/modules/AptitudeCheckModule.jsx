import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFrame } from '@react-three/fiber';
import Scene3DCanvas from '../three/Scene3DCanvas.jsx';

const SAMPLE_QUESTIONS = [
  {
    id: 'q1',
    prompt:
      'In a BCA class of 50 students, 42 submitted their SQL lab on time. What percentage submitted on time?',
    options: [
      { key: 'a', label: '78%' },
      { key: 'b', label: '84%' },
      { key: 'c', label: '88%' },
      { key: 'd', label: '92%' },
    ],
    correct: 'b',
    explanation: '42 divided by 50 equals 0.84, which is 84%.',
  },
  {
    id: 'q2',
    prompt:
      'Monthly library visits followed this pattern: 120, 145, 170, 195. If the same trend continues, what is next?',
    options: [
      { key: 'a', label: '210' },
      { key: 'b', label: '215' },
      { key: 'c', label: '220' },
      { key: 'd', label: '225' },
    ],
    correct: 'c',
    explanation: 'Each month adds 25 visits, so 195 + 25 = 220.',
  },
  {
    id: 'q3',
    prompt:
      'A department dataset lists 4 batches: 30, 45, 25, and 0 students. What is the average per batch across all 4 rows?',
    options: [
      { key: 'a', label: '25 students' },
      { key: 'b', label: '33.3 students' },
      { key: 'c', label: '30 students' },
      { key: 'd', label: '20 students' },
    ],
    correct: 'a',
    explanation: 'Total students = 30 + 45 + 25 + 0 = 100. Dividing across all 4 batches gives 25 students per batch.',
  },
];

function ClipboardMesh({ results, activeIndex, reducedMotion }) {
  const boardRef = useRef();

  useFrame(() => {
    if (!boardRef.current) return;
    const targetRotY = -0.18 + activeIndex * 0.14;
    if (reducedMotion) {
      boardRef.current.rotation.y = targetRotY;
      return;
    }
    boardRef.current.rotation.y += (targetRotY - boardRef.current.rotation.y) * 0.12;
  });

  return (
    <group ref={boardRef} position={[0, -0.05, 0]} rotation={[0.18, -0.18, 0]}>
      {/* Warm wooden clipboard backing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.65, 2.15, 0.1]} />
        <meshStandardMaterial color="#B58E62" roughness={0.68} />
      </mesh>
      {/* Cream assessment paper sheet */}
      <mesh position={[0, -0.06, 0.06]} receiveShadow>
        <boxGeometry args={[1.42, 1.82, 0.03]} />
        <meshStandardMaterial color="#FFFDF5" roughness={0.82} />
      </mesh>
      {/* Brushed-metal spring clip */}
      <mesh position={[0, 0.95, 0.1]} castShadow>
        <boxGeometry args={[0.72, 0.24, 0.1]} />
        <meshStandardMaterial color="#A8B5AE" metalness={0.82} roughness={0.26} />
      </mesh>
      <mesh position={[0, 1.12, 0.1]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.1, 0.03, 12, 24]} />
        <meshStandardMaterial color="#A8B5AE" metalness={0.82} roughness={0.26} />
      </mesh>

      {/* Three answer indicator rows on the sheet */}
      {[0, 1, 2].map((idx) => {
        const status = results[idx];
        const color =
          status === 'correct'
            ? '#07594A'
            : status === 'incorrect'
            ? '#C88D2B'
            : idx === activeIndex
            ? '#7FA993'
            : '#DCE7D7';
        const y = 0.42 - idx * 0.46;
        return (
          <group key={idx} position={[0, y, 0.09]}>
            <mesh position={[-0.44, 0, 0]}>
              <boxGeometry args={[0.2, 0.2, 0.03]} />
              <meshStandardMaterial color={color} roughness={0.45} />
            </mesh>
            <mesh position={[0.14, 0.04, 0]}>
              <boxGeometry args={[0.76, 0.07, 0.02]} />
              <meshStandardMaterial color="#8FA39A" roughness={0.7} />
            </mesh>
            <mesh position={[0.04, -0.07, 0]}>
              <boxGeometry args={[0.56, 0.05, 0.02]} />
              <meshStandardMaterial color="#C8D6CD" roughness={0.7} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function ClipboardStillSvg({ results }) {
  return (
    <svg width="160" height="190" viewBox="0 0 160 190" aria-hidden="true">
      <rect x="20" y="18" width="120" height="158" rx="10" fill="#B58E62" />
      <rect x="30" y="34" width="100" height="130" rx="4" fill="#FFFDF5" />
      <rect x="55" y="10" width="50" height="22" rx="5" fill="#9EACA4" />
      {[0, 1, 2].map((idx) => {
        const fill =
          results[idx] === 'correct'
            ? '#07594A'
            : results[idx] === 'incorrect'
            ? '#C88D2B'
            : '#DCE7D7';
        return (
          <g key={idx} transform={`translate(42, ${56 + idx * 34})`}>
            <rect width="16" height="16" rx="3" fill={fill} />
            <rect x="24" y="3" width="52" height="5" rx="2" fill="#8FA39A" />
            <rect x="24" y="11" width="38" height="4" rx="2" fill="#C9DBC0" />
          </g>
        );
      })}
    </svg>
  );
}

export default function AptitudeCheckModule() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);

  const current = SAMPLE_QUESTIONS[index];
  const selectedKey = answers[current.id];
  const isAnswered = Boolean(selectedKey);
  const isCorrect = selectedKey === current.correct;

  const results = SAMPLE_QUESTIONS.map((q) => {
    if (!answers[q.id]) return 'pending';
    return answers[q.id] === q.correct ? 'correct' : 'incorrect';
  });

  const correctCount = results.filter((r) => r === 'correct').length;

  const handleChoose = (key) => {
    if (answers[current.id]) return;
    setAnswers((prev) => ({ ...prev, [current.id]: key }));
  };

  const handleNext = () => {
    if (index < SAMPLE_QUESTIONS.length - 1) {
      setIndex((i) => i + 1);
    } else {
      setFinished(true);
    }
  };

  const handleRestart = () => {
    setAnswers({});
    setIndex(0);
    setFinished(false);
  };

  return (
    <article className="card-sage" id="module-aptitude-check" aria-labelledby="aptitude-mod-heading">
      <div className="module-split">
        <Scene3DCanvas
          ariaLabel="3D student clipboard showing aptitude check progress"
          caption={
            finished
              ? `Final score: ${correctCount} of ${SAMPLE_QUESTIONS.length}`
              : `Question ${index + 1} of ${SAMPLE_QUESTIONS.length}`
          }
          cameraPosition={[0, 0.3, 3.6]}
          sizeClass="compact"
          stillFallback={<ClipboardStillSvg results={results} />}
        >
          {({ reducedMotion }) => (
            <ClipboardMesh results={results} activeIndex={index} reducedMotion={reducedMotion} />
          )}
        </Scene3DCanvas>

        <div>
          <h2 id="aptitude-mod-heading" className="section-heading" style={{ marginBottom: 4 }}>
            3. Aptitude Check
          </h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Try three quick number and pattern questions with instant plain-English explanations.
          </p>

          {finished ? (
            <div className="surface" style={{ marginBottom: 0 }} aria-live="polite">
              <span className="status-tag status-mint" style={{ marginBottom: 8 }}>
                Sample check complete
              </span>
              <h3 className="career-name" style={{ fontSize: '1.25rem', marginBottom: 6 }}>
                You scored {correctCount} out of {SAMPLE_QUESTIONS.length}
              </h3>
              <p style={{ marginTop: 0 }}>
                {correctCount === 3
                  ? 'Strong number and pattern reasoning. Ready for the full saved numerical reasoning check.'
                  : 'Good warm-up. Review the steps or restart to try again, then take the full graded assessment to update your recommendations.'}
              </p>
              <div className="action-row">
                <button type="button" className="btn btn-primary" onClick={handleRestart}>
                  Restart check
                </button>
                <Link to="/assessments/numerical-reasoning" className="btn btn-outline">
                  Open full Numerical Reasoning check
                </Link>
              </div>
            </div>
          ) : (
            <div className="surface" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="status-tag status-neutral">
                  Question {index + 1} of {SAMPLE_QUESTIONS.length}
                </span>
                <span className="muted-text">Score so far: {correctCount}/{SAMPLE_QUESTIONS.length}</span>
              </div>
              <p style={{ fontWeight: 600, marginTop: 0 }}>{current.prompt}</p>

              <div className="choice-list" style={{ margin: '12px 0' }}>
                {current.options.map((opt) => {
                  const chosen = selectedKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      className={`choice-btn${chosen ? ' selected' : ''}`}
                      disabled={isAnswered}
                      onClick={() => handleChoose(opt.key)}
                    >
                      <span className="choice-dot">
                        {chosen && <span className="choice-dot-inner" />}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`notice ${isCorrect ? 'notice-mint' : 'notice-amber'}`}
                  aria-live="polite"
                >
                  <strong>{isCorrect ? 'Correct.' : 'Not quite.'}</strong> {current.explanation}
                </div>
              )}

              <div className="action-row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!isAnswered}
                  onClick={handleNext}
                >
                  {index < SAMPLE_QUESTIONS.length - 1 ? 'Next question' : 'See final score'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleRestart}>
                  Restart
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
