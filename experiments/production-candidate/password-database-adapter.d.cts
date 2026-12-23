import type {CandidateAuthAdapter,CandidateAuthSession} from './supabase-password-adapter.cjs';
export type CandidateDatabaseAdapter={readGate(userId:string):Promise<{mustChange:boolean;generation:number}|null>;databaseTime():Promise<object>;finalize(args:{userId:string;session:CandidateAuthSession;expectedGeneration:number;loginStartedAt:object}):Promise<boolean>};
export function makePasswordDatabaseAdapter(config:{query:(sql:string,params:unknown[])=>Promise<{rows:unknown[]}>;provider:CandidateAuthAdapter}):CandidateDatabaseAdapter;
