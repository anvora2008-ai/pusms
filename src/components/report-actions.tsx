import { useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/composite";
import { buildReportPDF, downloadReport, reportFilename, reportTextSummary } from "@/lib/reports";
import { shareReportFile } from "@/lib/share-report";
import type { AppData } from "@/types";
import type { ReportFilters } from "@/lib/report-data";
export function ReportActions({data,filters,compact=false}:{data:AppData;filters:ReportFilters;compact?:boolean}){
 const [fallback,setFallback]=useState(false);const [busy,setBusy]=useState(false);const [summary,setSummary]=useState("");
 function download(){try{downloadReport(data,"combined",filters);}catch{toast.error("Unable to generate report.");}}
 async function share(){setBusy(true);try{const text=reportTextSummary(data,filters);const file=new File([buildReportPDF(data,"combined",filters).output("blob")],reportFilename(),{type:"application/pdf"});const result=await shareReportFile(file,text,{...(navigator.canShare?{canShare:d=>navigator.canShare(d)}:{}),...(navigator.share?{share:d=>navigator.share(d)}:{})});if(result==="fallback"){setSummary(text);setFallback(true);}else if(result==="shared")toast.success("Report shared.");}catch{toast.error("Sharing failed. You can download the report instead.");}finally{setBusy(false);}}
 async function copy(){try{await navigator.clipboard.writeText(summary);toast.success("Summary copied.");}catch{toast.error("Clipboard is unavailable. Select and copy the summary below.");}}
 return <><Button variant="outline" size={compact?"icon":"default"} title="Download PDF" aria-label="Download PDF" onClick={download}><Download />{!compact&&"Download PDF"}</Button><Button variant="outline" size={compact?"icon":"default"} title="Share report" aria-label="Share report" disabled={busy} onClick={()=>void share()}><Share2 />{!compact&&"Share report"}</Button><Modal open={fallback} onOpenChange={setFallback} title="Download or copy report" description="PDF file sharing is not available in this browser. No report has been shared."><textarea aria-label="Report summary" readOnly value={summary} className="min-h-64 w-full rounded-md border border-border bg-muted p-3 text-sm" /><div className="flex flex-wrap gap-2"><Button onClick={download}><Download />Download PDF</Button><Button variant="outline" onClick={()=>void copy()}><Copy />Copy summary</Button></div></Modal></>;
}
