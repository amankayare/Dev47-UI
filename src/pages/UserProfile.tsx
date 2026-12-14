import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useTheme } from '@/hooks/use-theme';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { 
  User, 
  Lock, 
  Calendar, 
  Shield,
  ArrowLeft,
  AlertCircle,
  LogOut,
  Sun,
  Moon,
  Bookmark,
  MessageSquare,
  Bell,
  Sparkles,
  PenTool
} from 'lucide-react';
import { apiUrl } from '@/utils/api';
import { useBookmarks } from '@/hooks/useBookmarks';
import { isDev47Subdomain } from '@/utils/urlUtils';
import {
  getCurrentUser,
  getAuthToken,
  clearAuthSession,
  logoutSession,
  updateSessionUser,
  triggerRedirectTransition,
} from '@/utils/authSession';
import {
  ProfileSections,
  PROFILE_TAB_IDS,
  type ProfileTab,
} from '@/components/profile/ProfileSections';

interface UserProfileData {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
  role?: string;
  is_writer?: boolean;
  created_at: string;
  last_login: string;
}

export default function UserProfile() {
  const { theme, setTheme } = useTheme();
  const [, setLocation] = useLocation();

  // Read initial tab from URL query parameter (e.g. /profile?tab=bookmarks)
  const getInitialTab = (): ProfileTab => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab') as ProfileTab;
      if (PROFILE_TAB_IDS.includes(tabParam)) {
        return tabParam;
      }
    } catch {}
    return 'profile';
  };

  const [activeTab, setActiveTab] = useState<ProfileTab>(getInitialTab);

  // Bookmarks hook (used for sidebar count badge)
  const { bookmarks } = useBookmarks();

  const currentSession = getCurrentUser();
  const token = getAuthToken();
  const isSessionAdmin = Boolean(currentSession?.is_admin || currentSession?.role === 'admin');

  useEffect(() => {
    if (!token || !currentSession) {
      setLocation('/login');
      return;
    }
    if (isSessionAdmin) {
      setLocation(`/admin#${activeTab}`);
    }
  }, [token, currentSession, isSessionAdmin, activeTab, setLocation]);

  // Fetch user profile - strictly scoped to current user identity with 0 staleTime
  const { data: user, isLoading, error } = useQuery<UserProfileData>({
    queryKey: ['user-profile', currentSession?.id || currentSession?.username || 'me'],
    queryFn: async (): Promise<UserProfileData> => {
      const activeToken = getAuthToken();
      if (!activeToken) {
        throw new Error('Not authenticated');
      }
      const response = await fetch(apiUrl('/api/auth/profile'), {
        headers: {
          'Authorization': `Bearer ${activeToken}`,
        },
      });

      if (response.status === 401) {
        clearAuthSession();
        triggerRedirectTransition({
          mode: 'redirect',
          variant: 'warning',
          title: 'Session expired',
          subtitle: 'Your session has expired. Please login again.',
          destination: '/login',
        });
        throw new Error('Session expired');
      }

      if (!response.ok) {
        throw new Error('Failed to fetch profile');
      }

      return response.json();
    },
    enabled: Boolean(token && currentSession && !isSessionAdmin),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // Update session metadata or redirect admins into unified dashboard
  useEffect(() => {
    if (user) {
      const isUserAdmin = Boolean(user.is_admin || user.role === 'admin');
      updateSessionUser({
        username: user.username,
        email: user.email,
        is_admin: isUserAdmin,
        role: user.role,
        is_writer: Boolean(user.is_writer),
      });
      if (isUserAdmin) {
        setLocation(`/admin#${activeTab}`);
      }
    }
  }, [user, activeTab, setLocation]);

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleLogout = () => {
    logoutSession();
  };

  if (isSessionAdmin) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-500"></div>
          <span className="text-xs uppercase tracking-widest text-muted-foreground font-mono">Loading Profile...</span>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-border/50 bg-card/60 backdrop-blur-xl">
          <CardContent className="pt-8 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
            <h3 className="text-xl font-bold">Error Loading Profile</h3>
            <p className="text-muted-foreground text-sm">Failed to load your account information.</p>
            <Button
              onClick={() => setLocation(isDev47Subdomain() ? '/' : '/blogs')}
              className="rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Blogs
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Navigation Items Definition for Scalable Vertical Menu
  const navItems = [
    {
      id: 'profile' as ProfileTab,
      label: 'Profile Information',
      description: 'Personal details and email',
      icon: User,
    },
    {
      id: 'security' as ProfileTab,
      label: 'Security & Password',
      description: 'Password and credentials',
      icon: Lock,
    },
    {
      id: 'bookmarks' as ProfileTab,
      label: 'Read Later',
      description: 'Saved articles queue',
      icon: Bookmark,
      badge: bookmarks.length > 0 ? bookmarks.length : undefined,
    },
    {
      id: 'activity' as ProfileTab,
      label: 'Activity & Comments',
      description: 'Your discussion history',
      icon: MessageSquare,
      comingSoon: true,
    },
    {
      id: 'preferences' as ProfileTab,
      label: 'Preferences',
      description: 'Notifications & digest',
      icon: Bell,
      comingSoon: true,
    },
  ];

  return (
    <div className="min-h-screen bg-background hero-squares">
      {/* Sticky Header */}
      <header className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation(isDev47Subdomain() ? '/' : '/blogs')}
            className="text-cyan-400 hover:bg-cyan-500/10 font-bold rounded-full px-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Blogs
          </Button>

          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2.5 px-3 py-1.5 h-10 rounded-full border border-border/50 bg-background/50 backdrop-blur-md shadow-sm hover:border-cyan-500/30 transition-all duration-300"
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 shadow-inner text-white font-bold text-xs">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-semibold tracking-wide text-foreground">
                    {user.username}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-popover/95 backdrop-blur-xl border-border/50 rounded-2xl p-2 shadow-2xl">
                <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border/50">
                  Signed in as <strong className="text-foreground">{user.email}</strong>
                </div>
                <DropdownMenuItem
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="cursor-pointer rounded-xl hover:bg-cyan-500/10 transition-colors p-2 mt-1"
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-full bg-cyan-500/10 text-cyan-400 mr-2.5">
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </div>
                  <span className="font-medium text-sm">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-border/50 my-1" />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer rounded-xl hover:bg-destructive/10 text-destructive transition-colors p-2"
                >
                  <div className="flex items-center justify-center w-7 h-7 rounded-full bg-destructive/10 mr-2.5">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <span className="font-medium text-sm">Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Container with 2-Column Vertical Nav Layout */}
      <main className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Page Title */}
        <div className="mb-8 space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Account Dashboard
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Settings & Workspace
          </h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Manage your credentials, preferences, and saved reading list across the platform.
          </p>
        </div>

        {/* Mobile Horizontal Pill Selector */}
        <div className="lg:hidden mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-400 shadow-sm'
                    : 'bg-card/40 border-border/50 text-muted-foreground hover:text-foreground hover:border-border'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-cyan-500 text-black font-black">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Vertical Navigation Sidebar */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* User Identity Micro-Card */}
            <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <Avatar className="h-14 w-14 border-2 border-cyan-500/30 ring-4 ring-cyan-500/10">
                  <AvatarFallback className="bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 text-white font-black text-xl">
                    {user.username.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-lg text-foreground tracking-tight truncate">
                      {user.username}
                    </h2>
                    {user.is_admin ? (
                      <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20 text-[10px] px-2 py-0.5 font-bold">
                        <Shield className="w-3 h-3 mr-1" />
                        Admin
                      </Badge>
                    ) : (user.role === 'writer' || user.is_writer) ? (
                      <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] px-2 py-0.5 font-bold">
                        ✍️ Writer
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  <p className="text-[11px] text-muted-foreground/80 flex items-center gap-1 font-mono pt-1">
                    <Calendar className="w-3 h-3 text-cyan-500/70" />
                    Joined {formatDate(user.created_at)}
                  </p>
                </div>
              </div>
            </div>

            {/* Writer & Admin Quick Portal */}
            {(user.is_admin || user.role === 'writer' || user.is_writer) && (
              <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-5 space-y-2.5 backdrop-blur-md shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <Sparkles className="w-4 h-4" />
                  Creator Studio
                </div>
                <p className="text-xs text-muted-foreground">
                  You are authorized to publish and compose articles on Dev47.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLocation(user.is_admin ? '/admin#content/blogs' : '/writer/blogs')}
                    className="rounded-xl border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 font-bold text-xs"
                  >
                    {user.is_admin ? 'All Blogs' : 'My Articles'}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setLocation(user.is_admin ? '/admin#content/blogs/new' : '/writer/blogs/new')}
                    className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    New Post
                  </Button>
                </div>
              </div>
            )}

            {/* Vertical Navigation Menu */}
            <div className="rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md p-3 shadow-sm space-y-1.5">
              <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">
                Navigation
              </div>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full group flex items-center justify-between p-3 rounded-xl transition-all duration-200 text-left border ${
                      isActive
                        ? 'bg-muted/80 dark:bg-gradient-to-r dark:from-cyan-500/15 dark:to-blue-500/5 border-border dark:border-cyan-500/40 text-foreground shadow-sm dark:shadow-cyan-500/10'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-lg transition-colors ${
                          isActive
                            ? 'bg-cyan-500/20 text-cyan-400'
                            : 'bg-muted/50 text-muted-foreground group-hover:text-foreground group-hover:bg-muted'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate flex items-center gap-2">
                          {item.label}
                          {item.comingSoon && (
                            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                              Soon
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground/80 truncate">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {item.badge !== undefined && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-500 text-black shadow-sm">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Action Signout */}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl border border-border/40 bg-card/20 hover:bg-destructive/10 hover:border-destructive/30 hover:text-destructive text-muted-foreground text-xs font-bold uppercase tracking-wider transition-all"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out of Dev47
            </button>
          </aside>

          {/* Right Column: Active View Canvas */}
          <div className="lg:col-span-8 space-y-6">
            <ProfileSections activeTab={activeTab} user={user} />
          </div>
        </div>
      </main>
    </div>
  );
}
