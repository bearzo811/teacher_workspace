/** A page left open through a deployment may reference an old Server Action.
 * Never replay it automatically: refresh and let the user verify saved state. */
export function needsDeploymentRefresh(error:unknown){
 return !!error&&typeof error==='object'&&'name' in error&&error.name==='UnrecognizedActionError';
}
