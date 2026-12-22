import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../services/api';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, SEVERITY_LEVELS } from '../services/constants';
import IssueMapView from '../components/IssueMapView';
import { LoadingSpinner } from '../components/UI';

export default function IssueMapPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const params = { limit: 200 };
      if (category) params.category = category;
      if (severity) params.severity = severity;
      if (status) params.status = status;
      const { data } = await api.get('/complaints', { params });
      setComplaints(data.complaints || []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load map complaints.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, severity, status]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Interactive Issue Map</h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {complaints.length} reported civic issue(s) plotted from real GPS coordinates on OpenStreetMap.
          </p>
        </div>
        <button type="button" onClick={loadComplaints} className="btn-secondary py-2 text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Pins
        </button>
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="input-field">
          <option value="">All Severities</option>
          {SEVERITY_LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading issue markers..." />
      ) : (
        <IssueMapView complaints={complaints} height="560px" />
      )}
    </div>
  );
}
