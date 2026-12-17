/**
 * Shared store contact, delivery and legal template details for `/contact`, `/privacy` and `/terms`.
 * Replace EVERY bracketed placeholder with your business details before publishing so shoppers
 * never see a half-filled mix. Do not put secrets or private credentials here.
 */
export const STORE_DETAILS = {
  /** Shared across the footer, `/contact` and `/terms` so delivery fee wording never disagrees. */
  deliveryFeeNote: 'Cash on delivery. Delivery fee is charged on delivery.',
  effectiveDate: '[Effective Date]',
  businessAddress: '[Business Address]',
  contact: '[Contact Email or Phone]',
  retentionPeriod: '[Retention Period]',
  confirmationAttemptPolicy: '[Confirmation Attempt Policy]',
  deliveryAreaAndFee: '[Delivery Area and Fee Terms]',
  estimatedDeliveryTimeframe: '[Estimated Delivery Timeframe]',
  missedDeliveryPolicy: '[Missed Delivery Policy]',
  cancellationPolicy: '[Cancellation Window and Process]',
  returnAndExchangePolicy: '[Return and Exchange Policy]',
  governingLaw: '[Governing Law / Jurisdiction]',
} as const;

/** Keys in `STORE_DETAILS` that hold template placeholders meant to be replaced per shop. */
export const TEMPLATE_PLACEHOLDER_KEYS = [
  'effectiveDate',
  'businessAddress',
  'contact',
  'retentionPeriod',
  'confirmationAttemptPolicy',
  'deliveryAreaAndFee',
  'estimatedDeliveryTimeframe',
  'missedDeliveryPolicy',
  'cancellationPolicy',
  'returnAndExchangePolicy',
  'governingLaw',
] as const;
