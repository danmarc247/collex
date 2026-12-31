# zone-loot Specification

## Purpose

Keep the amount of material earned from a campaign Zone consistent as its enemy population changes.

## Requirements

### Requirement: Zone material is independent of enemy count
Each campaign floor SHALL budget Scrip, tape and redactions for 474 normal enemies in Sector I or 512 elsewhere, plus 14 elites, regardless of population. Before level 25 ordinary gear rolls SHALL use 4.5% of the table in Sector I, 2.1% in Sector II and 4.5% from level 13 zones. From level 25 they use 0.6% and Sectors III–V target up to 23 elite rolls across a zone. First-time paid elites in Sectors I and II SHALL give at least Uncommon and Rare respectively. A zone boss SHALL give at least one Epic in Sector I or Legendary in later sectors even before normal unlocks. The only guaranteed Artifact SHALL be the extra story victory reward in the finale. Neither pity, zone milestones nor optional trophies guarantee one. From level 25 every enemy rank can roll one, with increasing chances by rank. The aim is one to two per full campaign including the final fight.

#### Scenario: Same material with fewer enemies
- **WHEN** a campaign floor is built
- **THEN** the material factors of its normal enemies add up to the reference number, those of its elites to 14

#### Scenario: Items and material follow their own factor, stims none
- **WHEN** 12,000 kills are rolled with material factor 2.8 and item factor 1, and 12,000 without factors
- **THEN** Scrip, tape and redactions are about 2.8 times as many, and items and stims are the same

#### Scenario: Bosses and summons
- **WHEN** the Zone boss or a summoned enemy dies
- **THEN** its item and material factors are 1

#### Scenario: Campaign gear pacing
- **WHEN** a starter halberd character clears the fifteen zones and equips improvements along the way
- **THEN** roughly one item in ten improves the build across representative runs, with a higher upgrade share early and about two thirds of a forty-slot bag per late run

#### Scenario: Rank rewards
- **WHEN** a paid elite or boss drops equipment
- **THEN** a lower roll rises to its sector minimum while a higher natural roll survives, and no dry spell or regular zone clear forces an Artifact

### Requirement: Campaign boss gear addresses a gap
After rarity selection, at most one ordinary tier 1–3 equipment drop from a campaign zone boss SHALL target the slot with the lowest best owned item level across bag and equipment, preferring missing slots. It SHALL retain its ID, tier and level. If every slot already meets the reward level, the roll SHALL remain unchanged. Other drops and signature rewards SHALL remain independent.

#### Scenario: Boss gear fills gaps without displacing relics
- **WHEN** a boss rolls ordinary gear and a player has a missing or underlevelled slot
- **THEN** one ordinary piece targets that gap, leaving the inventory, other drops and relics untouched
