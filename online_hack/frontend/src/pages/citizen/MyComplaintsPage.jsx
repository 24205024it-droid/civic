import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, ThumbsUp } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, formatDate } from '../../services/constants';
import { EmptyState, LoadingSpinner } from '../../components/UI';
import { PriorityPill, SeverityBadge, StatusBadge } from '../../components/Badges';

export default function MyComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (statusFilter) params.status = statusFilter;
        if (categoryFilter) params.category = categoryFilter;
        const { data } = await api.get('/complaints/my', { params });
        setComplaints(data.complaints || []);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to fetch your complaints.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [statusFilter, categoryFilter]);

  const filtered = complaints.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.complaintId?.toLowerCase().includes(q) ||
      c.category?.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q) ||
      c.address?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">My Complaints</h1>
          <p className="mt-1 text-sm text-slate-500">Track the live progress of every issue you have reported.</p>
        </div>
        <Link to="/citizen/report" className="btn-primary">
          <PlusCircle className="h-4 w-4" />
          Report New Issue
        </Link>
      </div>

      {/* Filters */}
      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, category, address..."
            className="input-field pl-9"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field">
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field">
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your complaints..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing filters or submit a new civic issue report."
          action={
            <Link to="/citizen/report" className="btn-primary">
              <PlusCircle className="h-4 w-4" />
              Report Issue
            </Link>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Complaint</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={getAssetUrl(c.image?.url)}
                          alt={c.category}
                          className="h-11 w-11 rounded-lg border border-slate-200 object-cover"
                        />
                        <div>
                          <div className="text-xs font-bold text-brand">{c.complaintId}</div>
                          <div className="font-semibold text-navy">{c.category}</div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <ThumbsUp className="h-3 w-3" /> {c.supportCount || 0} supports
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3.5 text-xs text-slate-600">
                      {c.address || `${c.location?.latitude?.toFixed(4)}, ${c.location?.longitude?.toFixed(4)}`}
                    </td>
                    <td className="px-4 py-3.5"><SeverityBadge severity={c.severity} /></td>
                    <td className="px-4 py-3.5"><PriorityPill priority={c.priority} /></td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{c.department}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/complaints/${c.complaintId}`}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
