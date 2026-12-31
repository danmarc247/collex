## MODIFIED Requirements

### Requirement: Zone material is independent of enemy count
Each campaign floor SHALL budget Scrip, tape and redactions for 474 normal enemies in Sector I or 512 elsewhere, plus 14 elites, regardless of population. Before level 25 ordinary gear rolls SHALL use 4.5% of the table in Sector I, 2.1% in Sector II and 4.5% from level 13 zones. From level 25 they use 0.6% and Sectors III–V target up to 23 elite rolls across a zone. First-time paid elites in Sectors I and II SHALL give at least Uncommon and Rare respectively. A zone boss SHALL give at least one Epic in Sector I or Legendary in later sectors even before normal unlocks. Artifacts SHALL never be guaranteed, including by pity, milestones, trophies or the finale. From level 25 every enemy rank can roll one, with increasing chances by rank. The aim is one to two per full campaign including the final fight.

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
- **THEN** a lower roll rises to its sector minimum while a higher natural roll survives, and no dry spell or first clear forces an Artifact
