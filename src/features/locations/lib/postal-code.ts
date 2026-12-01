/** The API requires a postal code, so a blank one is stored as one of these. */
const PLACEHOLDER_POSTAL_CODES = new Set(["0000", "00000"]);

/** The postal code to show, or an empty string for a stored placeholder. */
export const displayPostalCode = (zipCode: string | null | undefined): string => {
  const value = zipCode?.trim() ?? "";
  return PLACEHOLDER_POSTAL_CODES.has(value) ? "" : value;
};
