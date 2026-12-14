import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Info, AlertTriangle, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export type AuthTransitionVariant = 'success' | 'info' | 'warning' | 'error';

export interface AuthTransitionProps {
  mode?: 'login' | 'logout' | 'redirect';
  variant?: AuthTransitionVariant;
  username?: string;
  title?: string;
  subtitle?: string;
  durationSeconds?: number;
  forcedTheme?: 'dark' | 'light';
  restorePortfolioThemeOnUnmount?: boolean;
  onComplete: () => void;
}

const VARIANT_STYLES: Record<
  AuthTransitionVariant,
  {
    halo: string;
    circle: string;
    Icon: typeof Check;
  }
> = {
  success: {
    halo: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    circle: 'bg-emerald-500 shadow-emerald-500/25',
    Icon: Check,
  },
  info: {
    halo: 'bg-sky-500/15 dark:bg-sky-500/20',
    circle: 'bg-sky-500 shadow-sky-500/25',
    Icon: Info,
  },
  warning: {
    halo: 'bg-amber-500/15 dark:bg-amber-500/20',
    circle: 'bg-amber-500 shadow-amber-500/25',
    Icon: AlertTriangle,
  },
  error: {
    halo: 'bg-rose-500/15 dark:bg-rose-500/20',
    circle: 'bg-rose-500 shadow-rose-500/25',
    Icon: ShieldAlert,
  },
};

function getSavedPortfolioTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem('vs-portfolio-theme');
    if (saved === 'light') return 'light';
    if (saved === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
  } catch {}
  return 'dark';
}

export function AuthTransition({
  mode = 'redirect',
  variant = 'success',
  username,
  title,
  subtitle,
  durationSeconds = 2,
  forcedTheme,
  restorePortfolioThemeOnUnmount = false,
  onComplete,
}: AuthTransitionProps) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const onCompleteRef = useRef(onComplete);
  const { dismiss } = useToast();
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;

  useEffect(() => {
    dismissRef.current();
  }, []);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Preserve the exact active theme if a scoped layout (e.g. admin/writer) unmounts during transition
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

    return () => {
      if (restorePortfolioThemeOnUnmount) {
        const nextTheme = getSavedPortfolioTheme();
        root.classList.remove('light', 'dark');
        root.classList.add(nextTheme);
        root.setAttribute('data-theme', nextTheme);
      }
    };
  }, [forcedTheme, restorePortfolioThemeOnUnmount]);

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
    title ??
    (mode === 'login'
      ? 'Successfully signed in'
      : mode === 'logout'
        ? 'Successfully signed out'
        : 'Redirecting');

  const resolvedSubtitle =
    subtitle ??
    (mode === 'login'
      ? username
        ? `Welcome back, ${username}. Your session has been verified and is ready.`
        : 'Your account has been verified and your session is ready.'
      : mode === 'logout'
        ? 'Your session has been securely ended and local credentials cleared.'
        : 'Please wait while we take you to your destination.');

  const countdownLabel =
    secondsLeft > 0
      ? `Redirecting in ${secondsLeft} ${secondsLeft === 1 ? 'second' : 'seconds'}...`
      : 'Redirecting...';

  const { halo, circle, Icon } = VARIANT_STYLES[variant];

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
        {/* Status Circular Badge with Soft Halo */}
        <div
          className={cn(
            'mb-6 flex h-16 w-16 items-center justify-center rounded-full animate-in zoom-in-50 duration-300',
            halo
          )}
        >
          <div
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full shadow-sm',
              circle
            )}
          >
            <Icon className="h-6 w-6 text-white" strokeWidth={2.75} />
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
