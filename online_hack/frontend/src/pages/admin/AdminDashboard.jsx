import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  Wrench,
  CheckCircle2,
  AlertOctagon,
  Timer,
  ArrowRight,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../services/api';
import { formatDate } from '../../services/constants';
import { EmptyState, LoadingSpinner, StatCard } from '../../components/UI';
import { SeverityBadge, StatusBadge } from '../../components/Badges';

const STATUS_COLORS = {
  Pending: '#D97706',
  'In Progress': '#2563EB',
  Rectified: '#16A34A',
  Resolved: '#16A34A',
};

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, analyticsRes, complaintsRes] = await Promise.all([
          api.get('/admin/stats'),
          api.get('/admin/analytics'),
          api.get('/complaints', { params: { limit: 100 } }),
        ]);
        setStats(statsRes.data.stats);
        setAnalytics(analyticsRes.data.analytics);
        setComplaints(complaintsRes.data.complaints || []);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load admin analytics dashboard.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading Admin Analytics Dashboard..." />;

  const avgResLabel = stats?.avgResolutionHours ? `${stats.avgResolutionHours}h` : 'N/A';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Admin Analytics Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time metrics, EXIF location breakdowns, and audit records calculated directly from genuine submitted tickets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {stats?.pendingVerifications > 0 && (
            <Link
              to="/admin/verifications"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-200 bg-cyan-50 px-3.5 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100"
            >
              <ShieldCheck className="h-4 w-4" />
              {stats.pendingVerifications} Repair Verification(s)
            </Link>
          )}
          <Link to="/admin/complaints" className="btn-primary py-2 text-xs sm:text-sm">
            Manage Complaints
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 1. KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Submitted" value={stats?.totalComplaints ?? 0} icon={FileText} accent="navy" />
        <StatCard title="Pending" value={stats?.pendingComplaints ?? 0} icon={Clock} accent="amber" />
        <StatCard title="In Progress" value={stats?.inProgressComplaints ?? 0} icon={Wrench} accent="blue" />
        <StatCard title="Rectified" value={stats?.resolvedComplaints ?? 0} icon={CheckCircle2} accent="green" />
        <StatCard title="Critical Open" value={stats?.criticalIssues ?? 0} icon={AlertOctagon} accent="red" />
        <StatCard
          title="Avg Resolution"
          value={avgResLabel}
          subtitle={stats?.avgResolutionHours ? 'Across rectified issues' : 'No rectified yet'}
          icon={Timer}
          accent="cyan"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* 2. Status Distribution Chart (Pie / Donut) */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy">Status Distribution</h2>
          <p className="mt-0.5 text-xs text-slate-500">Pending vs. In Progress vs. Rectified</p>
          <div className="mt-4 h-72">
            {analytics?.byStatus?.some((s) => s.count > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.byStatus.filter((s) => s.count > 0)}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {analytics.byStatus
                      .filter((s) => s.count > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#2563EB'} />
                      ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No status data" description="Charts update live as tickets are submitted." />
            )}
          </div>
        </div>

        {/* 3. Issues by Problem Category Chart (Bar) */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy">Issues by Problem Category</h2>
          <p className="mt-0.5 text-xs text-slate-500">Count across reported civic issue types</p>
          <div className="mt-4 h-72">
            {analytics?.byCategory?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byCategory} margin={{ top: 8, right: 12, left: -16, bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    angle={-20}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Tickets" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No category data" description="Charts update live as tickets are submitted." />
            )}
          </div>
        </div>

        {/* 4. Issues by Location / Area Chart (Bar) */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy">Issues by Location / Area</h2>
          <p className="mt-0.5 text-xs text-slate-500">Grouped by extracted EXIF City / District</p>
          <div className="mt-4 h-72">
            {analytics?.byLocation?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byLocation} margin={{ top: 8, right: 12, left: -16, bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    angle={-18}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Tickets" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No location data" description="Extracted EXIF areas appear automatically." />
            )}
          </div>
        </div>
      </div>

      {/* 5. Master Audit Table (Read-Only Overview) */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-navy">Master Audit Table</h2>
            <p className="text-xs text-slate-500">
              Complete read-only record of all Citizen submissions, EXIF locations, statuses, and Officer updates.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {complaints.length} record(s)
          </span>
        </div>

        {complaints.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No submitted complaints yet" description="Genuine Citizen submissions will appear here automatically." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ticket ID</th>
                  <th className="px-3 py-3">Citizen</th>
                  <th className="px-3 py-3">Problem Category</th>
                  <th className="px-3 py-3">EXIF Street Address / Landmark</th>
                  <th className="px-3 py-3">Severity</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Officer Update</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => {
                  const lastNote = c.resolutionNotes?.[c.resolutionNotes.length - 1];
                  return (
                    <tr key={c._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-brand">{c.complaintId}</td>
                      <td className="px-3 py-3.5 text-xs">
                        <div className="font-semibold text-navy">{c.reportedBy?.fullName || 'Citizen'}</div>
                        <div className="text-[11px] text-slate-400">{c.reportedBy?.email || ''}</div>
                      </td>
                      <td className="px-3 py-3.5 text-xs font-medium text-navy">{c.category}</td>
                      <td className="max-w-[230px] px-3 py-3.5 text-xs text-slate-600">
                        <div className="flex items-start gap-1">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="line-clamp-2">{c.address || 'Location Unverified'}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5"><SeverityBadge severity={c.severity} /></td>
                      <td className="px-3 py-3.5"><StatusBadge status={c.status} /></td>
                      <td className="max-w-[200px] px-3 py-3.5 text-xs text-slate-600">
                        {lastNote ? (
                          <div>
                            <div className="font-semibold text-navy">{lastNote.authorName}</div>
                            <div className="line-clamp-1 text-[11px] text-slate-500">{lastNote.note}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            {c.assignedOfficer?.fullName || 'Awaiting officer'}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/complaints/${c.complaintId}`}
                          className="text-xs font-semibold text-brand hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
