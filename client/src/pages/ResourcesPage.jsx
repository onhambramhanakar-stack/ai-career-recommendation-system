import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function ResourcesPage() {
  const headingRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (typeFilter) params.set('type', typeFilter);
        if (search.trim()) params.set('search', search.trim());
        const res = await apiFetch(`/api/resources?${params.toString()}`);
        if (!cancelled) setResources(res.resources || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [typeFilter, search]);

  useEffect(() => {
    if (!loading && headingRef.current) headingRef.current.focus();
  }, [loading]);

  return (
    <AppShell>
      <div style={{ marginBottom: 12 }}>
        <Link to="/plan" className="text-link-action">
          ← Back to My plan
        </Link>
      </div>

      <h1 ref={headingRef} tabIndex={-1} className="page-heading">
        Learning resources
      </h1>
      <p className="lead-text">
        Verified courses, certifications, projects and offline local exercises mapped to catalog skills.
      </p>

      <div className="surface">
        <div className="field-group">
          <label className="field-label" htmlFor="res-search">
            Search resources
          </label>
          <input
            id="res-search"
            className="input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="For example, SQL, React or statistics"
          />
        </div>

        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor="res-type">
            Resource type
          </label>
          <select
            id="res-type"
            className="select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All types</option>
            <option value="practice">Practice exercise</option>
            <option value="project">Project</option>
            <option value="course">Course</option>
            <option value="certification">Certification</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface">Loading resources...</div>
      ) : resources.length === 0 ? (
        <div className="surface">No learning resources match your filter.</div>
      ) : (
        <section className="surface">
          <ul className="plain-list">
            {resources.map((r) => {
              const isLocal = r.url_or_path.startsWith('/');
              return (
                <li key={r.slug} className="plain-list-item">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{r.title}</strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <StatusBadge tone="mint">{r.resource_type}</StatusBadge>
                      <StatusBadge tone={r.is_offline_local ? 'amber' : 'neutral'}>
                        {r.is_offline_local ? 'Works offline' : 'External link'}
                      </StatusBadge>
                    </div>
                  </div>
                  <p style={{ margin: '6px 0' }}>{r.summary}</p>
                  <p className="muted-text" style={{ margin: '0 0 6px' }}>
                    <strong>Skill:</strong> {r.skill_name || r.skill_slug} · <strong>Effort:</strong> {r.effort_minutes} min · <strong>Prerequisites:</strong> {r.prerequisites}
                  </p>
                  <p className="muted-text" style={{ margin: '0 0 8px' }}>
                    <strong>Completion check:</strong> {r.completion_condition}
                  </p>
                  {isLocal ? (
                    <Link to={r.url_or_path} className="text-link-action">
                      Open in Career Atlas
                    </Link>
                  ) : (
                    <a
                      href={r.url_or_path}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link-action"
                    >
                      Open {r.provider}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
