import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { validateEmail, validateUsername } from '../lib/format';
import { formatSupabaseError } from '../lib/forumApi';
import { supabase } from '../lib/supabase';
import { LIMITS, type RouteView } from '../types/forum';

interface AuthViewProps {
  mode: 'signin' | 'register' | 'reset';
  isConfigured: boolean;
  onNavigate: (view: RouteView) => void;
  onAuthSuccess: () => void;
}

export function AuthView({ mode, isConfigured, onNavigate, onAuthSuccess }: AuthViewProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetComplete, setResetComplete] = useState(false);

  const switchMode = (target: 'signin' | 'register') => {
    setForgotMode(false);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
    onNavigate({ page: target });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isConfigured || !supabase) {
      setError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.'
      );
      return;
    }

    if (mode === 'reset') {
      if (password.length < LIMITS.PASSWORD_MIN) {
        setError(`Password must be at least ${LIMITS.PASSWORD_MIN} characters.`);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) {
          setError(formatSupabaseError(updateError));
          return;
        }
        setNotice('Your password has been updated.');
        setResetComplete(true);
        setPassword('');
        setConfirmPassword('');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not update password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    if (forgotMode) {
      setSubmitting(true);
      try {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (resetError) {
          setError(formatSupabaseError(resetError));
          return;
        }
        setNotice('If an account exists for that email, a password reset link has been sent.');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not send reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const usernameErr = validateUsername(username);
      if (usernameErr) {
        setError(usernameErr);
        return;
      }
      if (password.length < LIMITS.PASSWORD_MIN) {
        setError(`Password must be at least ${LIMITS.PASSWORD_MIN} characters.`);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: username.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpError) {
          setError(formatSupabaseError(signUpError));
          return;
        }
        if (data.session) {
          onAuthSuccess();
        } else {
          setNotice(
            'Account created. Check your email inbox for a confirmation link before signing in.'
          );
          setPassword('');
          setConfirmPassword('');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 1) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(formatSupabaseError(signInError));
        return;
      }
      onAuthSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'reset'
      ? 'Set a new password'
      : forgotMode
        ? 'Reset password'
        : mode === 'register'
          ? 'Create an account'
          : 'Sign in';

  return (
    <section className="max-w-[460px] mx-auto space-y-4 py-2">
      {!isConfigured && (
        <div
          role="note"
          className="panel-card bg-[#fffaf2] border-[#d9b98c] dark:bg-[#2b2419] dark:border-[#6e5632] px-4 py-3 text-sm text-[var(--color-ink-muted)]"
        >
          Account sign-in and registration require{' '}
          <span className="font-mono text-xs text-[var(--color-ink)]">VITE_SUPABASE_URL</span> and{' '}
          <span className="font-mono text-xs text-[var(--color-ink)]">
            VITE_SUPABASE_PUBLISHABLE_KEY
          </span>
          .
        </div>
      )}

      <div className="panel-card overflow-hidden">
        <div className="bg-[var(--color-masthead)] text-[var(--color-masthead-ink)] px-5 py-4 space-y-1">
          <h1 className="font-display font-extrabold text-2xl">{heading}</h1>
          <p className="text-sm text-[var(--color-masthead-muted)]">
            {mode === 'reset'
              ? 'Choose a new password for your account.'
              : forgotMode
                ? 'Enter your email and we will send you a reset link.'
                : mode === 'register'
                  ? 'Register to start threads and reply on the board.'
                  : 'Sign in with your account to write posts and replies.'}
          </p>
        </div>

        {mode !== 'reset' && !forgotMode && (
          <div className="grid grid-cols-2 border-b border-[var(--color-line)] bg-[var(--color-bar)]">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2.5 text-sm font-medium border-r border-[var(--color-line)] cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[var(--color-sheet)] text-[var(--color-ink)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2.5 text-sm font-medium cursor-pointer ${
                mode === 'register'
                  ? 'bg-[var(--color-sheet)] text-[var(--color-ink)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-username"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={LIMITS.USERNAME_MAX}
                placeholder="e.g. john_doe"
                required
                className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                3–24 characters. Letters, numbers, underscores, and hyphens.
              </p>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
          )}

          {!forgotMode && (
            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
              >
                {mode === 'reset' ? 'New password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signin' ? 'Your password' : 'At least 6 characters'}
                  required
                  className="w-full h-10 pl-3 pr-10 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-10 w-10 inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && !forgotMode && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-sm font-semibold text-[var(--color-ink)] mb-1"
              >
                Confirm password
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Type your password again"
                required
                className="w-full h-10 px-3 text-sm bg-[var(--color-sheet)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {error}
            </p>
          )}

          {notice && (
            <p role="status" className="text-sm text-[var(--color-ok)] font-medium">
              {notice}
            </p>
          )}

          {resetComplete ? (
            <button
              type="button"
              onClick={onAuthSuccess}
              className="w-full bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold h-10 rounded-[3px] cursor-pointer"
            >
              Continue to board
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white text-sm font-semibold h-10 rounded-[3px] disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'reset'
                  ? 'Update password'
                  : forgotMode
                    ? 'Send reset link'
                    : mode === 'register'
                      ? 'Create account'
                      : 'Sign in'}
            </button>
          )}

          {mode === 'signin' && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setForgotMode((prev) => !prev);
                  setError(null);
                  setNotice(null);
                }}
                className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                {forgotMode ? 'Back to sign in' : 'Forgot your password?'}
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
