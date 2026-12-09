export type IndicatorCell = {
  specialtyId: string | null
  professionalId: string | null
  modality: string | null
  status: string | null
  specialtyLabel: string | null
  professionalLabel: string | null
  count: number
  subjects: number
}
export type IndicatorSnapshot = {
  cells: IndicatorCell[]
  eligibleMinutes: number
  occupiedMinutes: number
  capacityKnown: boolean
}
export type IndicatorMetric = {
  value: number | null
  denominator: number | null
  suppressed: boolean
  insufficientData: boolean
}

export function indicatorMetric(
  numerator: number,
  denominator: number,
  suppressed: boolean,
  ratio = true,
): IndicatorMetric {
  if (suppressed)
    return {
      value: null,
      denominator: null,
      suppressed: true,
      insufficientData: false,
    }
  if (denominator <= 0)
    return {
      value: null,
      denominator: null,
      suppressed: false,
      insufficientData: true,
    }
  return {
    value: ratio ? numerator / denominator : numerator,
    denominator,
    suppressed: false,
    insufficientData: false,
  }
}
export function indicatorPrivacy(
  cells: IndicatorCell[],
  minimum: number | null,
) {
  // Check the entire period before filtering, including status and dimension complements.
  const suppressed =
    cells.length > 0 &&
    (minimum === null || cells.some((row) => row.subjects < minimum))
  return {
    suppressed,
    reason: suppressed
      ? minimum === null
        ? ('policy_pending' as const)
        : ('small_group' as const)
      : null,
  }
}
export function sumIndicatorCounts(cells: IndicatorCell[]) {
  return cells.reduce((total, row) => total + row.count, 0)
}
