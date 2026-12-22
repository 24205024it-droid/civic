import React, { useEffect, useState } from 'react';
import { Database, HardDrive, MapPin, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../services/api';
import { LoadingSpinner } from '../../components/UI';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then(({ data }) => setSettings(data.settings))
      .catch((error) => toast.error(getErrorMessage(error, 'Failed to load settings status.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Checking system configuration..." />;

  const items = [
    {
      title: 'Gemini Vision AI',
      icon: Sparkles,
      status: settings?.ai?.configured ? 'Configured' : 'API Key Missing',
      ok: Boolean(settings?.ai?.configured),
      detail: settings?.ai?.configured
        ? `Active model: ${settings.ai.model}`
        : 'Add GEMINI_API_KEY and GEMINI_MODEL to backend/.env to enable AI vision features.',
    },
    {
      title: 'MongoDB Database',
      icon: Database,
      status: settings?.dbState === 'connected' ? 'Connected' : 'Disconnected',
      ok: settings?.dbState === 'connected',
      detail: 'All complaints, departments, notifications, and analytics are stored in MongoDB.',
    },
    {
      title: 'Image Storage',
      icon: HardDrive,
      status: settings?.storageMode === 'cloudinary' ? 'Cloudinary Cloud' : 'Local /uploads',
      ok: true,
      detail:
        settings?.storageMode === 'cloudinary'
          ? 'Images are uploaded directly to Cloudinary.'
          : 'Development fallback active. Configure Cloudinary env vars for cloud storage.',
    },
    {
      title: 'Duplicate Detection Radius',
      icon: MapPin,
      status: `${settings?.duplicateRadiusMeters ?? 50} metres`,
      ok: true,
      detail: 'Configurable via DUPLICATE_RADIUS_METERS in backend/.env using Haversine formula.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">System Settings & Health</h1>
        <p className="mt-1 text-sm text-slate-500">
          Environment integration status (API keys and secrets are never exposed to the browser).
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-navy">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-navy">{item.title}</h2>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${
                        item.ok ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {item.status}
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
