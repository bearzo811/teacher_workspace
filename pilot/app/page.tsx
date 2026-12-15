import Link from 'next/link';
import typography from './workspace/typography.module.css';
import styles from './home.module.css';

export const metadata={title:'Teacher Workspace｜讓班級日常更順手',description:'為國小老師整理聯絡簿、作業繳交與班級日常。用 Google 帳號開始，需要的功能再慢慢加入。'};

export default function Page(){
 return <div className={`${typography.teacher} ${styles.page}`}>
  <a className={styles.skip} href="#main">跳到主要內容</a>
  <header className={styles.header}><Link className={styles.brand} href="/">Teacher Workspace<span>導師工作台</span></Link><nav aria-label="首頁導覽"><Link href="/login">老師登入</Link></nav></header>
  <main id="main" className={styles.main}>
   <section className={styles.hero} aria-labelledby="intro-title">
    <div className={styles.intro}><p className={styles.eyebrow}>給國小老師的班級工作台</p><h1 id="intro-title">聯絡簿、作業、值日，<br/>在這裡一起整理。</h1><p className={styles.lead}>寫聯絡簿、檢查誰還沒交、安排值日工作。每天要處理的事，在同一個地方完成。</p><div className={styles.actions}><Link className={styles.primary} href="/login">使用 Google 帳號開始</Link><Link className={styles.secondary} href="/demo/start">先試用看看</Link></div><p className={styles.caption}>先建立班級與名冊，需要的功能再慢慢加入。</p></div>
    <figure className={styles.preview}><figcaption>工作台示意 · 虛構內容</figcaption><div className={styles.previewHeading}><h2>今日工作台</h2><span>班級日常</span></div><dl className={styles.example}><div><dt>聯絡簿</dt><dd>明天記得帶水壺、美勞用具。</dd></div><div><dt>作業繳交</dt><dd><span>國語習作 12–15頁</span><span className={styles.state}>待老師確認</span></dd></div><div><dt>值日工作</dt><dd>掃地、擦黑板、餐桶，每個人知道自己的工作。</dd></div></dl><p className={styles.previewNote}>老師在電腦管理，學生在教室大屏查看與登記。</p></figure>
   </section>
   <section className={styles.features} aria-labelledby="features-title"><div className={styles.sectionHeading}><h2 id="features-title">把常做的事，整理得更順手</h2><p>不用一次用完所有功能，照自己的班級習慣選。</p></div><div className={styles.featureGrid}><div><h3>聯絡簿與作業</h3><p>寫每日叮嚀、安排作業，查看全班缺交與待訂正，列印個人清單。</p></div><div><h3>班級生活與值日</h3><p>登記出缺席、自訂生活任務，分配值日工作與處理請假代班。</p></div><div><h3>學習紀錄與成績</h3><p>追蹤閱讀、背誦等定期項目，登記小考與學期成績，調整計分比重。</p></div></div></section>
   <section className={styles.start} aria-labelledby="start-title"><div className={styles.sectionHeading}><h2 id="start-title">先開始，其他慢慢加。</h2><p>不必先讀完教學，或設定好每一項規則。</p></div><ol><li><strong>登入</strong><span>使用自己的 Google 帳號。</span></li><li><strong>建立班級</strong><span>填班名，貼上學生名單。</span></li><li><strong>開始用</strong><span>先寫聯絡簿，再加入需要的功能。</span></li></ol></section>
  </main>
  <footer className={styles.footer}><p>Teacher Workspace · 目前開放試用</p><Link href="/guide">使用說明</Link></footer>
 </div>;
}
