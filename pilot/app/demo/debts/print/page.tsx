import Link from 'next/link';
import {notFound} from 'next/navigation';
import {demoDebtRows,term,day} from '../fixtures';
import {DebtSheets} from '../../../workspace/debts/print/sheets';
import {PrintButton} from '../../../workspace/debts/print/print-button';
export const metadata={title:'全班清單・列印示範',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{student?:string}>}){
 const {student}=await searchParams;
 const rows=demoDebtRows();
 if(student&&!rows.some(row=>row.id===student))notFound();
 const sheets=rows.filter(row=>!student||row.id===student).map(person=>({...person,rows:person.ordered.map(item=>({id:item.id,label:item.label,status:item.status}))}));
 return <main className="debt-print" style={{maxWidth:800,margin:'auto',padding:24}}><nav className="no-print"><Link href="/demo/debts">← 返回預覽</Link> · <PrintButton/><p>{student?'所選學生的列印示範':'全班列印示範，每位學生從新頁開始'}；僅含虛構資料。</p></nav><DebtSheets sheets={sheets} className="示範班級" termName={term.name} from={term.start_date} day={day} preview/></main>;
}
