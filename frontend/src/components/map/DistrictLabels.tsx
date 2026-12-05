import React, { useMemo } from 'react';
import { Marker } from 'react-leaflet';
import L from 'leaflet';
import type {
  KarnatakaDistrictCollection,
  KarnatakaDistrictFeature,
  MapViewMode,
} from '../../services/mapService';

interface DistrictLabelsProps {
  districts: KarnatakaDistrictCollection | null;
  selectedDistrict: KarnatakaDistrictFeature | null;
  visible?: boolean;
  mapMode?: MapViewMode;
}

export const DistrictLabels: React.FC<DistrictLabelsProps> = ({
  districts,
  selectedDistrict,
  visible = true,
  mapMode = 'satellite',
}) => {
  const selectedName = selectedDistrict?.properties.name || '';
  const isSatellite = mapMode === 'satellite';

  const labelIcons = useMemo(() => {
    if (!districts) return new Map<string, L.DivIcon>();
    const map = new Map<string, L.DivIcon>();

    districts.features.forEach((feature) => {
      const isSelected = feature.properties.name === selectedName;
      const isFocus = Boolean(feature.properties.isFocus);

      const textColor = isSelected
        ? '#FFFFFF'
        : isSatellite
        ? '#F8FAFC'
        : '#17243A';

      const backgroundColor = isSelected
        ? '#F47745'
        : isSatellite
        ? 'rgba(15, 23, 42, 0.72)'
        : 'rgba(255, 255, 255, 0.85)';

      const borderStyle = isSelected
        ? '1px solid #FFFFFF'
        : isSatellite
        ? '1px solid rgba(248, 250, 252, 0.28)'
        : '1px solid rgba(23, 36, 58, 0.16)';

      const icon = L.divIcon({
        className: 'karnataka-district-label',
        html: `
          <div style="
            pointer-events: none;
            white-space: nowrap;
            transform: translate(-50%, -50%);
            font-size: ${isSelected || isFocus ? '11px' : '9.5px'};
            font-weight: ${isSelected || isFocus ? '800' : '700'};
            letter-spacing: 0.015em;
            padding: ${isSelected ? '2px 7px' : '1px 5px'};
            border-radius: 6px;
            color: ${textColor};
            background: ${backgroundColor};
            border: ${borderStyle};
            text-shadow: ${isSatellite && !isSelected ? '0 1px 2px rgba(0,0,0,0.8)' : 'none'};
            box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
          ">
            ${feature.properties.name}
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      map.set(feature.properties.code, icon);
    });

    return map;
  }, [districts, selectedName, isSatellite]);

  if (!visible || !districts || !districts.features.length) {
    return null;
  }

  return (
    <>
      {districts.features.map((feature) => {
        const icon = labelIcons.get(feature.properties.code);
        if (!icon || !feature.properties.center) return null;
        return (
          <Marker
            key={`label-${feature.properties.code}-${mapMode}`}
            position={feature.properties.center}
            icon={icon}
            interactive={false}
            zIndexOffset={feature.properties.name === selectedName ? 450 : 120}
          />
        );
      })}
    </>
  );
};
