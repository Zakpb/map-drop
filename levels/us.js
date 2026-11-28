// U.S. Atlas v3 states-10m, derived from the 2017 U.S. Census.
import boundaries from './assets/us-states.json'
import rivers from './assets/rivers.json'
// Natural Earth 1:10m Lakes and Reservoirs shorelines.
import lakeOutlines from './assets/lake-outlines.json'
import { placesFromGeoJSON } from './geojson.js'

const outlinedLake = name => ({ name, kind: 'lake', polygons: lakeOutlines[name] })

const states = [
  ['AL', 'Alabama', 'Montgomery', -86.30, 32.38],
  ['AK', 'Alaska', 'Juneau', -134.42, 58.30],
  ['AZ', 'Arizona', 'Phoenix', -112.10, 33.45],
  ['AR', 'Arkansas', 'Little Rock', -92.29, 34.75],
  ['CA', 'California', 'Sacramento', -121.49, 38.58],
  ['CO', 'Colorado', 'Denver', -104.98, 39.74],
  ['CT', 'Connecticut', 'Hartford', -72.68, 41.76],
  ['DE', 'Delaware', 'Dover', -75.52, 39.16],
  ['FL', 'Florida', 'Tallahassee', -84.28, 30.44],
  ['GA', 'Georgia', 'Atlanta', -84.39, 33.75],
  ['HI', 'Hawaii', 'Honolulu', -157.86, 21.31],
  ['ID', 'Idaho', 'Boise', -116.20, 43.62],
  ['IL', 'Illinois', 'Springfield', -89.65, 39.80],
  ['IN', 'Indiana', 'Indianapolis', -86.16, 39.77],
  ['IA', 'Iowa', 'Des Moines', -93.60, 41.59],
  ['KS', 'Kansas', 'Topeka', -95.68, 39.05],
  ['KY', 'Kentucky', 'Frankfort', -84.87, 38.20],
  ['LA', 'Louisiana', 'Baton Rouge', -91.19, 30.46],
  ['ME', 'Maine', 'Augusta', -69.78, 44.31],
  ['MD', 'Maryland', 'Annapolis', -76.49, 38.98],
  ['MA', 'Massachusetts', 'Boston', -71.06, 42.36],
  ['MI', 'Michigan', 'Lansing', -84.56, 42.73],
  ['MN', 'Minnesota', 'Saint Paul', -93.09, 44.95],
  ['MS', 'Mississippi', 'Jackson', -90.18, 32.30],
  ['MO', 'Missouri', 'Jefferson City', -92.17, 38.58],
  ['MT', 'Montana', 'Helena', -112.03, 46.59],
  ['NE', 'Nebraska', 'Lincoln', -96.68, 40.81],
  ['NV', 'Nevada', 'Carson City', -119.77, 39.16],
  ['NH', 'New Hampshire', 'Concord', -71.54, 43.21],
  ['NJ', 'New Jersey', 'Trenton', -74.76, 40.22],
  ['NM', 'New Mexico', 'Santa Fe', -105.94, 35.69],
  ['NY', 'New York', 'Albany', -73.76, 42.65],
  ['NC', 'North Carolina', 'Raleigh', -78.64, 35.78],
  ['ND', 'North Dakota', 'Bismarck', -100.78, 46.82],
  ['OH', 'Ohio', 'Columbus', -83.00, 39.96],
  ['OK', 'Oklahoma', 'Oklahoma City', -97.50, 35.49],
  ['OR', 'Oregon', 'Salem', -123.03, 44.94],
  ['PA', 'Pennsylvania', 'Harrisburg', -76.88, 40.27],
  ['RI', 'Rhode Island', 'Providence', -71.41, 41.83],
  ['SC', 'South Carolina', 'Columbia', -81.03, 34.00],
  ['SD', 'South Dakota', 'Pierre', -100.35, 44.37],
  ['TN', 'Tennessee', 'Nashville', -86.78, 36.17],
  ['TX', 'Texas', 'Austin', -97.74, 30.27],
  ['UT', 'Utah', 'Salt Lake City', -111.89, 40.76],
  ['VT', 'Vermont', 'Montpelier', -72.58, 44.26],
  ['VA', 'Virginia', 'Richmond', -77.43, 37.54],
  ['WA', 'Washington', 'Olympia', -122.90, 47.04],
  ['WV', 'West Virginia', 'Charleston', -81.61, 38.35],
  ['WI', 'Wisconsin', 'Madison', -89.38, 43.07],
  ['WY', 'Wyoming', 'Cheyenne', -104.82, 41.14],
]

const stateDetails = new Map(states.map(([id, name, capital, longitude, latitude]) => [
  name, { id, name, shortName: id, capital: { name: capital, coordinates: [longitude, latitude] } },
]))
export const usPlaces = placesFromGeoJSON(boundaries, feature => stateDetails.get(feature.properties.name))

export const usRounds = [
  {
    title: 'Pacific Northwest & Northern Rockies',
    ids: ['WA', 'OR', 'ID', 'MT', 'WY', 'AK'],
    landmarks: [
      { name: 'Mount Rainier', kind: 'mountain', coordinates: [-121.76, 46.85] },
      ...['Columbia River', 'Snake River'].map(name => ({ name, kind: 'river', course: rivers[name] })),
    ],
    inset: {
      ids: ['AK'],
      landmarks: [{ name: 'Denali', kind: 'mountain', coordinates: [-151.01, 63.07] }],
    },
  },
  {
    title: 'West & Southwest',
    ids: ['CA', 'NV', 'UT', 'CO', 'AZ', 'NM', 'HI'],
    landmarks: [outlinedLake('Great Salt Lake')],
    inset: {
      ids: ['HI'],
      landmarks: [{ name: 'Mauna Kea', kind: 'mountain', coordinates: [-155.47, 19.82] }],
    },
  },
  {
    title: 'Great Plains',
    ids: ['ND', 'SD', 'NE', 'KS', 'OK', 'TX'],
    landmarks: [
      { name: 'Black Elk Peak', kind: 'mountain', coordinates: [-103.53, 43.87] },
      { name: 'Lake Texoma', kind: 'lake', coordinates: [-96.70, 33.90] },
    ],
  },
  {
    title: 'Midwest & Great Lakes',
    ids: ['MN', 'IA', 'WI', 'MI', 'IL', 'IN', 'OH'],
    landmarks: [
      ...['Superior', 'Michigan', 'Huron', 'Erie', 'Ontario'].map(lake => outlinedLake(`Lake ${lake}`)),
      { name: 'Lake Itasca', kind: 'lake', coordinates: [-95.21, 47.22] },
      { name: 'Lake Winnebago', kind: 'lake', coordinates: [-88.42, 44.01] },
    ],
  },
  {
    title: 'Central South',
    ids: ['MO', 'AR', 'LA', 'KY', 'TN', 'MS', 'AL'],
    landmarks: [
      { name: 'Lake of the Ozarks', kind: 'lake', coordinates: [-92.71, 38.15] },
      { name: 'Mount Magazine', kind: 'mountain', coordinates: [-93.64, 35.17] },
    ],
  },
  {
    title: 'Southeast & Appalachia',
    ids: ['WV', 'VA', 'NC', 'SC', 'GA', 'FL'],
    landmarks: [
      { name: 'Mount Mitchell', kind: 'mountain', coordinates: [-82.27, 35.76] },
      { name: 'Lake Okeechobee', kind: 'lake', coordinates: [-80.81, 26.94] },
    ],
  },
  {
    title: 'Northeast',
    ids: ['NY', 'PA', 'NJ', 'DE', 'MD', 'ME', 'NH', 'VT', 'MA', 'RI', 'CT'],
    landmarks: [
      { name: 'Mount Washington', kind: 'mountain', coordinates: [-71.30, 44.27] },
      { name: 'Lake Champlain', kind: 'lake', coordinates: [-73.33, 44.53] },
    ],
  },
].map(round => ({ pieceName: 'state', piecePlural: 'states', ...round }))
