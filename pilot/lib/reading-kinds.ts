import {readingKinds} from './reading';
export type ReadingKind=typeof readingKinds[number]['id'];
// Missing column/payload means the pre-migration contract: both existing activities.
export function activeReadingKinds(value:readonly string[]|null|undefined):ReadingKind[]{return readingKinds.filter(kind=>value==null||value.includes(kind.id)).map(kind=>kind.id);}
