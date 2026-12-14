import { useEffect, useState, lazy, Suspense } from "react";
import { Route, Switch, useLocation } from "wouter";
import NotFound from "@/pages/not-found.tsx";
import Portfolio from "@/components/Portfolio";
import Login from "@/pages/Login";
import Register from "@/pages/Register"; 
import AdminDashboard from "@/pages/AdminDashboard";
import BlogPost from "@/pages/BlogPost";
import BlogHome from "@/pages/BlogHome";
import UserProfile from "@/pages/UserProfile";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import { isDev47Subdomain } from "@/utils/urlUtils";

// Lazy load admin pages
const ProjectsManagement = lazy(() => import("./pages/admin/ProjectsManagement"));
const BlogsManagement = lazy(() => import("./pages/admin/BlogsManagement"));
const CertificationsManagement = lazy(() => import("./pages/admin/CertificationsManagement"));
const AboutManagement = lazy(() => import("./pages/admin/AboutManagement"));
const ExperienceManagement = lazy(() => import("./pages/admin/ExperienceManagement"));
const TechnicalSkillsManagement = lazy(() => import("./pages/admin/TechnicalSkillsManagement"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const BlogEditor = lazy(() => import("./pages/admin/BlogEditor"));
const WriterBlogEditor = lazy(() => import("./pages/writer/WriterBlogEditor"));
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { DelayedContent } from "@/components/ui/DelayedContent";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { AuthTransition } from "@/components/ui/AuthTransition";
import {
  getCurrentUser,
  getActiveRedirectTransition,
  clearActiveRedirectTransition,
  type RedirectTransitionPayload,
} from "@/utils/authSession";

// Lazy load admin components with Suspense
export const withSuspense = (Component: React.ComponentType) => {
  return (
    <DelayedContent fullScreen>
      <Component />
    </DelayedContent>
  );
};

function SubdomainBlogsRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation(`/${window.location.search}`);
  }, [setLocation]);
  return <BlogHome />;
}

function MainDomainBlogsRedirect() {
  useEffect(() => {
    window.location.replace(`https://dev47.amankayare.com/${window.location.search}`);
  }, []);
  return <DelayedContent fullScreen><div /></DelayedContent>;
}

function MainDomainPostRedirect({ id }: { id: string }) {
  useEffect(() => {
    window.location.replace(`https://dev47.amankayare.com/blog/${id}${window.location.search}`);
  }, [id]);
  return <DelayedContent fullScreen><div /></DelayedContent>;
}

function AdminBlogsNewRoute() {
  const u = getCurrentUser();
  const isPureAdmin = Boolean(u?.is_admin || u?.role === 'admin');
  return <BlogEditor isWriterMode={!isPureAdmin} />;
}

function AdminBlogsEditRoute() {
  const u = getCurrentUser();
  const isPureAdmin = Boolean(u?.is_admin || u?.role === 'admin');
  return <BlogEditor isWriterMode={!isPureAdmin} />;
}

function App() {
  const isSubdomain = isDev47Subdomain();
  const isProdMainDomain = typeof window !== 'undefined' && 
    (window.location.hostname === 'amankayare.com' || window.location.hostname === 'www.amankayare.com');
  const [, setLocation] = useLocation();
  const [redirectTransition, setRedirectTransition] = useState<RedirectTransitionPayload | null>(
    () => getActiveRedirectTransition()
  );

  useEffect(() => {
    const handleRedirectTransition = (event: Event) => {
      const customEvent = event as CustomEvent<RedirectTransitionPayload>;
      if (customEvent.detail) {
        setRedirectTransition(customEvent.detail);
      }
    };
    window.addEventListener('dev47:redirect-transition', handleRedirectTransition);
    return () => {
      window.removeEventListener('dev47:redirect-transition', handleRedirectTransition);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="vs-portfolio-theme">
        <TooltipProvider>
          {!redirectTransition && <Toaster />}
          <ErrorBoundary>
            {redirectTransition ? (
              <AuthTransition
                mode={redirectTransition.mode ?? 'redirect'}
                variant={redirectTransition.variant ?? 'success'}
                title={redirectTransition.title}
                subtitle={redirectTransition.subtitle}
                forcedTheme={redirectTransition.theme}
                restorePortfolioThemeOnUnmount={!redirectTransition.fullReload}
                durationSeconds={redirectTransition.durationSeconds ?? 2}
                onComplete={() => {
                  const { destination, fullReload } = redirectTransition;
                  clearActiveRedirectTransition();
                  if (fullReload || /^https?:\/\//i.test(destination)) {
                    window.location.href = destination;
                    return;
                  }
                  setLocation(destination);
                  setRedirectTransition(null);
                }}
              />
            ) : (
              <Suspense fallback={<DelayedContent fullScreen><div /></DelayedContent>}>
                <Switch>
                  <Route path="/login" component={Login} />
                  <Route path="/register" component={Register} />
                  <Route path="/forgot-password" component={ForgotPassword} />
                  <Route path="/reset-password/:token" component={ResetPassword} />
                  <Route path="/profile" component={UserProfile} />
                  <Route path="/writer/blogs">{() => <DelayedContent><BlogsManagement isWriterMode={true} /></DelayedContent>}</Route>
                  <Route path="/writer/blogs/new">{() => <DelayedContent><WriterBlogEditor /></DelayedContent>}</Route>
                  <Route path="/writer/blogs/edit/:id">{() => <DelayedContent><WriterBlogEditor /></DelayedContent>}</Route>
                  <Route path="/admin" component={AdminDashboard} />
                  <Route path="/admin/projects">{() => <DelayedContent><ProjectsManagement /></DelayedContent>}</Route>
                  <Route path="/admin/blogs">
                    {() => {
                      const u = getCurrentUser();
                      const isPureAdmin = Boolean(u?.is_admin || u?.role === 'admin');
                      return <DelayedContent><BlogsManagement isWriterMode={!isPureAdmin} /></DelayedContent>;
                    }}
                  </Route>
                  <Route path="/admin/blogs/new" component={AdminBlogsNewRoute} />
                  <Route path="/admin/blogs/edit/:id" component={AdminBlogsEditRoute} />
                <Route path="/admin/certifications">{() => <DelayedContent><CertificationsManagement /></DelayedContent>}</Route>
                <Route path="/admin/about">{() => <DelayedContent><AboutManagement /></DelayedContent>}</Route>
                <Route path="/admin/experience">{() => <DelayedContent><ExperienceManagement /></DelayedContent>}</Route>
                <Route path="/admin/technical-skills">{() => <DelayedContent><TechnicalSkillsManagement /></DelayedContent>}</Route>
                <Route path="/admin/settings" component={AdminSettings} />
                <Route path="/blog/:id">
                  {(params) => {
                    if (isProdMainDomain) {
                      return <MainDomainPostRedirect id={params.id} />;
                    }
                    return <BlogPost />;
                  }}
                </Route>
                <Route path="/blogs">
                  {() => {
                    if (isSubdomain) {
                      return <SubdomainBlogsRedirect />;
                    }
                    if (isProdMainDomain) {
                      return <MainDomainBlogsRedirect />;
                    }
                    return <BlogHome />;
                  }}
                </Route>
                <Route path="/">
                  {() => {
                    if (isSubdomain) {
                      return <BlogHome />;
                    }
                    return <Portfolio />;
                  }}
                </Route>
                <Route component={NotFound} />
              </Switch>
              </Suspense>
            )}
          </ErrorBoundary>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;