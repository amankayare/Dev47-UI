import { useState, useEffect, Suspense, lazy } from 'react';
import { Pagination } from '@/components/ui/pagination';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/components/ui/theme-provider';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { ProfileButton } from '@/components/admin/ProfileButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { LogOut, Users, MessageSquare, FolderOpen, FileText, Award, BarChart3, User, Briefcase, Code, ShieldCheck, Sun, Moon, ArrowLeft, Eye, EyeOff, Trash2, Settings, ChevronDown, ChevronRight, Mail, Clock, Edit, Sparkles, Shield, PanelLeftClose, PanelLeftOpen, Lock, Bookmark, Bell } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useDeleteConfirmation } from '@/hooks/useDeleteConfirmation';
import { apiGet, apiPut, apiDelete, apiUrl } from '@/utils/api';
import { logoutSession, triggerRedirectTransition } from '@/utils/authSession';
import { Switch } from '@/components/ui/switch';
import { NewsletterBannerModal } from '@/components/admin/NewsletterBannerModal';
import { NewsletterSubscribersModal } from '@/components/admin/NewsletterSubscribersModal';
import AdminLayout from '@/components/admin/AdminLayout';
import { useBookmarks } from '@/hooks/useBookmarks';
import {
  ProfileSections,
  PROFILE_TAB_IDS,
  type ProfileTab,
} from '@/components/profile/ProfileSections';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface DashboardStats {
  projects_count: number;
  blogs_count: number;
  certifications_count: number;
  contact_messages_count: number;
  unseen_messages_count: number;
  users_count: number;
}

interface User {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
  role?: string;
  is_writer?: boolean;
  created_at: string;
}

interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  phone?: string;
  preferred_contact_method?: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

const ProjectsManagement = lazy(() => import('@/pages/admin/ProjectsManagement'));
const BlogsManagement = lazy(() => import('@/pages/admin/BlogsManagement'));
const BlogEditor = lazy(() => import('@/pages/admin/BlogEditor'));
const AboutManagement = lazy(() => import('@/pages/admin/AboutManagement'));
const CertificationsManagement = lazy(() => import('@/pages/admin/CertificationsManagement'));
const ExperienceManagement = lazy(() => import('@/pages/admin/ExperienceManagement'));
const TechnicalSkillsManagement = lazy(() => import('@/pages/admin/TechnicalSkillsManagement'));

type ContentModuleId =
  | 'projects'
  | 'blogs'
  | 'about'
  | 'certifications'
  | 'experience'
  | 'technical-skills';

const CONTENT_MODULES: Array<{
  id: ContentModuleId;
  label: string;
  description: string;
  actionLabel: string;
  icon: typeof FolderOpen;
}> = [
  { id: 'projects', label: 'Projects', description: 'Manage your creative endeavors', actionLabel: '🚀 Open Atelier', icon: FolderOpen },
  { id: 'blogs', label: 'Blog Posts', description: 'Share your thoughts with the realm', actionLabel: '✍️ Start Writing', icon: FileText },
  { id: 'about', label: 'About Me', description: 'Personalize your digital identity', actionLabel: '👤 Update Persona', icon: User },
  { id: 'certifications', label: 'Certifications', description: 'Display your magical scrolls', actionLabel: '📜 Showcase Awards', icon: Award },
  { id: 'experience', label: 'Experience', description: 'Nurture your career history', actionLabel: '💼 Update Timeline', icon: Briefcase },
  { id: 'technical-skills', label: 'Technical Skills', description: 'Refine your technical mastery', actionLabel: '💻 Polish Skills', icon: Code },
];

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10); // You can make this adjustable if desired
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [subscribersModalOpen, setSubscribersModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [activeContentModule, setActiveContentModule] = useState<ContentModuleId | null>(null);
  const [blogSubView, setBlogSubView] = useState<'list' | 'new' | 'edit'>('list');
  const [editingBlogId, setEditingBlogId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(true);
  const { bookmarks } = useBookmarks();

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  // Delete confirmation setup for messages
  const deleteConfirmation = useDeleteConfirmation({
    onDelete: (id: number) => deleteMessageMutation.mutate(id),
    itemName: (message: ContactMessage) => message.subject || `message from ${message.email}`,
    itemType: 'contact message',
  });

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to first page on new search
    }, 400);
    return () => clearTimeout(handler);
  }, [search]);

  // Handle URL hash navigation for admin tabs & embedded content modules
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1); // Remove the '#'
      if (!hash) return;

      if (hash === 'content') {
        setActiveTab('content');
        setActiveContentModule(null);
        setBlogSubView('list');
        setEditingBlogId(null);
        return;
      }

      if (hash === 'content/blogs/new') {
        setActiveTab('content');
        setActiveContentModule('blogs');
        setBlogSubView('new');
        setEditingBlogId(null);
        return;
      }

      if (hash.startsWith('content/blogs/edit/')) {
        const blogId = hash.slice('content/blogs/edit/'.length);
        if (blogId) {
          setActiveTab('content');
          setActiveContentModule('blogs');
          setBlogSubView('edit');
          setEditingBlogId(blogId);
          return;
        }
      }

      if (hash.startsWith('content/')) {
        const subModule = hash.slice('content/'.length) as ContentModuleId;
        if (CONTENT_MODULES.some((m) => m.id === subModule)) {
          setActiveTab('content');
          setActiveContentModule(subModule);
          setBlogSubView('list');
          setEditingBlogId(null);
          return;
        }
      }

      if (['overview', 'users', 'messages', 'settings', ...PROFILE_TAB_IDS].includes(hash)) {
        setActiveTab(hash);
      }
    };

    // Check initial hash on mount
    handleHashChange();

    // Listen for hash changes
    window.addEventListener('hashchange', handleHashChange);
    
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Update URL hash when tab or embedded content module changes
  useEffect(() => {
    if (activeTab === 'content') {
      let targetHash = '#content';
      if (activeContentModule === 'blogs') {
        if (blogSubView === 'new') {
          targetHash = '#content/blogs/new';
        } else if (blogSubView === 'edit' && editingBlogId) {
          targetHash = `#content/blogs/edit/${editingBlogId}`;
        } else {
          targetHash = '#content/blogs';
        }
      } else if (activeContentModule) {
        targetHash = `#content/${activeContentModule}`;
      }
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    } else if (activeTab !== 'overview') {
      if (window.location.hash !== `#${activeTab}`) {
        window.history.replaceState(null, '', `#${activeTab}`);
      }
    } else if (window.location.hash) {
      // Remove hash if on overview tab
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [activeTab, activeContentModule, blogSubView, editingBlogId]);

  useEffect(() => {
    // Check if user is logged in and is admin
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');

    if (!token || !user) {
      setLocation('/login');
      return;
    }

    const userData = JSON.parse(user);
    if (!userData.is_admin) {
      triggerRedirectTransition({
        mode: 'redirect',
        variant: 'error',
        title: 'Access denied',
        subtitle: 'You need admin access to view this page.',
        destination: '/',
      });
      return;
    }

    setCurrentUser(userData);
  }, [setLocation, toast]);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/admin/dashboard'],
    queryFn: () => apiGet('/api/admin/dashboard'),
    enabled: !!currentUser,
  });

  const {
    data: usersData,
    isLoading: usersLoading,
  } = useQuery({
    queryKey: ['/api/admin/users', page, pageSize, debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });
      if (debouncedSearch) params.append('search', debouncedSearch);
      return apiGet(`/api/admin/users?${params.toString()}`);
    },
    enabled: !!currentUser,
  });

  const typedUsersData = usersData as {
    users: User[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };

  // Messages tab state
  const [messagesPage, setMessagesPage] = useState(1);
  const [messagesPageSize] = useState(10);
  const [messagesSearch, setMessagesSearch] = useState('');
  const [debouncedMessagesSearch, setDebouncedMessagesSearch] = useState('');
  const [messagesStatusFilter, setMessagesStatusFilter] = useState('all');
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedMessagesSearch(messagesSearch);
      setMessagesPage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [messagesSearch]);

  const {
    data: messagesData,
    isLoading: messagesLoading,
  } = useQuery({
    queryKey: ['/api/contact/admin/messages', messagesPage, messagesPageSize, debouncedMessagesSearch, messagesStatusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: messagesPage.toString(),
        page_size: messagesPageSize.toString(),
        status: messagesStatusFilter,
      });
      if (debouncedMessagesSearch) params.append('search', debouncedMessagesSearch);
      return apiGet(`/api/contact/admin/messages?${params.toString()}`);
    },
    enabled: !!currentUser,
  });

  const typedMessagesData = messagesData as {
    messages: ContactMessage[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
    counts: {
      all: number;
      read: number;
      unread: number;
    };
  };

  const assignRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: 'admin' | 'writer' | 'user' }) =>
      apiPut(`/api/admin/users/${userId}/role`, { role }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'Role Updated',
        description: variables.role === 'writer'
          ? 'User promoted to Writer! Welcome email has been dispatched.'
          : `User role changed to ${variables.role === 'admin' ? 'Grand Master (Admin)' : 'Apprentice (Member)'}.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: 'Failed to update role',
        description: err.message || 'An error occurred while updating the role.',
        variant: 'destructive',
      });
    },
  });

  const toggleAdminMutation = useMutation({
    mutationFn: (userId: number) => apiPut(`/api/admin/users/${userId}/toggle-admin`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'Success',
        description: 'User admin status updated successfully.',
      });
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (messageId: number) => apiDelete(`/api/contact/admin/messages/${messageId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contact/admin/messages'] });
      toast({
        title: 'Success',
        description: 'Message deleted successfully.',
      });
    },
  });

  const toggleMessageReadMutation = useMutation({
    mutationFn: (messageId: number) => apiPut(`/api/contact/admin/messages/${messageId}/toggle-read`, {}),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/contact/admin/messages'] });
      // Update selected message state locally if it's the one being toggled
      if (selectedMessage && selectedMessage.id === variables) {
        setSelectedMessage(prev => prev ? { ...prev, is_read: !prev.is_read } : null);
      }
      toast({
        title: 'Success',
        description: data.message,
      });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiPut('/api/contact/admin/messages/mark-all-read', {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/contact/admin/messages'] });
      toast({
        title: 'Success',
        description: data.message,
      });
    },
  });

  // Promotional Banner Settings (Dev47 Insights: Form / HTML / Image)
  const { data: bannerSettings } = useQuery<{
    is_visible: boolean;
    banner_type?: 'form' | 'html' | 'image';
    title: string;
    badge: string;
    description: string;
    button_text?: string;
    placeholder?: string;
    html_content?: string;
    image_url?: string;
    image_link?: string;
    image_alt?: string;
    image_position_x?: number;
    image_position_y?: number;
    image_scale?: number;
  }>({
    queryKey: ['/api/admin/settings/newsletter-banner'],
    queryFn: async () => {
      try {
        return await apiGet('/api/admin/settings/newsletter-banner');
      } catch (err) {
        const res = await fetch(apiUrl('/api/settings/newsletter-banner'));
        return await res.json();
      }
    },
    enabled: !!currentUser,
  });

  const toggleBannerMutation = useMutation({
    mutationFn: (isVisible: boolean) =>
      apiPut('/api/admin/settings/newsletter-banner', { is_visible: isVisible }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/settings/newsletter-banner'] });
      queryClient.invalidateQueries({ queryKey: ['newsletter-banner-settings'] });
      const visible = data?.settings?.is_visible ?? true;
      toast({
        title: visible ? 'Newsletter Banner Visible' : 'Newsletter Banner Hidden',
        description: visible
          ? 'The Future Insights newsletter banner is now visible on the blog home page.'
          : 'The Future Insights newsletter banner is now hidden from visitors.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Update Failed',
        description: error.message || 'Failed to update newsletter banner visibility.',
        variant: 'destructive',
      });
    },
  });

  const handleLogout = () => {
    logoutSession();
  };

  if (!currentUser) return null;

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      description: 'System metrics & insights',
      icon: BarChart3,
    },
    {
      id: 'users',
      label: 'Users & Roles',
      description: 'Directory & access control',
      icon: Users,
      badge: stats?.users_count !== undefined ? stats.users_count : undefined,
    },
    {
      id: 'messages',
      label: 'Inquiries & Messages',
      description: 'Contact inquiries & inbox',
      icon: MessageSquare,
      badge: typedMessagesData?.counts?.unread > 0 ? typedMessagesData.counts.unread : undefined,
      badgeVariant: 'destructive' as const,
    },
    {
      id: 'content',
      label: 'Content Atelier',
      description: 'Blogs, projects & portfolio',
      icon: FolderOpen,
      badge: (stats?.projects_count || 0) + (stats?.blogs_count || 0) > 0 ? (stats?.projects_count || 0) + (stats?.blogs_count || 0) : undefined,
    },
    {
      id: 'settings',
      label: 'Platform & Banner',
      description: 'Promotional banner & newsletters',
      icon: Settings,
      badge: bannerSettings?.is_visible ? 'Active' : undefined,
    },
  ];

  const profileNavItems: Array<{
    id: ProfileTab;
    label: string;
    description: string;
    icon: typeof User;
    badge?: number | string;
    badgeVariant?: 'destructive';
  }> = [
    {
      id: 'profile',
      label: 'Profile Info',
      description: 'Personal details & email',
      icon: User,
    },
    {
      id: 'security',
      label: 'Security & Password',
      description: 'Password & credentials',
      icon: Lock,
    },
    {
      id: 'bookmarks',
      label: 'Read Later',
      description: 'Saved articles queue',
      icon: Bookmark,
      badge: bookmarks.length > 0 ? bookmarks.length : undefined,
    },
    {
      id: 'activity',
      label: 'Activity & Comments',
      description: 'Your discussion history',
      icon: MessageSquare,
    },
    {
      id: 'preferences',
      label: 'Preferences',
      description: 'Notifications & digest',
      icon: Bell,
    },
  ];

  const allNavItems = [...navItems, ...profileNavItems];

  const renderSidebarNavItem = (item: {
    id: string;
    label: string;
    description: string;
    icon: typeof User;
    badge?: number | string;
    badgeVariant?: 'destructive';
  }) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <Tooltip key={item.id}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              setActiveTab(item.id);
              if (item.id === 'content') {
                setActiveContentModule(null);
                setBlogSubView('list');
                setEditingBlogId(null);
              }
              setMobileNavOpen(false);
            }}
            aria-label={item.label}
            className={`w-full group flex items-center rounded-2xl transition-all duration-300 text-left border ${
              sidebarCollapsed
                ? 'justify-between p-3.5 lg:justify-center lg:p-2.5'
                : 'justify-between p-3.5'
            } ${
              isActive
                ? 'bg-muted/80 dark:bg-gradient-to-r dark:from-cornflower-500/20 dark:via-cornflower-500/10 dark:to-transparent border-border dark:border-cornflower-500/40 text-foreground shadow-sm dark:shadow-lg dark:shadow-cornflower-500/10 font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50 dark:hover:bg-cornflower-500/5 hover:border-border/60 dark:hover:border-cornflower-500/10'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`relative p-2.5 rounded-xl transition-all duration-300 ${
                  isActive
                    ? 'bg-cornflower-500 text-white shadow-sm dark:shadow-md dark:shadow-cornflower-500/30'
                    : 'bg-cornflower-500/10 text-cornflower-600 dark:text-cornflower-400 group-hover:bg-cornflower-500/20 group-hover:text-foreground'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {sidebarCollapsed && item.badge !== undefined && (
                  <span
                    className={`hidden lg:flex absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full text-[9px] font-black shadow-sm ${
                      item.badgeVariant === 'destructive'
                        ? 'bg-red-500 text-white'
                        : 'bg-cornflower-600 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <div className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className="text-sm tracking-tight truncate">
                    {item.label}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground/80 truncate font-normal">
                  {item.description}
                </p>
              </div>
            </div>

            <div
              className={`flex items-center gap-2 flex-shrink-0 ml-2 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              {item.badge !== undefined && (
                <Badge
                  variant={item.badgeVariant === 'destructive' ? 'destructive' : 'secondary'}
                  className={`text-xs px-2 py-0.5 rounded-full font-bold shadow-sm ${
                    item.badgeVariant === 'destructive'
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-cornflower-500/15 text-cornflower-600 dark:text-cornflower-300 border border-cornflower-500/30'
                  }`}
                >
                  {item.badge}
                </Badge>
              )}
              <ChevronRight
                className={`w-4 h-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 ${
                  isActive ? 'text-cornflower-500 dark:text-cornflower-400 opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              />
            </div>
          </button>
        </TooltipTrigger>
        {sidebarCollapsed && (
          <TooltipContent side="right" className="hidden lg:block">
            <div className="font-bold">{item.label}</div>
            <div className="text-xs text-muted-foreground">{item.description}</div>
          </TooltipContent>
        )}
      </Tooltip>
    );
  };

  return (
    <AdminLayout title="Admin Dashboard" backTo="/">
      <div className="w-full max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* 2-Column Vertical Navigation Layout */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          {/* Left Column: Collapsible Vertical Navigation Sidebar */}
          <aside
            className={`w-full shrink-0 space-y-6 lg:sticky lg:top-24 lg:z-30 transition-[width] duration-300 ${
              sidebarCollapsed ? 'lg:w-[84px]' : 'lg:w-[320px] xl:w-[350px]'
            }`}
          >
            {/* Admin Identity Micro-Card */}
            <div
              className={`rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl shadow-sm relative overflow-hidden transition-all ${
                sidebarCollapsed ? 'p-6 lg:p-3.5' : 'p-6'
              }`}
            >
              <div
                className={`absolute top-0 right-0 p-4 opacity-5 pointer-events-none ${
                  sidebarCollapsed ? 'lg:hidden' : ''
                }`}
              >
                <ShieldCheck className="w-24 h-24 text-cornflower-600" />
              </div>
              <div
                className={`flex items-center gap-4 relative z-10 ${
                  sidebarCollapsed ? 'lg:justify-center' : ''
                }`}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="relative cursor-default">
                      <Avatar
                        className={`border-2 border-cornflower-500/40 ring-4 ring-cornflower-500/10 shadow-md transition-all ${
                          sidebarCollapsed ? 'h-14 w-14 lg:h-11 lg:w-11' : 'h-14 w-14'
                        }`}
                      >
                        <AvatarFallback className="bg-gradient-to-tr from-cornflower-600 via-indigo-600 to-purple-600 text-white font-black text-xl">
                          {currentUser.username.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {sidebarCollapsed && (
                        <span
                          className="hidden lg:block absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 ring-2 ring-card"
                          title="Console Active"
                        />
                      )}
                    </div>
                  </TooltipTrigger>
                  {sidebarCollapsed && (
                    <TooltipContent side="right" className="hidden lg:block">
                      <div className="font-bold">{currentUser.username}</div>
                      <div className="text-xs text-muted-foreground">Master Admin · Console Active</div>
                    </TooltipContent>
                  )}
                </Tooltip>

                <div className={`space-y-1 min-w-0 flex-1 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-lg text-foreground tracking-tight truncate">
                      {currentUser.username}
                    </h2>
                    <Badge className="bg-cornflower-500/15 text-cornflower-600 dark:text-cornflower-400 border border-cornflower-500/30 text-[10px] px-2 py-0.5 font-bold uppercase tracking-wider">
                      <ShieldCheck className="w-3 h-3 mr-1" />
                      Master Admin
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{currentUser.email}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-green-600 dark:text-green-400">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      Console Active
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Vertical Navigation Menu */}
            <div className="rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl p-3 shadow-sm space-y-1.5">
              {/* Mobile Collapsible Header */}
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-expanded={mobileNavOpen}
                aria-label="Toggle administration menu"
                className="lg:hidden w-full flex items-center justify-between px-2.5 py-2 rounded-2xl hover:bg-muted/50 transition-colors text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                    Administration
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] font-bold bg-cornflower-500/10 text-cornflower-700 dark:text-cornflower-300 border border-cornflower-500/20 rounded-full px-2.5 py-0.5 truncate max-w-[140px]"
                  >
                    {allNavItems.find((n) => n.id === activeTab)?.label || 'Overview'}
                  </Badge>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground shrink-0">
                  {mobileNavOpen ? 'Hide' : 'Menu'}
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      mobileNavOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {/* Desktop Collapsible Header */}
              <div
                className={`hidden lg:flex items-center px-2 py-1.5 ${
                  sidebarCollapsed ? 'justify-center' : 'justify-between'
                }`}
              >
                <span
                  className={`px-1 text-[11px] font-black uppercase tracking-wider text-muted-foreground dark:text-cornflower-300/60 ${
                    sidebarCollapsed ? 'hidden' : ''
                  }`}
                >
                  Administration
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={toggleSidebar}
                      aria-label={sidebarCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
                      className="inline-flex h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/70"
                    >
                      {sidebarCollapsed ? (
                        <PanelLeftOpen className="w-4 h-4" />
                      ) : (
                        <PanelLeftClose className="w-4 h-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block space-y-1.5 pt-1 lg:pt-0`}>
                {navItems.map(renderSidebarNavItem)}

                {/* Profile Section Divider & Header */}
                <div className="pt-3 mt-3 border-t border-border/70 dark:border-cornflower-500/15">
                  <div
                    className={`px-3 pb-1.5 text-[11px] font-black uppercase tracking-wider text-muted-foreground dark:text-cornflower-300/60 ${
                      sidebarCollapsed ? 'lg:hidden' : ''
                    }`}
                  >
                    My Profile
                  </div>
                  <div className="space-y-1.5">
                    {profileNavItems.map(renderSidebarNavItem)}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Portals Shortcuts */}
            <div
              className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl shadow-sm space-y-3 ${
                sidebarCollapsed ? 'p-5 lg:p-3' : 'p-5'
              }`}
            >
              <div
                className={`flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider ${
                  sidebarCollapsed ? 'lg:hidden' : ''
                }`}
              >
                <span>Quick Portals</span>
                <span className="text-[10px] text-cornflower-500 font-mono">LIVE</span>
              </div>
              <div
                className={`grid gap-2 pt-1 ${
                  sidebarCollapsed ? 'grid-cols-2 lg:grid-cols-1 lg:pt-0' : 'grid-cols-2'
                }`}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open('/blogs', '_blank')}
                      aria-label="Open Blog Portal"
                      className={`w-full text-xs font-semibold rounded-xl border-border dark:border-cornflower-500/20 hover:bg-muted dark:hover:bg-cornflower-500/10 ${
                        sidebarCollapsed ? 'justify-start lg:justify-center lg:px-0' : 'justify-start'
                      }`}
                    >
                      <FileText
                        className={`w-3.5 h-3.5 text-cornflower-500 ${
                          sidebarCollapsed ? 'mr-1.5 lg:mr-0' : 'mr-1.5'
                        }`}
                      />
                      <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Blog Portal ↗</span>
                    </Button>
                  </TooltipTrigger>
                  {sidebarCollapsed && (
                    <TooltipContent side="right" className="hidden lg:block">
                      Blog Portal ↗
                    </TooltipContent>
                  )}
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open('/', '_blank')}
                      aria-label="Open Portfolio"
                      className={`w-full text-xs font-semibold rounded-xl border-border dark:border-cornflower-500/20 hover:bg-muted dark:hover:bg-cornflower-500/10 ${
                        sidebarCollapsed ? 'justify-start lg:justify-center lg:px-0' : 'justify-start'
                      }`}
                    >
                      <FolderOpen
                        className={`w-3.5 h-3.5 text-cornflower-500 ${
                          sidebarCollapsed ? 'mr-1.5 lg:mr-0' : 'mr-1.5'
                        }`}
                      />
                      <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Portfolio ↗</span>
                    </Button>
                  </TooltipTrigger>
                  {sidebarCollapsed && (
                    <TooltipContent side="right" className="hidden lg:block">
                      Portfolio ↗
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>
            </div>
          </aside>

          {/* Right Column: Tab View Content */}
          <main className="flex-1 min-w-0 w-full space-y-6 sm:space-y-8">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsContent value="overview" className="mt-0 space-y-6 sm:space-y-8 px-1 sm:px-0">
              {/* Welcome Header */}
              <div className="relative overflow-hidden text-center space-y-3 p-8 sm:p-12 rounded-[2rem] bg-card dark:bg-gradient-to-b dark:from-cornflower-950 dark:via-cornflower-900/50 dark:to-black/40 shadow-sm border border-border dark:border-cornflower-500/10">
                {/* Decorative Neon Pulse (dark mode only) */}
                <div className="hidden dark:block absolute -top-10 -right-10 w-40 h-40 bg-cornflower-500/20 rounded-full blur-3xl animate-pulse"></div>
                <div className="hidden dark:block absolute -bottom-10 -left-10 w-56 h-56 bg-cornflower-600/10 rounded-full blur-3xl"></div>
                
                <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground dark:text-cornflower-50 z-10 relative dark:drop-shadow-[0_0_15px_rgba(100,149,237,0.3)]">
                  Dashboard Overview
                </h2>
                <p className="text-base sm:text-lg font-medium text-muted-foreground dark:text-cornflower-300/80 z-10 relative max-w-2xl mx-auto">
                  Monitor your digital journey and manage your realm's futuristic content.
                </p>
              </div>

              {/* Stats Cards */}
              <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                {/* Card 1: Projects */}
                <Card className="admin-overview-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/30 transition-all duration-500 rounded-3xl border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60">
                  <div className="hidden dark:block absolute -right-6 -top-6 w-32 h-32 bg-cornflower-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent z-10 relative">
                    <CardTitle className="text-sm font-bold text-cornflower-900 dark:text-cornflower-100 uppercase tracking-wider">Projects</CardTitle>
                    <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 backdrop-blur-md rounded-2xl shadow-sm group-hover:rotate-12 transition-transform duration-300">
                      <FolderOpen className="h-5 w-5 text-cornflower-600 dark:text-cornflower-400" />
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="text-4xl font-black text-cornflower-950 dark:text-cornflower-50 tracking-tighter drop-shadow-sm">
                      {statsLoading ? '...' : stats?.projects_count || 0}
                    </div>
                    <p className="text-xs font-bold text-cornflower-700/80 dark:text-cornflower-200/80 mt-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-cornflower-500 animate-pulse"></span> Active
                    </p>
                  </CardContent>
                </Card>

                {/* Card 2: Blog Posts */}
                <Card className="admin-overview-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/30 transition-all duration-500 rounded-3xl border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60">
                  <div className="hidden dark:block absolute -right-6 -top-6 w-32 h-32 bg-cornflower-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent z-10 relative">
                    <CardTitle className="text-sm font-bold text-cornflower-900 dark:text-cornflower-100 uppercase tracking-wider">Blog Posts</CardTitle>
                    <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 backdrop-blur-md rounded-2xl shadow-sm group-hover:-rotate-12 transition-transform duration-300">
                      <FileText className="h-5 w-5 text-cornflower-600 dark:text-cornflower-400" />
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="text-4xl font-black text-cornflower-950 dark:text-cornflower-50 tracking-tighter drop-shadow-sm">
                      {statsLoading ? '...' : stats?.blogs_count || 0}
                    </div>
                    <p className="text-xs font-bold text-cornflower-700/80 dark:text-cornflower-200/80 mt-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-cornflower-400 animate-pulse"></span> Published
                    </p>
                  </CardContent>
                </Card>

                {/* Card 3: Certifications */}
                <Card className="admin-overview-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/30 transition-all duration-500 rounded-3xl border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60">
                  <div className="hidden dark:block absolute -right-6 -top-6 w-32 h-32 bg-cornflower-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent z-10 relative">
                    <CardTitle className="text-sm font-bold text-cornflower-900 dark:text-cornflower-100 uppercase tracking-wider">Certs</CardTitle>
                    <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 backdrop-blur-md rounded-2xl shadow-sm group-hover:rotate-12 transition-transform duration-300">
                      <Award className="h-5 w-5 text-cornflower-600 dark:text-cornflower-400" />
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="text-4xl font-black text-cornflower-950 dark:text-cornflower-50 tracking-tighter drop-shadow-sm">
                      {statsLoading ? '...' : stats?.certifications_count || 0}
                    </div>
                    <p className="text-xs font-bold text-cornflower-700/80 dark:text-cornflower-200/80 mt-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-cornflower-300 animate-pulse"></span> Earned
                    </p>
                  </CardContent>
                </Card>

                {/* Card 4: Messages */}
                <Card className="admin-overview-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/30 transition-all duration-500 rounded-3xl border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60">
                  <div className="hidden dark:block absolute -right-6 -top-6 w-32 h-32 bg-cornflower-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent z-10 relative">
                    <CardTitle className="text-sm font-bold text-cornflower-900 dark:text-cornflower-100 uppercase tracking-wider">Messages</CardTitle>
                    <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 backdrop-blur-md rounded-2xl shadow-sm group-hover:-rotate-12 transition-transform duration-300">
                      <MessageSquare className="h-5 w-5 text-cornflower-600 dark:text-cornflower-400" />
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="text-4xl font-black text-cornflower-950 dark:text-cornflower-50 tracking-tighter drop-shadow-sm">
                      {statsLoading ? '...' : stats?.contact_messages_count || 0}
                    </div>
                    <p className="text-xs font-bold text-cornflower-700/80 dark:text-cornflower-200/80 mt-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-cornflower-400 animate-pulse"></span> Inquiries
                    </p>
                  </CardContent>
                </Card>

                {/* Card 5: Users */}
                <Card className="admin-overview-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/30 transition-all duration-500 rounded-3xl border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60">
                  <div className="hidden dark:block absolute -right-6 -top-6 w-32 h-32 bg-cornflower-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent z-10 relative">
                    <CardTitle className="text-sm font-bold text-cornflower-900 dark:text-cornflower-100 uppercase tracking-wider">Users</CardTitle>
                    <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 backdrop-blur-md rounded-2xl shadow-sm group-hover:rotate-12 transition-transform duration-300">
                      <Users className="h-5 w-5 text-cornflower-600 dark:text-cornflower-400" />
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="text-4xl font-black text-cornflower-950 dark:text-cornflower-50 tracking-tighter drop-shadow-sm">
                      {statsLoading ? '...' : stats?.users_count || 0}
                    </div>
                    <p className="text-xs font-bold text-cornflower-800/80 dark:text-cornflower-200/80 mt-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="w-2 h-2 rounded-full bg-cornflower-500 animate-pulse"></span> Registered
                    </p>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="users" className="space-y-6 sm:space-y-8 px-1 sm:px-0">
              <Card className="admin-overview-card relative overflow-hidden rounded-[2.5rem] border border-border dark:border-cornflower-500/10 bg-card dark:bg-black/40 backdrop-blur-2xl shadow-lg">
                <CardHeader className="bg-transparent border-b border-border dark:border-cornflower-500/10 p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-4">
                    <CardTitle className="flex items-center gap-3 text-2xl font-black text-cornflower-900 dark:text-cornflower-50">
                      <div className="p-3 bg-cornflower-500/10 dark:bg-cornflower-500/20 rounded-2xl shadow-inner">
                        <Users className="h-6 w-6 text-cornflower-600 dark:text-cornflower-300" />
                      </div>
                      Registered Users ({usersData?.total || 0})
                    </CardTitle>
                    <div className="flex justify-end">
                      <div className="relative w-full sm:w-72 group">
                        <input
                          type="text"
                          value={search}
                          onChange={e => setSearch(e.target.value)}
                          placeholder="Search users..."
                          className="w-full pl-10 pr-4 py-3 rounded-2xl border border-cornflower-200/50 dark:border-cornflower-500/20 bg-white/50 dark:bg-black/30 backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-cornflower-500 transition-all text-cornflower-900 dark:text-cornflower-100 placeholder:text-cornflower-400/50"
                        />
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cornflower-500/50">
                          <Users className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <CardDescription className="text-cornflower-700/70 dark:text-cornflower-300/70 font-medium mt-1">
                    Manage the residents of your futuristic digital realm
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {usersLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cornflower-600 dark:border-cornflower-300"></div>
                      <span className="ml-2 text-muted-foreground">Loading users...</span>
                    </div>
                  ) : (
                    <>
                      {/* All users in a scrollable container */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {usersData?.users?.length === 0 ? (
                          <div className="col-span-full text-center py-12 text-cornflower-700/50 dark:text-cornflower-300/50 font-bold">No digital beings found.</div>
                        ) : (
                          usersData?.users?.map((user: User) => (
                            <div
                              key={user.id}
                              className="group relative overflow-hidden flex flex-col p-5 rounded-[2rem] border border-border dark:border-cornflower-500/10 bg-card dark:bg-gradient-to-br dark:from-white/10 dark:to-transparent backdrop-blur-md hover:shadow-md dark:hover:shadow-xl dark:hover:shadow-cornflower-500/10 transition-all duration-500"
                            >
                              <div className="flex items-center space-x-4 mb-4">
                                <div className="w-14 h-14 bg-gradient-to-tr from-cornflower-400 to-cornflower-600 dark:from-cornflower-600 dark:to-cornflower-400 rounded-[1.25rem] flex items-center justify-center flex-shrink-0 shadow-lg transform group-hover:rotate-6 transition-transform">
                                  <User className="h-7 w-7 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-lg font-black text-cornflower-900 dark:text-cornflower-50 truncate">{user.username}</h3>
                                  <p className="text-sm font-bold text-cornflower-700/60 dark:text-cornflower-300/60 truncate">{user.email}</p>
                                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                                    {user.is_admin ? (
                                      <Badge className="bg-cornflower-500 text-white border-0 rounded-full text-[10px] font-black uppercase tracking-wider shadow-[0_0_10px_rgba(100,149,237,0.5)]">
                                        👑 Grand Master
                                      </Badge>
                                    ) : user.role === 'writer' || user.is_writer ? (
                                      <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-full text-[10px] font-black uppercase tracking-wider shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                                        ✍️ Writer
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-cornflower-100 dark:bg-cornflower-500/10 text-cornflower-700 dark:text-cornflower-300 border-0 rounded-full text-[10px] font-black uppercase tracking-wider">
                                        👤 Apprentice
                                      </Badge>
                                    )}
                                    <span className="text-[10px] font-bold text-cornflower-500/40 dark:text-cornflower-400/40 uppercase tracking-widest">
                                      Since {new Date(user.created_at).getFullYear()}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="mt-auto pt-4 border-t border-cornflower-200/30 dark:border-cornflower-500/10 flex items-center justify-between gap-2 flex-wrap">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled={assignRoleMutation.isPending || user.id === currentUser?.id}
                                      className="rounded-full text-xs font-bold border-cornflower-200/60 dark:border-cornflower-500/20 bg-white/50 dark:bg-black/30 hover:bg-cornflower-500/10 text-cornflower-900 dark:text-cornflower-100 flex items-center gap-1.5"
                                    >
                                      Role: {user.is_admin ? "👑 Admin" : (user.role === 'writer' || user.is_writer) ? "✍️ Writer" : "👤 Member"}
                                      <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start" className="w-48 rounded-2xl p-1.5 border border-cornflower-200/50 dark:border-cornflower-500/20 backdrop-blur-xl bg-white/95 dark:bg-black/90">
                                    <DropdownMenuItem
                                      disabled={user.is_admin}
                                      onClick={() => assignRoleMutation.mutate({ userId: user.id, role: 'admin' })}
                                      className="rounded-xl cursor-pointer text-xs font-bold py-2 flex items-center gap-2 text-cornflower-900 dark:text-cornflower-100 hover:bg-cornflower-500/10"
                                    >
                                      👑 Grand Master (Admin)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={user.role === 'writer' && !user.is_admin}
                                      onClick={() => assignRoleMutation.mutate({ userId: user.id, role: 'writer' })}
                                      className="rounded-xl cursor-pointer text-xs font-bold py-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                                    >
                                      ✍️ Writer
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={!user.is_admin && user.role !== 'writer' && !user.is_writer}
                                      onClick={() => assignRoleMutation.mutate({ userId: user.id, role: 'user' })}
                                      className="rounded-xl cursor-pointer text-xs font-bold py-2 flex items-center gap-2 text-cornflower-700/80 dark:text-cornflower-300/80 hover:bg-cornflower-500/10"
                                    >
                                      👤 Apprentice (Member)
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>

                                {!user.is_admin && (
                                  (user.role === 'writer' || user.is_writer) ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => assignRoleMutation.mutate({ userId: user.id, role: 'user' })}
                                      disabled={assignRoleMutation.isPending}
                                      className="rounded-full text-xs font-black text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 px-4"
                                    >
                                      Revoke Writer
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      onClick={() => assignRoleMutation.mutate({ userId: user.id, role: 'writer' })}
                                      disabled={assignRoleMutation.isPending}
                                      className="rounded-full text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:from-emerald-600 hover:to-teal-700 shadow-sm hover:shadow-md px-4 transition-all"
                                    >
                                      ✍️ Assign Writer
                                    </Button>
                                  )
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="mt-6 flex justify-center">
                        {typedUsersData?.total_pages > 1 && (
                          <nav aria-label="Pagination" className="flex items-center gap-2">
                            <button
                              className="px-4 py-2 rounded-lg bg-card border border-border text-foreground hover:bg-accent hover:border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                              onClick={() => setPage(typedUsersData.page - 1)}
                              disabled={typedUsersData.page === 1}
                            >
                              ← Prev
                            </button>
                            {Array.from({ length: typedUsersData.total_pages }, (_, i) => i + 1).map((p) => (
                              <button
                                key={p}
                                className={`px-3 py-2 rounded-lg font-medium transition-all duration-200 ${
                                  p === typedUsersData.page
                                    ? "bg-cornflower-600 dark:bg-cornflower-700 text-white shadow-lg transform scale-105"
                                    : "bg-card border border-border text-foreground hover:bg-accent hover:border-primary/40"
                                }`}
                                onClick={() => setPage(p)}
                                aria-current={p === typedUsersData.page ? "page" : undefined}
                              >
                                {p}
                              </button>
                            ))}
                            <button
                              className="px-4 py-2 rounded-lg bg-card border border-border text-foreground hover:bg-accent hover:border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                              onClick={() => setPage(typedUsersData.page + 1)}
                              disabled={typedUsersData.page === typedUsersData.total_pages}
                            >
                              Next →
                            </button>
                          </nav>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

            </TabsContent>

            <TabsContent value="messages" className="space-y-6 sm:space-y-8 px-1 sm:px-0">
              <Card className="admin-overview-card relative overflow-hidden rounded-[2.5rem] border border-border dark:border-cornflower-500/10 bg-card dark:bg-black/40 backdrop-blur-2xl shadow-lg">
                <CardHeader className="bg-transparent border-b border-border dark:border-cornflower-500/10 p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-4">
                    <CardTitle className="flex items-center gap-3 text-2xl font-black text-cornflower-900 dark:text-cornflower-50">
                      <div className="p-3 bg-cornflower-500/10 dark:bg-cornflower-500/20 rounded-2xl shadow-inner">
                        <MessageSquare className="h-6 w-6 text-cornflower-600 dark:text-cornflower-300" />
                      </div>
                      Messages ({typedMessagesData?.total || 0})
                    </CardTitle>
                    <div className="mt-2 sm:mt-0 flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 bg-muted/60 dark:bg-cornflower-500/10 p-1 rounded-2xl border border-border dark:border-cornflower-500/20">
                        {['all', 'unread', 'read'].map((filter) => (
                          <button
                            key={filter}
                            onClick={() => {
                              setMessagesStatusFilter(filter);
                              setMessagesPage(1);
                            }}
                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${
                              messagesStatusFilter === filter
                                ? 'bg-cornflower-500 text-white shadow-lg shadow-cornflower-500/30'
                                : 'text-cornflower-900/40 dark:text-cornflower-50/40 hover:text-cornflower-600 dark:hover:text-cornflower-300'
                            }`}
                          >
                            {filter}
                            {filter !== 'all' && typedMessagesData?.counts && (
                              <span className="ml-1.5 opacity-50">
                                ({typedMessagesData.counts[filter as keyof typeof typedMessagesData.counts]})
                              </span>
                            )}
                          </button>
                        ))}
                      </div>

                      {typedMessagesData?.counts?.unread > 0 && (
                        <Button
                          onClick={() => markAllReadMutation.mutate()}
                          disabled={markAllReadMutation.isPending}
                          className="bg-cornflower-500 text-white hover:bg-cornflower-600 rounded-full font-black text-xs px-6 h-10 shadow-md shadow-cornflower-500/20 transition-all duration-300"
                        >
                          ✓ Mark All Read
                        </Button>
                      )}
                      <div className="relative group">
                        <input
                          type="text"
                          value={messagesSearch}
                          onChange={e => setMessagesSearch(e.target.value)}
                          placeholder="Search scrolls..."
                          className="w-full sm:w-64 pl-10 pr-4 py-3 h-10 rounded-2xl border border-cornflower-200/50 dark:border-cornflower-500/20 bg-white/50 dark:bg-black/30 backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-cornflower-500 transition-all text-cornflower-900 dark:text-cornflower-100 placeholder:text-cornflower-400/50 text-xs font-bold"
                        />
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cornflower-500/50">
                          <MessageSquare className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <CardDescription className="text-cornflower-700/70 dark:text-cornflower-300/70 font-medium mt-1">
                    Whispers and messages from far across the digital neon winds
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {messagesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cornflower-600 dark:border-cornflower-300"></div>
                      <span className="ml-2 text-muted-foreground">Loading messages...</span>
                    </div>
                  ) : (
                    <>
                      {/* Two-column layout */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" style={{ minHeight: '60vh' }}>
                        {/* Left panel: Message list - Hidden on mobile when message is selected */}
                        <div className={`lg:col-span-4 flex flex-col lg:border-r border-cornflower-100/50 dark:border-cornflower-500/10 lg:pr-8 ${
                          selectedMessage ? 'hidden lg:flex' : 'flex'
                        }`}>
                          <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar" style={{ maxHeight: '65vh' }}>
                            {!typedMessagesData?.messages || typedMessagesData?.messages?.length === 0 ? (
                              <div className="text-center py-12">
                                <div className="text-cornflower-300 dark:text-cornflower-700 mb-2 font-black text-xl">EMPTY_VOID</div>
                                <p className="text-xs text-cornflower-900/40 dark:text-cornflower-50/40 uppercase font-bold tracking-widest">No signals detected in this frequency</p>
                              </div>
                            ) : (
                              typedMessagesData.messages.map((message: ContactMessage) => (
                                <div
                                  key={message.id}
                                  onClick={() => {
                                    setSelectedMessage(message);
                                    if (!message.is_read) {
                                      toggleMessageReadMutation.mutate(message.id);
                                    }
                                  }}
                                  className={`p-4 rounded-2xl cursor-pointer transition-all duration-300 border-2 ${
                                    selectedMessage?.id === message.id
                                      ? 'bg-muted/80 border-cornflower-500 dark:bg-cornflower-500/20 shadow-sm dark:shadow-[0_0_15px_rgba(100,149,237,0.2)] scale-[1.02]'
                                      : 'bg-card dark:bg-black/20 border-transparent hover:border-border dark:hover:border-cornflower-500/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-black text-cornflower-500 uppercase tracking-widest">
                                      {new Date(message.created_at).toLocaleDateString()}
                                    </span>
                                    {!message.is_read && (
                                      <Badge className="bg-cornflower-500 text-white border-0 text-[8px] px-1.5 h-3.5 animate-pulse shadow-[0_0_8px_rgba(100, 149, 237,0.6)]">NEW</Badge>
                                    )}
                                  </div>
                                  <h4 className={`text-sm font-black truncate ${message.is_read ? 'text-cornflower-900/60 dark:text-cornflower-100/60' : 'text-cornflower-900 dark:text-cornflower-50'}`}>
                                    {message.name}
                                  </h4>
                                  <p className={`text-xs font-bold truncate mt-1 ${message.is_read ? 'text-cornflower-700/40 dark:text-cornflower-300/40' : 'text-cornflower-700/70 dark:text-cornflower-300/70'}`}>
                                    {message.subject}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                          
                          {/* Pagination at the bottom of the list */}
                          {typedMessagesData?.total_pages > 1 && (
                            <div className="mt-4 pt-4 border-t border-cornflower-200 dark:border-cornflower-700">
                              <nav aria-label="Pagination" className="flex items-center justify-center gap-1">
                                <button
                                  className="px-3 py-1.5 text-sm rounded-lg bg-card border border-cornflower-200 dark:border-cornflower-700 text-cornflower-700 dark:text-cornflower-300 hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                                  onClick={() => setMessagesPage(typedMessagesData.page - 1)}
                                  disabled={typedMessagesData.page === 1}
                                >
                                  ←
                                </button>
                                <span className="px-3 py-1.5 text-sm text-cornflower-700 dark:text-cornflower-300">
                                  {typedMessagesData.page} / {typedMessagesData.total_pages}
                                </span>
                                <button
                                  className="px-3 py-1.5 text-sm rounded-lg bg-card border border-cornflower-200 dark:border-cornflower-700 text-cornflower-700 dark:text-cornflower-300 hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                                  onClick={() => setMessagesPage(typedMessagesData.page + 1)}
                                  disabled={typedMessagesData.page === typedMessagesData.total_pages}
                                >
                                  →
                                </button>
                              </nav>
                            </div>
                          )}
                        </div>

                        {/* Right panel: Message details - Shows on mobile only when message selected */}
                        <div className={`lg:col-span-8 flex flex-col ${
                          selectedMessage ? 'flex' : 'hidden lg:flex'
                        }`}>
                          {selectedMessage ? (
                            <div className="flex-1 overflow-y-auto">
                              <div className="space-y-4">
                                {/* Back button for mobile */}
                                <button
                                  onClick={() => setSelectedMessage(null)}
                                  className="lg:hidden flex items-center gap-2 text-cornflower-700 dark:text-cornflower-300 hover:text-cornflower-900 dark:hover:text-cornflower-100 mb-4 transition-colors"
                                >
                                  <ArrowLeft className="h-5 w-5" />
                                  <span className="font-medium">Back to messages</span>
                                </button>
                                
                                {/* Message header */}
                                <div className="flex items-start justify-between border-b border-cornflower-200/20 dark:border-cornflower-500/5 pb-6">
                                    <div className="flex-1 min-w-0">
                                      <h2 className="text-xl font-black text-cornflower-900 dark:text-cornflower-50 truncate">{selectedMessage.name}</h2>
                                      <div className="flex flex-wrap items-center gap-3 mt-1.5">
                                        <div className="flex items-center text-xs font-bold text-cornflower-600/70 dark:text-cornflower-300/60">
                                          <Mail className="h-3 w-3 mr-1.5" />
                                          {selectedMessage.email}
                                        </div>
                                        <div className="flex items-center text-xs font-bold text-cornflower-600/70 dark:text-cornflower-300/60">
                                          <Clock className="h-3 w-3 mr-1.5" />
                                          {new Date(selectedMessage.created_at).toLocaleString()}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <Button
                                        onClick={() => toggleMessageReadMutation.mutate(selectedMessage.id)}
                                        disabled={toggleMessageReadMutation.isPending}
                                        className={`px-6 py-1.5 h-auto rounded-full text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-0 ${
                                          selectedMessage.is_read 
                                            ? 'bg-cornflower-500/10 text-cornflower-400 hover:bg-cornflower-500/20' 
                                            : 'bg-cornflower-500 text-white shadow-lg shadow-cornflower-500/30 hover:bg-cornflower-600'
                                        }`}
                                      >
                                        {selectedMessage.is_read ? (
                                          <span className="flex items-center gap-2">
                                            <EyeOff className="h-3 w-3" /> Mark as Unread
                                          </span>
                                        ) : (
                                          <span className="flex items-center gap-2">
                                            <Eye className="h-3 w-3" /> Mark as Read
                                          </span>
                                        )}
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                          deleteConfirmation.openConfirmDialog(selectedMessage);
                                          setSelectedMessage(null);
                                        }}
                                        className="h-9 w-9 rounded-full text-red-500 hover:bg-red-500/10 transition-colors"
                                      >
                                        <Trash2 className="h-4.5 w-4.5" />
                                      </Button>
                                    </div>
                                </div>
                                <div className="p-6 sm:p-8 space-y-6">
                                  <div className="space-y-2">
                                    <span className="text-[10px] font-black text-cornflower-400 uppercase tracking-[0.2em]">Subject of Inquiry</span>
                                    <h3 className="text-lg font-black text-cornflower-900 dark:text-cornflower-50 leading-tight">
                                      {selectedMessage.subject}
                                    </h3>
                                  </div>
                                  <div className="relative group">
                                    <div className="absolute -left-4 top-0 bottom-0 w-1 bg-cornflower-500/30 rounded-full group-hover:bg-cornflower-500 transition-colors duration-500"></div>
                                    <div className="text-sm sm:text-base leading-relaxed text-cornflower-800/80 dark:text-cornflower-100/80 font-medium whitespace-pre-wrap pl-4">
                                      {selectedMessage.message}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex items-center justify-center">
                              <div className="text-center space-y-3">
                                  <MessageSquare className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <div>
                                  <h3 className="text-lg font-semibold text-foreground mb-1">
                                    No message selected
                                  </h3>
                                  <p className="text-sm text-muted-foreground">
                                    Select a message from the list to view its details
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                    </>
                  )}
                </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="content" className="mt-0 space-y-6 sm:space-y-8 px-1 sm:px-0">
                {activeContentModule === null ? (
                  <div className="grid gap-5 sm:gap-6 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 pt-1">
                    {CONTENT_MODULES.map((mod) => {
                      const Icon = mod.icon;
                      return (
                        <Card
                          key={mod.id}
                          className="admin-content-card relative overflow-hidden group hover:-translate-y-2 hover:shadow-lg dark:hover:shadow-2xl dark:hover:shadow-cornflower-500/20 transition-all duration-500 rounded-[2.5rem] border-0 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60 flex flex-col"
                        >
                          <CardHeader className="bg-transparent border-b border-border dark:border-cornflower-500/15 p-6">
                            <CardTitle className="flex items-center gap-3 text-xl font-black text-cornflower-950 dark:text-cornflower-50">
                              <div className="p-3 bg-cornflower-100 dark:bg-cornflower-500/30 rounded-2xl shadow-sm shrink-0">
                                <Icon className="h-6 w-6 text-cornflower-600 dark:text-cornflower-400" />
                              </div>
                              {mod.label}
                            </CardTitle>
                            <CardDescription className="text-muted-foreground dark:text-cornflower-200/70 font-bold mt-2">
                              {mod.description}
                            </CardDescription>
                          </CardHeader>
                          <CardContent className="p-6 mt-auto">
                            <Button
                              className="admin-content-action w-full h-auto min-h-[3rem] py-3.5 px-4 rounded-full font-black text-xs uppercase tracking-wider whitespace-normal text-center leading-snug shadow-sm hover:shadow-md transition-all duration-300"
                              onClick={() => setActiveContentModule(mod.id)}
                            >
                              {mod.actionLabel}
                            </Button>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-5 sm:space-y-6">
                    {/* Inline Content Module Switcher (Laptop & Mobile friendly) */}
                    <div className="rounded-2xl sm:rounded-3xl border border-border dark:border-cornflower-500/15 bg-card dark:bg-card/60 backdrop-blur-xl p-3 sm:p-4 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActiveContentModule(null);
                              setBlogSubView('list');
                              setEditingBlogId(null);
                            }}
                            className="rounded-full text-xs font-bold gap-1.5 border-border hover:bg-muted"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            All Content
                          </Button>
                          {activeContentModule === 'blogs' && blogSubView !== 'list' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setBlogSubView('list');
                                setEditingBlogId(null);
                              }}
                              className="rounded-full text-xs font-bold gap-1.5 border-border hover:bg-muted"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              All Blogs
                            </Button>
                          )}
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Content Atelier · {CONTENT_MODULES.find((m) => m.id === activeContentModule)?.label}
                          {activeContentModule === 'blogs' && blogSubView === 'new' ? ' · New Post' : ''}
                          {activeContentModule === 'blogs' && blogSubView === 'edit' ? ' · Edit Post' : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-1 border-t border-border/60 dark:border-cornflower-500/10">
                        {CONTENT_MODULES.map((mod) => {
                          const Icon = mod.icon;
                          const isSelected = activeContentModule === mod.id;
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() => {
                                setActiveContentModule(mod.id);
                                setBlogSubView('list');
                                setEditingBlogId(null);
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                                isSelected
                                  ? 'bg-cornflower-600 text-white border-cornflower-600 shadow-sm'
                                  : 'bg-muted/40 dark:bg-black/20 border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span className="whitespace-nowrap">{mod.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Inline Management View */}
                    <Suspense
                      fallback={
                        <div className="flex items-center justify-center min-h-[320px] rounded-3xl border border-border bg-card/50">
                          <div className="w-8 h-8 border-4 border-cornflower-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                      }
                    >
                      {activeContentModule === 'projects' && <ProjectsManagement embedded />}
                      {activeContentModule === 'blogs' && (
                        blogSubView === 'new' ? (
                          <BlogEditor
                            embedded
                            onDone={() => {
                              setBlogSubView('list');
                              setEditingBlogId(null);
                            }}
                          />
                        ) : blogSubView === 'edit' && editingBlogId ? (
                          <BlogEditor
                            embedded
                            blogId={editingBlogId}
                            onDone={() => {
                              setBlogSubView('list');
                              setEditingBlogId(null);
                            }}
                          />
                        ) : (
                          <BlogsManagement
                            embedded
                            onCreateNew={() => {
                              setEditingBlogId(null);
                              setBlogSubView('new');
                            }}
                            onEditBlog={(id) => {
                              setEditingBlogId(String(id));
                              setBlogSubView('edit');
                            }}
                          />
                        )
                      )}
                      {activeContentModule === 'about' && <AboutManagement embedded />}
                      {activeContentModule === 'certifications' && <CertificationsManagement embedded />}
                      {activeContentModule === 'experience' && <ExperienceManagement embedded />}
                      {activeContentModule === 'technical-skills' && <TechnicalSkillsManagement embedded />}
                    </Suspense>
                  </div>
                )}
              </TabsContent>

            {/* Platform & Banner Settings Tab */}
            <TabsContent value="settings" className="mt-0 space-y-6 sm:space-y-8 px-1 sm:px-0">
              <div className="relative overflow-hidden space-y-3 p-8 sm:p-10 rounded-[2rem] bg-card dark:bg-gradient-to-b dark:from-cornflower-950 dark:via-cornflower-900/50 dark:to-black/40 shadow-sm border border-border dark:border-cornflower-500/10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cornflower-500/10 border border-cornflower-500/20 text-cornflower-600 dark:text-cornflower-400 text-xs font-semibold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  System Configuration
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground dark:text-cornflower-50">
                  Platform & Promotion Settings
                </h2>
                <p className="text-sm sm:text-base font-medium text-muted-foreground dark:text-cornflower-300/80 max-w-2xl">
                  Configure the global promotional banner, broadcast to subscribers, and manage platform-wide display properties.
                </p>
              </div>

              {/* Newsletter Banner Dynamic Management */}
              <Card className="admin-content-card relative overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] border border-border dark:border-cornflower-500/15 bg-card dark:bg-gradient-to-br dark:from-cornflower-950/80 dark:to-cornflower-900/60 shadow-lg">
                <CardHeader className="bg-transparent border-b border-border dark:border-cornflower-500/15 p-5 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <CardTitle className="flex items-start sm:items-center gap-3 text-lg sm:text-xl font-black text-cornflower-950 dark:text-cornflower-50 min-w-0">
                      <div className="p-3 bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 rounded-2xl shadow-sm border border-cyan-500/20 shrink-0">
                        <Mail className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block">Dev47 Promotional Banner</span>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <Badge
                            variant="secondary"
                            className={`whitespace-nowrap shrink-0 ${
                              bannerSettings?.is_visible ?? true
                                ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5"
                                : "bg-muted text-muted-foreground border border-border text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5"
                            }`}
                          >
                            {bannerSettings?.is_visible ?? true ? "● Visible to Public" : "○ Hidden from Public"}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="whitespace-nowrap shrink-0 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5"
                          >
                            {bannerSettings?.banner_type === 'html'
                              ? 'Custom HTML'
                              : bannerSettings?.banner_type === 'image'
                              ? 'Image Banner'
                              : 'Newsletter Form'}
                          </Badge>
                        </div>
                      </div>
                    </CardTitle>

                    {/* Toggle Switch */}
                    <div className="flex items-center justify-between sm:justify-start gap-3 bg-muted/50 dark:bg-black/30 px-4 sm:px-5 py-3 rounded-2xl border border-border dark:border-cornflower-500/15 shrink-0">
                      <span className="text-xs font-black uppercase tracking-wider text-cornflower-900 dark:text-cornflower-100">
                        {bannerSettings?.is_visible ?? true ? "Visible" : "Hidden"}
                      </span>
                      <Switch
                        checked={bannerSettings?.is_visible ?? true}
                        disabled={toggleBannerMutation.isPending}
                        onCheckedChange={(checked) => toggleBannerMutation.mutate(checked)}
                        aria-label="Toggle newsletter banner visibility"
                      />
                    </div>
                  </div>
                  <CardDescription className="text-muted-foreground dark:text-cornflower-200/70 font-medium mt-3">
                    Control the promotional newsletter banner displayed across the Blog Home page (/blogs). When toggled off, the banner is hidden for all website visitors.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 sm:p-8">
                  <div className="p-4 sm:p-5 rounded-2xl bg-muted/40 border border-border dark:bg-cyan-950/20 dark:border-cyan-500/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
                        Live Preview ({bannerSettings?.banner_type === 'html' ? 'Custom HTML' : bannerSettings?.banner_type === 'image' ? 'Image Banner' : 'Newsletter Form'})
                      </div>
                      {bannerSettings?.banner_type === 'html' ? (
                        <div className="font-mono text-xs text-muted-foreground line-clamp-1 max-w-2xl bg-black/30 px-2 py-1 rounded break-all">
                          {bannerSettings.html_content ? bannerSettings.html_content.slice(0, 120) + '...' : 'Custom HTML markup'}
                        </div>
                      ) : bannerSettings?.banner_type === 'image' ? (
                        <div className="text-xs text-muted-foreground line-clamp-1 max-w-2xl break-all">
                          <span className="font-semibold text-foreground">Image:</span> {bannerSettings.image_url || 'No image URL set'} · Position: {bannerSettings.image_position_x ?? 50}%, {bannerSettings.image_position_y ?? 50}% ({Math.round((bannerSettings.image_scale || 1) * 100)}% zoom)
                        </div>
                      ) : (
                        <>
                          <div className="font-bold text-foreground text-sm">
                            {bannerSettings?.title || "Dev47 Future Insights"} · <span className="text-xs font-normal text-muted-foreground">{bannerSettings?.badge || "Newsletter"}</span>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-1 max-w-2xl">
                            {bannerSettings?.description || "Stay ahead of the curve. Get high-signal, zero-noise articles on modern web architecture, advanced UI/UX, and AI integrations."}
                          </p>
                        </>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => setSubscribersModalOpen(true)}
                        className="w-full sm:w-auto justify-center rounded-full text-xs font-bold uppercase tracking-wider px-4 bg-gradient-to-r from-cyan-600 to-blue-600 text-white hover:from-cyan-500 hover:to-blue-500 gap-1.5 shadow-sm"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" /> Subscribers & Broadcast
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setBannerModalOpen(true)}
                        className="w-full sm:w-auto justify-center rounded-full text-xs font-bold uppercase tracking-wider px-4 border-cornflower-200 dark:border-cornflower-500/30 gap-1.5 bg-white/50 dark:bg-black/20 hover:bg-cornflower-500/10"
                      >
                        <Edit className="w-3.5 h-3.5 shrink-0" /> Edit Banner
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open('/blogs', '_blank')}
                        className="w-full sm:w-auto justify-center rounded-full text-xs font-bold uppercase tracking-wider px-4 hover:bg-cornflower-500/10"
                      >
                        View on Blog ↗
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {PROFILE_TAB_IDS.map((profileTab) => (
              <TabsContent key={profileTab} value={profileTab} className="mt-0 px-1 sm:px-0">
                <ProfileSections
                  activeTab={profileTab}
                  user={currentUser}
                  onProfileUpdated={(updatedUser) =>
                    setCurrentUser((prev) => (prev ? { ...prev, ...updatedUser } : updatedUser))
                  }
                />
              </TabsContent>
            ))}
          </Tabs>
        </main>
      </div>
    </div>

      {/* Newsletter Banner Edit Modal */}
      <NewsletterBannerModal
        isOpen={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        initialData={bannerSettings}
      />

      {/* Newsletter Subscribers & Broadcast Modal */}
      <NewsletterSubscribersModal
        isOpen={subscribersModalOpen}
        onClose={() => setSubscribersModalOpen(false)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteConfirmation.confirmState.isOpen}
        onOpenChange={deleteConfirmation.closeConfirmDialog}
        title={deleteConfirmation.getTitle()}
        description={deleteConfirmation.getConfirmationText()}
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={deleteConfirmation.confirmDelete}
        isLoading={deleteMessageMutation.isPending}
      />
    </AdminLayout>
  );
}
