'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';

const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL ?? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

const pin = L.divIcon({
  className: 'okare-marker',
  html: `<svg width="34" height="44" viewBox="0 0 34 44" style="transform:translate(-50%,-100%)" aria-hidden="true">
    <path d="M17 43s15-14.6 15-26A15 15 0 0 0 2 17c0 11.4 15 26 15 26z" fill="#C2410C" stroke="#fff" stroke-width="2"/>
    <circle cx="17" cy="17" r="6" fill="#fff"/></svg>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

function ClickHandler({ onMove }: { onMove: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onMove(e.latlng.lat, e.latlng.lng); } });
  return null;
}

export default function EditableMap({ lat, lng, onMove }: { lat: number; lng: number; onMove: (lat: number, lng: number) => void }) {
  return (
    <MapContainer center={[lat, lng]} zoom={16} className="h-full w-full" zoomControl={false} attributionControl>
      <TileLayer url={TILE_URL} attribution="© contributeurs OpenStreetMap" crossOrigin="" />
      <Marker position={[lat, lng]} icon={pin} draggable
        eventHandlers={{ dragend(e) { const { lat, lng } = e.target.getLatLng(); onMove(lat, lng); } }} />
      <ClickHandler onMove={onMove} />
    </MapContainer>
  );
}
