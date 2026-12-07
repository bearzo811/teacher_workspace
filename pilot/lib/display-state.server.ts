import 'server-only';
import {cache} from 'react';
import {displayClient} from './display';
/** Per-render only: never cache another device's configuration across requests. */
export const pairedDisplaySettings=cache(async(token:string)=>displayClient().rpc('get_pilot_display_settings',{device_token:token}));
