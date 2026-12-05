import React from 'react';
import { GeoJSON } from 'react-leaflet';
import type { PathOptions } from 'leaflet';
import type {
  KarnatakaDistrictCollection,
  KarnatakaDistrictFeature,
  MapViewMode,
} from '../../services/mapService';

interface DistrictBoundariesProps {
  districts: KarnatakaDistrictCollection | null;
  selectedDistrict: KarnatakaDistrictFeature | null;
  mapMode?: MapViewMode;
  onSelectDistrict: (district: KarnatakaDistrictFeature) => void;
}

export const DistrictBoundaries: React.FC<DistrictBoundariesProps> = ({
  districts,
  selectedDistrict,
  mapMode = 'satellite',
  onSelectDistrict,
}) => {
  if (!districts || !districts.features.length) {
    return null;
  }

  const selectedName = selectedDistrict?.properties.name || '';
  const isSatellite = mapMode === 'satellite';

  const getDistrictStyle = (
    props?: KarnatakaDistrictFeature['properties']
  ): PathOptions => {
    const isSelected = Boolean(props && props.name === selectedName);
    const isFocus = Boolean(props?.isFocus);

    if (isSelected) {
      return {
        color: '#F47745',
        weight: 3.5,
        opacity: 1,
        fillColor: '#F47745',
        fillOpacity: isSatellite ? 0.16 : 0.22,
        dashArray: undefined,
      };
    }

    if (isFocus && !selectedName) {
      return {
        color: isSatellite ? '#FF9F68' : '#EA580C',
        weight: 2.5,
        opacity: 0.95,
        fillColor: '#F47745',
        fillOpacity: isSatellite ? 0.08 : 0.12,
        dashArray: undefined,
      };
    }

    return {
      color: isSatellite
        ? props?.strokeColor || '#F8FAFC'
        : props?.strokeColor || '#334155',
      weight: isSatellite ? 1.6 : 1.5,
      opacity: isSatellite ? 0.85 : 0.72,
      dashArray: props?.dashArray || undefined,
      fillColor: props?.fillColor || '#3B82F6',
      // Keep polygons transparent so satellite terrain, rivers, roads and buildings show clearly
      fillOpacity: isSatellite ? 0.04 : 0.07,
    };
  };

  return (
    <GeoJSON
      key={`ka-boundaries-${selectedName}-${mapMode}-${districts.features.length}`}
      data={districts as any}
      style={(feature) =>
        getDistrictStyle(
          feature?.properties as KarnatakaDistrictFeature['properties'] | undefined
        )
      }
      onEachFeature={(feature, layer) => {
        const typedFeature = feature as unknown as KarnatakaDistrictFeature;
        const props = typedFeature.properties;

        layer.bindTooltip(
          `<div style="font-size:12px;">
            <strong>${props.name}</strong><br/>
            <span style="font-size:10px;opacity:0.85;">${props.division} Division • Click to inspect</span>
          </div>`,
          {
            sticky: true,
            direction: 'top',
            opacity: 0.96,
          }
        );

        layer.on({
          mouseover: (e) => {
            const target = e.target;
            if (props.name !== selectedName) {
              target.setStyle({
                weight: 2.8,
                color: isSatellite ? '#FBBF24' : '#F47745',
                fillOpacity: isSatellite ? 0.14 : 0.18,
              });
            }
          },
          mouseout: (e) => {
            const target = e.target;
            if (props.name !== selectedName) {
              target.setStyle(getDistrictStyle(props));
            }
          },
          click: () => {
            onSelectDistrict(typedFeature);
          },
        });
      }}
    />
  );
};
