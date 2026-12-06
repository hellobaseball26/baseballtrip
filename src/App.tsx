import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { LayoutShell } from './components/LayoutShell';
import { TripProvider } from './context/TripContext';
import { ConditionsPage } from './pages/ConditionsPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { HomePage } from './pages/HomePage';
import { MyTripPage } from './pages/MyTripPage';
import { PlaceDetailPage } from './pages/PlaceDetailPage';
import { ResultsPage } from './pages/ResultsPage';
import { TravelerPage } from './pages/TravelerPage';
import { TripTypePage } from './pages/TripTypePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <TripProvider>
        <ScrollToTop />
        <LayoutShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/traveler" element={<TravelerPage />} />
            <Route path="/trip-type" element={<TripTypePage />} />
            <Route path="/conditions" element={<ConditionsPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/courses/:courseId" element={<CourseDetailPage />} />
            <Route path="/places/:placeId" element={<PlaceDetailPage />} />
            <Route path="/my-trip" element={<MyTripPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </LayoutShell>
      </TripProvider>
    </BrowserRouter>
  );
}
