'use client';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {readDemoClassroom,type DemoClassroom} from '../../../../lib/demo-classroom';
import {demoSetupFacts} from '../../../../lib/demo-setup';
import {moduleEnabled} from '../../../../lib/modules';
import type {FeatureId} from '../../../../lib/module-catalog';
import {FeatureSetupReview} from '../../../workspace/features/setup/review';
export function DemoFeatureSetup({feature,simulateFailure=false}:{feature:FeatureId;simulateFailure?:boolean}){const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);function load(){setRoom(readDemoClassroom());setReady(true);}useEffect(load,[]);if(!ready)return <p role="status">載入預覽中…</p>;if(!room)return <main><p>請先建立示範班級與名單。</p><Link href="/demo/start">建立示範班級</Link></main>;if(!moduleEnabled(room.modules,feature))return <main><p>請先加入這項功能。</p><Link href="/demo/features">加入功能</Link></main>;const term=room.setup?.term;return <FeatureSetupReview feature={feature} facts={demoSetupFacts(room)} term={term?{id:'demo-term',name:term.name,start_date:term.start,end_date:term.end,active:true}:null} levelsEnabled={moduleEnabled(room.modules,'levels')} preview onPreviewSaved={load} simulateFailure={simulateFailure}/>;}
