import Link from 'next/link';
import {HomeShowcase} from './home-showcase';
import {FirstUseProgress} from './components/first-use-progress';
import typography from './workspace/typography.module.css';
import styles from './home.module.css';

export const metadata={title:'Teacher Workspace｜讓班級日常更順手',description:'為國小老師整理聯絡簿、作業繳交與班級日常。用 Google 帳號開始，需要的功能再慢慢加入。'};

export default function Page(){
 return <div className={`${typography.teacher} ${styles.page}`}>
  <a className={styles.skip} href="#main">跳到主要內容</a>
  <header className={styles.header}><Link className={styles.brand} href="/">Teacher Workspace<span>導師工作台</span></Link><Link className={styles.guide} href="/guide">使用說明</Link></header>
  <div className={styles.progress}><FirstUseProgress current={1}/></div>
  <main id="main" className={styles.main}>
   <section className={styles.hero} aria-labelledby="intro-title">
    <div className={styles.intro}><p className={styles.eyebrow}>給國小老師的班級工作台</p><h1 id="intro-title"><span className={styles.fullTitle}>聯絡簿、作業、值日，<br/>在這裡一起整理。</span><span className={styles.shortTitle}>班級日常，一起整理。</span></h1><p className={styles.lead}>寫聯絡簿、檢查誰還沒交、安排值日工作。每天要處理的事，在同一個地方完成。</p><div className={styles.actions}><Link className={styles.primary} href="/login">使用 Google 帳號開始</Link></div><p className={styles.caption}>先建立班級與名冊，需要的功能再慢慢加入。</p></div>
    <HomeShowcase/>
   </section>
  </main>

 </div>;
}
