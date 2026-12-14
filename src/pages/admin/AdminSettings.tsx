import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AdminLayout from '@/components/admin/AdminLayout';
import { useTheme } from '@/components/ui/theme-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import {
  User,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  Calendar,
  Mail,
  UserCircle,
  CheckCircle2,
  Sun,
  Moon,
  ArrowRight,
  Save,
  Settings,
  Hash,
} from 'lucide-react';
import { apiGet, apiPut } from '@/utils/api';
import { getCurrentUser, updateSessionUser } from '@/utils/authSession';

interface AdminUserResponse {
  user?: {
    id: number;
    username: string;
    email: string;
    is_admin: boolean;
    role?: string;
    created_at: string;
    last_login?: string;
  };
}

interface ChangePasswordData {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

type SettingsTab = 'identity' | 'security';

export default function AdminSettings() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const sessionUser = getCurrentUser();

  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#security') {
      return 'security';
    }
    return 'identity';
  });

  const [profileForm, setProfileForm] = useState({
    username: sessionUser?.username || '',
    email: sessionUser?.email || '',
  });

  const [passwordData, setPasswordData] = useState<ChangePasswordData>({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState<Partial<ChangePasswordData>>({});

  const { data: meData, isLoading: profileLoading } = useQuery<AdminUserResponse>({
    queryKey: ['/api/auth/me', sessionUser?.id || sessionUser?.username || 'admin'],
    queryFn: () => apiGet('/api/auth/me'),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const user = meData?.user;

  useEffect(() => {
    if (user) {
      setProfileForm({
        username: user.username || '',
        email: user.email || '',
      });
      updateSessionUser({
        username: user.username,
        email: user.email,
        is_admin: Boolean(user.is_admin),
        role: user.role,
      });
    }
  }, [user]);

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        null,
        '',
        tab === 'identity' ? window.location.pathname : `#${tab}`
      );
    }
  };

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { username: string; email: string }) => {
      return apiPut('/api/auth/profile', data);
    },
    onSuccess: (data: any) => {
      if (data?.user) {
        updateSessionUser({
          username: data.user.username,
          email: data.user.email,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      toast({
        title: 'Profile Updated',
        description: data?.message || 'Your administrator profile details have been saved.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Update Failed',
        description: error.message || 'Could not update profile details.',
        variant: 'destructive',
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: { current_password: string; new_password: string }) => {
      return apiPut('/api/auth/change-password', {
        currentPassword: data.current_password,
        newPassword: data.new_password,
      });
    },
    onSuccess: (data: any) => {
      toast({
        title: 'Password Updated',
        description: data?.message || 'Your administrator password has been changed.',
      });
      setPasswordData({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
      setPasswordErrors({});
    },
    onError: (error: any) => {
      toast({
        title: 'Password Change Failed',
        description: error.message || 'Failed to change password.',
        variant: 'destructive',
      });
    },
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.username.trim() || !profileForm.email.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Username and email are required.',
        variant: 'destructive',
      });
      return;
    }
    updateProfileMutation.mutate({
      username: profileForm.username.trim(),
      email: profileForm.email.trim(),
    });
  };

  const validatePasswordForm = (): boolean => {
    const newErrors: Partial<ChangePasswordData> = {};

    if (!passwordData.current_password.trim()) {
      newErrors.current_password = 'Current password is required';
    }

    if (!passwordData.new_password.trim()) {
      newErrors.new_password = 'New password is required';
    } else if (passwordData.new_password.length < 8) {
      newErrors.new_password = 'Password must be at least 8 characters';
    }

    if (!passwordData.confirm_password.trim()) {
      newErrors.confirm_password = 'Please confirm your password';
    } else if (passwordData.new_password !== passwordData.confirm_password) {
      newErrors.confirm_password = "Passwords don't match";
    }

    setPasswordErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validatePasswordForm()) {
      changePasswordMutation.mutate({
        current_password: passwordData.current_password,
        new_password: passwordData.new_password,
      });
    }
  };

  const handlePasswordInputChange = (field: keyof ChangePasswordData, value: string) => {
    setPasswordData((prev) => ({ ...prev, [field]: value }));
    if (passwordErrors[field]) {
      setPasswordErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const displayUsername = user?.username || sessionUser?.username || 'Admin';
  const displayEmail = user?.email || sessionUser?.email || '';
  const isProfileDirty =
    Boolean(user) &&
    (profileForm.username.trim() !== (user?.username || '') ||
      profileForm.email.trim() !== (user?.email || ''));

  const navItems: Array<{
    id: SettingsTab;
    label: string;
    description: string;
    icon: typeof User;
  }> = [
    {
      id: 'identity',
      label: 'Profile & Identity',
      description: 'Account info & role metadata',
      icon: User,
    },
    {
      id: 'security',
      label: 'Security & Password',
      description: 'Update administrator credentials',
      icon: KeyRound,
    },
  ];

  const meetsMinLength = passwordData.new_password.length >= 8;
  const passwordsMatch =
    passwordData.new_password.length > 0 &&
    passwordData.new_password === passwordData.confirm_password;

  return (
    <AdminLayout title="Admin Settings" backTo="/admin">
      <div className="w-full max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Mobile Horizontal Pill Selector */}
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-cornflower-500 text-white border-cornflower-500 shadow-md shadow-cornflower-500/20'
                    : 'bg-card/50 border-cornflower-200/40 dark:border-cornflower-500/15 text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* 2-Column Full-Screen Settings Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Sidebar */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Admin Identity Card */}
            <div className="rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl p-6 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <ShieldCheck className="w-24 h-24 text-cornflower-600" />
              </div>
              <div className="flex items-center gap-4 relative z-10">
                <Avatar className="h-14 w-14 border-2 border-cornflower-500/40 ring-4 ring-cornflower-500/10 shadow-md">
                  <AvatarFallback className="bg-gradient-to-tr from-cornflower-600 via-indigo-600 to-purple-600 text-white font-black text-xl">
                    {displayUsername.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-lg text-foreground tracking-tight truncate">
                      {displayUsername}
                    </h2>
                    <Badge className="bg-cornflower-500/15 text-cornflower-600 dark:text-cornflower-400 border border-cornflower-500/30 text-[10px] px-2 py-0.5 font-bold uppercase tracking-wider">
                      <ShieldCheck className="w-3 h-3 mr-1" />
                      Master Admin
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{displayEmail}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-green-600 dark:text-green-400">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      Identity Verified
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Vertical Navigation Menu */}
            <div className="rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl p-3 shadow-sm space-y-1.5">
              <div className="px-3 py-2 text-[11px] font-black uppercase tracking-wider text-muted-foreground dark:text-cornflower-300/60">
                Account Settings
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabChange(item.id)}
                    className={`w-full group flex items-center justify-between p-3.5 rounded-2xl transition-all duration-200 text-left border ${
                      isActive
                        ? 'bg-muted/80 dark:bg-gradient-to-r dark:from-cornflower-500/15 dark:to-indigo-500/5 border-border dark:border-cornflower-500/40 text-foreground shadow-sm dark:shadow-cornflower-500/10'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50 dark:hover:bg-cornflower-500/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl transition-colors ${
                          isActive
                            ? 'bg-cornflower-500 text-white shadow-sm'
                            : 'bg-cornflower-500/10 text-cornflower-600 dark:text-cornflower-400 group-hover:bg-cornflower-500/20'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{item.label}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {item.description}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Preferences & Platform Shortcuts */}
            <div className="rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl p-4 shadow-sm space-y-3">
              <div className="px-1 text-[11px] font-black uppercase tracking-wider text-muted-foreground dark:text-cornflower-300/60">
                Preferences & Shortcuts
              </div>

              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="w-full flex items-center justify-between p-3 rounded-2xl border border-border dark:border-cornflower-500/15 bg-background/50 hover:bg-muted/50 dark:hover:bg-cornflower-500/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-cornflower-500/10 text-cornflower-600 dark:text-cornflower-400">
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-foreground">Admin Theme</div>
                    <div className="text-[11px] text-muted-foreground">
                      Currently {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className="text-[10px] font-bold">
                  Switch
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => setLocation('/admin#settings')}
                className="w-full flex items-center justify-between p-3 rounded-2xl border border-border dark:border-cornflower-500/15 bg-background/50 hover:bg-muted/50 dark:hover:bg-cornflower-500/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-cornflower-500/10 text-cornflower-600 dark:text-cornflower-400">
                    <Settings className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-foreground">Platform & Banner</div>
                    <div className="text-[11px] text-muted-foreground">
                      Configure promotional banners
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </aside>

          {/* Right Column: Main Content */}
          <div className="lg:col-span-8 min-w-0 space-y-6">
            {activeTab === 'identity' && (
              <>
                <Card className="rounded-3xl border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl shadow-sm overflow-hidden">
                  <CardHeader className="border-b border-border dark:border-cornflower-500/10 bg-muted/40 dark:bg-cornflower-500/5 px-6 sm:px-8 py-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="p-3 rounded-2xl bg-cornflower-500/15 text-cornflower-600 dark:text-cornflower-400">
                          <UserCircle className="w-6 h-6" />
                        </div>
                        <div>
                          <CardTitle className="text-xl font-black tracking-tight">
                            Profile Information
                          </CardTitle>
                          <CardDescription>
                            Update your administrator username and contact email
                          </CardDescription>
                        </div>
                      </div>
                      <Badge className="w-fit bg-cornflower-600 text-white font-bold text-[10px] uppercase tracking-wider rounded-full px-3.5 py-1 border-0">
                        <Shield className="h-3 w-3 mr-1.5" />
                        {user?.is_admin ?? true ? 'Admin Privileges' : 'Standard Access'}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 sm:p-8">
                    {profileLoading ? (
                      <div className="flex flex-col items-center justify-center py-12 gap-4">
                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-cornflower-600 dark:border-cornflower-400 border-r-transparent" />
                        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                          Syncing identity...
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleProfileSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <Label
                              htmlFor="admin-username"
                              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                            >
                              <UserCircle className="h-3.5 w-3.5" />
                              Username
                            </Label>
                            <Input
                              id="admin-username"
                              value={profileForm.username}
                              onChange={(e) =>
                                setProfileForm((prev) => ({ ...prev, username: e.target.value }))
                              }
                              className="h-11 rounded-xl border-cornflower-200/60 dark:border-cornflower-500/20 bg-background/70 font-semibold"
                              placeholder="Enter username"
                              required
                            />
                          </div>

                          <div className="space-y-2">
                            <Label
                              htmlFor="admin-email"
                              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                            >
                              <Mail className="h-3.5 w-3.5" />
                              Email Address
                            </Label>
                            <Input
                              id="admin-email"
                              type="email"
                              value={profileForm.email}
                              onChange={(e) =>
                                setProfileForm((prev) => ({ ...prev, email: e.target.value }))
                              }
                              className="h-11 rounded-xl border-cornflower-200/60 dark:border-cornflower-500/20 bg-background/70 font-semibold"
                              placeholder="Enter email address"
                              required
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2 border-t border-cornflower-200/30 dark:border-cornflower-500/10">
                          {isProfileDirty && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() =>
                                setProfileForm({
                                  username: user?.username || '',
                                  email: user?.email || '',
                                })
                              }
                              className="rounded-xl"
                            >
                              Reset
                            </Button>
                          )}
                          <Button
                            type="submit"
                            disabled={!isProfileDirty || updateProfileMutation.isPending}
                            className="rounded-xl bg-cornflower-600 hover:bg-cornflower-700 text-white font-bold px-6 shadow-sm"
                          >
                            <Save className="w-4 h-4 mr-2" />
                            {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
                          </Button>
                        </div>
                      </form>
                    )}
                  </CardContent>
                </Card>

                {/* Read-only System Metadata */}
                <Card className="rounded-3xl border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl shadow-sm">
                  <CardHeader className="px-6 sm:px-8 pt-6 pb-4">
                    <CardTitle className="text-base font-bold">Account Metadata</CardTitle>
                    <CardDescription>
                      System-assigned identifiers and role permissions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="px-6 sm:px-8 pb-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 rounded-2xl border border-border dark:border-cornflower-500/15 bg-muted/40 dark:bg-background/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          <Shield className="w-3.5 h-3.5 text-cornflower-500" />
                          Access Level
                        </div>
                        <div className="text-sm font-bold text-foreground">
                          {user?.is_admin ?? true ? 'Administrator' : 'User'}
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl border border-border dark:border-cornflower-500/15 bg-muted/40 dark:bg-background/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          <Hash className="w-3.5 h-3.5 text-cornflower-500" />
                          Account ID
                        </div>
                        <div className="text-sm font-bold font-mono text-foreground">
                          #{user?.id ?? sessionUser?.id ?? '—'}
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl border border-border dark:border-cornflower-500/15 bg-muted/40 dark:bg-background/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5 text-cornflower-500" />
                          Member Since
                        </div>
                        <div className="text-sm font-bold text-foreground">
                          {user?.created_at
                            ? new Date(user.created_at).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })
                            : '—'}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {activeTab === 'security' && (
              <Card className="rounded-3xl border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl shadow-sm overflow-hidden">
                <CardHeader className="border-b border-border dark:border-cornflower-500/10 bg-muted/40 dark:bg-cornflower-500/5 px-6 sm:px-8 py-6">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 rounded-2xl bg-cornflower-500/15 text-cornflower-600 dark:text-cornflower-400">
                      <KeyRound className="w-6 h-6" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-black tracking-tight">
                        Security & Password
                      </CardTitle>
                      <CardDescription>
                        Update your administrator password to keep your workspace secure
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-6 sm:p-8">
                  <form onSubmit={handlePasswordSubmit} className="space-y-6">
                    {(
                      [
                        {
                          id: 'current_password',
                          label: 'Current Password',
                          placeholder: 'Enter your current password',
                          show: showPasswords.current,
                          toggle: 'current',
                        },
                        {
                          id: 'new_password',
                          label: 'New Password',
                          placeholder: 'Enter a new password (min 8 characters)',
                          show: showPasswords.new,
                          toggle: 'new',
                        },
                        {
                          id: 'confirm_password',
                          label: 'Confirm New Password',
                          placeholder: 'Re-enter your new password',
                          show: showPasswords.confirm,
                          toggle: 'confirm',
                        },
                      ] as const
                    ).map((field) => (
                      <div key={field.id} className="space-y-2">
                        <Label
                          htmlFor={field.id}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {field.label}
                        </Label>
                        <div className="relative">
                          <Input
                            id={field.id}
                            type={field.show ? 'text' : 'password'}
                            value={passwordData[field.id]}
                            onChange={(e) => handlePasswordInputChange(field.id, e.target.value)}
                            className={`pr-12 h-11 rounded-xl font-medium bg-background/70 transition-colors ${
                              passwordErrors[field.id]
                                ? 'border-destructive focus-visible:ring-destructive'
                                : 'border-cornflower-200/60 dark:border-cornflower-500/20'
                            }`}
                            placeholder={field.placeholder}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => togglePasswordVisibility(field.toggle)}
                            aria-label={field.show ? 'Hide password' : 'Show password'}
                          >
                            {field.show ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                        {passwordErrors[field.id] && (
                          <p className="text-xs font-medium text-destructive">
                            {passwordErrors[field.id]}
                          </p>
                        )}
                      </div>
                    ))}

                    {/* Password Requirements */}
                    <div className="rounded-2xl border border-border dark:border-cornflower-500/20 bg-muted/40 dark:bg-cornflower-500/5 p-5 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Shield className="h-4 w-4 text-cornflower-500" />
                        Password Requirements
                      </h4>
                      <ul className="text-xs space-y-2 text-muted-foreground">
                        <li className="flex items-center gap-2.5">
                          <CheckCircle2
                            className={`h-4 w-4 transition-colors ${
                              meetsMinLength ? 'text-emerald-500' : 'text-muted-foreground/40'
                            }`}
                          />
                          <span className={meetsMinLength ? 'text-foreground font-medium' : ''}>
                            Minimum 8 characters long
                          </span>
                        </li>
                        <li className="flex items-center gap-2.5">
                          <CheckCircle2
                            className={`h-4 w-4 transition-colors ${
                              passwordsMatch ? 'text-emerald-500' : 'text-muted-foreground/40'
                            }`}
                          />
                          <span className={passwordsMatch ? 'text-foreground font-medium' : ''}>
                            New password and confirmation match
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-cornflower-200/30 dark:border-cornflower-500/10">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setPasswordData({
                            current_password: '',
                            new_password: '',
                            confirm_password: '',
                          });
                          setPasswordErrors({});
                        }}
                        className="rounded-xl"
                      >
                        Clear Form
                      </Button>
                      <Button
                        type="submit"
                        disabled={changePasswordMutation.isPending}
                        className="bg-cornflower-600 hover:bg-cornflower-700 text-white rounded-xl font-bold px-6 shadow-sm"
                      >
                        {changePasswordMutation.isPending ? 'Updating Password...' : 'Update Password'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
