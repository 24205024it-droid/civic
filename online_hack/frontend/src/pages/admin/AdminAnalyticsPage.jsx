import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/UI';

export default function AdminAnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/analytics')
      .then(({ data }) => setAnalytics(data.analytics))
      .catch((error) => toast.error(getErrorMessage(error, 'Failed to load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Computing analytics..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">Department Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Live resolution throughput and backlog breakdown by municipal department.
        </p>
      </div>

      <div className="card p-6">
        <h2 className="text-base font-bold text-navy">Department Resolution Performance</h2>
        <div className="mt-4 h-80">
          {analytics?.byDepartment?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byDepartment} margin={{ top: 10, right: 20, left: -10, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} angle={-18} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" name="Total Assigned" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No department metrics yet" description="Department comparisons populate once complaints are logged." />
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-navy">Department Breakdown Table</h2>
        </div>
        {analytics?.byDepartment?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Pending</th>
                  <th className="px-4 py-3">Resolved</th>
                  <th className="px-6 py-3">Resolution Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.byDepartment.map((d) => {
                  const rate = d.total ? Math.round((d.resolved / d.total) * 100) : 0;
                  return (
                    <tr key={d.name}>
                      <td className="px-6 py-3.5 font-semibold text-navy">{d.name}</td>
                      <td className="px-4 py-3.5 tabular-nums">{d.total}</td>
                      <td className="px-4 py-3.5 tabular-nums text-amber-700">{d.pending}</td>
                      <td className="px-4 py-3.5 tabular-nums text-emerald-700">{d.resolved}</td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-emerald-500" style={{ width: `${rate}%` }} />
                          </div>
                          <span className="text-xs font-bold tabular-nums text-slate-700">{rate}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <EmptyState title="No data available" description="Statistics appear after complaints are submitted." />
          </div>
        )}
      </div>
    </div>
  );
}
