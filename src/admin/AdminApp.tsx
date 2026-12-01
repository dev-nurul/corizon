'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, type User } from 'firebase/auth';
import {
  LayoutDashboard, Newspaper, PlusCircle, Home, Zap, Megaphone, FolderTree, Users2, Image as ImageIcon, FileText,
  Settings, ShieldCheck, Wrench, Frame, LogOut, Menu, X, ExternalLink, Loader2, Lock, Mail, Eye, EyeOff,
} from 'lucide-react';
import { auth } from '../firebase';
import type { Ad, CategoryDef, NewsArticle, Reporter, SiteSettings } from '../types';
import {
  getStaffRole, subscribeAds, subscribeArticles, subscribeCategories, subscribeReporters, subscribeSettings,
} from './api';
import { Button, UIProvider } from './ui';
import Dashboard from './screens/Dashboard';
import ArticlesScreen from './screens/Articles';
import ArticleEditor from './screens/ArticleEditor';
import HomepageScreen from './screens/Homepage';
import BreakingScreen from './screens/Breaking';
import AdsScreen from './screens/Ads';
import CategoriesScreen from './screens/Categories';
import ReportersScreen from './screens/Reporters';
import MediaScreen from './screens/Media';
import PagesScreen from './screens/Pages';
import SettingsScreen from './screens/Settings';
import UsersScreen from './screens/Users';
import ToolsScreen from './screens/Tools';
import PhotoCardScreen from './screens/PhotoCard';

// ── Shared admin store ───────────────────────────────────────────────────────
interface AdminStore {
  user: User;
  role: 'admin' | 'editor';
  articles: NewsArticle[];
  articlesLoading: boolean;
  articleLimit: number;
  loadMoreArticles: () => void;
  settings: SiteSettings | null;
  categories: CategoryDef[];
  reporters: Reporter[];
  ads: Ad[];
  go: (route: string) => void;
  route: string;
}

const Store = createContext<AdminStore | null>(null);
export function useAdmin() {
  const s = useContext(Store);
  if (!s) throw new Error('useAdmin outside store');
  return s;
}

const NAV: { route: string; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean; group?: string }[] = [
  { route: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { route: 'articles', label: 'সব সংবাদ', icon: Newspaper, group: 'কনটেন্ট' },
  { route: 'articles/new', label: 'নতুন সংবাদ', icon: PlusCircle },
  { route: 'homepage', label: 'প্রচ্ছদ সাজান', icon: Home },
  { route: 'breaking', label: 'ব্রেকিং নিউজ', icon: Zap },
  { route: 'photocard', label: 'ফটো কার্ড', icon: Frame },
  { route: 'media', label: 'মিডিয়া লাইব্রেরি', icon: ImageIcon },
  { route: 'ads', label: 'বিজ্ঞাপন', icon: Megaphone, adminOnly: true, group: 'ব্যবস্থাপনা' },
  { route: 'categories', label: 'বিভাগ', icon: FolderTree, adminOnly: true },
  { route: 'reporters', label: 'প্রতিবেদক', icon: Users2 },
  { route: 'pages', label: 'স্ট্যাটিক পাতা', icon: FileText, adminOnly: true },
  { route: 'settings', label: 'সাইট সেটিংস', icon: Settings, adminOnly: true },
  { route: 'users', label: 'ব্যবহারকারী ও পাসওয়ার্ড', icon: ShieldCheck, adminOnly: true },
  { route: 'tools', label: 'টুলস ও ব্যাকআপ', icon: Wrench, adminOnly: true },
];

function useHashRoute(): [string, (r: string) => void] {
  const [route, setRoute] = useState('dashboard');
  useEffect(() => {
    const read = () => setRoute(window.location.hash.replace(/^#\/?/, '') || 'dashboard');
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = useCallback((r: string) => {
    window.location.hash = `/${r}`;
    window.scrollTo({ top: 0 });
  }, []);
  return [route, go];
}

export default function AdminApp() {
  return (
    <UIProvider>
      <AuthGate />
    </UIProvider>
  );
}

function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<'admin' | 'editor' | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        setRole(u?.email ? await getStaffRole(u.email) : null);
        setChecking(false);
      }),
    [],
  );

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f3]">
        <Loader2 className="h-7 w-7 animate-spin text-brand" />
      </div>
    );
  }
  if (!user) return <Login />;
  if (!role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f3] p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <Lock className="mx-auto mb-3 h-10 w-10 text-brand" />
          <h1 className="text-xl font-bold">অনুমতি নেই</h1>
          <p className="mt-2 text-[14px] text-[#666]">
            <b>{user.email}</b> অ্যাকাউন্টটি সম্পাদকীয় দলে যুক্ত নয়। একজন অ্যাডমিনকে “ব্যবহারকারী” পাতা থেকে আপনাকে যুক্ত করতে বলুন।
          </p>
          <Button className="mt-5" onClick={() => signOut(auth)} icon={LogOut}>
            লগআউট
          </Button>
        </div>
      </div>
    );
  }
  return <Shell user={user} role={role} />;
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e: any) {
      const code = e?.code || '';
      setErr(
        code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')
          ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।'
          : code.includes('too-many-requests')
            ? 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
            : 'লগইন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।',
      );
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setErr('');
    setInfo('');
    if (!email.trim()) {
      setErr('পাসওয়ার্ড রিসেট করতে আগে ইমেইল লিখুন।');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে।');
    } catch {
      setErr('রিসেট লিংক পাঠানো যায়নি।');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f3] p-4">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-2xl border border-[#e7e7e7] bg-white p-7 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/logo-header.png" alt="" width={64} height={64} className="h-16 w-16" />
          <h1 className="mt-2 font-head text-[26px] font-bold">
            CORi<span className="text-brand">ZON</span>24
          </h1>
          <p className="text-[14px] text-[#777]">সম্পাদকীয় প্যানেলে লগইন করুন</p>
        </div>
        <label className="admin-label" htmlFor="em">ইমেইল</label>
        <div className="relative mb-4">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-[#aaa]" />
          <input id="em" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="admin-input !pl-9" />
        </div>
        <label className="admin-label" htmlFor="pw">পাসওয়ার্ড</label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-[#aaa]" />
          <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input !px-9" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-2.5 p-0.5 text-[#999]" aria-label="পাসওয়ার্ড দেখুন">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {err && <p className="mt-3 rounded-lg bg-[#fdecec] px-3 py-2 text-[13px] text-[#c62828]">{err}</p>}
        {info && <p className="mt-3 rounded-lg bg-[#e7f6ec] px-3 py-2 text-[13px] text-[#1b7a3d]">{info}</p>}
        <Button type="submit" variant="primary" loading={busy} className="mt-5 w-full !h-11">
          লগইন
        </Button>
        <button type="button" onClick={reset} className="mt-3 w-full text-center text-[13px] font-medium text-[#777] hover:text-brand">
          পাসওয়ার্ড ভুলে গেছেন?
        </button>
      </form>
    </div>
  );
}

function Shell({ user, role }: { user: User; role: 'admin' | 'editor' }) {
  const [route, go] = useHashRoute();
  const [drawer, setDrawer] = useState(false);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(true);
  const [articleLimit, setArticleLimit] = useState(100);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [categories, setCategories] = useState<CategoryDef[]>([]);
  const [reporters, setReporters] = useState<Reporter[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);

  useEffect(
    () =>
      subscribeArticles(
        articleLimit,
        (l) => {
          setArticles(l);
          setArticlesLoading(false);
        },
        () => setArticlesLoading(false),
      ),
    [articleLimit],
  );
  useEffect(() => subscribeSettings(setSettings), []);
  useEffect(() => subscribeCategories(setCategories), []);
  useEffect(() => subscribeReporters(setReporters), []);
  useEffect(() => (role === 'admin' ? subscribeAds(setAds) : undefined), [role]);
  useEffect(() => setDrawer(false), [route]);

  const store = useMemo<AdminStore>(
    () => ({
      user,
      role,
      articles,
      articlesLoading,
      articleLimit,
      loadMoreArticles: () => setArticleLimit((n) => n + 100),
      settings,
      categories,
      reporters,
      ads,
      go,
      route,
    }),
    [user, role, articles, articlesLoading, articleLimit, settings, categories, reporters, ads, go, route],
  );

  const nav = NAV.filter((n) => !n.adminOnly || role === 'admin');
  const base = route.split('/')[0];
  const isEditor = route === 'articles/new' || (base === 'articles' && route.split('/').length === 2);

  let screen: React.ReactNode;
  if (route === 'articles/new') screen = <ArticleEditor key="new" id={null} />;
  else if (base === 'articles' && route.split('/')[1]) screen = <ArticleEditor key={route} id={route.split('/')[1]} />;
  else if (base === 'articles') screen = <ArticlesScreen />;
  else if (base === 'homepage') screen = <HomepageScreen />;
  else if (base === 'breaking') screen = <BreakingScreen />;
  else if (base === 'media') screen = <MediaScreen />;
  else if (base === 'photocard') screen = <PhotoCardScreen key={route} articleId={route.split('/')[1]} />;
  else if (base === 'reporters') screen = <ReportersScreen />;
  else if (role === 'admin' && base === 'ads') screen = <AdsScreen />;
  else if (role === 'admin' && base === 'categories') screen = <CategoriesScreen />;
  else if (role === 'admin' && base === 'pages') screen = <PagesScreen />;
  else if (role === 'admin' && base === 'settings') screen = <SettingsScreen />;
  else if (role === 'admin' && base === 'users') screen = <UsersScreen />;
  else if (role === 'admin' && base === 'tools') screen = <ToolsScreen />;
  else screen = <Dashboard />;

  const Sidebar = (
    <nav className="flex h-full flex-col text-[#1d1d1f]">
      <div className="flex items-center gap-2.5 px-5 py-4">
        <img src="/logo-header.png" alt="" width={36} height={36} className="h-9 w-9" />
        <div className="leading-tight">
          <div className="font-head text-[18px] font-bold text-[#1d1d1f]">
            CORi<span className="text-brand">ZON</span>24
          </div>
          <div className="text-[11px] text-[#888]">সম্পাদকীয় প্যানেল</div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {nav.map((n) => {
          const active = n.route === 'articles' ? base === 'articles' && route !== 'articles/new' && !isEditor : route === n.route || (n.route !== 'articles/new' && base === n.route);
          return (
            <React.Fragment key={n.route}>
              {n.group && <div className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#9a9a9a]">{n.group}</div>}
              <a
                href={`#/${n.route}`}
                className={`mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors ${
                  active || (n.route === 'articles' && isEditor && route !== 'articles/new') ? 'bg-brand-soft font-semibold text-brand' : 'text-[#444] hover:bg-[#f5f5f3] hover:text-[#111]'
                }`}
              >
                <n.icon className="h-[18px] w-[18px]" />
                {n.label}
              </a>
            </React.Fragment>
          );
        })}
      </div>
      <div className="border-t border-[#eee] p-3">
        <a href="/" target="_blank" className="mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-[#555] hover:bg-[#f5f5f3] hover:text-[#111]">
          <ExternalLink className="h-4 w-4" /> সাইট দেখুন
        </a>
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white">
            {(user.email || '?')[0].toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] text-[#333]">{user.email}</div>
            <div className="text-[11px] text-[#888]">{role === 'admin' ? 'অ্যাডমিন' : 'এডিটর'}</div>
          </div>
          <button onClick={() => signOut(auth)} className="rounded-md p-1.5 text-[#777] hover:bg-[#f5f5f3] hover:text-brand" aria-label="লগআউট" title="লগআউট">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <Store.Provider value={store}>
      <div className="min-h-screen bg-[#f5f5f3] text-[#1d1d1f]">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-[#e7e7e7] bg-white text-[#1d1d1f] lg:block">{Sidebar}</aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-[#e5e5e5] bg-white px-3 lg:hidden">
          <button onClick={() => setDrawer(true)} className="rounded-lg p-2 hover:bg-black/5" aria-label="মেনু">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-head text-[18px] font-bold">
            CORi<span className="text-brand">ZON</span>24
          </span>
          <span className="ml-1 text-[12px] text-[#888]">অ্যাডমিন</span>
          <Button size="sm" variant="primary" className="ml-auto" icon={PlusCircle} onClick={() => go('articles/new')}>
            নতুন
          </Button>
        </header>

        {/* Mobile drawer */}
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-[270px] bg-white text-[#1d1d1f] shadow-xl">
              <button onClick={() => setDrawer(false)} className="absolute right-2 top-3 rounded-lg p-2 text-[#666]" aria-label="বন্ধ">
                <X className="h-5 w-5" />
              </button>
              {Sidebar}
            </aside>
          </div>
        )}

        <main className="lg:pl-[240px]">
          <div className="mx-auto max-w-[1400px] px-3 py-5 pb-24 md:px-6 md:py-7">{screen}</div>
        </main>
      </div>
    </Store.Provider>
  );
}
