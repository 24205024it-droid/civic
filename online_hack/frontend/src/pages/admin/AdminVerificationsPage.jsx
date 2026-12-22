import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, XCircle, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import { formatDateTime } from '../../services/constants';
import { EmptyState, LoadingSpinner } from '../../components/UI';

export default function AdminVerificationsPage() {
  const [verifications, setVerifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState('');
  const [notesById, setNotesById] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/verifications');
      setVerifications(data.verifications || []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load verifications.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDecision = async (id, decision) => {
    setProcessingId(id);
    try {
      await api.put(`/admin/verifications/${id}`, {
        decision,
        reviewNotes: notesById[id] || '',
        markResolved: decision === 'Approved',
      });
      toast.success(`Repair verification ${decision.toLowerCase()}.`);
      load();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to submit review decision.'));
    } finally {
      setProcessingId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading repair verifications..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">AI Repair Verifications</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review before-and-after repair evidence analyzed by Gemini Vision. Final resolution always requires human administrator approval.
        </p>
      </div>

      {verifications.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No repair verifications yet"
          description="When officers upload after-repair photos and run AI verification, they appear here for final approval."
        />
      ) : (
        <div className="space-y-5">
          {verifications.map((v) => (
            <div key={v._id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-brand">{v.complaintCode}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-0.5 text-xs font-semibold text-cyan-800">
                      <Sparkles className="h-3 w-3" /> {v.verificationStatus} ({v.confidence}%)
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        v.adminDecision === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : v.adminDecision === 'Rejected'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      Admin: {v.adminDecision}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Submitted {formatDateTime(v.createdAt)} by {v.requestedBy?.fullName || 'Officer'}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">Before (Reported Issue)</p>
                  <img
                    src={getAssetUrl(v.beforeImageUrl)}
                    alt="Before repair"
                    className="h-52 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">After (Repair Evidence)</p>
                  <img
                    src={getAssetUrl(v.afterImageUrl)}
                    alt="After repair"
                    className="h-52 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="font-semibold text-slate-500">Original Issue</span>
                  <p className="mt-1 text-navy">{v.originalIssue}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Visible Improvement</span>
                  <p className="mt-1 text-navy">{v.visibleImprovement}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">AI Recommendation</span>
                  <p className="mt-1 font-semibold text-brand">{v.recommendation}</p>
                </div>
              </div>

              {v.adminDecision === 'Pending' && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    value={notesById[v._id] || ''}
                    onChange={(e) => setNotesById((p) => ({ ...p, [v._id]: e.target.value }))}
                    placeholder="Optional review notes for citizen & officer..."
                    className="input-field flex-1"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={processingId === v._id}
                      onClick={() => handleDecision(v._id, 'Rejected')}
                      className="btn-danger py-2 text-xs"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={processingId === v._id}
                      onClick={() => handleDecision(v._id, 'Approved')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {processingId === v._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Approve & Resolve
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
