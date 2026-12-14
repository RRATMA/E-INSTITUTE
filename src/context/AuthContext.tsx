// src/context/AuthContext.tsx
import React, { createContext, useCallback, useEffect, useRef, useState, ReactNode } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Session, User } from '@supabase/supabase-js';
import { clearTransientAuthStorage, formatPostgrestFilterValue, isSessionTokenValid } from '../lib/security';

export type Role =
  | 'ADMIN'
  | 'HOD'
  | 'FACULTY'
  | 'LAB_ASSISTANT'
  | 'STUDENT'
  | 'ACTIVITY_COORDINATOR'
  | 'TIME_TABLE_COORDINATOR'
  | 'PARENT';

interface AuthState {
  session: Session | null;
  user: User | null;
  role: Role | null;
  mustChangePassword: boolean;
  loading: boolean;
}

export interface UserAccessState {
  role: Role | null;
  disabled: boolean;
  mustChangePassword: boolean;
}

interface AuthContextProps extends AuthState {
  setSession: (session: Session | null) => void;
  signOutSecurely: () => Promise<void>;
  clearMustChangePasswordNotice: () => void;
  refreshAccessState: () => Promise<UserAccessState | null>;
}

export const AuthContext = createContext<AuthContextProps>({
  session: null,
  user: null,
  role: null,
  mustChangePassword: false,
  loading: true,
  setSession: () => { },
  signOutSecurely: async () => { },
  clearMustChangePasswordNotice: () => { },
  refreshAccessState: async () => null,
});

const VALID_ROLE_SET = new Set<Role>([
  'ADMIN',
  'HOD',
  'FACULTY',
  'LAB_ASSISTANT',
  'STUDENT',
  'ACTIVITY_COORDINATOR',
  'TIME_TABLE_COORDINATOR',
  'PARENT',
]);

export const normalizeInstitutionalRole = (rawRole: unknown): Role | null => {
  const clean = String(rawRole ?? '').trim().toUpperCase() as Role;
  return VALID_ROLE_SET.has(clean) ? clean : null;
};

const fetchUserAccessState = async (userId: string): Promise<UserAccessState> => {
  const { data: extProfile, error: extErr } = await supabase
    .from('profiles')
    .select('role,account_status,must_change_password,email')
    .eq('id', userId)
    .maybeSingle();

  let profile: {
    role?: string;
    account_status?: string;
    must_change_password?: boolean;
    email?: string;
  } | null = extProfile;

  if (extErr && (extErr.code === '42703' || (extErr.message ?? '').toLowerCase().includes('column'))) {
    const fb = await supabase.from('profiles').select('role,email').eq('id', userId).maybeSingle();
    profile = fb.data;
  }

  const parsedRole = normalizeInstitutionalRole(profile?.role);
  if (!parsedRole || !profile) {
    return { role: null, disabled: false, mustChangePassword: false };
  }

  let disabled = ['DISABLED', 'INACTIVE'].includes(
    String(profile.account_status ?? 'ACTIVE').trim().toUpperCase()
  );

  if (!disabled && parsedRole === 'HOD') {
    const safeEmail = profile.email ? formatPostgrestFilterValue(profile.email) : '';
    const { data: hodRow, error: hodErr } = await supabase
      .from('hods')
      .select('account_status')
      .or(safeEmail ? `user_id.eq.${userId},email.ilike.${safeEmail}` : `user_id.eq.${userId}`)
      .limit(1)
      .maybeSingle();

    if (
      !hodErr &&
      hodRow &&
      ['DISABLED', 'INACTIVE'].includes(String(hodRow.account_status ?? 'ACTIVE').trim().toUpperCase())
    ) {
      disabled = true;
    }
  } else if (!disabled && (parsedRole === 'FACULTY' || parsedRole === 'LAB_ASSISTANT')) {
    const safeEmail = profile.email ? formatPostgrestFilterValue(profile.email) : '';
    const { data: facRow, error: facErr } = await supabase
      .from('faculty')
      .select('account_status')
      .or(safeEmail ? `id.eq.${userId},email.ilike.${safeEmail}` : `id.eq.${userId}`)
      .limit(1)
      .maybeSingle();

    if (
      !facErr &&
      facRow &&
      ['DISABLED', 'INACTIVE'].includes(String(facRow.account_status ?? 'ACTIVE').trim().toUpperCase())
    ) {
      disabled = true;
    }
  } else if (!disabled && parsedRole === 'STUDENT') {
    const safeEmail = profile.email ? formatPostgrestFilterValue(profile.email) : '';
    const { data: stuRow, error: stuErr } = await supabase
      .from('students')
      .select('status')
      .or(safeEmail ? `user_id.eq.${userId},email.ilike.${safeEmail}` : `user_id.eq.${userId}`)
      .limit(1)
      .maybeSingle();

    if (
      !stuErr &&
      stuRow &&
      ['DISABLED', 'INACTIVE'].includes(String(stuRow.status ?? 'ACTIVE').trim().toUpperCase())
    ) {
      disabled = true;
    }
  }

  return {
    role: parsedRole,
    disabled,
    mustChangePassword: Boolean(profile.must_change_password),
  };
};

const isAuthRejectionError = (err: { message?: string; status?: number } | null): boolean => {
  if (!err) return false;
  if (err.status === 401 || err.status === 403) return true;
  const msg = (err.message ?? '').toLowerCase();
  return (
    msg.includes('jwt') ||
    msg.includes('token') ||
    msg.includes('session_not_found') ||
    msg.includes('user not found') ||
    msg.includes('invalid claim') ||
    msg.includes('sub claim')
  );
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const mountedRef = useRef<boolean>(true);
  const accessSeqRef = useRef<number>(0);

  const applyAccessState = useCallback(async (activeSession: Session): Promise<UserAccessState | null> => {
    const reqSeq = ++accessSeqRef.current;
    const access = await fetchUserAccessState(activeSession.user.id);
    if (!mountedRef.current || reqSeq !== accessSeqRef.current) {
      return null;
    }
    if (access.disabled) {
      await supabase.auth.signOut().catch(() => { });
      clearTransientAuthStorage();
      if (mountedRef.current && reqSeq === accessSeqRef.current) {
        setSession(null);
        setUser(null);
        setRole(null);
        setMustChangePassword(false);
      }
      return access;
    }
    setSession(activeSession);
    setUser(activeSession.user);
    setRole(access.role);
    setMustChangePassword(access.mustChangePassword);
    return access;
  }, []);

  const clearMustChangePasswordNotice = useCallback(() => {
    accessSeqRef.current += 1;
    setMustChangePassword(false);
  }, []);

  const refreshAccessState = useCallback(async (): Promise<UserAccessState | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session || !isSessionTokenValid(data.session)) {
      return null;
    }
    return applyAccessState(data.session);
  }, [applyAccessState]);

  const signOutSecurely = useCallback(async () => {
    accessSeqRef.current += 1;
    try {
      await supabase.auth.signOut();
    } finally {
      clearTransientAuthStorage();
      setSession(null);
      setUser(null);
      setRole(null);
      setMustChangePassword(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const loadInitial = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mountedRef.current) return;

        let activeSession = !error ? data.session : null;

        // If local token exists but is structurally invalid/expired, attempt one clean refresh.
        if (activeSession && !isSessionTokenValid(activeSession)) {
          const { data: refreshed, error: refErr } = await supabase.auth.refreshSession();
          if (!mountedRef.current) return;
          if (!refErr && refreshed.session && isSessionTokenValid(refreshed.session)) {
            activeSession = refreshed.session;
          } else {
            await supabase.auth.signOut().catch(() => { });
            clearTransientAuthStorage();
            activeSession = null;
          }
        }

        // Server-side cryptographic user/JWT check so revoked or forged local tokens are rejected.
        if (activeSession) {
          const { data: userData, error: userErr } = await supabase.auth.getUser();
          if (!mountedRef.current) return;
          if (userErr && isAuthRejectionError(userErr)) {
            await supabase.auth.signOut().catch(() => { });
            clearTransientAuthStorage();
            activeSession = null;
          } else if (userData?.user) {
            setUser(userData.user);
          }
        }

        if (activeSession?.user) {
          await applyAccessState(activeSession);
        } else {
          setSession(null);
          setUser(null);
          setRole(null);
          setMustChangePassword(false);
        }
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    };

    loadInitial();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mountedRef.current) return;

      if (event === 'SIGNED_OUT' || !nextSession) {
        accessSeqRef.current += 1;
        clearTransientAuthStorage();
        setSession(null);
        setUser(null);
        setRole(null);
        setMustChangePassword(false);
        setLoading(false);
        return;
      }

      if (!isSessionTokenValid(nextSession)) {
        accessSeqRef.current += 1;
        setSession(null);
        setUser(null);
        setRole(null);
        setMustChangePassword(false);
        setLoading(false);
        return;
      }

      // Update user object cleanly on USER_UPDATED/TOKEN_REFRESHED or repeat SIGNED_IN for same user without unmounting forms
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        applyAccessState(nextSession);
        return;
      }

      const sameActiveUser = Boolean(user?.id && nextSession.user?.id === user.id && role);
      if (sameActiveUser) {
        applyAccessState(nextSession);
        return;
      }

      setLoading(true);
      applyAccessState(nextSession).finally(() => {
        if (mountedRef.current) setLoading(false);
      });
    });

    // Multi-tab logout & token eviction sync
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key && e.key.includes('auth-token') && e.newValue === null) {
        accessSeqRef.current += 1;
        clearTransientAuthStorage();
        setSession(null);
        setUser(null);
        setRole(null);
        setMustChangePassword(false);
      }
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      mountedRef.current = false;
      listener?.subscription.unsubscribe();
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [applyAccessState]);

  // Proactive Token Expiry Refresh Watchdog (refreshes 90s prior to access_token expiration)
  useEffect(() => {
    if (!session?.expires_at) return;

    const msUntilRefresh = session.expires_at * 1000 - Date.now() - 90 * 1000;
    const delay = Math.max(msUntilRefresh, 5000);

    const refreshTimer = window.setTimeout(async () => {
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data.session || !isSessionTokenValid(data.session)) {
        await signOutSecurely();
      }
    }, delay);

    return () => {
      window.clearTimeout(refreshTimer);
    };
  }, [session?.expires_at, signOutSecurely]);

  // High-Level Security: Inactivity Session Auto-Logout (30 minutes, wall-clock safe when mobile sleeps)
  useEffect(() => {
    if (!session) return;

    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
    let timeoutId: ReturnType<typeof window.setTimeout>;
    let lastActiveAt = Date.now();

    const checkAndReset = () => {
      if (Date.now() - lastActiveAt >= INACTIVITY_LIMIT_MS) {
        void signOutSecurely();
        return;
      }
      lastActiveAt = Date.now();
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        void signOutSecurely();
      }, INACTIVITY_LIMIT_MS);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastActiveAt >= INACTIVITY_LIMIT_MS) {
        void signOutSecurely();
      } else {
        window.clearTimeout(timeoutId);
        timeoutId = window.setTimeout(() => {
          void signOutSecurely();
        }, Math.max(1000, INACTIVITY_LIMIT_MS - (Date.now() - lastActiveAt)));
      }
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, checkAndReset, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    checkAndReset();

    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((ev) => window.removeEventListener(ev, checkAndReset));
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [session, signOutSecurely]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        role,
        mustChangePassword,
        loading,
        setSession,
        signOutSecurely,
        clearMustChangePasswordNotice,
        refreshAccessState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
