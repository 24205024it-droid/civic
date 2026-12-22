import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Clock, Wrench, CheckCircle2, MapPin, ArrowRight, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import { COMPLAINT_STATUSES, formatDate } from '../../services/constants';
import { EmptyState, LoadingSpinner, StatCard } from '../../components/UI';
import { PriorityPill, SeverityBadge, StatusBadge } from '../../components/Badges';

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState('all'); // 'all' shows all genuine Citizen-submitted issues by default
  const [draftStatuses, setDraftStatuses] = useState({});
  const [savingId, setSavingId] = useState('');

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params =
        viewMode === 'mine'
          ? { assignedToMe: 'true', includeUnassigned: 'true' }
          : { limit: 100 };
      const { data } = await api.get('/complaints', { params });
      const list = data.complaints || [];
      setComplaints(list);
      const nextDrafts = {};
      list.forEach((c) => {
        nextDrafts[c._id] = c.status;
      });
      setDraftStatuses(nextDrafts);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load assigned complaints.'));
    } finally {
      setLoading(false);
    }
  }, [viewMode]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleSaveCardStatus = async (complaint) => {
    const newStatus = draftStatuses[complaint._id] || complaint.status;
    setSavingId(complaint._id);
    try {
      const { data } = await api.put(`/complaints/${complaint._id}/status`, {
        status: newStatus,
        note: `Officer updated status to ${newStatus === 'Resolved' ? 'Rectified / Resolved' : newStatus}.`,
      });
      if (!data?.success || !data?.complaint) {
        throw new Error('Server did not confirm status save.');
      }
      await loadComplaints();
      toast.success(
        data.message ||
          `Status saved and notification sent to ${data.citizenName || complaint.reportedBy?.fullName || 'Citizen'}.`
      );
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save status update.'));
    } finally {
      setSavingId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading assigned complaints..." />;

  const counts = {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === 'Pending').length,
    inProgress: complaints.filter((c) => c.status === 'In Progress').length,
    resolved: complaints.filter((c) => c.status === 'Resolved').length,
  };

  const visible = statusFilter ? complaints.filter((c) => c.status === statusFilter) : complaints;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy p-6 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Field Officer Portal • {user?.departmentName || 'Municipal Unit'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{user?.fullName}</h1>
          <p className="mt-1 text-sm text-slate-300">
            Inspect assigned complaints, update resolution progress, and upload after-repair proof.
          </p>
        </div>
        <Link
          to="/officer/map"
          className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
        >
          <MapPin className="h-4 w-4" />
          View Issue Map
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Total" value={counts.total} icon={ClipboardList} accent="navy" />
        <StatCard title="Pending Action" value={counts.pending} icon={Clock} accent="amber" />
        <StatCard title="In Progress" value={counts.inProgress} icon={Wrench} accent="blue" />
        <StatCard title="Resolved" value={counts.resolved} icon={CheckCircle2} accent="green" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['', 'Pending', 'In Progress', 'Resolved'].map((st) => (
            <button
              key={st || 'all'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-navy text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st || 'All'}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode('mine')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              viewMode === 'mine' ? 'bg-brand text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            My Department Queue
          </button>
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              viewMode === 'all' ? 'bg-brand text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            All Citizen Tickets
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assigned complaints"
          description="When an administrator assigns a civic issue to you, it will appear here with GPS location and photos."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((c) => (
            <div key={c._id} className="card flex flex-col overflow-hidden transition-shadow hover:shadow-elevated">
              <div className="flex gap-4 p-5">
                <img
                  src={getAssetUrl(c.image?.url)}
                  alt={c.category}
                  className="h-24 w-24 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-brand">{c.complaintId}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <h3 className="mt-1 truncate text-base font-bold text-navy">{c.category}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{c.description}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={c.severity} />
                    <PriorityPill priority={c.priority} />
                  </div>
                </div>
              </div>
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={draftStatuses[c._id] || c.status}
                    onChange={(e) =>
                      setDraftStatuses((prev) => ({ ...prev, [c._id]: e.target.value }))
                    }
                    className="input-field flex-1 py-1.5 text-xs"
                  >
                    {COMPLAINT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st === 'Resolved' ? 'Rectified / Resolved' : st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingId === c._id}
                    onClick={() => handleSaveCardStatus(c)}
                    className="btn-primary shrink-0 py-1.5 px-3 text-xs"
                  >
                    {savingId === c._id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save Status
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="truncate text-slate-500">
                    {c.address || 'Location Unverified'} • {formatDate(c.createdAt)}
                  </span>
                  <Link
                    to={`/complaints/${c.complaintId}`}
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
