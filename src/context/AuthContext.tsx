import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import type { UserProfile } from '../types/auth';

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  profile: UserProfile | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  updateOwnPassword: (newPassword: string) => Promise<{ error?: string }>;
  passwordRecoveryMode: boolean;
  clearPasswordRecoveryMode: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function areProfilesEqual(
  a: UserProfile | null,
  b: UserProfile | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.full_name === b.full_name &&
    a.email === b.email &&
    a.role === b.role &&
    a.is_active === b.is_active
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const isSigningInRef = useRef(false);

  const fetchAndValidateProfile = useCallback(
    async (
      activeSession: Session,
    ): Promise<{ profile: UserProfile | null; error?: string }> => {
      if (!supabase) {
        return { profile: null, error: 'Konfigurasi Supabase belum ditetapkan.' };
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', activeSession.user.id)
        .maybeSingle();

      if (error) {
        return {
          profile: null,
          error: `Ralat pangkalan data Supabase (${error.code || 'DB'}): ${error.message}`,
        };
      }

      if (!data) {
        return {
          profile: null,
          error: `Profil pengguna tidak ditemui dalam jadual public.profiles bagi UID ${activeSession.user.id} (${activeSession.user.email ?? '-'}). Pastikan rekod dimasukkan ke public.profiles.`,
        };
      }

      const typedProfile = data as UserProfile;
      if (!typedProfile.is_active) {
        return {
          profile: null,
          error:
            'Akaun anda telah dinyahaktifkan dan tidak dibenarkan log masuk. Sila hubungi Owner atau Admin.',
        };
      }

      return { profile: typedProfile };
    },
    [],
  );

  const loadActiveProfile = useCallback(
    async (activeSession: Session | null) => {
      if (!supabase || !activeSession?.user) {
        setSession(null);
        setProfile(null);
        return;
      }

      const result = await fetchAndValidateProfile(activeSession);
      if (!result.profile) {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        setAuthError(
          result.error ||
            'Akaun anda belum didaftarkan dalam jadual profil sistem e-RPK.',
        );
        return;
      }

      setAuthError(null);
      setSession(activeSession);
      setProfile((prev) =>
        areProfilesEqual(prev, result.profile) ? prev : result.profile,
      );
    },
    [fetchAndValidateProfile],
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        await loadActiveProfile(data.session);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthError('Gagal menyemak sesi log masuk Supabase.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'INITIAL_SESSION') {
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setProfile(null);
        return;
      }
      if (event === 'TOKEN_REFRESHED') {
        if (nextSession) {
          setSession(nextSession);
        }
        return;
      }
      // Avoid racing with explicit signIn() validation
      if (isSigningInRef.current) return;
      if (nextSession) {
        setTimeout(() => {
          if (mounted && !isSigningInRef.current) {
            void loadActiveProfile(nextSession);
          }
        }, 0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadActiveProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!supabase) {
        return { error: 'Konfigurasi Supabase belum ditetapkan.' };
      }
      setAuthError(null);
      isSigningInRef.current = true;

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        if (error || !data.session) {
          return {
            error:
              error?.message === 'Invalid login credentials'
                ? 'Emel atau kata laluan tidak tepat.'
                : error?.message || 'Gagal log masuk. Sila cuba lagi.',
          };
        }

        const result = await fetchAndValidateProfile(data.session);
        if (!result.profile) {
          await supabase.auth.signOut();
          const msg =
            result.error ||
            'Profil pengguna tidak ditemui. Sila hubungi Owner atau Admin.';
          setAuthError(msg);
          return { error: msg };
        }

        setSession(data.session);
        setProfile(result.profile);
        return {};
      } finally {
        isSigningInRef.current = false;
      }
    },
    [fetchAndValidateProfile],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setAuthError(null);
    setPasswordRecoveryMode(false);
  }, []);

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ error?: string }> => {
      if (!supabase) {
        return { error: 'Konfigurasi Supabase belum ditetapkan.' };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: window.location.origin,
        },
      );
      if (error) {
        return { error: error.message };
      }
      return {};
    },
    [],
  );

  const updateOwnPassword = useCallback(
    async (newPassword: string): Promise<{ error?: string }> => {
      if (!supabase) {
        return { error: 'Konfigurasi Supabase belum ditetapkan.' };
      }
      if (newPassword.length < 8) {
        return { error: 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.' };
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { error: error.message };
      }
      setPasswordRecoveryMode(false);
      return {};
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    if (session) {
      await loadActiveProfile(session);
    }
  }, [session, loadActiveProfile]);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        session,
        profile,
        authError,
        signIn,
        signOut,
        sendPasswordReset,
        updateOwnPassword,
        passwordRecoveryMode,
        clearPasswordRecoveryMode: () => setPasswordRecoveryMode(false),
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth mesti digunakan di dalam AuthProvider');
  }
  return ctx;
}
