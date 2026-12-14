import { NextResponse } from "next/server";
import { serverClient } from "../../../lib/supabase";
import { PILOT_SITE_URL } from "../../../lib/config";

import {cookies} from 'next/headers';
import {LOGIN_INTENT_COOKIE,loginDestination} from '../../../lib/login-intent';

export async function GET(request: Request) {
  const intent=(await cookies()).get(LOGIN_INTENT_COOKIE)?.value;
  const code = new URL(request.url).searchParams.get("code");
  let ok = false;
  try {
    if (code) {
      const client = await serverClient(true);
      const { error } = await client.auth.exchangeCodeForSession(code);
      ok = !error;
    }
  } catch { /* Do not expose provider errors, tokens or configuration. */ }
  // Only two fixed internal destinations; no next= URL or forwarded-host trust.
  const response = NextResponse.redirect(new URL(ok ? loginDestination(intent) : intent==='developer'?'/developer/access?error=callback':'/login?error=callback', PILOT_SITE_URL));
  response.cookies.delete(LOGIN_INTENT_COOKIE);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
