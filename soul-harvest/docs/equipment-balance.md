# Equipment balance v2

Required level and item power use the same tier: 1, 5, 10, 15, 20, then every five levels. Existing items round down; previously equipped legacy items are capped at the wearer's current tier to avoid breaking saves. New items above player level cannot be equipped. Rarity base power: Common 1.00, Uncommon 1.12, Rare 1.28, Epic 1.50, Legendary 1.95, Mythic 2.55. Level multiplier: 1 + (tier - 1) × 0.055. Weapon power affects actual attacks, not only the card. Armor has slot-specific defense and fixed core secondary stats. Affix pools are slot/family-specific. Mythic pieces grant 8% skill power each (50% combined cap). Defense reduction is DEF/(DEF+60), capped at 65%, before VIT. Set variants are Rare/Epic; Epic set pieces cannot upgrade further. Regional set rolls occur on 20% of eligible gear drops, not 20% of all kills. No set bonus with Legendary/Mythic variants. Existing item identities, sockets, gems, special effects and rarity remain; invalid old affixes convert deterministically and values clamp to new budgets. No enemy HP/attack speed or animation changes in this pass. Card damage is a first-normal-hit range before attributes, armor, criticals and temporary buffs. 

## Crimson Vanguard
crimson_hood, crimson_plate, bloodied_grips, warden_greaves, blood_cape
- 2 pieces: +4 DEF
- 3 pieces: +25 max HP
- 4 pieces: +8% attack damage
- 5 pieces: +8% skill power

## Clockwork Arsenal
brass_helm, chainmail, gilded_gauntlets, iron_greaves, clockwork_cape
- 2 pieces: +4 DEF
- 3 pieces: +5% attack speed
- 4 pieces: +10% reload speed
- 5 pieces: +8% attack damage

## Frozen Choir
frost_crown, glacier_plate, rime_boots, ghost_shroud
- 2 pieces: +4 DEF
- 3 pieces: +20 max mana
- 4 pieces: +12 soul power, +8% skill power
