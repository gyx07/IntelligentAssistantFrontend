function mainlandPhoneDigits(value: string) {
  const compact = value.trim().replace(/[\s()-]/g, '')
  if (compact.startsWith('+86')) return compact.slice(3)
  if (compact.startsWith('0086')) return compact.slice(4)
  if (compact.startsWith('86') && compact.length === 13) return compact.slice(2)
  return compact
}

export function isValidMainlandPhone(value: string) {
  return /^1[3-9]\d{9}$/.test(mainlandPhoneDigits(value))
}

export function maskPhoneNumber(value: string) {
  const digits = mainlandPhoneDigits(value)
  if (!/^1[3-9]\d{9}$/.test(digits)) return value
  return `+86 ${digits.slice(0, 3)} **** ${digits.slice(-4)}`
}
