/** Reuse the existing scoped shop snapshot. Affordability/stock are per-product, not entrance gates. */
export function canEnterDisplayShop(data:{enabled:boolean;students:{id:string}[];eligibility:null|{shop_open:boolean;learning_clear:boolean;rules_confirmed:boolean;level:number|null}}|null,student:string|null){
 return !!(data&&student&&data.enabled&&data.students.some(s=>s.id===student)&&data.eligibility?.shop_open&&data.eligibility.learning_clear&&data.eligibility.rules_confirmed&&data.eligibility.level!==null);
}
