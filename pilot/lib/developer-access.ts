export type DeveloperAccessState='signed-out'|'disabled'|'unavailable'|'denied';
export function developerAccessMessage(state:DeveloperAccessState){
 if(state==='signed-out')return {title:'開發者管理登入',detail:'使用指定的 Google 帳號登入，管理註冊帳號與班級。'};
 if(state==='disabled')return {title:'開發者管理尚未開啟',detail:'老師工作台仍可正常使用。請聯絡管理者確認網站設定。'};
 if(state==='unavailable')return {title:'暫時無法確認管理權限',detail:'請重新整理再試，不會更改帳號或班級資料。'};
 return {title:'目前帳號無法使用開發者管理',detail:'請切換至原先指定的開發者 Google 帳號。老師帳號仍可回工作台使用。'};
}
