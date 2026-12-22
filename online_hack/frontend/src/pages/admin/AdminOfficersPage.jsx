import React, { useEffect, useState } from 'react';
import { Loader2, Mail, Phone, Plus, Users, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../services/api';
import { EmptyState, LoadingSpinner } from '../../components/UI';

export default function AdminOfficersPage() {
  const [officers, setOfficers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    departmentName: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [oRes, dRes] = await Promise.all([api.get('/admin/officers'), api.get('/departments')]);
      setOfficers(oRes.data.officers || []);
      const depts = dRes.data.departments || [];
      setDepartments(depts);
      if (depts.length && !form.departmentName) {
        setForm((p) => ({ ...p, departmentName: depts[0].name }));
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load officers.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/admin/officers', form);
      toast.success('Officer account created.');
      setShowCreate(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        departmentName: departments[0]?.name || '',
      });
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to create officer.'));
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading field officers..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Field Officers</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage municipal officers and monitor assigned complaint workloads.
          </p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Officer
        </button>
      </div>

      {officers.length === 0 ? (
        <EmptyState icon={Users} title="No officers added yet" description="Create an officer account to begin assigning field complaints." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {officers.map((o) => (
            <div key={o._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-navy">{o.fullName}</h2>
                  <span className="mt-1 inline-block rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
                    {o.departmentName || 'General'}
                  </span>
                </div>
                {o.isDemo && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    Demo
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-400" /> {o.email}</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" /> {o.phone}</div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center text-xs">
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-extrabold text-navy">{o.workload?.assigned ?? 0}</div>
                  <div className="text-[10px] text-slate-500">Assigned</div>
                </div>
                <div className="rounded-lg bg-blue-50 p-2">
                  <div className="font-extrabold text-blue-700">{o.workload?.active ?? 0}</div>
                  <div className="text-[10px] text-blue-600">Active</div>
                </div>
                <div className="rounded-lg bg-emerald-50 p-2">
                  <div className="font-extrabold text-emerald-700">{o.workload?.resolved ?? 0}</div>
                  <div className="text-[10px] text-emerald-600">Resolved</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-elevated">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-navy">Add Field Officer</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="label-text">Full Name</label>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label-text">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label-text">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label-text">Department</label>
                <select
                  value={form.departmentName}
                  onChange={(e) => setForm((p) => ({ ...p, departmentName: e.target.value }))}
                  className="input-field"
                  required
                >
                  {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">Temporary Password</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  className="input-field"
                  minLength={6}
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Officer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
