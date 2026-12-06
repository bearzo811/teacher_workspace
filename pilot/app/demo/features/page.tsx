import {FeaturesReview} from '../../workspace/features/review';
export default function Demo(){return <><p style={{padding:12}}>虛構預覽，不儲存真實設定。</p><FeaturesReview classId="demo" selected={['base']} facts={{roster:true,term:false,workbook:false,passport:false,duty:false,rules:false}} preview/></>;}
