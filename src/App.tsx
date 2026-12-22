import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { AuthProvider } from './context/AuthContext';
import { SpeechProvider } from './context/SpeechContext';
import { SyncProvider } from './context/SyncContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { LiveCommunicationPage } from './pages/LiveCommunicationPage';
import { GestureLibraryPage } from './pages/GestureLibraryPage';
import { HistoryPage } from './pages/HistoryPage';
import { AboutPrivacyPage } from './pages/AboutPrivacyPage';
import { AdminGesturesPage } from './pages/AdminGesturesPage';

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main id="main-content" className="flex-1 pb-20 lg:pb-0">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/live" element={<LiveCommunicationPage />} />
          <Route path="/gestures" element={<GestureLibraryPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/admin" element={<AdminGesturesPage />} />
          <Route path="/about" element={<AboutPrivacyPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <Footer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';
  return (
    <AccessibilityProvider>
      <AuthProvider>
        <SpeechProvider>
          <SyncProvider>
            <BrowserRouter basename={routerBasename}>
              <AppShell />
            </BrowserRouter>
          </SyncProvider>
        </SpeechProvider>
      </AuthProvider>
    </AccessibilityProvider>
  );
}
