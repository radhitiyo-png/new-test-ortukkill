import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import { STORE_INFO } from '../../data/brandConfig';
import { KEDIRI_PLACES, type KediriPlace } from '../../data/kediriPlaces';
import type { LocationPin } from '../../types';

interface KediriMapPickerProps {
  selectedLocation: LocationPin | null;
  onSelectLocation: (loc: LocationPin) => void;
  compact?: boolean;
}

const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

export const KediriMapPicker: React.FC<KediriMapPickerProps> = ({
  selectedLocation,
  onSelectLocation,
  compact = false,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const destMarkerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [query, setQuery] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const quickResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return KEDIRI_PLACES.slice(0, 6);
    return KEDIRI_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q))
    ).slice(0, 6);
  }, [query]);

  // Initialize Leaflet map once and keep basemap synced with light/dark theme
  useEffect(() => {
    const container = mapContainerRef.current as (HTMLDivElement & { _leaflet_id?: number }) | null;
    if (!container || mapRef.current) return;
    if (container._leaflet_id) {
      delete container._leaflet_id;
    }

    let map: L.Map | null = null;
    let observer: MutationObserver | null = null;

    try {
      map = L.map(container, {
        center: [STORE_INFO.origin.lat, STORE_INFO.origin.lng],
        zoom: 12,
        zoomControl: true,
        attributionControl: false,
      });

      const isDarkNow = document.documentElement.classList.contains('dark');
      const tileLayer = L.tileLayer(isDarkNow ? DARK_TILES : LIGHT_TILES, {
        maxZoom: 18,
        subdomains: 'abcd',
      }).addTo(map);
      tileLayerRef.current = tileLayer;

      // Watch html.dark toggle to switch basemap live without remounting map
      if (typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(() => {
          try {
            if (!mapRef.current || !tileLayerRef.current) return;
            const dark = document.documentElement.classList.contains('dark');
            tileLayerRef.current.setUrl(dark ? DARK_TILES : LIGHT_TILES);
          } catch {
            // Ignore tile switch race during unmount
          }
        });
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['class'],
        });
      }

      // 10km Free Delivery Zone Circle
      L.circle([STORE_INFO.origin.lat, STORE_INFO.origin.lng], {
        radius: STORE_INFO.origin.freeShippingRadiusKm * 1000,
        color: '#C42540',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#8B1528',
        fillOpacity: 0.1,
      }).addTo(map);

      // Store Base Origin Marker
      L.circleMarker([STORE_INFO.origin.lat, STORE_INFO.origin.lng], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#8B1528',
        fillOpacity: 1,
      })
        .bindPopup(`<strong>${STORE_INFO.gmbName}</strong><br/>Base Pengantaran 24 Jam`)
        .addTo(map);

      // Click anywhere on map to drop pin
      map.on('click', (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onSelectRef.current({
          lat,
          lng,
          label: `Pin Peta (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
        });
      });

      mapRef.current = map;
    } catch {
      // Ignore map init errors in restricted container environments
    }

    return () => {
      observer?.disconnect();
      if (map) {
        try {
          map.stop();
          map.off();
          map.remove();
        } catch {
          // Ignore teardown race when drawer closes mid-animation
        }
      }
      mapRef.current = null;
      tileLayerRef.current = null;
      destMarkerRef.current = null;
    };
  }, []);

  // Sync selectedLocation marker on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    try {
      if (destMarkerRef.current) {
        destMarkerRef.current.remove();
        destMarkerRef.current = null;
      }

      if (selectedLocation) {
        const marker = L.circleMarker([selectedLocation.lat, selectedLocation.lng], {
          radius: 9,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#059669',
          fillOpacity: 1,
        })
          .bindPopup(`<strong>Tujuan Antar</strong><br/>${selectedLocation.label}`)
          .addTo(map);

        destMarkerRef.current = marker;
        map.setView([selectedLocation.lat, selectedLocation.lng], 13, { animate: false });
      }
    } catch {
      // Ignore transient Leaflet error if container is resizing/closing
    }
  }, [selectedLocation]);

  const handleSelectPlace = (place: KediriPlace) => {
    setGeoError(null);
    onSelectLocation({
      lat: place.lat,
      lng: place.lng,
      label: `${place.name} (${place.district})`,
      district: place.district,
      mapsUrl: `https://maps.google.com/?q=${place.lat},${place.lng}`,
    });
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser tidak mendukung deteksi GPS. Pilih titik di peta atau cari lokasi.');
      return;
    }
    setIsLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onSelectLocation({
          lat,
          lng,
          label: `Lokasi GPS Saat Ini (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          mapsUrl: `https://maps.google.com/?q=${lat},${lng}`,
        });
        setIsLocating(false);
      },
      () => {
        setGeoError('Izin GPS ditolak. Silakan pilih landmark Kediri atau klik langsung pada peta.');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  return (
    <div className="space-y-3">
      {/* Search + GPS Button */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#786E71] dark:text-[#9C9096] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor={compact ? 'checkout-place-search' : 'zone-place-search'} className="sr-only">
            Cari lokasi atau kecamatan di Kediri
          </label>
          <input
            id={compact ? 'checkout-place-search' : 'zone-place-search'}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari SLG, Alun-Alun, Pare, Mojoroto, Kampus, RS..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-xs sm:text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
          />
        </div>

        <button
          type="button"
          onClick={handleDetectGps}
          disabled={isLocating}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#8B1528]/30 dark:border-[#F0647C]/35 bg-[#FDF5F6] dark:bg-[#8B1528]/20 hover:bg-[#FCECEF] dark:hover:bg-[#8B1528]/30 text-xs font-semibold text-[#8B1528] dark:text-[#FF8599] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>Deteksi GPS</span>
        </button>
      </div>

      {geoError && <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">{geoError}</p>}

      {/* Quick Kediri Places Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {quickResults.map((place) => {
          const isSelected = selectedLocation?.label.startsWith(place.name);
          return (
            <button
              key={place.id}
              type="button"
              onClick={() => handleSelectPlace(place)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                isSelected
                  ? 'border-[#8B1528] dark:border-[#F0647C] bg-[#FDF5F6] dark:bg-[#8B1528]/20 text-[#8B1528] dark:text-[#FF8599]'
                  : 'border-[#E6E1DA] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] hover:border-[#8B1528]/35 dark:hover:border-[#F0647C]/40 hover:bg-white dark:hover:bg-[#2A2227]'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C] shrink-0" aria-hidden="true" />
                <span className="truncate">{place.name}</span>
              </span>
              <span className="text-[11px] text-[#786E71] dark:text-[#9C9096] shrink-0">
                {place.district}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Leaflet Map */}
      <div className="relative rounded-xl overflow-hidden border border-[#E6E1DA] dark:border-[#2E252A]">
        <div
          ref={mapContainerRef}
          data-testid={compact ? 'checkout-leaflet-map' : 'zone-leaflet-map'}
          className={compact ? 'w-full h-48' : 'w-full h-72'}
        />
        <div className="absolute bottom-2 left-2 z-[400] px-2.5 py-1 rounded-md bg-white/95 dark:bg-[#181316]/92 border border-[#E6E1DA] dark:border-[#362B31] text-[11px] text-[#181314] dark:text-[#F7F3F1] font-medium shadow-xs pointer-events-none">
          Lingkaran merah = Gratis Ongkir ≤ 10 km · Klik peta untuk pin tujuan
        </div>
      </div>
    </div>
  );
};
