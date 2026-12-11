import {LearningPolicy} from '../../workspace/settings/learning-policy/view';
export default function Page(){return <><p>虛構設定預覽，不修改班級。</p><LearningPolicy preview room="fixture" initial={{enforce_break:true,enforce_shop:true,absence_auto_extension:true,version:1}}/></>;}
