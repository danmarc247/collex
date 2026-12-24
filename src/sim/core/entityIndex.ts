/** Bits of a koota entity number that count entities; world and generation are above them. */
const ENTITY_INDEX_MASK = 0xfffff;

/** The entity's number within its world: the same for the same seed, whatever other worlds are alive. */
export function entityIndex(entity: number): number {
  return entity & ENTITY_INDEX_MASK;
}
