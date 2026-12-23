import type {CandidateAuthAdapter,CandidateAuthSession} from '../production-candidate/supabase-password-adapter.cjs';
export type ObservedDatabaseAdapter={readGate(userId:string):Promise<{mustChange:boolean;version:number}|null>;databaseTime():Promise<object>;finalize(args:{userId:string;session:CandidateAuthSession;expectedVersion:number;loginStartedAt:object}):Promise<boolean>};
export function makeObservedDatabaseAdapter(config:{query:(sql:string,params:unknown[])=>Promise<{rows:unknown[]}>;provider:CandidateAuthAdapter}):ObservedDatabaseAdapter;
export function changeObservedPassword(input:{principal:{userId:string;email:string};currentPassword:string;newPassword:string},deps:CandidateAuthAdapter&ObservedDatabaseAdapter):Promise<{status:number;error?:string;result?:string}>;
