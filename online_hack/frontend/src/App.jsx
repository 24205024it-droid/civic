import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

import CitizenDashboard from './pages/citizen/CitizenDashboard';
import ReportIssuePage from './pages/citizen/ReportIssuePage';
import MyComplaintsPage from './pages/citizen/MyComplaintsPage';

import OfficerDashboard from './pages/officer/OfficerDashboard';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage';
import AdminOfficersPage from './pages/admin/AdminOfficersPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminVerificationsPage from './pages/admin/AdminVerificationsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

import IssueMapPage from './pages/IssueMapPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import ComplaintDetailPage from './pages/ComplaintDetailPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3800,
            style: {
              borderRadius: '10px',
              background: '#101828',
              color: '#F8FAFC',
              fontSize: '13px',
            },
          }}
        />
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Citizen Portal */}
          <Route
            path="/citizen"
            element={
              <ProtectedRoute roles={['citizen']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<CitizenDashboard />} />
            <Route path="report" element={<ReportIssuePage />} />
            <Route path="complaints" element={<MyComplaintsPage />} />
            <Route path="map" element={<IssueMapPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Officer Portal */}
          <Route
            path="/officer"
            element={
              <ProtectedRoute roles={['officer']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OfficerDashboard />} />
            <Route path="map" element={<IssueMapPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="complaints" element={<AdminComplaintsPage />} />
            <Route path="map" element={<IssueMapPage />} />
            <Route path="departments" element={<AdminDepartmentsPage />} />
            <Route path="officers" element={<AdminOfficersPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="verifications" element={<AdminVerificationsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Shared Complaint Detail View */}
          <Route
            path="/complaints"
            element={
              <ProtectedRoute roles={['citizen', 'officer', 'admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path=":id" element={<ComplaintDetailPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
