export type ToolKind='collections'|'seating'|'notes';
export type ToolRecord={id:string;term_id:string|null;kind:ToolKind;title:string;payload:Record<string,unknown>;archived:boolean;version:number;contact_day?:string};
export type ToolStudent={id:string;seat:number;name:string;deleted_at?:string|null};
export type CollectionData={category:'receipt'|'signature'|'item'|'payment';due_day:string|null;amount:number|null;students:string[];received:string[]};
export type NoteData={student_id:string|null;day:string;next_day:string|null;text:string;state:'open'|'done'};
export type SeatingData={rows:number;columns:number;seats:(string|null)[];groups:{id:string;name:string;students:string[]}[]};
export const toolNames:Record<ToolKind,string>={collections:'收件清單',seating:'座位與分組',notes:'追蹤備忘'};
export function seatSwap(data:SeatingData,from:number,to:number){if(from<0||to<0||from>=data.seats.length||to>=data.seats.length)return data;const seats=[...data.seats];[seats[from],seats[to]]=[seats[to],seats[from]];return {...data,seats};}
export function resizeSeats(data:SeatingData,rows:number,columns:number){if(!Number.isInteger(rows)||!Number.isInteger(columns)||rows<1||columns<1||rows>10||columns>10)return null;const kept=data.seats.filter((s):s is string=>!!s);if(kept.length>rows*columns)return null;return {...data,rows,columns,seats:Array.from({length:rows*columns},(_,i)=>kept[i]??null)};}
