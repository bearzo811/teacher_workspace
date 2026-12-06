import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {shopLimits} from "../../../lib/shop";
import type {ShopItem} from "./fields";
import LegacyShop from "./legacy";
import {ShopReview} from "./review";
import styles from "./review.module.css";
export const dynamic="force-dynamic";
export default async function Shop({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=="true")return LegacyShop({searchParams});
 if(process.env.PILOT_SHOP_CATALOG_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");
 const enabled=classroom&&(moduleEnabled(classroom.enabled_modules,"shop")||moduleEnabled(classroom.enabled_modules,"backpack"));
 const products=enabled?await client.from("pilot_shop_items").select("id,name,icon,kind,description,price,min_level,stock,archived,version").eq("class_id",classroom.id).order("min_level",{ascending:false}).order("price",{ascending:false}).order("name").order("id").range(0,shopLimits.retained):null;
 const purchase=process.env.PILOT_PURCHASE_ENGINE_ENABLED==='true'&&moduleEnabled(classroom?.enabled_modules,'shop');
 const [settings,rules]=enabled&&purchase?await Promise.all([client.from('pilot_shop_settings').select('is_open,version').eq('class_id',classroom.id).maybeSingle(),client.from('pilot_reward_rules').select('version').eq('class_id',classroom.id).maybeSingle()]):[null,null];
 const opening=purchase?{is_open:!!settings?.data?.is_open,version:settings?.data?.version??0,rulesConfirmed:!!rules?.data,unavailable:!!(settings?.error||rules?.error)}:undefined;
 const unavailable=classes.error||products?.error||(products?.data?.length??0)>shopLimits.retained;
 const items=(products?.data??[]) as ShopItem[];
 return <main className={styles.page}><nav className={styles.links} aria-label="商店管理">{process.env.PILOT_BACKPACK_ENABLED==='true'&&<Link href="/workspace/backpacks">學生背包</Link>}{purchase&&<><Link href="/workspace/shop/receipts">交易紀錄</Link></>}</nav>{params.notice==='saved'&&<p role="status">已儲存。</p>}{params.error&&<p role="alert" className={styles.error}>未能儲存，請核對最新紀錄。</p>}{unavailable?<p role="alert">商品資料暫時無法載入。</p>:!enabled?<p>請先開啟金幣與商店模組。</p>:<ShopReview classId={classroom!.id} items={items} opening={opening}/>}</main>;
}
