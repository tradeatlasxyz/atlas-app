/**
 * Formatting utilities for USD values using significant digits
 */

/**
 * Formats a number with significant digits and removes trailing zeros
 * @param value The number to format
 * @param maxDecimals Maximum decimal places to consider
 * @returns Formatted string without trailing zeros
 */
function formatWithSignificantDigits(value: number, maxDecimals: number): string {
  if (value === 0) return "0";
  
  // Format with max decimals, then remove trailing zeros after decimal point
  const formatted = value.toFixed(maxDecimals);
  // Only remove trailing zeros if there's a decimal point
  return formatted.includes(".") ? formatted.replace(/\.?0+$/, "") : formatted;
}

/**
 * Formats a USD value with appropriate significant digits
 * @param value The dollar amount to format
 * @param minSignificantDigits Minimum number of significant digits (default: 2)
 * @returns Formatted string with $ prefix and thousand separators
 */
export function formatUSD(value: number, minSignificantDigits: number = 2): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }
  
  const absValue = Math.abs(value);
  let maxDecimals = 2;
  
  // Adjust decimal places based on magnitude
  if (absValue >= 1000) {
    // For values >= $1,000: typically whole numbers or 1-2 decimals
    maxDecimals = absValue >= 10000 ? 0 : 2;
  } else if (absValue >= 1) {
    // For values $1-$999: 0-2 decimals
    maxDecimals = 2;
  } else {
    // For values < $1: preserve more precision
    maxDecimals = 4;
  }
  
  const formatted = formatWithSignificantDigits(value, maxDecimals);
  const numValue = Number.parseFloat(formatted);
  
  // Use toLocaleString for thousand separators
  return `$${numValue.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 10,
  })}`;
}

/**
 * Formats a price (entry/exit prices) with appropriate significant digits
 * Typically used for cryptocurrency prices which can be large
 * @param value The price value
 * @returns Formatted string with $ prefix
 */
export function formatPrice(value: number | undefined): string {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return "—";
  }
  
  const absValue = Math.abs(value);
  let maxDecimals = 4;
  
  // For prices, adjust decimal places based on magnitude
  if (absValue >= 10000) {
    // Large prices (e.g., BTC): typically whole numbers or 1-2 decimals
    // Examples: $62,000 or $62,500.50
    maxDecimals = absValue >= 100000 ? 0 : 2;
  } else if (absValue >= 1000) {
    // Medium prices: 2-4 decimals
    maxDecimals = 2;
  } else if (absValue >= 1) {
    // Smaller prices: 2-4 decimals
    maxDecimals = 2;
  } else {
    // Very small prices: preserve precision
    maxDecimals = 4;
  }
  
  const formatted = formatWithSignificantDigits(value, maxDecimals);
  const numValue = Number.parseFloat(formatted);
  
  return `$${numValue.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 10,
  })}`;
}

/**
 * Formats a profit/loss value with appropriate significant digits
 * Preserves cents when meaningful (e.g., $82.50 vs $180)
 * @param value The PnL value
 * @returns Formatted string with $ prefix
 */
export function formatPnL(value: number | undefined): string {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return "—";
  }
  
  const absValue = Math.abs(value);
  let maxDecimals = 2;
  
  // For PnL, adjust decimal places based on magnitude
  if (absValue >= 1000) {
    // Large PnL: typically whole numbers (e.g., $1,800)
    maxDecimals = absValue >= 10000 ? 0 : 2;
  } else if (absValue >= 100) {
    // Medium PnL: preserve cents if meaningful (e.g., $180 or $180.50)
    maxDecimals = 2;
  } else if (absValue >= 1) {
    // Small PnL: preserve cents (e.g., $82.50)
    maxDecimals = 2;
  } else {
    // Very small PnL: preserve precision
    maxDecimals = 3;
  }
  
  const formatted = formatWithSignificantDigits(value, maxDecimals);
  const numValue = Number.parseFloat(formatted);
  
  return `$${numValue.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 10,
  })}`;
}
