import {notFound} from 'next/navigation';
import {DisplaySimulator} from './simulator';
export default function SimulatorPage(){if(process.env.NODE_ENV!=='development')notFound();return <DisplaySimulator/>;}
