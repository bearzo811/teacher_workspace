'use server';
import {startGoogleLogin} from '../../../lib/google-login.server';
export async function developerGoogleLogin(){return startGoogleLogin('developer');}
