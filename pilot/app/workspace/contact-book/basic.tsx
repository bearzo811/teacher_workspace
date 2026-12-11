import {ContactCollections} from './collections';
import React from 'react';
import {contactAssignmentSetupUrl} from '../../../lib/feature-setup';
import Link from 'next/link';
import {workspaceContext} from '../../../lib/workspace-context';
import {BasicContactEditor} from './basic-editor';
import {AutoQueryForm} from '../auto-query-form';
import styles from './contact-book.module.css';
import ui from './visual.module.css';
export async function BasicContact({day,compact=false}:{day:string;compact?:boolean}){
 const {client,classroom}=await workspaceContext();const entry=await client.from('pilot_contact_entries').select('content,version').eq('class_id',classroom!.id).eq('day',day).maybeSingle();
 const editor=entry.error?<p role="alert">聯絡事項無法載入，請重新整理後再編輯。</p>:<BasicContactEditor visual key={day} classId={classroom!.id} day={day} content={entry.data?.content??''} version={entry.data?.version??0}/>;
 if(compact)return <details className={styles.panel} open={!!entry.data?.content}><summary>其他聯絡事項（不列入作業檢核）</summary>{editor}</details>;
 return <main className={`${styles.page} ${ui.visual}`}><header className={styles.heading}><h1>聯絡簿</h1></header><AutoQueryForm className={`${styles.dateBar} ${ui.liveDate}`}><label>日期 <input type="date" name="day" defaultValue={day} required min="2000-01-01" max="2100-12-31"/></label></AutoQueryForm><div className={ui.columns}><section className={`${styles.panel} ${ui.panel} ${ui.livePanel}`}><h2>作業項目</h2><Link href={contactAssignmentSetupUrl(day)}>＋ 新增作業</Link><ContactCollections room={classroom!.id} day={day} due={null} enabled={classroom!.enabled_modules.includes('collections')}/></section><section className={`${styles.panel} ${ui.panel} ${ui.livePanel}`}><h2>叮嚀／備註</h2>{editor}</section></div></main>;
}
