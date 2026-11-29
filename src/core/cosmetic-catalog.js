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
    "woodland-scarf",
    "scarf",
    "Woodland Scarf",
    9,
    "Leaf-stitched woodland silk with a split tail.",
    "characters/wardrobe/woodland-scarf.svg",
    "#b6d697"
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
    "sunstone-staff",
    "staff",
    "Sunstone Staff",
    18,
    "A golden sunburst surrounds a warm amber crystal.",
    "characters/wardrobe/sunstone-staff.svg",
    "#ffbd65"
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
    "riverkeeper-cloak",
    "robe",
    "Riverkeeper Cloak",
    30,
    "Layered river-blue fabric, a scalloped hem and wave embroidery.",
    "characters/wardrobe/riverkeeper-cloak.svg",
    "#8ec9ce"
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
    "ember-magic",
    "effect",
    "Ember Magic",
    42,
    "Warm tapered sparks accompany the spell stream.",
    "characters/wardrobe/ember-magic.svg",
    "#f6a060"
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
    "runic-scarf",
    "scarf",
    "Runic Scarf",
    54,
    "Geometric golden stitching on deep teal cloth.",
    "characters/wardrobe/runic-scarf.svg",
    "#85b6b0"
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
    "clockwork-staff",
    "staff",
    "Clockwork Staff",
    66,
    "A brass gear and turquoise core crown a segmented shaft.",
    "characters/wardrobe/clockwork-staff.svg",
    "#bd9763"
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
    "alchemist-robes",
    "robe",
    "Alchemist's Robes",
    78,
    "A split-hem coat with a green apron, pockets and a potion vial.",
    "characters/wardrobe/alchemist-robes.svg",
    "#bd9f72"
  ],
  [
    "aurora-magic",
    "effect",
    "Aurora Magic",
    84,
    "Soft mint and violet ribbons trace the spell stream.",
    "characters/wardrobe/aurora-magic.svg",
    "#aef3cf"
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
    "celestial-scarf",
    "scarf",
    "Celestial Scarf",
    96,
    "A violet pennant embroidered with tiny gold stars.",
    "characters/wardrobe/celestial-scarf.svg",
    "#c9b5f4"
  ],
  [
    "astral-staff",
    "staff",
    "Astral Staff",
    102,
    "Crossed silver and gold orbits cradle a violet star.",
    "characters/wardrobe/astral-staff.svg",
    "#c7adff"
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
  "starlight-magic": "characters/wardrobe/starlight-magic.svg",
  "riverkeeper-cloak": "characters/wardrobe/riverkeeper-cloak.svg",
  "riverkeeper-cloak-arm": "characters/wardrobe/riverkeeper-cloak-arm.svg",
  "alchemist-robes": "characters/wardrobe/alchemist-robes.svg",
  "alchemist-robes-arm": "characters/wardrobe/alchemist-robes-arm.svg",
  "woodland-scarf": "characters/wardrobe/woodland-scarf.svg",
  "woodland-scarf-neck": "characters/wardrobe/woodland-scarf-neck.svg",
  "runic-scarf": "characters/wardrobe/runic-scarf.svg",
  "runic-scarf-neck": "characters/wardrobe/runic-scarf-neck.svg",
  "celestial-scarf": "characters/wardrobe/celestial-scarf.svg",
  "celestial-scarf-neck": "characters/wardrobe/celestial-scarf-neck.svg",
  "sunstone-staff": "characters/wardrobe/sunstone-staff.svg",
  "clockwork-staff": "characters/wardrobe/clockwork-staff.svg",
  "astral-staff": "characters/wardrobe/astral-staff.svg",
  "ember-magic": "characters/wardrobe/ember-magic.svg",
  "aurora-magic": "characters/wardrobe/aurora-magic.svg"
});

// Counts include starter items in category totals; global rewards exclude them.
export function cosmeticCollection(category,stars,loadout,filter="all"){
 const items=COSMETICS.filter(c=>c.category===category);
 const unlocked=items.filter(c=>c.stars<=stars);
 const equipped=unlocked.filter(c=>loadout?.[category]===c.id);
 return {total:items.length,unlocked:unlocked.length,items:filter==="unlocked"?unlocked:filter==="equipped"?equipped:items};
}
