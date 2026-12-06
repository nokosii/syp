"""Read-only verification of every generated volume and its text layer."""
import pathlib,json,hashlib,re,collections
import pymupdf as fitz
from PIL import Image,ImageDraw
root=pathlib.Path('.sites-runtime/ebooks-2026-12-06');proof=root/'proof';proof.mkdir(exist_ok=True)
records=[];thumbs=[];total_pages=0
def chars(s):return collections.Counter(re.sub(r'\s','',s))
for file in sorted((root/'results').glob('*.json')):
 data=json.loads(file.read_text('utf8'));pages=0;actual='';expected=''
 for volume in data['volumes']:
  path=root/'pdf'/volume['filename'];assert path.stat().st_size==volume['bytes']<=10485760
  assert hashlib.sha256(path.read_bytes()).hexdigest()==volume['sha256']
  with fitz.open(path) as pdf:
   assert len(pdf)==volume['lastPage']-volume['firstPage']+1
   assert pdf.metadata.get('title');assert data['sourceUrl'] in pdf.metadata.get('keywords','')
   for index,page in enumerate(pdf):
    pages+=1;actual+=page.get_text();assert page.get_images(),'Missing page artwork'
    original=volume['firstPage']+index
    raw=json.loads((root/'pages'/data['id']/(str(original)+'.json')).read_text('utf8'));expected+=raw['text']
    pix=page.get_pixmap(matrix=fitz.Matrix(min(260/page.rect.width,240/page.rect.height),min(260/page.rect.width,240/page.rect.height)),alpha=False)
    im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples);thumbs.append((data['id'][-7:]+f' p{original}',im))
 assert pages==data['pages']
 a,b=chars(actual),chars(expected);coverage=sum((a&b).values())/max(1,sum(b.values()))
 if len(expected.strip())>10:assert coverage>=.85,f'Text layer loss: {data["id"]} {coverage}'
 total_pages+=pages;records.append({'id':data['id'],'pages':pages,'volumes':len(data['volumes']),'textCoverage':round(coverage,4)})
for start in range(0,len(thumbs),24):
 sheet=Image.new('RGB',(1120,1660),'#e9efec');draw=ImageDraw.Draw(sheet)
 for i,(label,im) in enumerate(thumbs[start:start+24]):
  x=(i%4)*280;y=(i//4)*275;draw.text((x+8,y+7),label,fill='#183f34');sheet.paste(im,(x+(280-im.width)//2,y+27))
 sheet.save(proof/f'pages-{start//24+1:02}.jpg',quality=88)
out={'sources':len(records),'pages':total_pages,'volumes':sum(r['volumes'] for r in records),'records':records}
(proof/'verification.json').write_text(json.dumps(out,indent=2),'utf8');print(json.dumps({**out,'records':None}))
