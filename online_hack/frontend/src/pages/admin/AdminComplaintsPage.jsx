import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Loader2, Search, X, UserCheck, Building2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  SEVERITY_LEVELS,
  formatDate,
} from '../../services/constants';
import { EmptyState, LoadingSpinner } from '../../components/UI';
import { PriorityPill, SeverityBadge, StatusBadge } from '../../components/Badges';

export default function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    category: '',
    severity: '',
    department: '',
    status: '',
  });

  const [selected, setSelected] = useState(null);
  const [modalStatus, setModalStatus] = useState('');
  const [modalDept, setModalDept] = useState('');
  const [modalOfficer, setModalOfficer] = useState('');
  const [modalNote, setModalNote] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.category) params.category = filters.category;
      if (filters.severity) params.severity = filters.severity;
      if (filters.department) params.department = filters.department;
      if (filters.status) params.status = filters.status;
      if (filters.search.trim()) params.search = filters.search.trim();

      const [cRes, dRes, oRes] = await Promise.all([
        api.get('/complaints', { params }),
        api.get('/departments'),
        api.get('/admin/officers'),
      ]);

      setComplaints(cRes.data.complaints || []);
      setDepartments(dRes.data.departments || []);
      setOfficers(oRes.data.officers || []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load complaints.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(fetchAll, 150);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  const openManageModal = (c) => {
    setSelected(c);
    setModalStatus(c.status);
    setModalDept(c.department);
    setModalOfficer(c.assignedOfficer?._id || '');
    setModalNote('');
  };

  const handleSaveChanges = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      let latest = selected;

      if (modalDept && modalDept !== selected.department) {
        const { data } = await api.put(`/complaints/${selected._id}/department`, {
          department: modalDept,
        });
        latest = data.complaint;
      }

      if (modalOfficer && modalOfficer !== (selected.assignedOfficer?._id || '')) {
        const { data } = await api.put(`/complaints/${selected._id}/assign`, {
          officerId: modalOfficer,
          notes: modalNote.trim(),
        });
        latest = data.complaint;
      }

      if (modalStatus !== selected.status || (modalNote.trim() && modalOfficer === (selected.assignedOfficer?._id || ''))) {
        const { data } = await api.put(`/complaints/${selected._id}/status`, {
          status: modalStatus,
          note: modalNote.trim(),
        });
        latest = data.complaint;
      }

      toast.success(`Complaint ${latest.complaintId} updated.`);
      setSelected(null);
      fetchAll();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save changes.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">All Complaints</h1>
        <p className="mt-1 text-sm text-slate-500">
          Filter, inspect AI predictions, reassign departments, assign field officers, and update statuses.
        </p>
      </div>

      {/* Filters */}
      <div className="card grid gap-3 p-4 md:grid-cols-5">
        <div className="relative md:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            placeholder="Search ID, text..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={filters.category}
          onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
          className="input-field"
        >
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={filters.severity}
          onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value }))}
          className="input-field"
        >
          <option value="">All Severities</option>
          {SEVERITY_LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={filters.department}
          onChange={(e) => setFilters((p) => ({ ...p, department: e.target.value }))}
          className="input-field"
        >
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
          className="input-field"
        >
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading complaints table..." />
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No complaints found"
          description="Adjust your filters or wait for citizens to submit new reports."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Complaint ID</th>
                  <th className="px-3 py-3">Issue Category</th>
                  <th className="px-3 py-3">Citizen</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Severity</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Department</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-brand">{c.complaintId}</span>
                      {c.aiAnalysis?.analyzed && (
                        <span className="ml-1.5 inline-flex items-center rounded bg-cyan-50 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-700">
                          AI
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 font-medium text-navy">{c.category}</td>
                    <td className="px-3 py-3.5 text-xs text-slate-600">
                      {c.reportedBy?.fullName || 'Citizen'}
                    </td>
                    <td className="max-w-[150px] truncate px-3 py-3.5 text-xs text-slate-600">
                      {c.address || `${c.location?.latitude?.toFixed(3)}, ${c.location?.longitude?.toFixed(3)}`}
                    </td>
                    <td className="px-3 py-3.5"><SeverityBadge severity={c.severity} /></td>
                    <td className="px-3 py-3.5"><PriorityPill priority={c.priority} /></td>
                    <td className="px-3 py-3.5 text-xs text-slate-700">
                      <div>{c.department}</div>
                      {c.assignedOfficer?.fullName && (
                        <div className="text-[11px] text-slate-400">Officer: {c.assignedOfficer.fullName}</div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="px-3 py-3.5"><StatusBadge status={c.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/complaints/${c.complaintId}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-navy"
                          title="View full detail page"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openManageModal(c)}
                          className="btn-primary py-1.5 px-2.5 text-xs"
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manage Complaint Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-brand">{selected.complaintId}</span>
                  <SeverityBadge severity={selected.severity} />
                  <PriorityPill priority={selected.priority} />
                </div>
                <h2 className="mt-1 text-xl font-extrabold text-navy">{selected.category}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <img
                src={getAssetUrl(selected.image?.url)}
                alt={selected.category}
                className="h-48 w-full rounded-xl border border-slate-200 object-cover"
              />
              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500">Description</span>
                  <p className="mt-0.5 text-sm text-navy">{selected.description}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Reported By</span>
                  <p className="mt-0.5 text-navy">
                    {selected.reportedBy?.fullName} ({selected.reportedBy?.email})
                  </p>
                </div>
                {selected.aiAnalysis?.analyzed && (
                  <div className="rounded-lg border border-cyan-200 bg-cyan-50/50 p-3">
                    <div className="flex items-center gap-1.5 font-bold text-cyan-800">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Analysis ({selected.aiAnalysis.confidence}% confidence)
                    </div>
                    <p className="mt-1 text-slate-700">{selected.aiAnalysis.reason}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
              <div>
                <label className="label-text">Update Status</label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value)}
                  className="input-field"
                >
                  {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">
                  <Building2 className="mr-1 inline h-3 w-3" /> Department
                </label>
                <select
                  value={modalDept}
                  onChange={(e) => setModalDept(e.target.value)}
                  className="input-field"
                >
                  {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">
                  <UserCheck className="mr-1 inline h-3 w-3" /> Assign Officer
                </label>
                <select
                  value={modalOfficer}
                  onChange={(e) => setModalOfficer(e.target.value)}
                  className="input-field"
                >
                  <option value="">Unassigned</option>
                  {officers.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.fullName} ({o.departmentName || 'General'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="label-text">Resolution / Assignment Note</label>
              <textarea
                rows={3}
                value={modalNote}
                onChange={(e) => setModalNote(e.target.value)}
                placeholder="Add instructions for the officer or a status note visible to the citizen..."
                className="input-field"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => setSelected(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveChanges}
                className="btn-primary"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Updates
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
