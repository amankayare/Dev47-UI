import { useState, useEffect } from 'react';
import { useLocation, Link } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { AuthTransition } from '@/components/ui/AuthTransition';
import { useTheme } from '@/hooks/use-theme';
import { Home, Eye, EyeOff } from 'lucide-react';
import { apiUrl } from '@/utils/api';
import { setAuthSession } from '@/utils/authSession';
import { isDev47Subdomain } from '@/utils/urlUtils';

interface LoginData {
  username: string;
  password: string;
}

interface LoginResponse {
  access_token: string;
  user: {
    id: number;
    username: string;
    email: string;
    is_admin: boolean;
  };
  message: string;
}

export default function Login() {
  const { theme } = useTheme();
  const [formData, setFormData] = useState<LoginData>({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loginTransition, setLoginTransition] = useState<{
    username: string;
    destination: string;
  } | null>(null);
  const [, setLocation] = useLocation();
  const { toast, dismiss } = useToast();

  // Check for auth error message or auth toast on component mount
  useEffect(() => {
    const authError = localStorage.getItem('authError');
    if (authError) {
      setError(authError);
      localStorage.removeItem('authError'); // Clear the message after displaying
    }

    const authToast = localStorage.getItem('authToast');
    if (authToast) {
      try {
        const parsed = JSON.parse(authToast);
        toast({
          title: parsed.title || 'Sign In Required',
          description: parsed.description || 'Please sign in to continue.',
        });
      } catch {
        toast({
          title: 'Sign In Required',
          description: authToast,
        });
      }
      localStorage.removeItem('authToast'); // Clear after displaying
    }
  }, [toast]);

  const loginMutation = useMutation({
    mutationFn: async (data: LoginData): Promise<LoginResponse> => {
      const response = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Login failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      // 1. Establish fresh session and wipe all prior in-memory queries/caches
      setAuthSession(data.access_token, data.user);
      dismiss();

      // 2. Determine target destination
      const returnUrl = localStorage.getItem('returnUrl');
      let destination: string;
      if (returnUrl) {
        localStorage.removeItem('returnUrl');
        destination = returnUrl;
      } else if (data.user.is_admin) {
        destination = '/admin';
      } else {
        destination = isDev47Subdomain() ? '/' : '/blogs';
      }

      // 3. Show sign-in transition screen with countdown instead of toast
      setLoginTransition({
        username: data.user.username,
        destination,
      });
    },
    onError: (error: Error) => {
      setError(error.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate(formData);
  };

  if (loginTransition) {
    return (
      <AuthTransition
        mode="login"
        username={loginTransition.username}
        durationSeconds={2}
        onComplete={() => {
          const dest = loginTransition.destination;
          if (/^https?:\/\//i.test(dest)) {
            window.location.href = dest;
          } else {
            setLocation(dest);
          }
        }}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground font-vs relative overflow-hidden">
      {/* Clean Background */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Subtle Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px]"></div>
      </div>
      
      {/* Header */}
      <div className="relative z-10 w-full bg-background/80 backdrop-blur-xl border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 py-2 sm:p-4 flex items-center justify-between w-full">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3 cursor-pointer transition-transform hover:scale-105" onClick={() => setLocation("/blogs")}>
              <img 
                src={theme === 'dark' ? '/logo-dark.svg' : '/logo-light.svg'} 
                alt="DEV47 Logo" 
                className="h-10 sm:h-12 md:h-14 w-auto"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <ThemeToggle 
              variant="ghost"
              className="hover:bg-accent/50 rounded-lg transition-all duration-200 backdrop-blur-sm"
              showTooltip={true}
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card/90 backdrop-blur-xl border-border/40 shadow-2xl shadow-black/5 dark:shadow-black/20">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-primary via-blue-600 to-purple-600 bg-clip-text text-transparent">
            Hi! Welcome
          </CardTitle>
          <CardDescription className="text-muted-foreground/80">
            Sign in to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="username">Username or Email</Label>
              <Input
                id="username"
                type="text"
                value={formData.username}
                onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                placeholder="Enter your username or email"
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link 
                  href="/forgot-password" 
                  className="text-xs text-primary hover:underline transition-all"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Enter your password"
                  className="pr-10"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 text-muted-foreground hover:text-foreground hover:bg-transparent"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full text-white" 
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            Don't have an account?{' '}
            <Link href="/register" className="text-primary hover:underline">
              Sign up
            </Link>
          </p>
        </CardFooter>
      </Card>
      </div>
    </div>
  );
}