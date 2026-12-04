import { sectionLabels, isEntryHeading } from '../utils/resumeText.js';

// Measure and render with identical wrapping logic. Prefer readable type and
// pagination over shrinking a long resume to an unreadable single page.
export function buildResumePdf(jsPDF, data = {}, portraitDataUrl = null) {
  if (typeof jsPDF !== 'function') throw new TypeError('A jsPDF constructor is required.');
  const render = (size, gap) => {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const left = 54, right = W-54, top=48, bottom=H-46, width=right-left;
    let y=top;
    const page = () => {doc.addPage(); y=top;};
    const ensure = n => {if(y+n>bottom && y>top) page();};
    const font = (pt,bold=false,color=[35,35,35]) => {doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(pt);doc.setTextColor(...color);};
    const lines = (text,w) => doc.splitTextToSize(String(text),w);
    let portrait=false;
    if(portraitDataUrl) try {doc.addImage(portraitDataUrl,'JPEG',left,top,72,72,undefined,'MEDIUM');portrait=true;} catch { /* Invalid portrait: normal text header. */ }
    const hx=portrait?left+88:left, hw=right-hx;
    const header = (text,pt,bold=false) => {
      if(!text)return;
      font(pt,bold);
      for(const line of lines(text,hw)){ensure(pt+4);doc.text(line,hx,y+pt);y+=pt+4;}
    };
    header(data.name || 'Your Name',24,true); header(data.position,11);
    header([data.email,data.phone,data.location,data.linkedin,data.website].filter(Boolean).join(' | '),10);
    y=Math.max(y,portrait?top+72:top)+8;
    ensure(12);doc.setDrawColor(175,175,175);doc.setLineWidth(.5);doc.line(left,y,right,y);y+=10;
    const bodyLine=size+3;
    const renderSection=(key,title,content)=>{
      if(typeof content!=='string'||!content.trim())return;
      ensure(12+bodyLine*2+gap);
      font(11,true,[27,52,75]);doc.text(title.toUpperCase(),left,y+11);y+=15;
      doc.setDrawColor(180,180,180);doc.line(left,y,right,y);y+=5;
      const rows=content.split('\n');
      for(let i=0;i<rows.length;i++){
        const text=rows[i].trim(); if(!text){y+=gap/2;continue;}
        const bullet=/^[-•*·▪▸]\s*/.test(text), heading=isEntryHeading(key,text);
        if(heading){
          const [head,...rest]=text.split('|').map(v=>v.trim());
          font(size,true);const headLines=lines(head,width);
          font(size-0.5);const meta=rest.join(' | '), metaLines=lines(meta,width);
          ensure(bodyLine*(headLines.length+metaLines.length+(rows[i+1]?.trim()?1:0)));
          font(size,true);for(const line of headLines){ensure(bodyLine);doc.text(line,left,y+size);y+=bodyLine;}
          if(meta){font(size-0.5,false,[75,75,75]);for(const line of metaLines){ensure(bodyLine);doc.text(line,left,y+size);y+=bodyLine;}}
          continue;
        }
        font(size);const wrapped=lines(bullet?text.replace(/^[-•*·▪▸]\s*/, ''):text,width-(bullet?14:0));
        if(wrapped.length*bodyLine<=bottom-top)ensure(wrapped.length*bodyLine);
        for(let j=0;j<wrapped.length;j++){
          ensure(bodyLine);if(bullet&&j===0)doc.text('•',left+3,y+size);
          doc.text(wrapped[j],left+(bullet?14:0),y+size);y+=bodyLine;
        }
      }
      y+=gap;
    };
    for(const [key,title] of Object.entries(sectionLabels))renderSection(key,title,data[key]);
    return {doc,pages:doc.internal.getNumberOfPages(),y};
  };
  const normal=render(11,10);
  if(normal.pages===1)return normal.doc;
  for(const [size,gap] of [[10.5,8],[10,6]]){const compact=render(size,gap);if(compact.pages===1)return compact.doc;}
  return normal.doc;
}
export async function downloadResumePdf(data, portraitDataUrl=null){
  const {jsPDF}=await import('jspdf');buildResumePdf(jsPDF,data,portraitDataUrl).save('resume.pdf');
}
