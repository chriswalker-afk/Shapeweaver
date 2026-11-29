// Stable IDs; cumulative milestones, never a spendable balance.
export const CATEGORIES=Object.freeze([
  {
    "id": "robe",
    "label": "Robes",
    "defaultId": "apprentice-robe"
  },
  {
    "id": "scarf",
    "label": "Scarves",
    "defaultId": "apprentice-scarf"
  },
  {
    "id": "staff",
    "label": "Staffs",
    "defaultId": "apprentice-staff"
  },
  {
    "id": "effect",
    "label": "Magic",
    "defaultId": "classic-magic"
  }
].map(Object.freeze));
export const DEFAULT_LOADOUT=Object.freeze(Object.fromEntries(CATEGORIES.map(c=>[c.id,c.defaultId])));
export const COSMETICS=Object.freeze([
  [
    "apprentice-robe",
    "robe",
    "Apprentice Robes",
    0,
    "The familiar violet cloak.",
    "characters/apprentice-body.svg",
    "#9176b5"
  ],
  [
    "apprentice-scarf",
    "scarf",
    "Ember Scarf",
    0,
    "A warm scarf for the road ahead.",
    "characters/apprentice-scarf.svg",
    "#df9262"
  ],
  [
    "apprentice-staff",
    "staff",
    "Apprentice Staff",
    0,
    "Wood and amber crystal.",
    "characters/apprentice-staff.svg",
    "#e8c98d"
  ],
  [
    "classic-magic",
    "effect",
    "Classic Magic",
    0,
    "The original colours of the four spells.",
    null,
    "#8ce0e9"
  ],
  [
    "crimson-scarf",
    "scarf",
    "Crimson Scarf",
    3,
    "Crimson silk with golden stitching.",
    "characters/wardrobe/crimson-scarf.svg",
    "#fa9c94"
  ],
  [
    "crystal-staff",
    "staff",
    "Crystal Staff",
    6,
    "A faceted blue crystal in a silver mount.",
    "characters/wardrobe/crystal-staff.svg",
    "#82ddea"
  ],
  [
    "gatehouse-robes",
    "robe",
    "Gatehouse Robes",
    12,
    "Blue court robes with silver seams and gilded heraldry.",
    "characters/wardrobe/gatehouse-robes.svg",
    "#8ca9d3"
  ],
  [
    "vine-staff",
    "staff",
    "Enchanted Vine Staff",
    24,
    "A living vine wraps a woodland staff.",
    "characters/wardrobe/vine-staff.svg",
    "#96ba73"
  ],
  [
    "firefly-magic",
    "effect",
    "Firefly Magic",
    36,
    "Golden motes drift along the spell stream.",
    "characters/wardrobe/firefly-magic.svg",
    "#f7ce76"
  ],
  [
    "clockwork-robes",
    "robe",
    "Clockwork Robes",
    48,
    "Copper robes embroidered with clockwork sigils.",
    "characters/wardrobe/clockwork-robes.svg",
    "#e0b278"
  ],
  [
    "frostweave-scarf",
    "scarf",
    "Frostweave Scarf",
    60,
    "Ice-blue fabric patterned with snowflakes.",
    "characters/wardrobe/frostweave-scarf.svg",
    "#bfe9f4"
  ],
  [
    "moonstone-staff",
    "staff",
    "Moonstone Staff",
    72,
    "A crescent cradles a violet moonstone.",
    "characters/wardrobe/moonstone-staff.svg",
    "#c7b4fc"
  ],
  [
    "starlight-magic",
    "effect",
    "Starlight Magic",
    90,
    "Violet constellations sparkle beside the spell colour.",
    "characters/wardrobe/starlight-magic.svg",
    "#d7bbff"
  ],
  [
    "master-shapeweaver",
    "robe",
    "Master Shapeweaver",
    108,
    "Gold-trimmed royal robes honour every perfected puzzle.",
    "characters/wardrobe/master-shapeweaver.svg",
    "#e8d9a5"
  ]
].map(([id,category,name,stars,description,art,colour])=>Object.freeze({id,category,name,stars,description,art,colour})));
export const REWARDS=Object.freeze(COSMETICS.filter(c=>c.stars>0));
export const getCosmetic=id=>COSMETICS.find(c=>c.id===id)??null;
export function eligibleLoadout(raw,stars){
 return Object.fromEntries(CATEGORIES.map(c=>{
  const item=getCosmetic(raw?.[c.id]);return [c.id,item?.category===c.id&&item.stars<=stars?item.id:c.defaultId];
 }));
}
export const nextReward=stars=>REWARDS.find(r=>r.stars>stars)??null;
export const COSMETIC_ASSETS=Object.freeze({
  "apprentice-arm": "characters/wardrobe/apprentice-arm.svg",
  "gatehouse-robes": "characters/wardrobe/gatehouse-robes.svg",
  "gatehouse-robes-arm": "characters/wardrobe/gatehouse-robes-arm.svg",
  "clockwork-robes": "characters/wardrobe/clockwork-robes.svg",
  "clockwork-robes-arm": "characters/wardrobe/clockwork-robes-arm.svg",
  "master-shapeweaver": "characters/wardrobe/master-shapeweaver.svg",
  "master-shapeweaver-arm": "characters/wardrobe/master-shapeweaver-arm.svg",
  "crimson-scarf": "characters/wardrobe/crimson-scarf.svg",
  "crimson-scarf-neck": "characters/wardrobe/crimson-scarf-neck.svg",
  "frostweave-scarf": "characters/wardrobe/frostweave-scarf.svg",
  "frostweave-scarf-neck": "characters/wardrobe/frostweave-scarf-neck.svg",
  "apprentice-shaft": "characters/wardrobe/apprentice-shaft.svg",
  "crystal-staff": "characters/wardrobe/crystal-staff.svg",
  "vine-staff": "characters/wardrobe/vine-staff.svg",
  "moonstone-staff": "characters/wardrobe/moonstone-staff.svg",
  "firefly-magic": "characters/wardrobe/firefly-magic.svg",
  "starlight-magic": "characters/wardrobe/starlight-magic.svg"
});
