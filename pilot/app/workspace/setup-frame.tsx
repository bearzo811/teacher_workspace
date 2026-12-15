import type {ReactNode} from 'react';
import typography from './typography.module.css';
import styles from './setup-frame.module.css';
/** Before a class exists, the only task is setup; workspace navigation comes later. */
export function WorkspaceSetupFrame({children}:{children:ReactNode}){
 return <div className={`${typography.teacher} ${styles.frame}`}>{children}</div>;
}
