import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  Wrench,
  CheckCircle2,
  PlusCircle,
  MapPin,
  ArrowRight,
  ThumbsUp,
  Bell,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import { formatDate, formatDateTime } from '../../services/constants';
import { EmptyState, LoadingSpinner, StatCard } from '../../components/UI';
import { SeverityBadge, StatusBadge } from '../../components/Badges';

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
  const [recent, setRecent] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [compRes, notifRes] = await Promise.all([
          api.get('/complaints/my'),
          api.get('/notifications'),
        ]);
        setCounts(compRes.data.counts || { total: 0, pending: 0, inProgress: 0, resolved: 0 });
        setRecent((compRes.data.complaints || []).slice(0, 6));
        setNotifications((notifRes.data.notifications || []).slice(0, 5));
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load your dashboard.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const markNotificationRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Ignore
    }
  };

  if (loading) return <LoadingSpinner label="Loading citizen dashboard..." />;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy p-6 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Citizen Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Hello, {user?.fullName?.split(' ')[0] || 'Citizen'}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Report street issues with AI analysis and follow every resolution update in real time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/citizen/report" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Report New Issue
          </Link>
          <Link
            to="/citizen/map"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
          >
            <MapPin className="h-4 w-4" />
            Issue Map
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Submitted" value={counts.total} icon={FileText} accent="navy" />
        <StatCard title="Pending Review" value={counts.pending} icon={Clock} accent="amber" />
        <StatCard title="In Progress" value={counts.inProgress} icon={Wrench} accent="blue" />
        <StatCard title="Resolved" value={counts.resolved} icon={CheckCircle2} accent="green" />
      </div>

      {/* Notifications / Messages Inbox Banner */}
      {notifications.length > 0 && (
        <div className="card overflow-hidden border-brand/20">
          <div className="flex items-center justify-between border-b border-slate-100 bg-brand-light/40 px-6 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
              <Bell className="h-4 w-4 text-brand" />
              Notifications / Messages
              {notifications.some((n) => !n.isRead) && (
                <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">
                  {notifications.filter((n) => !n.isRead).length} New
                </span>
              )}
            </h2>
            <Link
              to="/citizen/notifications"
              className="text-xs font-semibold text-brand hover:underline"
            >
              View inbox →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n._id}
                onClick={() => !n.isRead && markNotificationRead(n._id)}
                className={`flex flex-wrap items-start justify-between gap-3 px-6 py-3.5 text-xs transition-colors ${
                  !n.isRead ? 'cursor-pointer bg-blue-50/40' : 'bg-white'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      !n.isRead ? 'bg-brand' : 'bg-slate-200'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-navy">{n.title}</p>
                    <p className="mt-0.5 text-slate-600">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </div>
                </div>
                {n.complaintCode && (
                  <Link
                    to={`/complaints/${n.complaintCode}`}
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white"
                  >
                    {n.complaintCode}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Complaints */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-navy">Recent Complaints</h2>
          <Link
            to="/citizen/complaints"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={PlusCircle}
              title="No complaints submitted yet"
              description="Spotted a pothole, broken streetlight, or water leak? Upload a photo and let Gemini AI analyze it."
              action={
                <Link to="/citizen/report" className="btn-primary">
                  <PlusCircle className="h-4 w-4" />
                  Report Your First Issue
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Issue</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Supports</th>
                  <th className="px-4 py-3">Reported</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={getAssetUrl(c.image?.url)}
                          alt={c.category}
                          className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                        />
                        <div>
                          <div className="font-semibold text-navy">{c.category}</div>
                          <div className="text-xs font-medium text-brand">{c.complaintId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{c.department}</td>
                    <td className="px-4 py-3.5"><SeverityBadge severity={c.severity} /></td>
                    <td className="px-4 py-3.5"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold">
                        <ThumbsUp className="h-3.5 w-3.5 text-slate-400" />
                        {c.supportCount || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/complaints/${c.complaintId}`}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
