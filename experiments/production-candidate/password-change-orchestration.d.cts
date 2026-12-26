import type {CandidateAuthAdapter} from './supabase-password-adapter.cjs';
import type {CandidateDatabaseAdapter} from './password-database-adapter.cjs';
export function changeRequiredPassword(input:{principal:{userId:string;email:string};currentPassword:string;newPassword:string},deps:CandidateAuthAdapter&CandidateDatabaseAdapter):Promise<{status:number;error?:string;result?:string}>;
