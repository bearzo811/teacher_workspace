import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../../lib/supabase";
import {moduleEnabled} from "../../../../lib/modules";
import {Submit} from "../../submit";
import {configureHomeworkRewards} from "./actions";
export const dynamic="force-dynamic";
export default async function HomeworkAutomation({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED==='true'&&process.env.PILOT_REWARD_RULES_ENABLED==='true')redirect('/workspace/rewards/rules#homework');
 if(process.env.PILOT_HOMEWORK_REWARDS_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"rewards");const homework=classroom&&moduleEnabled(classroom.enabled_modules,"homework");
 const [settings,rules]=enabled?await Promise.all([
  client.from("pilot_homework_reward_settings").select("enabled").eq("class_id",classroom.id).maybeSingle(),
  client.from("pilot_reward_rules").select("version").eq("class_id",classroom.id).maybeSingle(),
 ]):[null,null];
 const unavailable=classes.error||settings?.error||rules?.error;
 return <main style={{maxWidth:1000,margin:"auto",padding:24,lineHeight:1.8}}><Link href="/workspace">← 返回工作台</Link><h1>作業完成自動獎勵</h1><p>{classroom?.name}</p>
 {params.notice==="saved"&&<p role="status">本班作業獎勵設定已儲存。</p>}{params.error&&<p role="alert">未能儲存。請檢查本班模組、已確認規則及確認勾選。</p>}
 {unavailable?<p role="alert">資料讀取失敗，不提供操作。</p>:!enabled?<p>請先開啟金幣與商店模組。</p>:<>
 <h2>目前：{settings?.data?.enabled?"已啟用":"未啟用"}</h2><p>須先<Link href="/workspace/rewards/rules">確認本班獎勵規則</Link>。只有金幣，不給 XP。</p>
 <ul><li>只有老師新改為「已完成」才給完成獎勵；待確認、未訂正完成雖算已交，仍不給完成獎勵。</li><li>以台灣實際完成日判定：繳交日當天及之前採準時額度，之後採補交額度。不是依畫面目前查看的日期。</li><li>不批次追補原本已完成的紀錄，重送不重複。退回任一未完成狀態會回沖。</li><li>第一次計獎保存規則版本及繳交日；重新完成按新的實際完成日重算原規則，不透過更改期限多領。</li><li>關閉後不發新獎勵，取消先前獎勵仍回沖。停用作業不回收已合法獲得的完成獎勵。</li><li>未交扣點須在專用設定另行確認啟用；配對白板只能登記待確認，不能代替老師給完成獎勵。</li></ul>
 {!homework&&<p>作業模組未開啟，目前只能關閉自動獎勵。</p>}{!rules?.data&&<p>尚未確認班級規則，不可啟用。</p>}
 <form action={configureHomeworkRewards}><input type="hidden" name="classId" value={classroom!.id}/><p><label><input type="checkbox" name="enabled" value="yes" defaultChecked={Boolean(settings?.data?.enabled&&homework)} disabled={!homework||!rules?.data}/>啟用本班作業完成金幣</label></p><p><label><input type="checkbox" name="confirm" value="yes" required/>我了解以上規則並確認這次設定。</label></p><Submit>確認儲存啟用狀態</Submit></form><p><Link href="/workspace/rewards">查看金幣與 XP 帳本</Link> · <Link href="/workspace/homework">管理作業</Link></p>
 </>}
 </main>;
}
