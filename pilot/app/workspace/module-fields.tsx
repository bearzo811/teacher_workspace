import { modules } from "../../lib/modules";

export function ModuleFields({ selected = [] }: { selected?: readonly string[] }) {
  return <fieldset style={{ margin: "20px 0", padding: 16 }}>
    <legend>選擇班級需要的功能</legend>
    <p>班級、學生名冊、學期與行事曆固定保留。其他功能可不選，之後隨時調整。</p>
    {modules.map(module => <label key={module.id} style={{ display: "block", marginBottom: 12 }}>
      <input type="checkbox" name="modules" value={module.id} defaultChecked={selected.includes(module.id)} /> {module.name}
      <span style={{ display: "block", marginLeft: 24, color: "#475569" }}>{module.description}</span>
    </label>)}
    <p>關閉不刪資料，相關自動獎勵與欠繳限制會停用。電子白板分頁可另外在白板設定調整。</p>
    <p>儲存後，可用入口會出現在工作台；自動獎勵、扣點與商店仍需到各自設定確認開啟。</p>
  </fieldset>;
}
