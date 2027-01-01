// Wardrobe catalog: faces and arena backgrounds (skins live in utils/constants).

export interface Face {
  id: string;
  name: string;
  price: number;
}

export interface Background {
  id: string;
  name: string;
  price: number;
  base: string; // floor colour
  line: string; // lattice line colour
  glow: string; // faint highlight under the lattice
}

export const FACES: Face[] = [
  { id: 'googly', name: 'Googly', price: 0 },
  { id: 'happy', name: 'Happy', price: 100 },
  { id: 'wink', name: 'Wink', price: 180 },
  { id: 'angry', name: 'Angry', price: 150 },
  { id: 'cross', name: 'Dizzy', price: 200 },
  { id: 'cool', name: 'Cool', price: 300 },
];

export const BACKGROUNDS: Background[] = [
  { id: 'checker', name: 'Midnight', price: 0, base: '#141422', line: '#24243E', glow: '#1E1E36' },
  { id: 'ocean', name: 'Deep Sea', price: 200, base: '#0B2239', line: '#164B7A', glow: '#10375C' },
  { id: 'forest', name: 'Forest', price: 200, base: '#10251A', line: '#1F4A33', glow: '#183A28' },
  { id: 'lava', name: 'Lava', price: 300, base: '#2A0F0F', line: '#5A1F1F', glow: '#431818' },
  { id: 'candy', name: 'Candy', price: 300, base: '#3A1730', line: '#6A2F58', glow: '#512344' },
];

export function findBackground(id: string): Background {
  return BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];
}
