import React, { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { SEVERITY_COLORS, formatDate } from '../services/constants';
import { SeverityBadge, StatusBadge } from './Badges';
import { getAssetUrl } from '../services/api';

const createSeverityMarker = (severity) => {
  const color = SEVERITY_COLORS[severity] || '#2563EB';
  return L.divIcon({
    className: '',
    html: `<div class="civic-pin" style="width:22px;height:22px;background:${color};">
      <div style="width:6px;height:6px;border-radius:9999px;background:#fff;"></div>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
};

function FitToMarkers({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [points, map]);
  return null;
}

export default function IssueMapView({ complaints = [], height = '520px', detailLinkPrefix = '/complaints' }) {
  const validComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          Number.isFinite(Number(c?.location?.latitude)) &&
          Number.isFinite(Number(c?.location?.longitude))
      ),
    [complaints]
  );

  const points = useMemo(
    () => validComplaints.map((c) => [Number(c.location.latitude), Number(c.location.longitude)]),
    [validComplaints]
  );

  const defaultCenter = points[0] || [12.9716, 77.5946];

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card" style={{ height }}>
      <MapContainer center={defaultCenter} zoom={points.length ? 13 : 12} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToMarkers points={points} />
        {validComplaints.map((c) => (
          <Marker
            key={c._id}
            position={[Number(c.location.latitude), Number(c.location.longitude)]}
            icon={createSeverityMarker(c.severity)}
          >
            <Popup maxWidth={280}>
              <div className="space-y-2 p-0.5 text-navy">
                {c.image?.url && (
                  <img
                    src={getAssetUrl(c.image.url)}
                    alt={c.category}
                    className="h-28 w-full rounded-lg object-cover"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand">{c.complaintId}</span>
                  <SeverityBadge severity={c.severity} />
                </div>
                <div className="text-sm font-bold leading-snug">{c.category}</div>
                <p className="line-clamp-2 text-xs text-slate-600">{c.description}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <StatusBadge status={c.status} />
                  <span className="text-[11px] text-slate-500">{formatDate(c.createdAt)}</span>
                </div>
                <Link
                  to={`${detailLinkPrefix}/${c.complaintId}`}
                  className="block rounded-md bg-navy px-2.5 py-1.5 text-center text-xs font-semibold text-white hover:bg-navy-800"
                >
                  View Details
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 shadow-sm backdrop-blur">
        {['Critical', 'High', 'Medium', 'Low'].map((sev) => (
          <span key={sev} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white shadow-xs"
              style={{ backgroundColor: SEVERITY_COLORS[sev] }}
            />
            {sev}
          </span>
        ))}
      </div>
    </div>
  );
}
