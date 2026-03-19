import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';

// Layout
import MainLayout from './components/Layout/MainLayout';

// Pages
import Dashboard from './pages/Dashboard';
import RoomBrowser from './pages/RoomBrowser';
import MyReservations from './pages/MyReservations';
import Waitlist from './pages/Waitlist';
import CreditScore from './pages/CreditScore';
import CheckIn from './pages/CheckIn';
import Login from './pages/Login';

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      
      {isAuthenticated ? (
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="rooms" element={<RoomBrowser />} />
          <Route path="reservations" element={<MyReservations />} />
          <Route path="waitlist" element={<Waitlist />} />
          <Route path="credit" element={<CreditScore />} />
          <Route path="checkin/:roomId?" element={<CheckIn />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/login" replace />} />
      )}
    </Routes>
  );
}

export default App;
