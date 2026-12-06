"""Join already verified searchable pages without rerasterizing or re-OCR.
Keeps all originals, source receipts, text layers and visible artwork intact.
"""
import pathlib,json,hashlib,collections,re
import pymupdf as fitz
from PIL import Image,ImageDraw
ROOT=pathlib.Path('.sites-runtime/ebooks-2026-12-06')
OUT=pathlib.Path('.sites-runtime/merged-books-2026-12-06')
OUT.mkdir(exist_ok=True);(OUT/'pdf').mkdir(exist_ok=True);(OUT/'proof').mkdir(exist_ok=True)
books=json.loads(pathlib.Path('lib/collection-books.json').read_text('utf8'))['books']
files={f['id']:f for f in json.loads(pathlib.Path('lib/teacher-catalog.json').read_text('utf8'))['files']}
receipts=[]
for book in books:
 merged=fitz.open();toc=[];parts=[];expected=collections.Counter();thumbnails=[]
 for ident in book['sourceIds']:
  receipt=json.loads((ROOT/'results'/(ident+'.json')).read_text('utf8'));first=len(merged)+1
  toc.append([1,files[ident]['filename'],first])
  for volume in receipt['volumes']:
   path=ROOT/'pdf'/volume['filename'];assert hashlib.sha256(path.read_bytes()).hexdigest()==volume['sha256']
   with fitz.open(path) as source:
    for page in source:expected.update(re.sub(r'\s','',page.get_text()))
    merged.insert_pdf(source)
  parts.append({'sourceId':ident,'filename':files[ident]['filename'],'firstPage':first,'lastPage':len(merged),'sourceUrl':files[ident]['sourceUrl']})
 merged.set_metadata({'title':book['title'],'author':'新楊平社區大學教師提供原稿','subject':'完整合併電子書；依原稿順序保留版面及可搜尋文字；OCR 初稿待教師校訂','keywords':'\n'.join(p['sourceUrl'] for p in parts)})
 merged.set_toc(toc);path=OUT/'pdf'/(book['id']+'.pdf');merged.save(path,garbage=4,deflate=True);merged.close()
 # Joining must not lose text, pages or change rendered artwork.
 actual=collections.Counter()
 with fitz.open(path) as joined:
  assert len(joined)==sum(p['lastPage']-p['firstPage']+1 for p in parts)
  for page in joined:actual.update(re.sub(r'\s','',page.get_text()))
  assert actual==expected,book['id']+' lost selectable text'
  position=0
  for ident in book['sourceIds']:
   r=json.loads((ROOT/'results'/(ident+'.json')).read_text('utf8'))
   for v in r['volumes']:
    with fitz.open(ROOT/'pdf'/v['filename']) as src:
     for original in src:
      page=joined[position];scale=min(240/page.rect.width,220/page.rect.height);matrix=fitz.Matrix(scale,scale)
      left=original.get_pixmap(matrix=matrix,alpha=False);right=page.get_pixmap(matrix=matrix,alpha=False)
      assert left.samples==right.samples,book['id']+' changed page artwork'
      thumbnails.append((position+1,Image.frombytes('RGB',[right.width,right.height],right.samples)));position+=1
  pages=len(joined)
 for start in range(0,len(thumbnails),24):
  sheet=Image.new('RGB',(1040,1512),'#eef3f0');draw=ImageDraw.Draw(sheet)
  for i,(number,im) in enumerate(thumbnails[start:start+24]):
   x=(i%4)*260;y=(i//4)*252;draw.text((x+8,y+4),'Page '+str(number),fill='#183f34');sheet.paste(im,(x+(260-im.width)//2,y+26))
  sheet.save(OUT/'proof'/(book['id']+f'-{start//24+1:02}.jpg'),quality=88)
 result={'id':book['id'],'title':book['title'],'filename':path.name,'pages':pages,'size':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'parts':parts,'textPreserved':True,'artworkPreserved':True}
 receipts.append(result);print(json.dumps({k:result[k] for k in ['id','pages','size','textPreserved','artworkPreserved']}),flush=True)
(OUT/'manifest.json').write_text(json.dumps({'books':receipts},ensure_ascii=False,indent=2),'utf8')
print(json.dumps({'books':len(receipts),'pages':sum(r['pages'] for r in receipts),'bytes':sum(r['size'] for r in receipts)}),flush=True)
