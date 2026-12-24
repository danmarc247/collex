/** Types of the two measuring functions that tests use. `picture` is a path or the bytes of a picture file. */
export function meanOf(picture: string | Uint8Array): Promise<number[]>;
export function seamOf(picture: string | Uint8Array): Promise<number>;
