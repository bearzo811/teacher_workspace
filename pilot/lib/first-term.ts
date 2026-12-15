import {taipeiToday,validRange} from './calendar';

export function schoolPeriod(day=taipeiToday()){
 const [year,month]=day.split('-').map(Number);
 return {year:year-1911-(month<8?1:0),semester:month>=8||month===1?'上學期':'下學期'};
}
export function termError(start:string,end:string){
 if(!start||!end)return '請選擇開學日和結業日。';
 if(end<=start)return '結業日須晚於開學日。';
 return validRange(start,end)?'':'請確認日期，學期最多 367 天。';
}
