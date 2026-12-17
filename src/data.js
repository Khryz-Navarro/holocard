// Card data extracted from the original index.html
export const TYPE_THEMES = {
  fire:     { primary: '#ea580c', secondary: '#991b1b', bodyTop: '#f26a2e', bodyMid: '#d9381e', bodyBot: '#991b1b', textDark: '#1c0a04', orbBg: '#e11d2e', particle: 0xff6b2b, weak: 'water',    res: null,       tcgType: 'fire' },
  water:    { primary: '#0284c7', secondary: '#1e3a8a', bodyTop: '#38bdf8', bodyMid: '#0284c7', bodyBot: '#1d4ed8', textDark: '#061529', orbBg: '#0ea5e9', particle: 0x38bdf8, weak: 'electric', res: null,       tcgType: 'water' },
  electric: { primary: '#eab308', secondary: '#a16207', bodyTop: '#fde047', bodyMid: '#facc15', bodyBot: '#ca8a04', textDark: '#1c1502', orbBg: '#facc15', particle: 0xfde047, weak: 'fighting', res: 'steel',    tcgType: 'electric' },
  grass:    { primary: '#16a34a', secondary: '#14532d', bodyTop: '#65c466', bodyMid: '#22a04b', bodyBot: '#146b32', textDark: '#061f0e', orbBg: '#22c55e', particle: 0x4ade80, weak: 'fire',     res: null,       tcgType: 'grass' },
  psychic:  { primary: '#a855f7', secondary: '#581c87', bodyTop: '#c084fc', bodyMid: '#9333ea', bodyBot: '#581c87', textDark: '#180529', orbBg: '#a855f7', particle: 0xd946ef, weak: 'dark',     res: 'fighting', tcgType: 'psychic' },
  ghost:    { primary: '#9333ea', secondary: '#4c1d95', bodyTop: '#a855f7', bodyMid: '#7e22ce', bodyBot: '#3b0764', textDark: '#150424', orbBg: '#9333ea', particle: 0xa855f7, weak: 'dark',     res: 'fighting', tcgType: 'psychic' },
  dark:     { primary: '#334155', secondary: '#0f172a', bodyTop: '#475569', bodyMid: '#1e293b', bodyBot: '#0f172a', textDark: '#f8fafc', orbBg: '#1e293b', particle: 0x94a3b8, weak: 'grass',    res: null,       tcgType: 'dark', isDarkBody: true },
  dragon:   { primary: '#b45309', secondary: '#4d7c0f', bodyTop: '#d4af37', bodyMid: '#a18625', bodyBot: '#6b5b16', textDark: '#1a1403', orbBg: '#ca8a04', particle: 0xf59e0b, weak: null,       res: null,       tcgType: 'dragon' },
  steel:    { primary: '#94a3b8', secondary: '#475569', bodyTop: '#cbd5e1', bodyMid: '#94a3b8', bodyBot: '#64748b', textDark: '#0f172a', orbBg: '#94a3b8', particle: 0xcbd5e1, weak: 'fire',     res: 'grass',    tcgType: 'steel' },
  fairy:    { primary: '#ec4899', secondary: '#9d174d', bodyTop: '#f472b6', bodyMid: '#db2777', bodyBot: '#831843', textDark: '#240514', orbBg: '#ec4899', particle: 0xf472b6, weak: 'steel',    res: 'dark',     tcgType: 'psychic' },
  fighting: { primary: '#c2410c', secondary: '#7c2d12', bodyTop: '#e07a3d', bodyMid: '#b4531c', bodyBot: '#7c2d12', textDark: '#1f0c04', orbBg: '#c2410c', particle: 0xf97316, weak: 'psychic',  res: null,       tcgType: 'fighting' },
  normal:   { primary: '#d6d3d1', secondary: '#78716c', bodyTop: '#f5f4f0', bodyMid: '#e2dfd7', bodyBot: '#c7c2b6', textDark: '#1c1917', orbBg: '#e7e5e4', particle: 0xe7e5e4, weak: 'fighting', res: null,       tcgType: 'normal' },
  ice:      { primary: '#06b6d4', secondary: '#0e7490', bodyTop: '#67e8f9', bodyMid: '#06b6d4', bodyBot: '#155e75', textDark: '#051c24', orbBg: '#06b6d4', particle: 0x67e8f9, weak: 'steel',    res: null,       tcgType: 'water' },
  ground:   { primary: '#b45309', secondary: '#78350f', bodyTop: '#d98a43', bodyMid: '#b45309', bodyBot: '#78350f', textDark: '#1c0d04', orbBg: '#b45309', particle: 0xd97706, weak: 'grass',    res: null,       tcgType: 'fighting' },
  rock:     { primary: '#a16207', secondary: '#57534e', bodyTop: '#d69e5c', bodyMid: '#a16207', bodyBot: '#5c3c14', textDark: '#1c1206', orbBg: '#a16207', particle: 0xa8a29e, weak: 'grass',    res: null,       tcgType: 'fighting' },
  bug:      { primary: '#65a30d', secondary: '#365314', bodyTop: '#84cc16', bodyMid: '#4d7c0f', bodyBot: '#365314', textDark: '#0e1a05', orbBg: '#65a30d', particle: 0xa3e635, weak: 'fire',     res: null,       tcgType: 'grass' },
  poison:   { primary: '#9333ea', secondary: '#581c87', bodyTop: '#a855f7', bodyMid: '#7e22ce', bodyBot: '#4c1d95', textDark: '#170426', orbBg: '#7e22ce', particle: 0xc084fc, weak: 'fighting', res: null,       tcgType: 'dark' },
  flying:   { primary: '#cbd5e1', secondary: '#64748b', bodyTop: '#f1f5f9', bodyMid: '#cbd5e1', bodyBot: '#94a3b8', textDark: '#0f172a', orbBg: '#e2e8f0', particle: 0x7dd3fc, weak: 'electric', res: 'fighting', tcgType: 'normal' }
};

export const ILLUSTRATORS = [
  'Mitsuhiro Arita', '5ban Graphics', 'Ken Sugimori', 'AKIRA EGAWA',
  'Kouki Saitou', 'Shin Nagasawa', 'hatachu', 'PLANETA Mochizuki'
];

export const ICONIC_POKEMON = [
  {
    id: 6, name: 'Charizard', type: 'fire', hp: 180, stage: 'STAGE 2', evolvesFrom: 'Charmeleon',
    genus: 'Flame Pokémon', heightDm: 17, weightHg: 905, retreat: 3, illustrator: 'Mitsuhiro Arita',
    moves: [
      { name: 'Combustion', cost: ['fire', 'normal'], dmg: '60', desc: 'Your opponent’s Active Pokémon is now Burned.' },
      { name: 'Fire Spin', cost: ['fire', 'fire', 'fire', 'normal'], dmg: '200', desc: 'Discard 2 Energy from this Pokémon.' }
    ],
    flavor: 'It spits fire that is hot enough to melt boulders. It may cause forest fires by blowing flames.'
  },
  {
    id: 25, name: 'Pikachu', type: 'electric', hp: 70, stage: 'BASIC', evolvesFrom: null,
    genus: 'Mouse Pokémon', heightDm: 4, weightHg: 60, retreat: 1, illustrator: 'Ken Sugimori',
    moves: [
      { name: 'Gnaw', cost: ['normal'], dmg: '10', desc: '' },
      { name: 'Thunder Jolt', cost: ['electric', 'normal'], dmg: '30', desc: 'Flip a coin. If tails, this Pokémon also does 10 damage to itself.' }
    ],
    flavor: 'When several of these Pokémon gather, their electricity can build and cause lightning storms.'
  },
  {
    id: 150, name: 'Mewtwo', type: 'psychic', hp: 130, stage: 'BASIC', evolvesFrom: null,
    genus: 'Genetic Pokémon', heightDm: 20, weightHg: 1220, retreat: 2, illustrator: '5ban Graphics',
    moves: [
      { name: 'Transfer Charge', cost: ['psychic'], dmg: '', desc: 'Attach up to 2 Psychic Energy cards from your discard pile to this Pokémon.' },
      { name: 'Psystrike', cost: ['psychic', 'psychic', 'normal'], dmg: '160+', desc: 'This attack’s damage isn’t affected by any effects on your opponent’s Active Pokémon.' }
    ],
    flavor: 'Its DNA is almost the same as Mew’s. However, its size and disposition are vastly different.'
  },
  {
    id: 197, name: 'Umbreon', type: 'dark', hp: 110, stage: 'STAGE 1', evolvesFrom: 'Eevee',
    genus: 'Moonlight Pokémon', heightDm: 10, weightHg: 270, retreat: 1, illustrator: 'AKIRA EGAWA',
    moves: [
      { name: 'Mean Look', cost: ['dark'], dmg: '30', desc: 'During your opponent’s next turn, the Defending Pokémon can’t retreat.' },
      { name: 'Moonlight Blade', cost: ['dark', 'normal', 'normal'], dmg: '80+', desc: 'If this Pokémon has any damage counters on it, this attack does 80 more damage.' }
    ],
    flavor: 'When exposed to the moon’s aura, the rings on its body glow faintly and it gains a mysterious power.'
  },
  {
    id: 384, name: 'Rayquaza', type: 'dragon', hp: 140, stage: 'BASIC', evolvesFrom: null,
    genus: 'Sky High Pokémon', heightDm: 70, weightHg: 2065, retreat: 2, illustrator: 'Shin Nagasawa',
    moves: [
      { name: 'Dragon Pulse', cost: ['electric'], dmg: '40', desc: 'Discard the top 2 cards of your deck.' },
      { name: 'Spiral Burst', cost: ['fire', 'electric', 'normal'], dmg: '60×', desc: 'Discard up to 2 basic Fire or Lightning Energy from this Pokémon for 60 damage each.' }
    ],
    flavor: 'It lives in the ozone layer far above the clouds and cannot be seen from the ground.'
  },
  {
    id: 94, name: 'Gengar', type: 'ghost', hp: 130, stage: 'STAGE 2', evolvesFrom: 'Haunter',
    genus: 'Shadow Pokémon', heightDm: 15, weightHg: 405, retreat: 1, illustrator: 'Kouki Saitou',
    moves: [
      { name: 'Cursed Drop', cost: ['psychic'], dmg: '', desc: 'Put 3 damage counters on your opponent’s Pokémon in any way you like.' },
      { name: 'Shadow Ball', cost: ['psychic', 'psychic'], dmg: '120', desc: 'This attack’s damage isn’t affected by Resistance.' }
    ],
    flavor: 'On the night of a full moon, if shadows move on their own and laugh, it must be Gengar’s doing.'
  },
  {
    id: 133, name: 'Eevee', type: 'normal', hp: 70, stage: 'BASIC', evolvesFrom: null,
    genus: 'Evolution Pokémon', heightDm: 3, weightHg: 65, retreat: 1, illustrator: 'hatachu',
    moves: [
      { name: 'Colorful Friends', cost: ['normal'], dmg: '', desc: 'Search your deck for up to 3 Pokémon of different types and put them onto your Bench.' },
      { name: 'Skip', cost: ['normal'], dmg: '20', desc: '' }
    ],
    flavor: 'Its genetic code is irregular. It may mutate if it is exposed to radiation from element stones.'
  },
  {
    id: 448, name: 'Lucario', type: 'fighting', hp: 130, stage: 'STAGE 1', evolvesFrom: 'Riolu',
    genus: 'Aura Pokémon', heightDm: 12, weightHg: 540, retreat: 2, illustrator: '5ban Graphics',
    moves: [
      { name: 'Avenging Knuckle', cost: ['fighting'], dmg: '30+', desc: 'If any of your Fighting Pokémon were Knocked Out during your opponent’s last turn, +120 damage.' },
      { name: 'Aura Sphere', cost: ['fighting', 'normal', 'normal'], dmg: '110', desc: 'This attack also does 20 damage to 1 of your opponent’s Benched Pokémon.' }
    ],
    flavor: 'It has the ability to sense the auras of all things. It understands human speech.'
  },
  {
    id: 282, name: 'Gardevoir', type: 'psychic', hp: 140, stage: 'STAGE 2', evolvesFrom: 'Kirlia',
    genus: 'Embrace Pokémon', heightDm: 16, weightHg: 484, retreat: 2, illustrator: 'PLANETA Mochizuki',
    moves: [
      { name: 'Refinement', cost: ['psychic'], dmg: '40', desc: 'Discard a card from your hand. If you do, draw 2 cards.' },
      { name: 'Brainwave', cost: ['psychic', 'psychic', 'normal'], dmg: '90+', desc: 'This attack does 30 more damage for each Psychic Energy attached to this Pokémon.' }
    ],
    flavor: 'To protect its Trainer, it will expend all its psychic power to create a small black hole.'
  },
  {
    id: 149, name: 'Dragonite', type: 'dragon', hp: 160, stage: 'STAGE 2', evolvesFrom: 'Dragonair',
    genus: 'Dragon Pokémon', heightDm: 22, weightHg: 2100, retreat: 3, illustrator: 'Mitsuhiro Arita',
    moves: [
      { name: 'Jet Cruise', cost: ['normal', 'normal'], dmg: '70', desc: 'Your Pokémon in play have no Retreat Cost during your next turn.' },
      { name: 'Dragon Gale', cost: ['water', 'electric', 'normal'], dmg: '220', desc: 'This attack also does 30 damage to each of your Benched Pokémon.' }
    ],
    flavor: 'It is said that somewhere in the ocean lies an island where these gather. Only they live there.'
  }
];

export const HOLO_NAMES = [
  'Cosmos Holo',
  'Modern Holo',
  'Reverse Holo',
  'Full Art Etched',
  'Rainbow Rare',
  'Gold Secret'
];

export const FALLBACK_EVO_CHAINS = {
  6:   ['charmander', 'charmeleon', 'charizard'],
  25:  ['pichu', 'pikachu', 'raichu'],
  94:  ['gastly', 'haunter', 'gengar'],
  133: ['eevee', 'vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon'],
  197: ['eevee', 'vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon'],
  149: ['dratini', 'dragonair', 'dragonite'],
  282: ['ralts', 'kirlia', 'gardevoir', 'gallade'],
  448: ['riolu', 'lucario']
};
