"use server";

import { redirect } from "next/navigation";
import { serverClient } from "../../lib/supabase";

export async function googleLogin(){const {startGoogleLogin}=await import('../../lib/google-login.server');return startGoogleLogin('workspace');}

export async function logout() {
  const client = await serverClient(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) redirect("/workspace?error=logout");
  redirect("/login");
}
