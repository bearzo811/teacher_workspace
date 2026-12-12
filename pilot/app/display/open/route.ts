import {NextRequest,NextResponse} from 'next/server';
import {serverClient} from '../../../lib/supabase';
import {displayCookie} from '../../../lib/display';
export async function POST(request:NextRequest){
 const origin=request.headers.get('origin');
 if(origin!==request.nextUrl.origin)return new NextResponse('請從老師工作台開啟大屏。',{status:403});
 if(process.env.PILOT_DISPLAY_PAIRING_ENABLED!=='true'||process.env.PILOT_WORKSPACE_SHORTCUTS_ENABLED!=='true')return NextResponse.redirect(new URL('/workspace',request.url),303);
 const client=await serverClient(true),auth=await client.auth.getUser();
 if(auth.error||auth.data.user?.app_metadata.provider!=='google')return NextResponse.redirect(new URL('/login',request.url),303);
 const classes=await client.from('pilot_classes').select('id').is('deleted_at',null).limit(1);
 const room=classes.data?.[0]?.id;
 if(classes.error||!room)return NextResponse.redirect(new URL('/workspace/displays?error=open',request.url),303);
 let result;
 try{result=await client.rpc('open_pilot_teacher_display',{room,existing_token:request.cookies.get(displayCookie)?.value??null}).abortSignal(AbortSignal.timeout(15000));}catch{return NextResponse.redirect(new URL('/workspace/displays?error=open',request.url),303);}
 if(result.error||!/^[a-f0-9]{64}$/.test(result.data?.token??''))return NextResponse.redirect(new URL('/workspace/displays?error=open',request.url),303);
 const response=NextResponse.redirect(new URL('/display',request.url),303);
 response.cookies.set(displayCookie,result.data.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/display',maxAge:Math.max(1,Math.floor((Date.parse(result.data.expires_at)-Date.now())/1000))});
 response.headers.set('Cache-Control','no-store');return response;
}
