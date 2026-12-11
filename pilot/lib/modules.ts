export const modules = [
 {id:"life_tasks",name:"生活任務",description:"打掃、刷牙與自行新增的生活習慣。"},
 {id:"periodic_checks",name:"定期檢核",description:"護照、閱讀、讀報與自行安排的週期項目。"},
  {id:"checklists",name:"自訂任務與檢核",description:"自行設定生活任務與每日、每週、每月檢核。"},
  {id:"collections",name:"收件清單",description:"追蹤回條、物品與收費是否收到。"},
  {id:"seating",name:"座位與分組",description:"安排座位、分組與列印。"},
  {id:"notes",name:"追蹤備忘",description:"只有老師能查看的追蹤紀錄。"},
  { id: "homework", name: "聯絡簿與作業", description: "安排每日聯絡事項，追蹤作業繳交與訂正。" },
  { id: "routines", name: "每日任務", description: "追蹤打掃、刷牙等生活任務。" },
  { id: "duty", name: "值日工作", description: "分配及輪替班級工作。" },
  { id: "passport", name: "護照", description: "追蹤學校自訂的每週背誦任務。" },
  { id: "reading", name: "閱讀／讀報", description: "追蹤每月閱讀心得與讀報。" },
  { id: "rewards", name: "金幣與商店", description: "完成任務累積金幣，兌換商品並管理背包。" },
] as const;
export type ModuleId = typeof modules[number]["id"] | "contact" | "shop" | "backpack" | "levels" | "base";
export function validateModules(values: unknown[]): ModuleId[] | null {
  if (values.some(value => typeof value !== "string" || ![...modules.map(module=>module.id),"contact","shop","backpack","levels","base"].includes(value))) return null;
  return [...modules.map(module=>module.id),"contact","shop","backpack","levels","base"].filter(id=>values.includes(id)) as ModuleId[];
}
// A missing configuration is not consent to enable optional modules.
export function moduleEnabled(selected: readonly string[] | null | undefined, id: ModuleId) {
  if(id==="contact")return selected?.includes("contact")===true||(!selected?.includes("contact")&&!selected?.includes("base")&&selected?.includes("homework")===true);
  if(["shop","backpack","levels"].includes(id)&&!selected?.includes("contact")&&!selected?.includes("base"))return selected?.includes("rewards")===true;
  return selected?.includes(id) === true;
}
