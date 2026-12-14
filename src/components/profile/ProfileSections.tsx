import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  User,
  Lock,
  Save,
  Eye,
  EyeOff,
  Bookmark,
  Clock,
  ExternalLink,
  Trash2,
  BookOpen,
  MessageSquare,
  Bell,
  Search,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiUrl, apiAssetUrl } from '@/utils/api';
import { useBookmarks } from '@/hooks/useBookmarks';
import { isDev47Subdomain } from '@/utils/urlUtils';
import {
  getCurrentUser,
  clearAuthSession,
  updateSessionUser,
  triggerRedirectTransition,
} from '@/utils/authSession';

export type ProfileTab = 'profile' | 'security' | 'bookmarks' | 'activity' | 'preferences';

export const PROFILE_TAB_IDS: ProfileTab[] = [
  'profile',
  'security',
  'bookmarks',
  'activity',
  'preferences',
];

export interface ProfileSectionUser {
  id: number;
  username: string;
  email: string;
  is_admin?: boolean;
  role?: string;
  is_writer?: boolean;
  created_at?: string;
  last_login?: string;
}

interface ProfileSectionsProps {
  activeTab: ProfileTab;
  user: ProfileSectionUser | null | undefined;
  onProfileUpdated?: (updatedUser: any) => void;
}

export function ProfileSections({
  activeTab,
  user,
  onProfileUpdated,
}: ProfileSectionsProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const currentSession = getCurrentUser();

  const [bookmarkSearch, setBookmarkSearch] = useState('');
  const { bookmarks, toggleBookmark, isLoading: isLoadingBookmarks } = useBookmarks();

  const [profileData, setProfileData] = useState({
    username: user?.username || '',
    email: user?.email || '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  useEffect(() => {
    if (user) {
      setProfileData({
        username: user.username || '',
        email: user.email || '',
      });
    }
  }, [user]);

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { username: string; email: string }) => {
      const token = localStorage.getItem('token');
      const response = await fetch(apiUrl('/api/auth/profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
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
        throw new Error('Session expired. Please login again.');
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to update profile');
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'Profile updated successfully',
        description: 'Your profile information has been updated.',
      });

      if (data?.user) {
        updateSessionUser(data.user);
        onProfileUpdated?.(data.user);
      }
      queryClient.invalidateQueries({
        queryKey: ['user-profile', currentSession?.id || currentSession?.username || 'me'],
      });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
    },
    onError: (err: Error) => {
      toast({
        title: 'Error updating profile',
        description: err.message,
        variant: 'destructive',
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      const token = localStorage.getItem('token');
      const response = await fetch(apiUrl('/api/auth/change-password'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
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
        throw new Error('Session expired. Please login again.');
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || 'Failed to change password');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: 'Password changed successfully',
        description: 'Your password has been updated.',
      });

      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    },
    onError: (err: Error) => {
      toast({
        title: 'Error changing password',
        description: err.message,
        variant: 'destructive',
      });
    },
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileData.username.trim() || !profileData.email.trim()) {
      toast({
        title: 'Validation error',
        description: 'Username and email are required.',
        variant: 'destructive',
      });
      return;
    }
    updateProfileMutation.mutate(profileData);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      toast({
        title: 'Validation error',
        description: 'All password fields are required.',
        variant: 'destructive',
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({
        title: 'Validation error',
        description: 'New passwords do not match.',
        variant: 'destructive',
      });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast({
        title: 'Validation error',
        description: 'New password must be at least 6 characters long.',
        variant: 'destructive',
      });
      return;
    }

    changePasswordMutation.mutate({
      currentPassword: passwordData.currentPassword,
      newPassword: passwordData.newPassword,
    });
  };

  const filteredBookmarks = bookmarks.filter((b) => {
    if (!bookmarkSearch.trim()) return true;
    const q = bookmarkSearch.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      (b.excerpt && b.excerpt.toLowerCase().includes(q)) ||
      (b.category?.name && b.category.name.toLowerCase().includes(q))
    );
  });

  return (
    <>
      {activeTab === 'profile' && (
        <Card className="rounded-3xl border border-border bg-card dark:bg-card/40 backdrop-blur-md shadow-sm">
          <CardHeader className="pb-4 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <User className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl font-bold tracking-tight">Profile Information</CardTitle>
                <CardDescription className="text-xs">
                  Update your public display identity and contact email address.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 sm:p-6 pt-2">
            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Username
                </Label>
                <Input
                  id="username"
                  type="text"
                  value={profileData.username}
                  onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                  placeholder="Your unique handle"
                  className="rounded-xl bg-background/50 border-border/60 focus:border-cyan-500/50"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={profileData.email}
                  onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                  placeholder="you@example.com"
                  className="rounded-xl bg-background/50 border-border/60 focus:border-cyan-500/50"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold px-6 shadow-sm"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {updateProfileMutation.isPending ? 'Saving Changes...' : 'Save Profile Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'security' && (
        <Card className="rounded-3xl border border-border bg-card dark:bg-card/40 backdrop-blur-md shadow-sm">
          <CardHeader className="pb-4 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl font-bold tracking-tight">Security & Credentials</CardTitle>
                <CardDescription className="text-xs">
                  Keep your account protected with a strong, updated password.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 sm:p-6 pt-2">
            <form onSubmit={handlePasswordSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="currentPassword" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Current Password
                </Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showPasswords.current ? 'text' : 'password'}
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    placeholder="Enter your current password"
                    className="rounded-xl bg-background/50 border-border/60 pr-10 focus:border-cyan-500/50"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                  >
                    {showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="newPassword" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPasswords.new ? 'text' : 'password'}
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                    placeholder="At least 6 characters"
                    className="rounded-xl bg-background/50 border-border/60 pr-10 focus:border-cyan-500/50"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                  >
                    {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Confirm New Password
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showPasswords.confirm ? 'text' : 'password'}
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    placeholder="Re-type your new password"
                    className="rounded-xl bg-background/50 border-border/60 pr-10 focus:border-cyan-500/50"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                  >
                    {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold px-6 shadow-sm"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'bookmarks' && (
        <div className="space-y-6">
          <Card className="rounded-3xl border border-border bg-card dark:bg-card/40 backdrop-blur-md shadow-sm">
            <CardHeader className="pb-4 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                    <Bookmark className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-xl font-bold tracking-tight">Read Later Queue</CardTitle>
                      <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-bold">
                        {bookmarks.length} {bookmarks.length === 1 ? 'article' : 'articles'}
                      </Badge>
                    </div>
                    <CardDescription className="text-xs">
                      Articles you have saved to read at your convenience.
                    </CardDescription>
                  </div>
                </div>

                {bookmarks.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Filter saved articles..."
                      value={bookmarkSearch}
                      onChange={(e) => setBookmarkSearch(e.target.value)}
                      className="rounded-xl bg-background/50 border-border/60 pl-9 text-xs"
                    />
                  </div>
                )}
              </div>
            </CardHeader>
          </Card>

          {isLoadingBookmarks ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-2xl bg-card/40 border border-border/40 animate-pulse" />
              ))}
            </div>
          ) : bookmarks.length === 0 ? (
            <Card className="rounded-3xl border border-border bg-card dark:bg-card/30 backdrop-blur-md p-8 sm:p-10 text-center">
              <div className="max-w-md mx-auto space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <Bookmark className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-foreground">No Saved Articles Yet</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    When you encounter interesting posts on Dev47, tap the bookmark icon to queue them up here for later reading.
                  </p>
                </div>
                <div className="pt-2">
                  <Button
                    onClick={() => setLocation(isDev47Subdomain() ? '/' : '/blogs')}
                    className="rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold gap-2 shadow-sm"
                  >
                    <BookOpen className="w-4 h-4" />
                    Explore Blog Feed
                  </Button>
                </div>
              </div>
            </Card>
          ) : filteredBookmarks.length === 0 ? (
            <Card className="rounded-3xl border border-border bg-card dark:bg-card/30 backdrop-blur-md p-8 text-center">
              <p className="text-sm text-muted-foreground">No bookmarked articles matched &quot;{bookmarkSearch}&quot;.</p>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredBookmarks.map((blog) => (
                <div
                  key={blog.id}
                  className="group relative rounded-2xl border border-border bg-card dark:bg-card/40 backdrop-blur-md p-4 sm:p-5 hover:border-cyan-500/30 transition-all duration-300 shadow-sm flex flex-col sm:flex-row gap-4 sm:gap-5 items-start"
                >
                  {blog.cover_image ? (
                    <div className="w-full sm:w-40 sm:h-28 aspect-video sm:aspect-auto rounded-xl overflow-hidden bg-muted flex-shrink-0 border border-border/40">
                      <img
                        src={apiAssetUrl(blog.cover_image)}
                        alt={blog.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  ) : (
                    <div className="w-full sm:w-40 sm:h-28 aspect-video sm:aspect-auto rounded-xl bg-muted/40 dark:bg-gradient-to-br dark:from-cyan-950/40 dark:via-blue-950/30 dark:to-purple-950/40 flex items-center justify-center flex-shrink-0 border border-border/40">
                      <BookOpen className="w-8 h-8 text-cyan-500/40" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {blog.category && (
                        <Badge variant="outline" className="text-[10px] uppercase font-bold border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/5 px-2 py-0.5 rounded-md">
                          {blog.category.name}
                        </Badge>
                      )}
                      {blog.reading_time && (
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-cyan-500 dark:text-cyan-400" />
                          {blog.reading_time} min read
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => window.open(`/blog/${blog.id}`, '_blank')}
                      className="font-bold text-base text-foreground group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors line-clamp-2 cursor-pointer leading-snug"
                    >
                      {blog.title}
                    </h3>

                    {blog.excerpt && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {blog.excerpt}
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <Button
                        size="sm"
                        onClick={() => window.open(`/blog/${blog.id}`, '_blank')}
                        className="rounded-xl bg-cyan-500/10 hover:bg-cyan-500 hover:text-black text-cyan-600 dark:text-cyan-400 text-xs font-bold h-8 px-3.5 border border-cyan-500/30 gap-1.5 transition-all"
                      >
                        <span>Read Post</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleBookmark(blog)}
                        className="rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-xs h-8 px-3 gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <Card className="rounded-3xl border border-border bg-card dark:bg-card/40 backdrop-blur-md p-8 sm:p-10 text-center">
          <div className="max-w-md mx-auto space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <MessageSquare className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">Discussion Activity Hub</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                This space will soon aggregate all your blog comments, community replies, and discussions in one unified stream.
              </p>
            </div>
          </div>
        </Card>
      )}

      {activeTab === 'preferences' && (
        <Card className="rounded-3xl border border-border bg-card dark:bg-card/40 backdrop-blur-md p-8 sm:p-10 text-center">
          <div className="max-w-md mx-auto space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Bell className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">Notification & Email Preferences</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Customise your newsletter subscriptions, article digest frequency, and security alerts.
              </p>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
