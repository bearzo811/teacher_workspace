// Fixed destinations only: this is not a general next/return URL.
export const LOGIN_INTENT_COOKIE='teacher-pilot-login-intent';
export type LoginIntent='workspace'|'developer';
export function loginDestination(intent:unknown){return intent==='developer'?'/developer':'/workspace';}
