'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  api,
  beginTestSession,
  endTestSession,
  getRefreshToken,
  hasAccessToken,
  onAuthChange,
  restoreSession,
  setSession,
  signOut as clearSession,
  wakeApi,
} from '@/lib/api';
import type { AccountUser, Permission } from '@/lib/types';

interface SessionEnvelope {
  data: { user: AccountUser; accessToken: string; refreshToken: string };
}

interface AuthValue {
  user: AccountUser | null;
  /** True until the stored session has been checked, so guards do not flash. */
  loading: boolean;
  signIn(email: string, password: string): Promise<AccountUser>;
  register(input: {
    name: string;
    email: string;
    password: string;
    role?: 'student' | 'mentor' | 'parent';
    /** Ticked the Terms, Code of Conduct and Privacy box on the sign-up form. */
    acceptAgreements?: boolean;
  }): Promise<AccountUser>;
  /** Set a new password with an emailed reset link; signs in with it. */
  resetPassword(token: string, password: string): Promise<AccountUser>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
  /** True if the signed-in account's role grants this permission. */
  can(permission: Permission): boolean;
  /** Staff only: switch into a test account. */
  enterTestAccount(id: string): Promise<AccountUser>;
  /** Leave a test account and go back to the staff account behind it. */
  leaveTestAccount(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * The sides of the program someone is on, besides any staff team: a mentor
 * (a mentor account or a linked mentor page) and a student (a student account,
 * or anyone marked as taking lessons too). A tech volunteer can be all three.
 */
export function sidesOf(user: Pick<AccountUser, 'role' | 'mentorProfile' | 'alsoStudent'>) {
  const mentor = user.role === 'mentor' || Boolean(user.mentorProfile);
  const student = user.role === 'student' || Boolean(user.alsoStudent);
  return { mentor, student, any: mentor || student };
}

/** Where someone's home is once signed in: the staff area for staff, the dashboard for everyone else. */
export function accountHome(user: Pick<AccountUser, 'isStaff' | 'role'>): string {
  if (user.isStaff) return '/admin';
  return user.role === 'parent' ? '/parent' : '/dashboard';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    try {
      const body = await api.get<{ data: AccountUser }>('/auth/me');
      setUser(body.data);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Signed-in visitors wake it by renewing their session just below.
    if (!getRefreshToken()) wakeApi();

    (async () => {
      const restored = await restoreSession();
      if (cancelled) return;
      if (restored) await loadUser();
      if (!cancelled) setLoading(false);
    })();

    // The client clears the session on its own when a refresh fails, and
    // other tabs sign in and out too. Without this the header would show the
    // wrong state until a reload.
    const unsubscribe = onAuthChange(() => {
      if (!getRefreshToken()) {
        setUser(null);
      } else if (!hasAccessToken()) {
        // Signed in from another tab: pick that session up here too.
        void restoreSession().then((ok) => (ok ? loadUser() : undefined));
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [loadUser]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      async signIn(email, password) {
        const body = await api.post<SessionEnvelope>('/auth/login', { email, password }, { anonymous: true });
        setSession({ accessToken: body.data.accessToken, refreshToken: body.data.refreshToken });
        setUser(body.data.user);
        return body.data.user;
      },
      async register(input) {
        const body = await api.post<SessionEnvelope>('/auth/register', input, { anonymous: true });
        setSession({ accessToken: body.data.accessToken, refreshToken: body.data.refreshToken });
        setUser(body.data.user);
        return body.data.user;
      },
      async resetPassword(token, password) {
        const body = await api.post<SessionEnvelope>('/auth/reset-password', { token, password }, { anonymous: true });
        setSession({ accessToken: body.data.accessToken, refreshToken: body.data.refreshToken });
        setUser(body.data.user);
        return body.data.user;
      },
      async signOut() {
        await clearSession();
        setUser(null);
      },
      refreshUser: loadUser,
      can(permission) {
        return Boolean(user?.permissions?.includes(permission));
      },
      async enterTestAccount(id) {
        const body = await api.post<SessionEnvelope>(`/testing/accounts/${id}/session`);
        beginTestSession({ accessToken: body.data.accessToken, refreshToken: body.data.refreshToken });
        setUser(body.data.user);
        return body.data.user;
      },
      async leaveTestAccount() {
        const restored = await endTestSession();
        if (restored) await loadUser();
        else setUser(null);
      },
    }),
    [user, loading, loadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
