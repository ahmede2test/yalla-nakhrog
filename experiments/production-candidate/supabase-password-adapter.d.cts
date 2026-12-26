export type CandidateAuthSession={userId:string;sessionId:string};
export type CandidateAuthAdapter={authenticate(email:string,password:string):Promise<CandidateAuthSession|null>;updatePassword(session:CandidateAuthSession,currentPassword:string,newPassword:string):Promise<boolean>;isAuthenticatedSession(session:unknown):boolean};
export function makeSupabasePasswordAdapter(config:{url:string;publishableKey:string;takeCaptcha:()=>Promise<string>;providerCurrentPasswordEnforced:boolean;fetchFn?:typeof fetch}):CandidateAuthAdapter;
