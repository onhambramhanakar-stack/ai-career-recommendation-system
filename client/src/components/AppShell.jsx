import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandLogoIcon } from './Icons.jsx';
import StudentGuideDock from './modules/StudentGuideWidget.jsx';

const PRIMARY_LINKS = [
  { to: '/home', label: 'Home' },
  { to: '/explore', label: 'Explore Careers', matchPrefix: '/careers/' },
  { to: '/practice', label: 'Practice', matchPrefix: '/assessments' },
  { to: '/modules', label: '3D Modules' },
  { to: '/plan', label: 'My Plan' },
];

export default function AppShell({ narrow = false, hideGuideDock = false, children }) {
  const { user, profileSummary, logout } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const accountWrapRef = useRef(null);
  const mobileNavWrapRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Close menus automatically after link navigation
  useEffect(() => {
    setAccountOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Close on Escape (returning focus to Menu button when mobile menu was open) or click outside
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          mobileMenuBtnRef.current?.focus();
        }
        if (accountOpen) {
          setAccountOpen(false);
        }
      }
    };
    const onPointerDown = (e) => {
      if (accountWrapRef.current && !accountWrapRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
      if (
        mobileMenuOpen &&
        mobileNavWrapRef.current &&
        !mobileNavWrapRef.current.contains(e.target) &&
        mobileMenuBtnRef.current &&
        !mobileMenuBtnRef.current.contains(e.target)
      ) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [mobileMenuOpen, accountOpen]);

  const handleLogout = async () => {
    setAccountOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin';
  const subtitle = isAdmin
    ? 'Administrator'
    : profileSummary?.program
    ? `${profileSummary.program} student`
    : 'College student';

  const isLinkActive = (item, navIsActive) =>
    navIsActive || (item.matchPrefix && location.pathname.startsWith(item.matchPrefix));

  return (
    <div className="atlas-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="atlas-header">
        <div className="atlas-header-inner">
          <Link to="/home" className="brand-link">
            <BrandLogoIcon size={22} />
            <span>Career Atlas</span>
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link${isLinkActive(item, isActive) ? ' active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              className="mobile-menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
            </button>

            <div className="account-menu-wrap" ref={accountWrapRef}>
              <button
                type="button"
                className="account-trigger"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((v) => !v)}
              >
                <span>{user?.full_name || 'Account'}</span>
                <span aria-hidden="true">{accountOpen ? '▴' : '▾'}</span>
              </button>

              {accountOpen && (
                <div className="account-dropdown" role="menu" aria-label="Account menu">
                  <div className="account-dropdown-header">
                    <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{user?.full_name}</div>
                    <div>{subtitle}</div>
                  </div>
                  <Link to="/profile" className="dropdown-item" role="menuitem">
                    My Profile
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="dropdown-item" role="menuitem">
                      Administration
                    </Link>
                  )}
                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Menu Panel */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-menu"
            ref={mobileNavWrapRef}
            className="mobile-menu-panel"
            aria-label="Mobile navigation"
          >
            <div className="mobile-menu-list">
              {PRIMARY_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `mobile-menu-link${isLinkActive(item, isActive) ? ' active' : ''}`
                  }
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/profile"
                className="mobile-menu-link"
                onClick={() => setMobileMenuOpen(false)}
              >
                My Profile
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="mobile-menu-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Administration
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className={`atlas-main${narrow ? ' narrow' : ''}`} tabIndex={-1}>
        {children}
      </main>

      {!hideGuideDock && <StudentGuideDock />}
    </div>
  );
}
