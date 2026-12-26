/**
 * Convert integer paise to rupees (number with 2 decimal places).
 */
export function paiseToRupees(paise: number): number {
  if (!Number.isInteger(paise)) {
    throw new Error('Money amount in paise must be an integer');
  }
  return Number((paise / 100).toFixed(2));
}

/**
 * Format integer paise as Indian Rupee display string, e.g. "Rs. 800.00".
 */
export function formatRupees(paise: number): string {
  return `Rs. ${paiseToRupees(paise).toFixed(2)}`;
}
