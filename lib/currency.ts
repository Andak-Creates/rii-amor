/**
 * Currency utilities for Nigerian Naira (₦)
 */

export function formatNaira(amount: number | string): string {
  if (amount === undefined || amount === null || amount === "") return "₦0";
  const num =
    typeof amount === "string"
      ? parseFloat(amount.replace(/,/g, ""))
      : amount;
  if (isNaN(num)) return "₦0";

  // Standard Naira format without decimal cents unless needed
  return `₦${Math.round(num).toLocaleString("en-US")}`;
}

export function formatNumberWithCommas(value: string | number): string {
  if (!value && value !== 0) return "";
  const str = String(value).replace(/[^0-9.]/g, "");
  const parts = str.split(".");
  // Only allow one decimal point
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (parts.length > 1) {
    return `${integerPart}.${parts[1].slice(0, 2)}`;
  }
  return integerPart;
}

export function parseFormattedNumber(value: string): number {
  if (!value) return 0;
  const clean = String(value).replace(/,/g, "");
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

/**
 * Calculates Paystack fee + ₦500 tech support fee grossed up so merchant gets full baseAmount
 * and Vwindi Tech gets full ₦500.
 *
 * Paystack standard domestic fee in Nigeria:
 * - 1.5% + ₦100 (flat ₦100 fee waived for transactions < ₦2,500)
 * - Capped at ₦2,000 maximum.
 */
export function calculateProcessingFee(baseAmount: number, techFee: number = 500): {
  fee: number;
  total: number;
  paystackFee: number;
} {
  if (baseAmount <= 0) return { fee: 0, total: 0, paystackFee: 0 };

  const target = baseAmount + techFee;

  let total: number;
  // If target >= 124,667, Paystack fee hits ₦2,000 max cap
  if (target >= 124667) {
    total = target + 2000;
  } else if (target < 2500) {
    // Under ₦2,500, the ₦100 flat fee is waived
    total = Math.ceil(target / (1 - 0.015));
  } else {
    total = Math.ceil((target + 100) / (1 - 0.015));
  }

  const fee = total - baseAmount;
  const paystackFee = Math.max(0, fee - techFee);

  return { fee, total, paystackFee };
}


