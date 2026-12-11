'use client'

// 勾選即送出的篩選開關
export function AutoSubmitCheckbox({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex h-11 cursor-pointer items-center gap-2 text-sm font-medium sm:h-10">
      <input
        type="checkbox"
        name={name}
        value="1"
        defaultChecked={checked}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  )
}
