// node render_pdf.js in.html out.pdf   (Chromium via Playwright; Devanagari via FreeSans/FreeSerif)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+require('path').resolve(process.argv[2]));
await p.pdf({path:process.argv[3],format:'A4',margin:{top:'18mm',bottom:'18mm',left:'15mm',right:'15mm'},displayHeaderFooter:true,headerTemplate:'<span></span>',
footerTemplate:'<div style="font-size:8px;width:100%;text-align:center;color:#555;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',outline:true,tagged:true,printBackground:true});await b.close()})()
