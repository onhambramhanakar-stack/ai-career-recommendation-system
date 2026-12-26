import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandLogoIcon } from '../components/Icons.jsx';

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [program, setProgram] = useState('BCA');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        navigate(user.role === 'admin' ? '/admin' : '/home');
      } else {
        await register({ full_name: fullName, email, password, program });
        navigate('/home');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const signInDemo = async (demoEmail, demoPass) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login(demoEmail, demoPass);
      navigate(user.role === 'admin' ? '/admin' : '/home');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ivory-bg)', padding: '32px 16px' }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <BrandLogoIcon size={24} />
          <span style={{ fontWeight: 700, fontSize: '1.25rem' }}>Career Atlas</span>
        </div>

        <div className="surface">
          <h1 className="page-heading">
            {mode === 'login' ? 'Sign in to Career Atlas' : 'Create a student account'}
          </h1>
          <p className="lead-text">
            {mode === 'login'
              ? 'Find careers that match your college profile, see why they fit, and pick one thing to practice this week.'
              : 'Start with three quick questions. Your answers save automatically as you go.'}
          </p>

          {error && (
            <div className="notice notice-danger" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="field-group">
                  <label className="field-label" htmlFor="auth-name">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    className="input"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="For example, Sneha Nair"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="auth-program">
                    Degree program
                  </label>
                  <select
                    id="auth-program"
                    className="select"
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                  >
                    <option value="BCA">BCA (Bachelor of Computer Applications)</option>
                    <option value="BSc Computer Science">BSc Computer Science</option>
                    <option value="BCom">BCom / BCom Analytics</option>
                    <option value="MCA">MCA (Master of Computer Applications)</option>
                    <option value="BTech / BE">BTech / BE</option>
                    <option value="Other">Other college degree</option>
                  </select>
                </div>
              </>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                className="input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </button>
          </form>

          <div style={{ marginTop: 16 }}>
            {mode === 'login' ? (
              <button
                type="button"
                className="text-link-action"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                New student? Create an account
              </button>
            ) : (
              <button
                type="button"
                className="text-link-action"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Already have an account? Sign in
              </button>
            )}
          </div>
        </div>

        <div className="surface">
          <h2 className="section-heading">Try a seeded college account</h2>
          <p className="muted-text" style={{ marginTop: 0 }}>
            Sign in directly to inspect each student state or the administration console.
          </p>
          <div className="choice-list" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="btn btn-outline btn-block"
              disabled={submitting}
              onClick={() => signInDemo('aditi@careeratlas.edu', 'Student@123')}
            >
              Aditi K. — MCA student (matched to Data Analyst)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              disabled={submitting}
              onClick={() => signInDemo('kavya@careeratlas.edu', 'Student@123')}
            >
              Kavya M. — MCA student (saved Data Analyst plan)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              disabled={submitting}
              onClick={() => signInDemo('rohan@careeratlas.edu', 'Student@123')}
            >
              Rohan V. — BCA student (unfinished session)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              disabled={submitting}
              onClick={() => signInDemo('priya@careeratlas.edu', 'Student@123')}
            >
              Priya S. — BCom student (fresh account)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              disabled={submitting}
              onClick={() => signInDemo('admin@careeratlas.edu', 'Admin@123')}
            >
              Dr. Meera Kulkarni — Administrator
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
