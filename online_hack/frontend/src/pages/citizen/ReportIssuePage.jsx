import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Sparkles,
  MapPin,
  Navigation,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ThumbsUp,
  Info,
  X,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAssetUrl, getErrorMessage } from '../../services/api';
import {
  CATEGORY_TO_DEPARTMENT,
  COMPLAINT_CATEGORIES,
  SEVERITY_LEVELS,
  formatDate,
} from '../../services/constants';
import LocationPickerMap from '../../components/LocationPickerMap';
import { PriorityPill, SeverityBadge, StatusBadge } from '../../components/Badges';
import { extractPhotoGeotag } from '../../utils/exifGps';

const toLocalDateTimeInput = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};

export default function ReportIssuePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadedImageMeta, setUploadedImageMeta] = useState(null);

  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('Medium');
  const [priority, setPriority] = useState(50);
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [reportedAt, setReportedAt] = useState(toLocalDateTimeInput());

  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiNotice, setAiNotice] = useState(null);
  const [categoryConfirmed, setCategoryConfirmed] = useState(false);

  const [locating, setLocating] = useState(false);
  const [geotagStatus, setGeotagStatus] = useState(null); // { found, lat, lng, altitude, source }
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [supportingId, setSupportingId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const recommendedDepartment = category ? CATEGORY_TO_DEPARTMENT[category] || 'Public Works Department' : '—';

  const reverseGeocodeAddress = async (lat, lng, { forceOverride = false } = {}) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.display_name) {
        const full = data.display_name;
        setAddress((prev) => (forceOverride || !prev.trim() || prev.trim().length < 22 ? full : prev));
        setGeotagStatus((prev) => (prev && prev.found ? { ...prev, address: full } : prev));
        return full;
      }
      return null;
    } catch {
      return null;
    }
  };

  const rejectNonGeotaggedPhoto = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setUploadedImageMeta(null);
    setAiResult(null);
    setAiNotice(null);
    setCategoryConfirmed(false);
    setLatitude('');
    setLongitude('');
    setAddress('');
    if (fileInputRef.current) fileInputRef.current.value = '';

    const msg =
      'Only geotagged photos with GPS location data are accepted. Please enable Location/GPS in your camera settings and upload a geotagged photo.';
    setGeotagStatus({ found: false, rejected: true, error: msg });
    toast.error(msg, { duration: 5500 });
  };

  const handleFileChange = async (file) => {
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      toast.error('Please upload a JPG, JPEG, or PNG image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setUploadedImageMeta(null);
    setAiResult(null);
    setAiNotice(null);
    setCategoryConfirmed(false);
    setLatitude('');
    setLongitude('');
    setAddress('');
    setGeotagStatus({ checking: true, message: 'Verifying embedded GPS geotag metadata...' });

    // Priority 1: Embedded EXIF / XMP GPS metadata
    const exif = await extractPhotoGeotag(file);
    if (exif.hasGps) {
      setLatitude(String(exif.latitude));
      setLongitude(String(exif.longitude));
      if (exif.dateTime) setReportedAt(exif.dateTime);
      setGeotagStatus({
        found: true,
        source: exif.source || 'exif',
        latitude: exif.latitude,
        longitude: exif.longitude,
        altitude: exif.altitude,
        dateTime: exif.dateTime,
        address: 'Resolving exact Street Address / Landmark...',
      });
      toast.success(
        `Geotag verified (${(exif.source || 'exif').toUpperCase()})! Resolving street address...`
      );
      await reverseGeocodeAddress(exif.latitude, exif.longitude, { forceOverride: true });
      return;
    }

    // Priority 2: GPS Map Camera visual overlay OCR (handles WhatsApp-forwarded geotag photos)
    setGeotagStatus({
      checking: true,
      message: 'Checking photo for GPS Map Camera overlay coordinates...',
    });
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/ai/extract-location', fd);
      const ocr = data?.geotag;
      if (ocr?.hasGps) {
        setLatitude(String(ocr.latitude));
        setLongitude(String(ocr.longitude));
        if (ocr.dateTime) setReportedAt(ocr.dateTime);
        const initialAddr = ocr.address && ocr.address.length >= 22 ? ocr.address : '';
        if (initialAddr) setAddress(initialAddr);
        setGeotagStatus({
          found: true,
          source: 'ocr-overlay',
          latitude: ocr.latitude,
          longitude: ocr.longitude,
          address: initialAddr || 'Resolving exact Street Address / Landmark...',
          dateTime: ocr.dateTime || null,
        });
        toast.success(
          `Geotag verified! Map pinned to ${ocr.latitude.toFixed(5)}, ${ocr.longitude.toFixed(5)}.`
        );
        // Always call Nominatim reverse geocoding so full Street/Landmark, City, District, State & PIN display cleanly
        await reverseGeocodeAddress(ocr.latitude, ocr.longitude, { forceOverride: true });
        return;
      }
    } catch {
      // Fall through to strict rejection
    }

    // Strictly reject non-geotagged photos: clear preview and block submission
    rejectNonGeotaggedPhoto();
  };

  const handleAnalyzeWithAI = async () => {
    if (!selectedFile) {
      toast.error('Upload a photograph first to run AI analysis.');
      return;
    }
    setAnalyzing(true);
    setAiNotice(null);
    setAiResult(null);

    try {
      const formData = new FormData();
      formData.append('image', selectedFile);
      const { data } = await api.post('/ai/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (data.uploadedImage) {
        setUploadedImageMeta(data.uploadedImage);
      }

      if (data.analysis) {
        setAiResult(data.analysis);
        setCategory(data.analysis.category);
        setDescription(data.analysis.description);
        setSeverity(data.analysis.severity);
        setPriority(data.analysis.priority);
        setCategoryConfirmed(true);
        if (data.analysis.isValidCivicImage === false) {
          toast('Image may not depict a civic issue — please review AI findings.', { icon: '⚠️' });
        } else if (data.analysis.engine === 'local-cv' || data.analysis.engine === 'local-clip') {
          toast.success('AI image analysis complete (Local CivicEye CV)! Review and confirm below.');
        } else {
          toast.success('Gemini AI analysis complete! Review and confirm details below.');
        }
      }
    } catch (error) {
      const code = error?.response?.data?.code;
      const savedImg = error?.response?.data?.uploadedImage;
      if (savedImg) setUploadedImageMeta(savedImg);

      if (code === 'AI_NOT_CONFIGURED' || code === 'AI_MODEL_MISSING') {
        setAiNotice({
          type: 'warning',
          title: 'Gemini Vision AI Not Configured',
          message:
            error.response.data.message ||
            'Set GEMINI_API_KEY and GEMINI_MODEL in backend/.env to enable AI image analysis. You can still submit your complaint manually.',
        });
      } else if (code === 'AI_BILLING_REQUIRED') {
        setAiNotice({
          type: 'warning',
          title: 'Gemini API Billing / Quota Required',
          message:
            'Your Gemini API key was recognized, but Google returned HTTP 403 because the free tier is not available for that project. Enable billing in Google AI Studio or use a key with Gemini API quota. You can still fill out the form and submit manually below.',
          link: {
            href: 'https://aistudio.google.com/billing',
            label: 'Open Google AI Studio Billing →',
          },
        });
      } else {
        setAiNotice({
          type: 'error',
          title: 'AI Analysis Unavailable',
          message: getErrorMessage(error, 'Could not analyze image. You may continue submitting manually.'),
        });
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGetLocation = ({ fromPhotoFallback = false } = {}) => {
    if (!navigator.geolocation) {
      if (!fromPhotoFallback) {
        toast.error('Geolocation is not supported by your browser. Click on the map instead.');
      }
      setGeotagStatus({
        found: false,
        error: 'Geolocation is not supported by your browser. Click on the map to pin manually.',
      });
      return;
    }
    setLocating(true);
    if (fromPhotoFallback) {
      setGeotagStatus({ checking: true, message: 'No EXIF GPS in photo — requesting current device GPS...' });
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(String(lat));
        setLongitude(String(lng));
        setGeotagStatus({
          found: true,
          source: fromPhotoFallback ? 'device-fallback' : 'device',
          latitude: lat,
          longitude: lng,
          altitude: pos.coords.altitude ? Math.round(pos.coords.altitude * 10) / 10 : null,
          accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
        });
        toast.success(
          fromPhotoFallback
            ? `No GPS inside photo — pinned your current device location (±${Math.round(pos.coords.accuracy || 0)}m)!`
            : 'GPS location captured!'
        );
        reverseGeocodeAddress(lat, lng);
        setLocating(false);
      },
      (err) => {
        const msg =
          err.code === 1
            ? 'Browser location permission is blocked. Click the location icon in the address bar to allow, or click directly on the map.'
            : 'Unable to retrieve device GPS right now. Click directly on the map to pin the location.';
        if (!fromPhotoFallback) toast.error(msg);
        setGeotagStatus({ found: false, error: msg });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submitFinalComplaint = async (possibleDuplicateOf = null) => {
    setSubmitting(true);
    try {
      const formData = new FormData();
      if (uploadedImageMeta) {
        formData.append('uploadedImage', JSON.stringify(uploadedImageMeta));
      } else if (selectedFile) {
        formData.append('image', selectedFile);
      }

      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('severity', severity);
      formData.append('priority', String(priority));
      formData.append('latitude', String(latitude));
      formData.append('longitude', String(longitude));
      formData.append('address', address.trim());
      formData.append('reportedAt', reportedAt ? new Date(reportedAt).toISOString() : new Date().toISOString());
      formData.append('userConfirmedCategory', String(categoryConfirmed));

      if (aiResult) {
        formData.append('aiAnalysis', JSON.stringify(aiResult));
        if (aiResult.confidence !== undefined) {
          formData.append('confidence', String(aiResult.confidence));
        }
      }
      if (possibleDuplicateOf) {
        formData.append('possibleDuplicateOf', possibleDuplicateOf);
      }

      const { data } = await api.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setShowDuplicateModal(false);
      toast.success(data.message || 'Complaint submitted!');
      navigate(`/complaints/${data.complaint.complaintId}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to submit complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile && !uploadedImageMeta) {
      toast.error('Only geotagged photos with GPS location data are accepted. Please upload a geotagged photo.');
      return;
    }
    if (!geotagStatus?.found) {
      toast.error(
        'Only geotagged photos with GPS location data are accepted. Please enable Location/GPS in your camera settings and upload a geotagged photo.'
      );
      return;
    }
    if (!category) {
      toast.error('Please select an issue category.');
      return;
    }
    if (description.trim().length < 5) {
      toast.error('Please enter a description of at least 5 characters.');
      return;
    }
    if (latitude === '' || longitude === '' || Number.isNaN(Number(latitude)) || Number.isNaN(Number(longitude))) {
      toast.error('Please capture GPS coordinates or click on the map to pin the location.');
      return;
    }

    // Run real duplicate check before creating a new complaint
    setCheckingDuplicate(true);
    try {
      const { data } = await api.post('/complaints/check-duplicate', {
        category,
        latitude: Number(latitude),
        longitude: Number(longitude),
        imageSha256: uploadedImageMeta?.sha256 || null,
      });

      if (data?.hasDuplicates && data.duplicates.length > 0) {
        setDuplicates(data.duplicates);
        setShowDuplicateModal(true);
        setCheckingDuplicate(false);
        return;
      }
    } catch {
      // Do not block submission if duplicate lookup encounters a transient error
    } finally {
      setCheckingDuplicate(false);
    }

    await submitFinalComplaint();
  };

  const handleSupportExisting = async (dup) => {
    setSupportingId(dup._id);
    try {
      const { data } = await api.post(`/complaints/${dup._id}/support`);
      toast.success(data.message || `Supported ${dup.complaintId}.`);
      setShowDuplicateModal(false);
      navigate(`/complaints/${dup.complaintId}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to support complaint.'));
    } finally {
      setSupportingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">Report a Civic Issue</h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload a clear photo, optionally analyze it with Gemini Vision AI, pin the exact GPS
          location, and submit directly to the right department.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Photo + AI Analysis */}
        <div className="space-y-6 lg:col-span-5">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy">1. Issue Photograph *</h2>
              <span className="text-[11px] font-medium text-slate-400">JPG, JPEG, PNG • Max 5 MB</span>
            </div>

            {previewUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Issue preview"
                  className="max-h-80 w-full bg-slate-900/5 object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl('');
                    setUploadedImageMeta(null);
                    setAiResult(null);
                    setAiNotice(null);
                    setGeotagStatus(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="absolute right-2.5 top-2.5 rounded-full bg-navy/80 p-1.5 text-white hover:bg-navy"
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-56 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 text-center transition-colors hover:border-brand hover:bg-brand-light/40"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand shadow-sm">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-navy">Click to upload photo</p>
                <p className="mt-1 text-xs text-slate-500">
                  Clear, well-lit image helps AI identify severity accurately.
                </p>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />

            {/* Dedicated Read-Only Extracted Geotag & Street Address Box directly below uploaded photo */}
            {geotagStatus?.checking && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" />
                <span>{geotagStatus.message || 'Extracting GPS geotag from photo...'}</span>
              </div>
            )}

            {geotagStatus?.rejected && (
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-bold">Non-Geotagged Photo Rejected</p>
                  <p className="mt-0.5 leading-relaxed">{geotagStatus.error}</p>
                </div>
              </div>
            )}

            {geotagStatus?.found && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    Extracted Photo Location (Read-Only)
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 ring-1 ring-emerald-200">
                    {geotagStatus.source === 'ocr-overlay'
                      ? 'GPS Map Camera'
                      : geotagStatus.source === 'xmp'
                        ? 'XMP Geotag'
                        : 'EXIF Geotag'}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  <p className="font-semibold text-navy">
                    Street Address / Landmark:{' '}
                    <span className="font-normal text-slate-800">
                      {address || geotagStatus.address || 'Resolving address...'}
                    </span>
                  </p>
                  <p className="tabular-nums text-emerald-900">
                    <span className="font-semibold">GPS:</span>{' '}
                    {geotagStatus.latitude.toFixed(6)}, {geotagStatus.longitude.toFixed(6)}
                    {geotagStatus.altitude !== null && geotagStatus.altitude !== undefined
                      ? ` • Alt: ${geotagStatus.altitude}m`
                      : ''}
                  </p>
                  <a
                    href={`https://www.google.com/maps?q=${geotagStatus.latitude},${geotagStatus.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block pt-0.5 font-semibold text-emerald-700 underline hover:text-emerald-900"
                  >
                    Open exact location in Google Maps →
                  </a>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleAnalyzeWithAI}
              disabled={!selectedFile || analyzing}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  Analyzing image with AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                  Analyze with AI
                </>
              )}
            </button>
          </div>

          {/* Honest AI Notice (when API key missing or call failed) */}
          {aiNotice && (
            <div
              className={`rounded-xl border p-4 text-sm ${
                aiNotice.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">{aiNotice.title}</p>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">{aiNotice.message}</p>
                  {aiNotice.link && (
                    <a
                      href={aiNotice.link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-semibold underline hover:opacity-80"
                    >
                      {aiNotice.link.label}
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Structured AI Analysis Result */}
          {aiResult && (
            <div className="card border-cyan-200 bg-gradient-to-b from-cyan-50/40 to-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Prediction Summary
                </span>
                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                  {aiResult.model}
                </span>
              </div>

              {aiResult.isValidCivicImage === false && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  AI noted this photo may not clearly show a public infrastructure problem. Please verify before submitting.
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="text-slate-500">Detected Category</span>
                  <p className="mt-1 font-bold text-navy">{aiResult.category}</p>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="text-slate-500">Severity</span>
                  <div className="mt-1"><SeverityBadge severity={aiResult.severity} /></div>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="text-slate-500">Priority Score</span>
                  <div className="mt-1"><PriorityPill priority={aiResult.priority} /></div>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                  <span className="text-slate-500">AI Confidence</span>
                  <p className="mt-1 font-bold text-brand">{aiResult.confidence}%</p>
                </div>
              </div>

              <div className="mt-3 rounded-lg bg-white p-3 text-xs ring-1 ring-slate-200/80">
                <span className="font-semibold text-slate-600">Reasoning:</span>
                <p className="mt-1 leading-relaxed text-slate-700">{aiResult.reason}</p>
              </div>

              {Array.isArray(aiResult.topCandidates) && aiResult.topCandidates.length > 0 && (
                <div className="mt-3 rounded-lg bg-white p-3 text-xs ring-1 ring-slate-200/80">
                  <span className="font-semibold text-slate-600">Top Visual Matches:</span>
                  <div className="mt-2 space-y-1.5">
                    {aiResult.topCandidates.map((cand) => (
                      <div key={cand.category} className="flex items-center gap-2">
                        <span className="w-36 truncate text-slate-700">{cand.category}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${Math.max(2, cand.score)}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-semibold tabular-nums text-navy">
                          {cand.score}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {aiResult.fallbackNote && (
                <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] leading-relaxed text-blue-800">
                  {aiResult.fallbackNote}
                </p>
              )}

              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-600" />
                {aiResult.disclaimer || 'AI output is an automated prediction, not a verified fact. You can edit the category and description on the right.'}
              </p>
            </div>
          )}
        </div>

        {/* Right column: Details + Map + Submit */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card space-y-5 p-6">
            <h2 className="text-sm font-bold text-navy">2. Issue Details</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="category" className="label-text">Issue Category *</label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setCategoryConfirmed(true);
                  }}
                  className="input-field"
                  required
                >
                  <option value="">Select category...</option>
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">Recommended Department</label>
                <div className="flex h-[42px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-navy">
                  <Building2 className="h-4 w-4 shrink-0 text-brand" />
                  <span className="truncate">{recommendedDepartment}</span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="description" className="label-text">Issue Description *</label>
              <textarea
                id="description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the civic issue clearly (location cues, size, traffic or safety impact)..."
                className="input-field resize-y"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="severity" className="label-text">Severity Estimate</label>
                <select
                  id="severity"
                  value={severity}
                  onChange={(e) => {
                    const sev = e.target.value;
                    setSeverity(sev);
                    if (!aiResult) {
                      const base = { Low: 25, Medium: 50, High: 75, Critical: 92 };
                      setPriority(base[sev] || 50);
                    }
                  }}
                  className="input-field"
                >
                  {SEVERITY_LEVELS.map((sev) => (
                    <option key={sev} value={sev}>{sev}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="priority" className="label-text">Priority Score (0–100)</label>
                <input
                  id="priority"
                  type="number"
                  min={0}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="input-field tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="reportedAt" className="label-text">Date & Time</label>
                <input
                  id="reportedAt"
                  type="datetime-local"
                  value={reportedAt}
                  onChange={(e) => setReportedAt(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-navy">3. GPS Location *</h2>
                <p className="text-xs text-slate-500">
                  Capture your GPS or click/drag the pin on the map to adjust manually.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleGetLocation({ fromPhotoFallback: false })}
                disabled={locating}
                className="btn-secondary py-2 text-xs"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5 text-brand" />
                )}
                Use Current GPS
              </button>
            </div>

            {geotagStatus?.checking && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                {geotagStatus.message || 'Checking photo for embedded GPS geotag (EXIF/XMP)...'}
              </div>
            )}

            {geotagStatus?.found && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <span className="font-bold">
                    {geotagStatus.source === 'device-fallback'
                      ? 'Current Device GPS Captured (No EXIF GPS in photo)'
                      : geotagStatus.source === 'device'
                        ? 'Current Device GPS Captured — Map Pin Updated!'
                        : geotagStatus.source === 'ocr-overlay'
                          ? 'GPS Extracted from Photo Overlay (OCR) — Map Pin Updated!'
                          : `Geotag Extracted from Photo (${(geotagStatus.source || 'exif').toUpperCase()}) — Map Pin Updated!`}
                  </span>
                  <div className="mt-0.5 tabular-nums text-emerald-800">
                    Coordinates: {geotagStatus.latitude.toFixed(6)}, {geotagStatus.longitude.toFixed(6)}
                    {geotagStatus.altitude !== null && geotagStatus.altitude !== undefined ? ` • Alt: ${geotagStatus.altitude}m` : ''}
                    {geotagStatus.accuracy ? ` • ±${geotagStatus.accuracy}m` : ''}
                    {geotagStatus.dateTime ? ' • Date/time synced' : ''}
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${geotagStatus.latitude},${geotagStatus.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block font-semibold text-emerald-700 underline hover:text-emerald-900"
                  >
                    Open in Google Maps →
                  </a>
                </div>
              </div>
            )}

            {geotagStatus && !geotagStatus.checking && !geotagStatus.found && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  {geotagStatus.error ||
                    'No GPS geotag found in this photo. Click "Use Current GPS" or click directly on the map to pin manually.'}
                </span>
              </div>
            )}

            <LocationPickerMap
              latitude={latitude === '' ? null : Number(latitude)}
              longitude={longitude === '' ? null : Number(longitude)}
              onChange={(lat, lng) => {
                setLatitude(String(lat));
                setLongitude(String(lng));
              }}
              height="270px"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="latitude" className="label-text">Latitude *</label>
                <input
                  id="latitude"
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 12.971600"
                  className="input-field tabular-nums"
                  required
                />
              </div>
              <div>
                <label htmlFor="longitude" className="label-text">Longitude *</label>
                <input
                  id="longitude"
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 77.594600"
                  className="input-field tabular-nums"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="address" className="label-text">Street Address / Landmark</label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Near MG Road Metro Station, Opp. City Park"
                  className="input-field pl-9"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/citizen')}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || checkingDuplicate || !geotagStatus?.found}
              className="btn-primary px-6 py-2.5"
            >
              {(submitting || checkingDuplicate) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {checkingDuplicate
                ? 'Checking for duplicates...'
                : submitting
                  ? 'Submitting complaint...'
                  : 'Submit Complaint'}
            </button>
          </div>
        </div>
      </form>

      {/* Possible Duplicate Complaint Modal */}
      {showDuplicateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-navy">
                    Possible Duplicate Complaint Found
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Existing report(s) with a matching or similar category were found near this GPS
                    location. You can support an existing complaint or continue submitting if yours
                    is genuinely separate.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {duplicates.map((dup) => (
                <div
                  key={dup._id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    {dup.imageUrl && (
                      <img
                        src={getAssetUrl(dup.imageUrl)}
                        alt={dup.category}
                        className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-brand">{dup.complaintId}</span>
                        <StatusBadge status={dup.status} />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          ~{Math.round(dup.distanceMeters)}m away
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-navy">{dup.category}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{dup.matchReason}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Reported {formatDate(dup.createdAt)} • {dup.supportCount} citizen support(s)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={supportingId === dup._id}
                    onClick={() => handleSupportExisting(dup)}
                    className="btn-primary shrink-0 py-2 text-xs"
                  >
                    {supportingId === dup._id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ThumbsUp className="h-3.5 w-3.5" />
                    )}
                    Support Existing
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="btn-secondary"
              >
                Go Back & Edit
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitFinalComplaint(duplicates[0]?._id)}
                className="btn-secondary border-navy text-navy hover:bg-navy hover:text-white"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Continue as Separate Complaint
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
