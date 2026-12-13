import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AuthTransitionProps {
  mode: 'login' | 'logout';
  username?: string;
  title?: string;
  subtitle?: string;
  durationSeconds?: number;
  forcedTheme?: 'dark' | 'light';
  onComplete: () => void;
}

export function AuthTransition({
  mode,
  username,
  title,
  subtitle,
  durationSeconds = 2,
  forcedTheme,
  onComplete,
}: AuthTransitionProps) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Preserve the exact active theme if a scoped layout (e.g. admin/writer) unmounts during logout
  useLayoutEffect(() => {
    if (!forcedTheme || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(forcedTheme);
    root.setAttribute('data-theme', forcedTheme);
  }, [forcedTheme]);

  useEffect(() => {
    if (!forcedTheme || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(forcedTheme);
    root.setAttribute('data-theme', forcedTheme);
  }, [forcedTheme]);

  useEffect(() => {
    setSecondsLeft(durationSeconds);

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timeout = window.setTimeout(() => {
      onCompleteRef.current();
    }, durationSeconds * 1000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [durationSeconds]);

  const resolvedTitle =
    title ?? (mode === 'login' ? 'Successfully signed in' : 'Successfully signed out');

  const resolvedSubtitle =
    subtitle ??
    (mode === 'login'
      ? username
        ? `Welcome back, ${username}. Your session has been verified and is ready.`
        : 'Your account has been verified and your session is ready.'
      : 'Your session has been securely ended and local credentials cleared.');

  const countdownLabel =
    secondsLeft > 0
      ? `Redirecting in ${secondsLeft} ${secondsLeft === 1 ? 'second' : 'seconds'}...`
      : 'Redirecting...';

  return (
    <div
      className={cn(
        'fixed inset-0 z-[100] flex min-h-screen w-full items-center justify-center bg-background p-4 text-foreground font-vs',
        forcedTheme
      )}
      role="status"
      aria-live="polite"
    >
      {/* Subtle Grid Pattern consistent with auth screens */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px]" />

      <div className="relative z-10 flex w-full max-w-[440px] min-h-[380px] flex-col items-center justify-center rounded-2xl border border-border/70 bg-card px-8 py-12 text-center shadow-sm dark:border-border/50 dark:shadow-2xl dark:shadow-black/30 animate-in fade-in-0 zoom-in-95 duration-300">
        {/* Green Circular Success Icon with Soft Halo */}
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 animate-in zoom-in-50 duration-300">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/25">
            <Check className="h-6 w-6 text-white" strokeWidth={3} />
          </div>
        </div>

        <h1 className="text-xl sm:text-[22px] font-bold tracking-tight text-foreground">
          {resolvedTitle}
        </h1>

        <p className="mt-2.5 max-w-[300px] text-sm leading-relaxed text-muted-foreground">
          {resolvedSubtitle}
        </p>

        <p className="mt-6 text-xs sm:text-[13px] font-medium text-muted-foreground/80">
          {countdownLabel}
        </p>
      </div>
    </div>
  );
}
