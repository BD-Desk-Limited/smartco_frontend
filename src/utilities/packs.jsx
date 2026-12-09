// A material's pack sizes in use (archived ones are kept on the material for old batches); with a
// branch, only those used there (a pack naming no branches is used at every branch).
export const activePacks = (material, branch = null) =>
  (material?.packs || []).filter(
    (p) =>
      !p.archived &&
      (!branch ||
        !(p.branches || []).length ||
        p.branches.some((b) => String(b?._id ?? b) === String(branch)))
  );

// 'pack of 120 pcs': how many are in one
export const packOf = (quantity, unit = '') =>
  `pack of ${Number(quantity || 0).toLocaleString('en', {
    maximumFractionDigits: 3,
  })}${unit ? ` ${unit}` : ''}`;

// 'Carton (pack of 120 pcs)'
export const packLabel = (pack, unit = '') =>
  `${pack.name} (${packOf(pack.quantity, unit)})`;
