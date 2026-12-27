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
  const [route, setRoute] = useState(() => {
    const initial = normalizePath(window.location.pathname);
    if (!readStoredSession()?.user && (initial === '/admin' || initial === '/portal')) {
      window.history.replaceState({}, '', '/login');
      return '/login';
    }
    return initial;
  });
  const [loginNotice, setLoginNotice] = useState(() => {
    const initial = normalizePath(window.location.pathname);
    if (!readStoredSession()?.user && (initial === '/admin' || initial === '/portal')) {
      return 'Please log in to access your dashboard.';
    }
    return '';
  });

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
      const next = normalizePath(window.location.pathname);
      if (!session?.user && (next === '/admin' || next === '/portal')) {
        window.history.replaceState({}, '', '/login');
        setLoginNotice('Please log in to access your dashboard.');
        setRoute('/login');
        return;
      }
      setRoute(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [session?.user]);

  useEffect(() => {
    document.title = ROUTE_TITLES[route] || 'FarmProcure';
  }, [route]);

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
  }, []);

  const handleLogout = useCallback(
    async (customNotice) => {
      const currentToken = session?.token;
      try {
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
        });
      } catch {
        // Still clear local session if backend is unreachable.
      } finally {
        clearSession();
        navigate('/login', {
          notice: typeof customNotice === 'string' && customNotice ? customNotice : 'You have been logged out.',
        });
      }
    },
    [session?.token, clearSession, navigate]
  );

  // Verify stored token/cookie against the backend on mount when a session exists.
  useEffect(() => {
    if (!session?.token) return;
    let cancelled = false;

    fetch(`${API_BASE_URL}/api/auth/me`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          clearSession();
          navigate('/login', {
            notice: 'Your session has expired. Please log in again.',
          });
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
  }, [session?.token, clearSession, navigate]);

  function handleLoginSuccess(nextSession) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setLoginNotice('');
    const targetRoute = nextSession.user?.role === 'admin' ? '/admin' : '/portal';
    navigate(targetRoute);
  }

  const handleUserUpdated = useCallback((updatedUser) => {
    if (!updatedUser) return;
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user: updatedUser };
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Enforce route access cleanly
  if (session?.user) {
    if (session.user.role === 'admin') {
      return (
        <AdminDashboard
          user={session.user}
          token={session.token}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <UserPortal
        user={session.user}
        token={session.token}
        onLogout={handleLogout}
        onUserUpdated={handleUserUpdated}
      />
    );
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
