"""Local resumable OCR: preserves page artwork, adds invisible searchable text.
Originals and OCR output stay in ignored work state; no credentials are used.
"""
import argparse,concurrent.futures,json,pathlib,time,threading,hashlib,io,re,os,sys,multiprocessing
os.environ.setdefault('OMP_NUM_THREADS','1')
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
os.environ.setdefault('MKL_NUM_THREADS','1')
if os.environ.get('SYP_ORT_PATH'):sys.path.insert(0,str(pathlib.Path(os.environ['SYP_ORT_PATH']).resolve()))
import pymupdf as fitz
import numpy as np
import cv2
cv2.setNumThreads(1)
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

ROOT=pathlib.Path('.sites-runtime/ebooks-2026-12-06')
LOCAL=threading.local()
USE_GPU=False
FONT=fitz.Font('cjk')
def configure_worker(gpu):
 global USE_GPU
 USE_GPU=gpu
 if not gpu:return
 import onnxruntime as ort
 from rapidocr_onnxruntime.utils.infer_engine import OrtInferSession
 original=OrtInferSession._init_sess_opts
 def options(config):
  settings=original(config);settings.enable_mem_pattern=False;settings.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL;return settings
 OrtInferSession._init_sess_opts=staticmethod(options)

def engine():
 if not hasattr(LOCAL,'ocr'):LOCAL.ocr=RapidOCR(intra_op_num_threads=1 if USE_GPU else 2,inter_op_num_threads=1,det_limit_side_len=1100,rec_batch_num=16,text_score=.55,det_use_dml=USE_GPU,cls_use_dml=USE_GPU,rec_use_dml=USE_GPU)
 return LOCAL.ocr
def atomic(p,value):
 p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_suffix('.tmp');tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2),'utf8');tmp.replace(p)
def ocr_image(image):
 # Tile large maps rather than shrinking their small labels beyond recognition.
 w,h=image.size;boxes=[];step=1700;overlap=90
 for y in range(0,h,step-overlap):
  for x in range(0,w,step-overlap):
   tile=image.crop((x,y,min(x+step,w),min(y+step,h)))
   if tile.width<90 or tile.height<50:continue
   result,_=engine()(tile)
   for box,text,score in result or []:
    rect=[min(p[0] for p in box)+x,min(p[1] for p in box)+y,max(p[0] for p in box)+x,max(p[1] for p in box)+y]
    if any(text==b['text'] and abs(rect[0]-b['box'][0])<25 and abs(rect[1]-b['box'][1])<25 for b in boxes):continue
    boxes.append({'box':rect,'text':text,'confidence':round(float(score),4)})
 return sorted(boxes,key=lambda b:(int(b['box'][1]/12),b['box'][0]))
def layer(page,lines,w,h):
 for line in lines:
  x0,y0,x1,y1=line['box'];text=line['text'];r=fitz.Rect(x0*page.rect.width/w,y0*page.rect.height/h,x1*page.rect.width/w,y1*page.rect.height/h)
  if not text.strip() or r.width<1 or r.height<1:continue
  size=max(2,r.height*.78);point=fitz.Point(r.x0,r.y0+r.height*.82);width=FONT.text_length(text,fontsize=size)
  page.insert_text(point,text,fontname='china-t',fontsize=size,render_mode=3,morph=(point,fitz.Matrix(min(1,r.width/max(width,1)),1)))
def process_page(task):
 item,index=task;ident=item['id'];work=ROOT/'pages'/ident;work.mkdir(parents=True,exist_ok=True);cache=work/(str(index+1)+'.json')
 if cache.exists():return ident
 original=ROOT/'originals'/(ident+('.pdf' if item['mime']=='application/pdf' else '.jpg'))
 src=fitz.open(original) if item['mime']=='application/pdf' else None
 try:
  native=src[index].get_text(sort=True).strip() if src else ''
  if len(re.sub(r'\s','',native))>=40:data={'page':index+1,'method':'native','text':native,'lines':[]}
  else:
   if src:
    pg=src[index];scale=min(2.5,3000/max(pg.rect.width,pg.rect.height));pix=pg.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
   else:im=Image.open(original).convert('RGB');im.thumbnail((5500,5500))
   lines=ocr_image(im);data={'page':index+1,'method':'ocr','width':im.width,'height':im.height,'text':'\n'.join(l['text'] for l in lines),'lines':lines}
  data['backend']='DirectML' if USE_GPU else 'CPU'
  atomic(cache,data)
  print(json.dumps({'source':ident,'page':index+1,'method':data['method'],'characters':len(data['text'])}),flush=True)
 finally:
  if src:src.close()
 return ident
def process(item):
 ident=item['id'];work=ROOT/'pages'/ident;work.mkdir(parents=True,exist_ok=True)
 receipt=ROOT/'results'/(ident+'.json')
 if receipt.exists():return json.loads(receipt.read_text('utf8'))
 original=ROOT/'originals'/(ident+('.pdf' if item['mime']=='application/pdf' else '.jpg'))
 if not original.exists() or original.stat().st_size!=item['size']:return {'id':ident,'waiting':True}
 start=time.time();src=fitz.open(original) if item['mime']=='application/pdf' else None
 image=Image.open(original).convert('RGB') if src is None else None
 count=len(src) if src else 1;pages=[];textparts=[];ocrpages=0
 for index in range(count):
  cache=work/(str(index+1)+'.json')
  if cache.exists():data=json.loads(cache.read_text('utf8'))
  else:
   native=src[index].get_text(sort=True).strip() if src else ''
   if len(re.sub(r'\s','',native))>=40:data={'page':index+1,'method':'native','text':native,'lines':[]}
   else:
    if src:
     pg=src[index];scale=min(2.5,3000/max(pg.rect.width,pg.rect.height));pix=pg.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
    else:im=image.copy();im.thumbnail((5500,5500))
    lines=ocr_image(im);data={'page':index+1,'method':'ocr','width':im.width,'height':im.height,'text':'\n'.join(l['text'] for l in lines),'lines':lines}
   atomic(cache,data)
  if data['method']=='ocr':ocrpages+=1
  pages.append(data);textparts.append(f"【原稿第 {index+1} 頁】\n"+data['text'])
  print(json.dumps({'source':ident,'page':index+1,'pages':count,'method':data['method'],'characters':len(data['text'])}),flush=True)
 # Smaller volumes keep every downloadable file below the platform's 10 MB limit.
 output=ROOT/'pdf';output.mkdir(exist_ok=True);volumes=[];out=fitz.open();first=1;estimate=0
 def save_volume(last):
  nonlocal out,first,estimate
  p=output/(ident+f'-{len(volumes)+1:02}.pdf');out.set_metadata({'title':item['title'].rsplit('.',1)[0],'author':'新楊平社區大學教師提供原稿','subject':'可搜尋電子書；OCR 初稿待人工校訂；保留原稿來源及原作權利','keywords':item['sourceUrl']});out.set_toc([[1,f'原稿第 {first+i} 頁',i+1] for i in range(len(out))]);out.save(p,garbage=4,deflate=True);out.close()
  assert p.stat().st_size<=10_485_760,'PDF volume exceeds upload limit'
  volumes.append({'filename':p.name,'bytes':p.stat().st_size,'firstPage':first,'lastPage':last,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()});out=fitz.open();first=last+1;estimate=0
 for index,data in enumerate(pages):
  # Rasterize only the derivative, retaining original visible layout. 165 dpi
  # and high quality JPEG bound enormous originals without changing source files.
  if src:
   pg=src[index];r=pg.rect;scale=min(2.3,2600/max(r.width,r.height));pix=pg.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
  else:im=image.copy();im.thumbnail((4000,4000));r=fitz.Rect(0,0,im.width*.24,im.height*.24)
  buff=io.BytesIO();im.save(buff,format='JPEG',quality=88,optimize=True);raw=buff.getvalue()
  if estimate+len(raw)>8_000_000 and len(out):save_volume(index)
  dest=out.new_page(width=r.width,height=r.height);dest.insert_image(dest.rect,stream=raw);estimate+=len(raw)+20000
  if data['method']=='ocr':layer(dest,data['lines'],data['width'],data['height'])
  else:
   # Keep native selectable text, clipped to original text blocks, as invisible.
   for block in src[index].get_text('blocks'):
    if block[6]!=0:continue
    lines=block[4].splitlines();height=max(1,(block[3]-block[1])/max(len(lines),1))
    layer(dest,[{'box':[block[0],block[1]+i*height,block[2],block[1]+(i+1)*height],'text':s} for i,s in enumerate(lines)],r.width,r.height)
 if len(out):save_volume(count)
 if src:src.close()
 text='\n\n'.join(textparts);(ROOT/'text').mkdir(exist_ok=True);(ROOT/'text'/(ident+'.txt')).write_text(text,'utf8')
 result={'id':ident,'title':item['title'],'sourceUrl':item['sourceUrl'],'pages':count,'ocrPages':ocrpages,'characters':len(text),'volumes':volumes,'status':'ocr-draft','seconds':round(time.time()-start,1)}
 atomic(receipt,result);return result
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--workers',type=int,default=4);ap.add_argument('--watch',action='store_true');ap.add_argument('--gpu',action='store_true');args=ap.parse_args()
 if not 1<=args.workers<=12:ap.error('--workers must be between 1 and 12')
 if args.gpu:
  import onnxruntime
  if 'DmlExecutionProvider' not in onnxruntime.get_available_providers():ap.error('--gpu requires onnxruntime-directml; SYP_ORT_PATH may point to an isolated installation')
  if args.workers>4:ap.error('--gpu supports at most four worker processes')
 items=json.loads((ROOT/'pending.json').read_text('utf8'));done=set()
 while True:
  ready=[x for x in items if x['id'] not in done and (ROOT/'originals'/(x['id']+('.pdf' if x['mime']=='application/pdf' else '.jpg'))).exists()]
  tasks=[];counts=[]
  for item in ready:
   if (ROOT/'results'/(item['id']+'.json')).exists():counts.append(0);continue
   if item['mime']=='application/pdf':
    with fitz.open(ROOT/'originals'/(item['id']+'.pdf')) as d:counts.append(len(d))
   else:counts.append(1)
  # Distribute individual pages globally so a long book can use available cores.
  for index in range(max(counts,default=0)):
   for item,count in zip(ready,counts):
    if index<count and not (ROOT/'pages'/item['id']/(str(index+1)+'.json')).exists():tasks.append((item,index))
  remaining={item['id']:0 for item in ready};by_id={item['id']:item for item in ready}
  for item,index in tasks:remaining[item['id']]+=1
  def finish(ident):
   result=process(by_id[ident])
   if not result.get('waiting'):done.add(ident);print(json.dumps({'completed':len(done),'id':ident,'characters':result['characters'],'pages':result['pages']}),flush=True)
  for ident,left in remaining.items():
   if not left:finish(ident)
  # MuPDF is not thread safe. Each spawned process owns its document handles,
  # model sessions and native state; assembly stays in the parent process.
  with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers,mp_context=multiprocessing.get_context('spawn'),initializer=configure_worker,initargs=(args.gpu,)) as pool:
   for future in concurrent.futures.as_completed([pool.submit(process_page,t) for t in tasks]):
    ident=future.result();remaining[ident]-=1
    if remaining[ident]==0:finish(ident)
  if len(done)==len(items) or not args.watch:break
  time.sleep(5)
 print(json.dumps({'completed':len(done),'total':len(items)}),flush=True)
if __name__=='__main__':main()
