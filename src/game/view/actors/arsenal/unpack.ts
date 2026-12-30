/**
 * Reads the models of `arsenal.kit`. scripts/forge-arsenal.mjs writes every property of the corners as a row of its
 * own, each number as the step from the one before, high bytes before low bytes: a third less to download.
 */
/** Columns of a corner: place x y z, normal x y z, paint, place on the sheet u v. */
const WIDTHS = [2, 2, 2, 1, 1, 1, 1, 2, 2] as const;
const CORNER = WIDTHS.reduce<number>((sum, width) => sum + width, 0);

function bytes(text: string): Uint8Array {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** One array per column, 16 bits signed for places, 8 bits signed for normals, unsigned for the rest. */
export function unpackCorners(text: string): readonly Int32Array[] {
  const from = bytes(text);
  const count = from.length / CORNER;
  let at = 0;
  return WIDTHS.map((width, column) => {
    const out = new Int32Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      const high = from[at + i] as number;
      if (width === 1) value = (value + high) & 0xff;
      else {
        const step = (high << 8) | (from[at + count + i] as number);
        value = (value + ((step >> 1) ^ -(step & 1))) & 0xffff;
      }
      out[i] = column < 3 ? (value << 16) >> 16 : column < 6 ? (value << 24) >> 24 : value;
    }
    at += count * width;
    return out;
  });
}

/** Corner numbers, three per triangle. Stored as the distance to the next corner that was not used yet. */
export function unpackFaces(text: string): Uint16Array {
  const from = bytes(text);
  const count = from.length / 2;
  const out = new Uint16Array(count);
  let next = 0;
  for (let i = 0; i < count; i++) {
    const corner = next - (((from[i] as number) << 8) | (from[count + i] as number));
    if (corner === next) next++;
    out[i] = corner;
  }
  return out;
}
