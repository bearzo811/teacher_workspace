'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {featureCatalog} from '../../../../lib/module-catalog';
import {validDate} from '../../../../lib/calendar';
import {contactAssignmentSetupUrl,featureSetupUrl} from '../../../../lib/feature-setup';
export function FeatureSetupReturn(){const params=useSearchParams(),feature=featureCatalog.find(row=>row.id===params.get('setup'));if(!feature)return null;return <nav aria-label="接續功能設定" style={{padding:'8px 16px',fontSize:'var(--teacher-text-caption,14px)',background:'var(--teacher-table-head,#edf2fa)',borderBottom:'1px solid var(--teacher-line,#d8dee8)'}}><Link href={feature.id==='contact'&&params.get('task')==='assignment'&&validDate(params.get('contactDay')??'')?contactAssignmentSetupUrl(params.get('contactDay')!):featureSetupUrl(feature.id)} style={{display:'inline-flex',alignItems:'center',minHeight:32}}>← 返回{feature.name}設定</Link></nav>;}
