import React, { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const createPickerIcon = () =>
  L.divIcon({
    className: '',
    html: `<div class="civic-pin" style="width:26px;height:26px;background:#2563EB;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

function MapRecenter({ center }) {
  const map = useMap();
  const lat = center?.[0];
  const lng = center?.[1];
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}

function ClickHandler({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

export default function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  height = '300px',
}) {
  const hasCoords =
    latitude !== null &&
    latitude !== undefined &&
    latitude !== '' &&
    longitude !== null &&
    longitude !== undefined &&
    longitude !== '' &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));
  const center = hasCoords ? [Number(latitude), Number(longitude)] : [12.9716, 77.5946]; // Default Bengaluru city center

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200" style={{ height }}>
      <MapContainer center={center} zoom={hasCoords ? 16 : 12} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onSelect={onChange} />
        {hasCoords && (
          <>
            <MapRecenter center={center} />
            <Marker
              position={center}
              icon={createPickerIcon()}
              draggable
              eventHandlers={{
                dragend(e) {
                  const pos = e.target.getLatLng();
                  onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
                },
              }}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
