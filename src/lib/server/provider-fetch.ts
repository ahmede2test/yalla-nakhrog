import 'server-only';

// Provider requests may carry a password or bearer token. Never follow a
// provider redirect, and bound network waits without ignoring caller aborts.
// This does not validate provider configuration or enable production auth.
export function providerFetch(input:RequestInfo|URL,init?:RequestInit):Promise<Response>{
 const timeout=AbortSignal.timeout(5000);
 const signals=[timeout];
 if(input instanceof Request)signals.push(input.signal);
 if(init?.signal)signals.push(init.signal);
 return fetch(input,{...init,redirect:'error',signal:AbortSignal.any(signals)});
}
