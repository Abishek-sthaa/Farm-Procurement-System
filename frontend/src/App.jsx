import { useCallback, useEffect, useState } from 'react';
import AdminDashboard from './components/AdminDashboard';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import UserPortal from './components/UserPortal';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const AUTH_STORAGE_KEY = 'fp_auth_session';

function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizePath(pathname) {
  if (pathname === '/register' || pathname === '/login' || pathname === '/admin' || pathname === '/portal') {
    return pathname;
  }
  return '/login';
}

const ROUTE_TITLES = {
  '/login': 'FarmProcure — Log in',
  '/register': 'FarmProcure — Register',
  '/admin': 'FarmProcure — Admin Dashboard',
  '/portal': 'FarmProcure — Account Portal',
};

function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));
  const [loginNotice, setLoginNotice] = useState('');

  const navigate = useCallback((nextPath, options = {}) => {
    const normalized = normalizePath(nextPath);
    if (options.notice) {
      setLoginNotice(options.notice);
    } else if (normalized !== '/login') {
      setLoginNotice('');
    }
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setRoute(normalized);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route] || 'FarmProcure';
  }, [route]);

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
  }, []);

  const handleLogout = useCallback(() => {
    clearSession();
    navigate('/login', { notice: 'You have been logged out.' });
  }, [clearSession, navigate]);

  // Verify stored token against the backend on mount when a session exists.
  useEffect(() => {
    if (!session?.token) return;
    let cancelled = false;

    fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          clearSession();
          return;
        }
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.user && !cancelled) {
            const refreshed = { token: session.token, user: data.user };
            window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(refreshed));
            setSession(refreshed);
          }
        }
      })
      .catch(() => {
        // Keep cached session if backend is temporarily unreachable.
      });

    return () => {
      cancelled = true;
    };
  }, [session?.token, clearSession]);

  function handleLoginSuccess(nextSession) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setLoginNotice('');
    const targetRoute = nextSession.user?.role === 'admin' ? '/admin' : '/portal';
    navigate(targetRoute);
  }

  // Enforce route access cleanly
  if (session?.user) {
    if (route === '/admin') {
      if (session.user.role === 'admin') {
        return (
          <AdminDashboard
            user={session.user}
            token={session.token}
            onLogout={handleLogout}
          />
        );
      }
      return <UserPortal user={session.user} onLogout={handleLogout} />;
    }

    if (route === '/portal') {
      if (session.user.role === 'admin') {
        return (
          <AdminDashboard
            user={session.user}
            token={session.token}
            onLogout={handleLogout}
          />
        );
      }
      return <UserPortal user={session.user} onLogout={handleLogout} />;
    }

    // Authenticated user visiting /login or /register goes to their workspace
    if (session.user.role === 'admin') {
      return (
        <AdminDashboard
          user={session.user}
          token={session.token}
          onLogout={handleLogout}
        />
      );
    }
    return <UserPortal user={session.user} onLogout={handleLogout} />;
  }

  if (route === '/register') {
    return <RegisterPage onNavigate={navigate} />;
  }

  return (
    <LoginPage
      key={loginNotice || 'login'}
      onNavigate={navigate}
      onLoginSuccess={handleLoginSuccess}
      initialNotice={loginNotice}
    />
  );
}

export default App;
