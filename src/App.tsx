import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AuthView } from './components/AuthView';
import { BoardView } from './components/BoardView';
import { GameView } from './components/GameView';
import { Header } from './components/Header';
import { NewThreadView } from './components/NewThreadView';
import { ThreadView } from './components/ThreadView';
import { UserProfileView } from './components/UserProfileView';
import { fetchAdminIds, fetchThreads } from './lib/forumApi';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { ForumThreadSummary, RouteView } from './types/forum';

function parseRouteFromHash(hash: string): RouteView {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return { page: 'board' };

  // Ignore Supabase auth callback fragments so they are not treated as forum routes.
  if (
    cleaned.includes('access_token=') ||
    cleaned.includes('refresh_token=') ||
    cleaned.includes('type=recovery') ||
    cleaned.includes('error_description=')
  ) {
    return cleaned.includes('type=recovery') ? { page: 'reset' } : { page: 'board' };
  }

  if (cleaned === 'board') return { page: 'board' };
  if (cleaned === 'game') return { page: 'game' };
  if (cleaned === 'new') return { page: 'new' };
  if (cleaned === 'signin') return { page: 'signin' };
  if (cleaned === 'register') return { page: 'register' };
  if (cleaned === 'reset') return { page: 'reset' };
  if (cleaned === 'account') return { page: 'account' };

  if (cleaned.startsWith('thread/')) {
    try {
      const id = decodeURIComponent(cleaned.slice('thread/'.length)).trim();
      if (id) {
        return { page: 'thread', threadId: id };
      }
    } catch {
      return { page: 'board' };
    }
  }

  if (cleaned.startsWith('user/')) {
    try {
      const id = decodeURIComponent(cleaned.slice('user/'.length)).trim();
      if (id) {
        return { page: 'user', userId: id };
      }
    } catch {
      return { page: 'board' };
    }
  }

  return { page: 'board' };
}

function routeToHash(view: RouteView): string {
  switch (view.page) {
    case 'board':
      return '#board';
    case 'thread':
      return `#thread/${encodeURIComponent(view.threadId)}`;
    case 'user':
      return `#user/${encodeURIComponent(view.userId)}`;
    case 'new':
      return '#new';
    case 'game':
      return '#game';
    case 'signin':
      return '#signin';
    case 'register':
      return '#register';
    case 'reset':
      return '#reset';
    case 'account':
      return '#account';
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => parseRouteFromHash(window.location.hash));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);

  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(isSupabaseConfigured);
  const [threadsError, setThreadsError] = useState<string | null>(null);
  const [adminIds, setAdminIds] = useState<Set<string>>(() => new Set());
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('cornerboard-theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  const returnAfterAuthRef = useRef<RouteView | null>(null);
  const threadsRequestRef = useRef(0);

  const navigate = useCallback(
    (next: RouteView) => {
      if (
        (next.page === 'signin' || next.page === 'register') &&
        route.page !== 'signin' &&
        route.page !== 'register' &&
        route.page !== 'reset'
      ) {
        returnAfterAuthRef.current = route;
      }

      const nextHash = routeToHash(next);
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      setRoute(next);
      window.scrollTo({ top: 0 });
    },
    [route]
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setRoute({ page: 'reset' });
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadThreads = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setThreads([]);
      setThreadsError(null);
      setThreadsLoading(false);
      return;
    }

    const requestId = ++threadsRequestRef.current;
    setThreadsLoading(true);
    setThreadsError(null);
    try {
      const data = await fetchThreads();
      if (requestId !== threadsRequestRef.current) return;
      setThreads(data);
    } catch (err: unknown) {
      if (requestId !== threadsRequestRef.current) return;
      setThreadsError(err instanceof Error ? err.message : 'Could not load threads.');
    } finally {
      if (requestId === threadsRequestRef.current) {
        setThreadsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const loadAdmins = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setAdminIds(new Set());
      return;
    }
    const ids = await fetchAdminIds();
    setAdminIds(ids);
  }, []);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  const isAdmin = Boolean(user && adminIds.has(user.id));

  const handleAuthSuccess = () => {
    const destination = returnAfterAuthRef.current ?? { page: 'board' };
    returnAfterAuthRef.current = null;
    navigate(destination);
    void loadThreads();
    void loadAdmins();
  };

  const handleThreadCreated = (threadId: string) => {
    void loadThreads();
    navigate({ page: 'thread', threadId });
  };

  const handleSignedOut = () => {
    setUser(null);
    returnAfterAuthRef.current = null;
    navigate({ page: 'board' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <Header
        route={route}
        user={authReady ? user : null}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onNavigate={navigate}
      />

      <main className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {route.page === 'board' && (
          <BoardView
            threads={threads}
            loading={threadsLoading}
            error={threadsError}
            isConfigured={isSupabaseConfigured}
            user={user}
            adminIds={adminIds}
            onRefresh={() => {
              void loadThreads();
              void loadAdmins();
            }}
            onNavigate={navigate}
          />
        )}

        {route.page === 'thread' && (
          <ThreadView
            key={route.threadId}
            threadId={route.threadId}
            user={user}
            adminIds={adminIds}
            isAdmin={isAdmin}
            isConfigured={isSupabaseConfigured}
            onNavigate={navigate}
            onThreadsChanged={() => void loadThreads()}
          />
        )}

        {route.page === 'user' && (
          <UserProfileView
            key={route.userId}
            userId={route.userId}
            adminIds={adminIds}
            isConfigured={isSupabaseConfigured}
            onNavigate={navigate}
          />
        )}

        {route.page === 'new' && (
          <NewThreadView
            user={user}
            isConfigured={isSupabaseConfigured}
            onNavigate={navigate}
            onThreadCreated={handleThreadCreated}
          />
        )}

        {route.page === 'game' && <GameView />}

        {(route.page === 'signin' || route.page === 'register' || route.page === 'reset') && (
          <AuthView
            key={route.page}
            mode={route.page}
            isConfigured={isSupabaseConfigured}
            onNavigate={navigate}
            onAuthSuccess={handleAuthSuccess}
          />
        )}

        {route.page === 'account' && (
          <AccountView
            user={user}
            isAdmin={isAdmin}
            threads={threads}
            onNavigate={navigate}
            onUserUpdated={setUser}
            onSignedOut={handleSignedOut}
          />
        )}
      </main>
    </div>
  );
}
