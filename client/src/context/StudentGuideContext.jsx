import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const StudentGuideContext = createContext(null);

export function StudentGuideProvider({ children }) {
  const { user } = useAuth();
  const [hidden, setHidden] = useState(() => localStorage.getItem('ca_guide_hidden') === '1');
  const [pose, setPose] = useState('idle');
  const [message, setMessage] = useState('Welcome to Career Atlas. Pick any role or practice step to begin.');

  useEffect(() => {
    if (!user) return;
    const visitKey = `ca_guide_waved_${user.id}`;
    if (!sessionStorage.getItem(visitKey)) {
      sessionStorage.setItem(visitKey, '1');
      setPose('wave');
      setMessage(`Hello ${user.full_name.split(' ')[0]}! Start with one question or explore the 3D modules.`);
      const t = setTimeout(() => setPose('idle'), 3500);
      return () => clearTimeout(t);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    apiFetch('/api/practice/state')
      .then((res) => {
        if (!cancelled && typeof res.guide_hidden === 'boolean') {
          setHidden(res.guide_hidden);
          localStorage.setItem('ca_guide_hidden', res.guide_hidden ? '1' : '0');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const setGuideHidden = useCallback(async (nextHidden) => {
    setHidden(nextHidden);
    localStorage.setItem('ca_guide_hidden', nextHidden ? '1' : '0');
    try {
      await apiFetch('/api/practice/guide-preference', {
        method: 'PUT',
        body: JSON.stringify({ hidden: nextHidden }),
      });
    } catch {
      // Keep local preference if offline
    }
  }, []);

  const triggerWave = useCallback((customMsg) => {
    setPose('wave');
    if (customMsg) setMessage(customMsg);
    setTimeout(() => setPose((p) => (p === 'wave' ? 'idle' : p)), 3000);
  }, []);

  const triggerPlanSavedNod = useCallback((careerTitle = '') => {
    setPose('nod');
    setMessage(
      careerTitle
        ? `Plan saved for ${careerTitle}. Your next incomplete task is ready in My Plan.`
        : 'Plan saved. Your next incomplete task is ready in My Plan.'
    );
    setTimeout(() => setPose((p) => (p === 'nod' ? 'idle' : p)), 3200);
  }, []);

  return (
    <StudentGuideContext.Provider
      value={{
        hidden,
        pose,
        message,
        setGuideHidden,
        triggerWave,
        triggerPlanSavedNod,
      }}
    >
      {children}
    </StudentGuideContext.Provider>
  );
}

export function useStudentGuide() {
  return useContext(StudentGuideContext);
}
