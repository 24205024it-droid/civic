import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  MapPin,
  Sparkles,
  ThumbsUp,
  UserCheck,
  Upload,
  Loader2,
  ShieldCheck,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api, { getAssetUrl, getErrorMessage } from '../services/api';
import { COMPLAINT_STATUSES, formatDateTime, getRoleHomePath } from '../services/constants';
import { LoadingSpinner } from '../components/UI';
import { PriorityPill, SeverityBadge, StatusBadge } from '../components/Badges';
import IssueMapView from '../components/IssueMapView';

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const afterInputRef = useRef(null);

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [supporting, setSupporting] = useState(false);

  // Officer/Admin update state
  const [nextStatus, setNextStatus] = useState('');
  const [note, setNote] = useState('');
  const [afterFile, setAfterFile] = useState(null);
  const [afterPreview, setAfterPreview] = useState('');
  const [updating, setUpdating] = useState(false);

  // AI Repair Verification state
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/complaints/${id}`);
      setComplaint(data.complaint);
      setNextStatus(data.complaint.status);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load complaint details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const canModifyStatus =
    user?.role === 'admin' || user?.role === 'officer';

  const handleAcknowledge = async () => {
    setUpdating(true);
    try {
      const { data } = await api.put(`/complaints/${complaint._id}/acknowledge`, {
        note: note.trim() || undefined,
      });
      toast.success(
        data.message ||
          `Status saved and notification sent to ${data.citizenName || complaint.reportedBy?.fullName || 'Citizen'}.`
      );
      setComplaint(data.complaint);
      setNextStatus(data.complaint.status);
      setNote('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to acknowledge complaint.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleSupport = async () => {
    setSupporting(true);
    try {
      const { data } = await api.post(`/complaints/${complaint._id}/support`);
      toast.success(data.message);
      setComplaint((prev) => ({
        ...prev,
        supportCount: data.supportCount,
        hasSupported: true,
      }));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSupporting(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      let data;
      if (afterFile) {
        const formData = new FormData();
        formData.append('status', nextStatus);
        if (note.trim()) formData.append('note', note.trim());
        formData.append('afterImage', afterFile);
        const res = await api.put(`/complaints/${complaint._id}/status`, formData);
        data = res.data;
      } else {
        // Send clean JSON when no file is attached so status & note always persist reliably
        const res = await api.put(`/complaints/${complaint._id}/status`, {
          status: nextStatus,
          note: note.trim() || undefined,
        });
        data = res.data;
      }

      if (!data?.success || !data?.complaint) {
        throw new Error(data?.message || 'Status update was not confirmed by the server.');
      }

      setComplaint(data.complaint);
      setNextStatus(data.complaint.status);
      setNote('');
      setAfterFile(null);
      setAfterPreview('');
      toast.success(
        data.message ||
          `Status saved and notification sent to ${data.citizenName || complaint.reportedBy?.fullName || 'Citizen'}.`
      );
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update complaint status.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleRunRepairVerification = async () => {
    if (!afterFile && !complaint?.afterImage?.url) {
      toast.error('Please upload an after-repair photo first.');
      return;
    }
    setVerifying(true);
    try {
      const formData = new FormData();
      formData.append('complaintId', complaint._id);
      if (afterFile) formData.append('afterImage', afterFile);

      const { data } = await api.post('/ai/verify-repair', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setVerificationResult(data.result);
      if (data.complaintAfterImage) {
        setComplaint((prev) => ({ ...prev, afterImage: data.complaintAfterImage }));
      }
      setAfterFile(null);
      setAfterPreview('');
      toast.success('AI repair verification submitted for admin review.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'AI repair verification failed.'));
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading complaint details..." />;
  if (!complaint) {
    return (
      <div className="card p-10 text-center">
        <h2 className="text-lg font-bold text-navy">Complaint not found</h2>
        <Link to={getRoleHomePath(user?.role)} className="btn-primary mt-4">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to={getRoleHomePath(user?.role)}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-navy">
              {complaint.complaintId}
            </h1>
            <StatusBadge status={complaint.status} />
            <SeverityBadge severity={complaint.severity} />
            <PriorityPill priority={complaint.priority} />
          </div>
          <p className="mt-1 text-base font-semibold text-slate-700">{complaint.category}</p>
        </div>

        <button
          type="button"
          onClick={handleSupport}
          disabled={supporting || complaint.hasSupported}
          className={complaint.hasSupported ? 'btn-secondary' : 'btn-primary'}
        >
          <ThumbsUp className="h-4 w-4" />
          {complaint.hasSupported ? 'Supported' : 'Support Issue'} ({complaint.supportCount || 0})
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Photos, AI Analysis, Timeline */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card p-5">
            <h2 className="mb-3 text-sm font-bold text-navy">Photographic Evidence</h2>
            <div className={`grid gap-4 ${complaint.afterImage?.url ? 'sm:grid-cols-2' : ''}`}>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase text-slate-500">
                  Reported Issue (Before)
                </p>
                <img
                  src={getAssetUrl(complaint.image?.url)}
                  alt={complaint.category}
                  className="max-h-96 w-full rounded-xl border border-slate-200 bg-slate-900/5 object-contain"
                />
              </div>
              {complaint.afterImage?.url && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase text-emerald-700">
                    Repair Photo (After)
                  </p>
                  <img
                    src={getAssetUrl(complaint.afterImage.url)}
                    alt="After repair"
                    className="max-h-80 w-full rounded-xl border border-emerald-200 object-cover"
                  />
                </div>
              )}
            </div>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Description</p>
              <p className="mt-1 text-sm leading-relaxed text-navy">{complaint.description}</p>
            </div>
          </div>

          {complaint.aiAnalysis?.analyzed && (
            <div className="card border-cyan-200 bg-cyan-50/30 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-800">
                  <Sparkles className="h-4 w-4" />
                  {complaint.aiAnalysis.model?.startsWith('civiceye-')
                    ? 'Local CivicEye CV Prediction'
                    : 'Gemini Vision AI Prediction'}
                </span>
                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                  {complaint.aiAnalysis.model}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                  <span className="text-slate-500">Predicted</span>
                  <p className="mt-0.5 font-bold text-navy">{complaint.aiAnalysis.predictedCategory}</p>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                  <span className="text-slate-500">Severity</span>
                  <p className="mt-0.5 font-bold text-navy">{complaint.aiAnalysis.predictedSeverity}</p>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                  <span className="text-slate-500">Confidence</span>
                  <p className="mt-0.5 font-bold text-brand">{complaint.aiAnalysis.confidence}%</p>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                  <span className="text-slate-500">Priority</span>
                  <p className="mt-0.5 font-bold text-navy">{complaint.aiAnalysis.priority}/100</p>
                </div>
              </div>
              {complaint.aiAnalysis.reason && (
                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  <strong>Reasoning:</strong> {complaint.aiAnalysis.reason}
                </p>
              )}
              <p className="mt-2 text-[11px] text-slate-500">
                Note: AI analysis is an automated prediction and is kept distinct from verified municipal inspection facts.
              </p>
            </div>
          )}

          {verificationResult && (
            <div className="card border-emerald-200 bg-emerald-50/40 p-5 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                AI Repair Verification: {verificationResult.verification_status} ({verificationResult.confidence}%)
              </div>
              <p className="mt-2 text-slate-700"><strong>Original issue:</strong> {verificationResult.original_issue}</p>
              <p className="mt-1 text-slate-700"><strong>Visible improvement:</strong> {verificationResult.visible_improvement}</p>
              <p className="mt-1 font-semibold text-brand">{verificationResult.recommendation}</p>
            </div>
          )}

          {/* Resolution Notes Timeline */}
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-navy">
              <MessageSquare className="h-4 w-4 text-brand" />
              Resolution Notes & Activity
            </h2>
            {complaint.resolutionNotes?.length ? (
              <div className="space-y-3">
                {complaint.resolutionNotes.map((n, i) => (
                  <div key={n._id || i} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-navy">
                        {n.authorName} <span className="font-normal capitalize text-slate-500">({n.authorRole})</span>
                      </span>
                      <span className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-slate-700">{n.note}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No updates or resolution notes recorded yet.</p>
            )}
          </div>
        </div>

        {/* Right: Metadata, Map, Officer/Admin Actions */}
        <div className="space-y-6 lg:col-span-5">
          <div className="card space-y-3.5 p-5 text-sm">
            <h2 className="text-sm font-bold text-navy">Complaint Details</h2>
            <div className="flex items-start gap-2.5 text-xs">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-slate-500">Assigned Department</span>
                <p className="font-semibold text-navy">{complaint.department}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-xs">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-slate-500">Assigned Field Officer</span>
                <p className="font-semibold text-navy">
                  {complaint.assignedOfficer?.fullName || 'Not yet assigned'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-xs">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-slate-500">Reported On</span>
                <p className="font-semibold text-navy">{formatDateTime(complaint.reportedAt || complaint.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-xs">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-slate-500">Location</span>
                <p className="font-semibold text-navy">{complaint.address || 'Pinned via GPS'}</p>
                <p className="text-[11px] tabular-nums text-slate-400">
                  {complaint.location?.latitude?.toFixed(6)}, {complaint.location?.longitude?.toFixed(6)}
                </p>
              </div>
            </div>
            {complaint.resolvedAt && (
              <div className="flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <span className="text-slate-500">Resolved On</span>
                  <p className="font-semibold text-emerald-700">{formatDateTime(complaint.resolvedAt)}</p>
                </div>
              </div>
            )}
          </div>

          <IssueMapView complaints={[complaint]} height="240px" />

          {canModifyStatus && (
            <form onSubmit={handleStatusUpdate} className="card space-y-4 p-5">
              <h2 className="text-sm font-bold text-navy">Update Resolution Status</h2>

              <div>
                <label className="label-text">Workflow Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="input-field"
                >
                  {COMPLAINT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st === 'Resolved' ? 'Rectified / Resolved' : st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">After-Repair Photograph (Optional)</label>
                <button
                  type="button"
                  onClick={() => afterInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-600 hover:border-brand hover:text-brand"
                >
                  <Upload className="h-4 w-4" />
                  {afterFile ? afterFile.name : 'Upload after-repair photo (JPG/PNG)'}
                </button>
                <input
                  ref={afterInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setAfterFile(f);
                      setAfterPreview(URL.createObjectURL(f));
                    }
                  }}
                />
                {afterPreview && (
                  <img
                    src={afterPreview}
                    alt="After repair preview"
                    className="mt-2 h-32 w-full rounded-lg border border-slate-200 object-cover"
                  />
                )}
              </div>

              <div>
                <label className="label-text">Resolution Note</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe field inspection findings or repair work completed..."
                  className="input-field"
                />
              </div>

              <div className="flex flex-col gap-2">
                {complaint.status === 'Pending' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={handleAcknowledge}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                  >
                    {updating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Step A: Acknowledge & Verify (In Progress)
                  </button>
                )}

                <button type="submit" disabled={updating} className="btn-primary w-full">
                  {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                  {nextStatus === 'Resolved'
                    ? 'Step B: Confirm Rectified / Resolved'
                    : 'Save Status Update'}
                </button>

                <button
                  type="button"
                  disabled={verifying || (!afterFile && !complaint.afterImage?.url)}
                  onClick={handleRunRepairVerification}
                  className="btn-secondary w-full border-cyan-300 text-cyan-800 hover:bg-cyan-50"
                >
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  Run AI Repair Verification
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
