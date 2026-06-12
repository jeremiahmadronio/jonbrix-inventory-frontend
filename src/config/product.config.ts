export const UNIT_MEASUREMENT_OPTIONS = [
  'Piece',
  'Set',
  'Pair',
  'Box',
  'Pack',
  'Bottle',
  'Can',
  'Liter',
  'Milliliter',
  'Drum',
  'Gallon',
  'Roll',
  'Meter',
  'Foot',
  'Kilogram',
  'Gram',
  'Unit',
  'Service',
] as const;

export type UnitMeasurementOption = (typeof UNIT_MEASUREMENT_OPTIONS)[number];
