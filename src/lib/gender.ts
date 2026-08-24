export type GenderValue = 'male' | 'female' | 'other'

export const GENDER_OPTIONS: ReadonlyArray<{ value: GenderValue; label: string }> = [
  { value: 'male', label: '男' },
  { value: 'female', label: '女' },
  { value: 'other', label: '其他' },
]

const GENDER_ALIASES: Readonly<Record<string, GenderValue>> = {
  male: 'male',
  female: 'female',
  other: 'other',
  男: 'male',
  女: 'female',
  其他: 'other',
}

const GENDER_LABELS: Readonly<Record<GenderValue, string>> = {
  male: '男',
  female: '女',
  other: '其他',
}

export function normalizeGender(value: string | null | undefined): GenderValue | null {
  if (!value) return null
  return GENDER_ALIASES[value.trim().toLowerCase()] ?? null
}

export function getGenderLabel(value: string | null | undefined): string {
  const normalized = normalizeGender(value)
  return normalized ? GENDER_LABELS[normalized] : '未填写'
}
