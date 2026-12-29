export interface SlabInput {
  id?: string;
  minQty: number | string;
  maxQty?: number | string | null;
  price: number | string;
}

/**
 * Same rules the server enforces (server/utils/moq.js). Returns an error
 * message, or null when the list is fine. Used by the product form and the
 * variant card so a bad slab is caught before it is ever sent.
 */
export function validateSlabList(slabs: SlabInput[]): string | null {
  const parsed = slabs.map((s, i) => ({
    n: i + 1,
    minQty: Number(s.minQty),
    maxQty:
      s.maxQty === null || s.maxQty === undefined || s.maxQty === ""
        ? null
        : Number(s.maxQty),
    price: Number(s.price),
  }));

  for (const s of parsed) {
    if (!Number.isInteger(s.minQty) || s.minQty < 1)
      return `Slab ${s.n}: minimum quantity must be at least 1`;
    if (s.maxQty !== null && (!Number.isInteger(s.maxQty) || s.maxQty < s.minQty))
      return `Slab ${s.n}: maximum quantity must be greater than or equal to the minimum`;
    if (!Number.isFinite(s.price) || s.price <= 0)
      return `Slab ${s.n}: price must be greater than 0`;
  }

  const sorted = [...parsed].sort((a, b) => a.minQty - b.minQty);
  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    if (cur.maxQty === null || cur.maxQty >= next.minQty) {
      return `Slabs ${cur.n} and ${next.n} overlap. Quantity ranges must not overlap, and only the last slab can have no maximum.`;
    }
  }
  return null;
}
