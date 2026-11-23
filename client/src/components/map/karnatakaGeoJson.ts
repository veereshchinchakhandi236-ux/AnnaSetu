// GeoJSON definitions for Karnataka State and Bagalkote District
// Coordinates are [longitude, latitude] as per GeoJSON RFC 7946

export interface DistrictFeature {
  type: 'Feature';
  properties: {
    name: string;
    code: string;
    isFocus?: boolean;
    center: [number, number]; // [latitude, longitude]
    taluks?: string[];
    description?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: any;
  };
}

// Bagalkote District accurate multi-taluk boundary
export const bagalkoteDistrictGeoJSON: DistrictFeature = {
  type: 'Feature',
  properties: {
    name: 'Bagalkote District',
    code: 'KA-BGK',
    isFocus: true,
    center: [16.1817, 75.6958],
    taluks: [
      'Bagalkote',
      'Jamkhandi',
      'Mudhol',
      'Rabkavi-Banhatti',
      'Mahalingpur',
      'Badami',
      'Guledagudda',
      'Bilagi',
      'Hungund',
      'Ilkal',
    ],
    description: 'Central Food Redistribution Hub • 10 Active Taluks & Towns',
  },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [75.0500, 16.4800], // Rabkavi-Banhatti border with Belagavi
        [75.1180, 16.5300], // Mahalingpur / Jamkhandi north-west
        [75.2800, 16.5700], // Jamkhandi north border (Krishna river bend)
        [75.4200, 16.5400], // Northern boundary towards Vijayapura
        [75.6200, 16.4300], // Bilagi north-east border
        [75.8200, 16.3200], // Krishna-Malaprabha confluence
        [76.0500, 16.2200], // Hungund north
        [76.2200, 16.0800], // Ilkal north-east border with Raichur
        [76.1800, 15.9100], // Ilkal south-east border with Koppal
        [76.0100, 15.8900], // Hungund south border
        [75.8200, 15.8600], // Guledagudda south
        [75.6800, 15.8400], // Badami south border with Gadag
        [75.5200, 15.9300], // Badami south-west
        [75.3100, 16.1200], // Mudhol south-west border
        [75.1400, 16.2700], // Mudhol west border with Belagavi
        [75.0500, 16.4800], // Close loop
      ],
    ],
  },
};

// Complete Karnataka State boundary
export const karnatakaStateGeoJSON: DistrictFeature = {
  type: 'Feature',
  properties: {
    name: 'Karnataka State',
    code: 'KA',
    center: [15.8497, 75.7146],
    description: 'State of Karnataka, India • 31 Districts',
  },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        // North-West / Belagavi border with Maharashtra
        [74.1500, 15.7500],
        [74.4500, 16.1500],
        [74.8500, 16.6500],
        [75.2500, 17.0500],
        // Northern tip (Vijayapura, Kalaburagi, Bidar)
        [75.7500, 17.3500],
        [76.7000, 17.7500],
        [77.4500, 18.1500], // Aurad / Bidar north tip
        [77.6500, 17.9000],
        // North-East / Eastern border with Telangana and Andhra Pradesh
        [77.2000, 17.1000],
        [77.3500, 16.4000], // Raichur Krishna-Tungabhadra
        [77.1000, 15.5500], // Ballari border
        [76.8500, 14.8500],
        [77.1500, 14.1500], // Chitradurga / Tumakuru border
        [77.7000, 13.7500],
        [78.3500, 13.3500], // Kolar eastern edge
        [78.2000, 12.8500],
        // Southern border with Tamil Nadu & Kerala
        [77.6500, 12.4500], // Chamarajanagar border
        [77.2500, 11.9500], // Gundlupet / Bandipur south tip
        [76.5500, 11.6500],
        [76.1000, 11.9500], // Kodagu border with Wayanad
        [75.6500, 12.2500],
        // Western coastline (Dakshina Kannada, Udupi, Uttara Kannada)
        [74.8500, 12.8500], // Mangaluru coast
        [74.7000, 13.3500], // Udupi coast
        [74.4500, 14.2500], // Bhatkal / Honnavar
        [74.1500, 14.8500], // Karwar coast
        [74.0500, 15.1500], // Goa border
        [74.1500, 15.7500], // Return to Belagavi
      ],
    ],
  },
};

// Neighboring Karnataka Districts for authentic state-wide visualization
export const surroundingDistrictsGeoJSON: DistrictFeature[] = [
  {
    type: 'Feature',
    properties: {
      name: 'Belagavi District',
      code: 'KA-BLG',
      center: [15.8497, 74.4977],
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [74.1500, 15.7500],
          [74.4500, 16.1500],
          [74.8500, 16.6500],
          [75.0500, 16.4800],
          [75.1400, 16.2700],
          [75.3100, 16.1200],
          [74.9500, 15.5500],
          [74.3500, 15.4500],
          [74.1500, 15.7500],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    properties: {
      name: 'Vijayapura (Bijapur) District',
      code: 'KA-BJP',
      center: [16.8302, 75.7100],
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [75.2500, 17.0500],
          [75.7500, 17.3500],
          [76.3500, 16.9500],
          [76.1500, 16.3500],
          [75.8200, 16.3200],
          [75.6200, 16.4300],
          [75.4200, 16.5400],
          [75.2800, 16.5700],
          [75.2500, 17.0500],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    properties: {
      name: 'Dharwad District (Hubballi)',
      code: 'KA-DHW',
      center: [15.3647, 75.1240],
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [74.8500, 15.6500],
          [75.2500, 15.7500],
          [75.4500, 15.4500],
          [75.3000, 15.1500],
          [74.8500, 15.2500],
          [74.8500, 15.6500],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    properties: {
      name: 'Gadag District',
      code: 'KA-GDG',
      center: [15.4167, 75.6333],
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [75.4500, 15.8500],
          [75.6800, 15.8400],
          [75.8200, 15.6500],
          [75.8500, 15.1500],
          [75.4500, 15.1500],
          [75.2500, 15.4500],
          [75.4500, 15.8500],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    properties: {
      name: 'Koppal District',
      code: 'KA-KPL',
      center: [15.3500, 76.1500],
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [75.8500, 15.8500],
          [76.1800, 15.9100],
          [76.3500, 15.6500],
          [76.2500, 15.1500],
          [75.8500, 15.3500],
          [75.8500, 15.8500],
        ],
      ],
    },
  },
];

// 10 Key Bagalkote Taluk Locations & Centers for Quick Navigation
export const BAGALKOTE_TALUKS: Record<string, { center: [number, number]; label: string }> = {
  Bagalkote: { center: [16.1817, 75.6958], label: 'Bagalkote (City & HQ)' },
  Jamkhandi: { center: [16.5050, 75.2950], label: 'Jamkhandi' },
  Mudhol: { center: [16.3380, 75.2850], label: 'Mudhol' },
  'Rabkavi-Banhatti': { center: [16.4800, 75.1200], label: 'Rabkavi-Banhatti' },
  Mahalingpur: { center: [16.3880, 75.1100], label: 'Mahalingpur' },
  Badami: { center: [15.9180, 75.6760], label: 'Badami' },
  Guledagudda: { center: [16.0500, 75.7800], label: 'Guledagudda' },
  Bilagi: { center: [16.3450, 75.6200], label: 'Bilagi' },
  Hungund: { center: [16.0600, 76.0600], label: 'Hungund' },
  Ilkal: { center: [15.9600, 76.1300], label: 'Ilkal' },
};
