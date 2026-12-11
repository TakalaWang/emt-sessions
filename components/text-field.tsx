import Field, { FieldLabel } from '@/components/smoothui/field'
import Input, { type InputProps } from '@/components/smoothui/input'

// SmoothUI Field + Input：標籤與欄位自動關聯
export function TextField({ label, ...props }: InputProps & { label: string }) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Input className="h-11 border-input bg-card sm:h-10" {...props} />
    </Field>
  )
}
