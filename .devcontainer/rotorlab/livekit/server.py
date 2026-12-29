"""One-user, loopback-only Rotorlab dashboard."""
import http.server,json,os,sys,subprocess,threading,signal,time,secrets,shutil
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
PORT=8731
forwarded='disabled.invalid'
origins=['http://127.0.0.1:8731','http://localhost:8731']
if os.environ.get('CODESPACE_NAME'):
 forwarded=os.environ['CODESPACE_NAME']+'-8731.'+os.environ.get('GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN','app.github.dev')
 origins.append('https://'+forwarded)
TOKEN=secrets.token_urlsafe(24)
lock=threading.RLock()
state={'phase':'Ready','engine':'','rows':[],'events':[]}
worker=None
def supervise(engine):
 global worker
 with lock:
  if worker is not None:return False
  argv=[sys.executable,str(ROOT/"worker.py"),engine]
  if {line.split(':')[0].strip() for line in open('/proc/net/dev').readlines()[2:]}!={'lo'}:
   argv=['docker','run','--rm','--network','none','--cap-drop=ALL','--security-opt=no-new-privileges','--name','rotorlab-'+TOKEN[:10],'rotorlab-sitl:1',engine]
  state.update(phase='Starting',engine=engine,rows=[],events=[])
  try:worker=subprocess.Popen(argv,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,start_new_session=True,text=True)
  except OSError as e:
   state.update(phase='Failed',events=[str(e)])
   return False
  threading.Thread(target=consume,args=(worker,),daemon=True).start()
  return True
def consume(proc):
 global worker
 for line in proc.stdout:
  with lock:
   try:d=json.loads(line)
   except ValueError:d={'event':line.strip()}
   if 'row' in d:
    state['rows'].append(d['row'])
    if state['phase']=='Starting':state['phase']='Running'
   if 'event' in d:state['events'].append(d['event'])
 code=proc.wait()
 with lock:
  state['phase']='Stopped' if state['phase']=='Stopping' else 'Complete' if code==0 and state['rows'] else 'Failed'
  worker=None
def stop():
 with lock:
  proc=worker
  if proc is None:return
  state['phase']='Stopping'
  if proc.args[0]=='docker':
   subprocess.run(['docker','stop','-t','4','rotorlab-'+TOKEN[:10]],timeout=10,check=False)
  else:proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:
  try:os.killpg(proc.pid,signal.SIGKILL)
  except ProcessLookupError:pass
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,body,kind='application/json',status=200):
  buf=body.encode()
  self.send_response(status)
  self.send_header('Content-Type',kind+'; charset=utf-8')
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Frame-Options','DENY')
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Content-Length',str(len(buf)))
  self.end_headers()
  self.wfile.write(buf)
 def allowed(self):
  return self.headers.get('Host') in ('127.0.0.1:8731','localhost:8731',forwarded)
 def do_GET(self):
  if not self.allowed():return self.send_error(403)
  if self.path=='/':return self.reply((ROOT/'index.html').read_text().replace('%%TOKEN%%',TOKEN),'text/html')
  if self.path=='/state':
   with lock:body=json.dumps(state)
   return self.reply(body)
  self.send_error(404)
 def do_POST(self):
  if not self.allowed() or self.headers.get('X-Rotorlab')!=TOKEN or self.headers.get('Origin') not in origins:return self.send_error(403)
  if self.path=='/stop':stop()
  elif self.path in ('/px4','/ap'):
   if not supervise(self.path[1:]):return self.reply('{}',status=409)
  else:return self.send_error(404)
  self.reply('{}')
if __name__=='__main__':
 signal.signal(signal.SIGTERM,lambda *_:sys.exit(0))
 with http.server.ThreadingHTTPServer(('127.0.0.1',PORT),Handler) as app:
  print('Open http://127.0.0.1:8731',flush=True)
  try:app.serve_forever()
  except KeyboardInterrupt:pass
  finally:stop()
