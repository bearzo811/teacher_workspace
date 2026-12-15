import {googleLogin} from './login/actions';
import {GoogleStartButton} from './login/start-button';
import {HomeShowcase} from './home-showcase';
import {FirstUseProgress} from './components/first-use-progress';
import typography from './workspace/typography.module.css';
import styles from './home.module.css';

export const metadata={title:'FTT — For Taiwan Teacher｜為台灣老師而生的班級整合平台',description:'資料不再難找，班務少點煩惱。聯絡簿、作業、值日與成績，日常工具一次整合。'};

export default function Page(){
 return <div className={`${typography.teacher} ${styles.page}`}>
  <a className={styles.skip} href="#main">跳到主要內容</a>

  <div className={styles.progress}><FirstUseProgress current={1}/></div>
  <main id="main" className={styles.main}>
   <section className={styles.hero} aria-labelledby="intro-title">
    <div className={styles.intro}><h1 id="intro-title" className={styles.brandTitle}>FTT<span>For Taiwan Teacher</span></h1><p className={styles.productClaim}>為台灣老師而生的班級整合平台</p><p className={styles.brandLead}>資料不再難找，班務少點煩惱。<span>聯絡簿、作業、值日與成績，日常工具一次整合。</span></p><div className={styles.actions}><form action={googleLogin}><GoogleStartButton className={styles.primary}/></form></div><p className={styles.caption}>先建立班級與名冊，需要的功能再慢慢加入。</p></div>
    <HomeShowcase/>
   </section>
  </main>

 </div>;
}
