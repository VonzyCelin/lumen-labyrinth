// Floor recipes: each deeper floor is larger and adds a reason to plan.
export const BIOMES = [
  { name: "Lantern Shallows", wall: "#2b3a8f", wallTop: "#4d63d8", floor: "#141b3d",
    floorAlt: "#18204a", accent: "#ffd166", fog: "rgba(5,8,24,0.62)" },
  { name: "Verdigris Vaults", wall: "#14532d", wallTop: "#2f9e63", floor: "#0d2418",
    floorAlt: "#11301f", accent: "#7bf1a8", fog: "rgba(3,16,9,0.62)" },
  { name: "Ember Galleries", wall: "#7c2d12", wallTop: "#ea580c", floor: "#2a1208",
    floorAlt: "#38180c", accent: "#ffb020", fog: "rgba(20,6,2,0.62)" },
  { name: "Violet Deep", wall: "#4c1d95", wallTop: "#8b5cf6", floor: "#1c1038",
    floorAlt: "#251647", accent: "#f0abfc", fog: "rgba(12,4,30,0.66)" },
  { name: "Frozen Archive", wall: "#155e75", wallTop: "#22d3ee", floor: "#0a2432",
    floorAlt: "#0e3042", accent: "#a5f3fc", fog: "rgba(3,18,28,0.62)" },
];

export function floorRecipe(floor, difficulty) {
  const bump = difficulty === "deep" ? 2 : difficulty === "calm" ? -1 : 0;
  const cols = Math.min(47, 35 + floor * 2 + bump * 2);
  const rows = Math.min(21, 15 + Math.floor(floor * 1.2) + bump);
  return {
    floor,
    biome: BIOMES[(floor - 1) % BIOMES.length],
    cols: cols % 2 ? cols : cols + 1,
    rows: rows % 2 ? rows : rows + 1,
    sentries: Math.min(6, Math.floor((floor + 1) / 2) + (difficulty === "deep" ? 1 : 0)),
    traps: 3 + floor * 2,
    shards: 6 + floor,
    crackedWalls: 2 + floor,
    loops: 4 + floor * 2,
    parSeconds: 55 + floor * 18,
    sonarCharges: 3,
    hammerCharges: 2,
  };
}
