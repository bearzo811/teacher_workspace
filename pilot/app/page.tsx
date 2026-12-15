import Link from 'next/link';
import {FirstUseProgress} from './components/first-use-progress';
import typography from './workspace/typography.module.css';
import styles from './home.module.css';

export const metadata={title:'Teacher Workspace｜讓班級日常更順手',description:'為國小老師整理聯絡簿、作業繳交與班級日常。用 Google 帳號開始，需要的功能再慢慢加入。'};

export default function Page(){
 return <div className={`${typography.teacher} ${styles.page}`}>
  <a className={styles.skip} href="#main">跳到主要內容</a>
  <header className={styles.header}><Link className={styles.brand} href="/">Teacher Workspace<span>導師工作台</span></Link><span className={styles.trial}>開放試用中</span></header>
  <div className={styles.progress}><FirstUseProgress current={1}/></div>
  <main id="main" className={styles.main}>
   <section className={styles.hero} aria-labelledby="intro-title">
    <div className={styles.intro}><p className={styles.eyebrow}>給國小老師的班級工作台</p><h1 id="intro-title">聯絡簿、作業、值日，<br/>在這裡一起整理。</h1><p className={styles.lead}>寫聯絡簿、檢查誰還沒交、安排值日工作。每天要處理的事，在同一個地方完成。</p><div className={styles.actions}><Link className={styles.primary} href="/login">使用 Google 帳號開始</Link></div><p className={styles.caption}>先建立班級與名冊，需要的功能再慢慢加入。</p></div>
    <figure className={styles.preview}><figcaption>工作台示意 · 虛構內容</figcaption><div className={styles.previewHeading}><h2>今日工作台</h2><span>班級日常</span></div><dl className={styles.example}><div><dt>聯絡簿</dt><dd>明天記得帶水壺、美勞用具。</dd></div><div><dt>作業繳交</dt><dd><span>國語習作 12–15頁</span><span className={styles.state}>待老師確認</span></dd></div><div><dt>值日工作</dt><dd>掃地、擦黑板、餐桶，每個人知道自己的工作。</dd></div></dl></figure>
   </section>
  </main>
  <footer className={styles.footer}><p>老師在電腦管理，學生在教室大屏使用。</p><Link href="/guide">使用說明</Link></footer>
 </div>;
}
