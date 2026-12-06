'use client';
import React,{useEffect,useState} from 'react';
import {demoSetupFacts} from '../../../lib/demo-setup';
import {readDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import {FeaturesReview} from '../../workspace/features/review';
export function DemoFeatures({focus}:{focus?:string}){const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);useEffect(()=>{setRoom(readDemoClassroom());setReady(true);},[]);if(!ready)return <p role="status">載入預覽中…</p>;return <FeaturesReview classId="demo" selected={room?.modules??['base']} facts={demoSetupFacts(room)} focus={focus} preview/>;}
