import {validateModules,type ModuleId} from './modules';
export type DemoClassroom={name:string;students:string[];modules:ModuleId[]};
const key='teacher-pilot-demo-classroom-v1';
export function parseDemoClassroom(value:string|null):DemoClassroom|null{try{const data=JSON.parse(value??'null');if(!data||typeof data.name!=='string'||!data.name.trim()||data.name.length>80||!Array.isArray(data.students)||data.students.length<1||data.students.length>35||data.students.some((name:unknown)=>typeof name!=='string'||!name.trim()||name.length>80)||!Array.isArray(data.modules))return null;const modules=validateModules(data.modules);return modules?{name:data.name,students:data.students,modules}:null;}catch{return null;}}
export function readDemoClassroom(){try{return parseDemoClassroom(window.sessionStorage.getItem(key));}catch{return null;}}
export function saveDemoClassroom(data:DemoClassroom){try{window.sessionStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}}
