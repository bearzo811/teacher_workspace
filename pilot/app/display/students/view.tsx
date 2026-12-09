import {moduleEnabled} from '../../../lib/modules';
import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {rewardLevel} from '../../../lib/rewards';
export type Points={enabled:boolean;enabled_modules?:string[];rules_confirmed:boolean;level_base_xp:number;shop_open:boolean;students:{id:string;seat:number;name:string;coin_net:number;xp_total:number}[]};
export function PointsView({data}:{data:Points}){
 const rewards=data.enabled_modules?moduleEnabled(data.enabled_modules,'rewards'):true,levels=data.enabled_modules?moduleEnabled(data.enabled_modules,'levels'):true,backpack=data.enabled_modules?moduleEnabled(data.enabled_modules,'backpack'):true;
 const card={minHeight:0,minWidth:0,overflowY:'auto' as const,lineHeight:1.2,border:'1px solid #475569',borderRadius:12,padding:'clamp(8px,.8vw,20px)',background:'#111e33'};
 return <main style={{height:'100%',boxSizing:'border-box',padding:'clamp(12px,1vw,24px)',display:'flex',flexDirection:'column',gap:12,background:'#071020',color:'#eef5ff',fontSize:displayText('clamp(14px,1vw,32px)')}}>
 <header style={{flexShrink:0,display:'flex',alignItems:'center',gap:24}}><h1 style={{fontSize:displayText('clamp(24px,1.8vw,44px)'),margin:'4px 0'}}>個人資訊</h1></header>
 {!data.enabled?<p>本班尚未使用金幣與背包功能。</p>:<section aria-label="學生點數卡片" style={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:`repeat(${Math.max(1,Math.min(data.students.length>9?5:3,data.students.length))},minmax(0,1fr))`,overflowY:'auto',gridAutoRows:data.students.length>20?'minmax(180px,1fr)':'minmax(0,1fr)',gap:'clamp(8px,.8vw,20px)'}}>
 {data.students.map(s=>{const progress=rewardLevel(s.xp_total,data.level_base_xp);return <Link key={s.id} href={backpack&&process.env.PILOT_DISPLAY_BACKPACK_ENABLED==='true'?`/display/backpack?student=${s.id}`:'/display'} style={{...card,color:'inherit',textDecoration:'none',display:'flex',flexDirection:'column',justifyContent:'space-between',gap:16}}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'start',gap:8}}><strong style={{fontSize:displayText('clamp(24px,1.8vw,68px)'),overflowWrap:'anywhere'}}>{s.seat} {s.name}</strong>{levels&&<span style={{fontSize:displayText('clamp(20px,1.2vw,46px)'),whiteSpace:'nowrap',color:'#c4b5fd'}}>Lv.{progress?.level??1}</span>}</div>
 <div>{levels&&<><p style={{margin:'12px 0',fontSize:displayText('clamp(18px,1.1vw,42px)')}}>XP {progress?.currentXp??0}／{progress?.requiredXp??data.level_base_xp}</p><div role="progressbar" aria-label={`${s.name}等級進度`} aria-valuenow={progress?.percent??0} aria-valuemin={0} aria-valuemax={100} style={{width:'100%',height:'clamp(14px,.8vw,30px)',background:'#334155',borderRadius:8,overflow:'hidden'}}><div style={{width:`${progress?.percent??0}%`,height:'100%',background:'#a78bfa'}}/></div></>}{rewards&&<p style={{color:'#fde68a',fontSize:displayText('clamp(30px,2.5vw,96px)'),fontWeight:700,margin:'4px 0 0'}}>{Math.max(0,s.coin_net)} 金幣</p>}{!rewards&&<p>查看背包</p>}</div>
 </Link>;})}

 </section>}</main>;
}
