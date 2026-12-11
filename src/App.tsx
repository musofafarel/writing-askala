import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import {
  AboutPage,
  ContactPage,
  GuidelinesPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/AboutAndLegalPages.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { ArticleDetailPage } from './pages/ArticleDetailPage.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { AuthorDashboardPage } from './pages/AuthorDashboardPage.tsx';
import { AuthorProfilePage } from './pages/AuthorProfilePage.tsx';
import { CategoryPage } from './pages/CategoryPage.tsx';
import { ExplorePage } from './pages/ExplorePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { WriteArticlePage } from './pages/WriteArticlePage.tsx';

function AskalaRouter() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const renderRoute = () => {
    if (path === '/' || path === '') {
      return <HomePage onNavigate={navigate} />;
    }
    if (path === '/jelajahi') {
      return <ExplorePage onNavigate={navigate} />;
    }
    if (path === '/kategori') {
      return <CategoryPage onNavigate={navigate} />;
    }
    if (path.startsWith('/kategori/')) {
      const slug = path.slice('/kategori/'.length).replace(/\/$/, '');
      return <CategoryPage slug={slug} onNavigate={navigate} />;
    }
    if (path.startsWith('/tulisan/')) {
      const slug = path.slice('/tulisan/'.length).replace(/\/$/, '');
      return <ArticleDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (path.startsWith('/pratinjau/')) {
      const slug = path.slice('/pratinjau/'.length).replace(/\/$/, '');
      return <ArticleDetailPage slug={slug} isPreview onNavigate={navigate} />;
    }
    if (path.startsWith('/penulis/')) {
      const id = Number(path.slice('/penulis/'.length).replace(/\/$/, ''));
      return <AuthorProfilePage authorId={id} onNavigate={navigate} />;
    }
    if (path === '/tentang') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (path === '/panduan-penulis') {
      return <GuidelinesPage onNavigate={navigate} />;
    }
    if (path === '/kebijakan-privasi') {
      return <PrivacyPolicyPage />;
    }
    if (path === '/syarat-penggunaan') {
      return <TermsPage />;
    }
    if (path === '/kontak') {
      return <ContactPage />;
    }
    if (path === '/masuk') {
      return <AuthPages mode="login" onNavigate={navigate} />;
    }
    if (path === '/daftar') {
      return <AuthPages mode="register" onNavigate={navigate} />;
    }
    if (path === '/lupa-kata-sandi') {
      return <AuthPages mode="forgot" onNavigate={navigate} />;
    }
    if (path === '/reset-kata-sandi') {
      return <AuthPages mode="reset" onNavigate={navigate} />;
    }
    if (path === '/kirim-tulisan') {
      return <WriteArticlePage onNavigate={navigate} />;
    }
    if (path.startsWith('/edit-tulisan/')) {
      const id = Number(path.slice('/edit-tulisan/'.length).replace(/\/$/, ''));
      return <WriteArticlePage articleId={id} onNavigate={navigate} />;
    }
    if (path === '/dashboard') {
      return <AuthorDashboardPage onNavigate={navigate} />;
    }
    if (path === '/admin') {
      return <AdminDashboardPage onNavigate={navigate} />;
    }
    return <NotFoundPage onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917] dark:bg-[#141210] dark:text-[#F2EDE4]">
      <Navbar currentPath={path} onNavigate={navigate} />
      <main className="flex-1">{renderRoute()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AskalaRouter />
    </AuthProvider>
  );
}
