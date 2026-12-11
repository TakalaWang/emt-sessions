import { COUNTIES } from '@/lib/counties'
import { LEVEL_LABEL } from '@/lib/types'
import { TextField } from '@/components/text-field'
import { SelectField } from '@/components/select-field'
import { todayTaipei } from '@/lib/dates'

// 訂閱表單與管理頁共用的證照欄位
export function CertFields(props: { level?: string; expiry?: string; county?: string }) {
  return (
    <>
      <SelectField
        label="證照級別"
        name="level"
        value={props.level}
        placeholder="請選擇"
        required
        options={Object.entries(LEVEL_LABEL).map(([v, t]) => [v, `${t}救護技術員（${v}）`] as const)}
      />
      <TextField label="證照到期日" type="date" name="expiry_date" required min={todayTaipei(new Date())} defaultValue={props.expiry} />
      <SelectField label="縣市" tip="提醒信會附上這個縣市近期的繼續教育場次" name="county" value={props.county} placeholder="請選擇" required options={COUNTIES.map((c) => [c, c] as const)} />
    </>
  )
}
