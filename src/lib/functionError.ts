// Do not forward raw Edge Function responses to the interface.
export async function functionError(_error:unknown,fallback:string):Promise<Error>{
 return new Error(fallback);
}
