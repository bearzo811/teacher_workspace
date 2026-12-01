/** Run with production environment injected; never loads local credential files. */
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { sql, lt } from 'drizzle-orm';
import * as schema from '../src/db/schema';
import { clearNegativeCoinBalance } from '../src/services/gamificationService';
const connection=process.env.DATABASE_URL;
if(!connection || !connection.includes('ryvckjnlfogptupwnntu')) throw new Error('Expected legacy database');
const client=postgres(connection,{prepare:false,max:1,connect_timeout:30});
const database=drizzle(client,{schema});
async function main(){
 const mode=process.argv[2];
 if(mode==='prepare') {
  await client`alter table public.gamification_effects add column if not exists applied_amount integer`;
  console.log('Legacy coin policy column ready');
 } else if(mode==='inspect') {
  const rows=await client`select s.seat_number,s.name,p.coin_net from student_game_profiles p join students s on s.id=p.student_id where p.coin_net<0 order by s.seat_number`;
  console.log(JSON.stringify({target:'legacy',negativeBalances:rows}));
 } else if(mode==='verify') {
  const [result]=await client`select count(*) filter(where p.coin_net<0)::integer negative_count,count(*) filter(where p.coin_net<>coalesce(l.total,0))::integer mismatch_count from student_game_profiles p left join (select student_id,sum(delta) total from gamification_ledger where currency='coins' group by student_id) l on l.student_id=p.student_id`;
  const [student]=await client`select s.seat_number,s.name,p.coin_net from student_game_profiles p join students s on s.id=p.student_id where p.student_id='75430b0b-47e9-4f7c-803c-870bde5c55ee'`;
  console.log(JSON.stringify({target:'legacy',...result,student}));
  if(result.negative_count!==0||result.mismatch_count!==0)throw new Error('Coin verification failed');
 } else if(mode==='reset') {
  await database.transaction(async tx=>{
   await tx.execute(sql`lock table student_game_profiles in access exclusive mode`);
   const rows=await tx.select().from(schema.studentGameProfiles).where(lt(schema.studentGameProfiles.coinNet,0)).for('update');
   for(const row of rows) await clearNegativeCoinBalance(tx,row.studentId,row.coinNet);
   await tx.execute(sql`do $$ begin if not exists(select 1 from pg_constraint where conrelid='public.student_game_profiles'::regclass and conname='student_game_profiles_coins_nonnegative') then alter table public.student_game_profiles add constraint student_game_profiles_coins_nonnegative check(coin_net>=0); end if; end $$`);
   console.log(JSON.stringify({target:'legacy',resetCount:rows.length,forgiven:rows.reduce((sum,row)=>sum-row.coinNet,0)}));
  });
 } else throw new Error('Choose inspect, prepare or reset');
}
main().catch(()=>{console.error('Coin maintenance failed; no connection details printed');process.exitCode=1}).finally(()=>client.end());
