export interface ShareCapabilities { canShare?: (data: ShareData)=>boolean; share?: (data: ShareData)=>Promise<void> }
export async function shareReportFile(file:File,summary:string,capabilities:ShareCapabilities):Promise<"shared"|"fallback"|"cancelled"> {
 if (!capabilities.share || !capabilities.canShare?.({files:[file]})) return "fallback";
 try { await capabilities.share({title:"PurMS Financial Report",text:summary,files:[file]});return "shared"; } catch(e){ if(e instanceof Error&&e.name==="AbortError")return "cancelled";throw e; }
}
