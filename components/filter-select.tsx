import { SelectField } from '@/components/select-field'

export function FilterSelect(props: {
  name: string
  label: string
  value?: string
  options: readonly (readonly [string, string])[]
}) {
  return <SelectField {...props} placeholder="全部" allowEmpty autoSubmit />
}
