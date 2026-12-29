"""Worker for one preconfigured simulation. Only run in a loopback-only network."""
import sys, os, socket, subprocess, json, signal, tempfile, time, math
from pathlib import Path
from pymavlink import mavutil
ROOT=Path(__file__).resolve().parent
BASE=Path(os.environ.get('ROTORLAB_HOME',ROOT/'engines')).resolve()
def report(key,value):
 print(json.dumps({key:value},allow_nan=False),flush=True)
def stop(*args):
 raise SystemExit(0)
signal.signal(signal.SIGTERM,stop)
if {line.split(':')[0].strip() for line in open('/proc/net/dev').readlines()[2:]}!={'lo'}:
 raise SystemExit('Simulation requires a loopback-only network namespace')
def execute(kind):
 px=kind=='px4'
 port=14550 if px else 14565
 c=mavutil.mavlink_connection('udpin:127.0.0.1:'+str(port))
 env=dict(os.environ)
 if px:
  build=BASE/'px4/build/px4_sitl_sih'
  Path('eeprom').mkdir()
  Path('etc').symlink_to(build/'etc',target_is_directory=True)
  Path('minimal.sh').write_text('echo "Rotorlab single process"\n')
  env.update(PX4_SIM_MODEL='sihsim_quadx',PX4_SIMULATOR='sihsim')
  argv=[str(build/'bin/px4'),'-s',str(Path('minimal.sh').absolute())]
 else:
  argv=[str(BASE/'ap/arducopter'),'--model','quad','--speedup','4','--defaults',str(BASE/'ap/copter.parm'),'--serial0','udpclient:127.0.0.1:14565','--serial1','none','--serial2','none','--wipe']
 with open('engine.log','w') as log:
  p=subprocess.Popen(argv,env=env,stdin=subprocess.PIPE,stdout=log,stderr=subprocess.STDOUT)
 def send(command):
  p.stdin.write((command+'\n').encode());p.stdin.flush()
 try:
  if px:
   commands=['param set SYS_AUTOSTART 10040']
   for f in [Path('etc/init.d-posix/rcS'),Path('etc/init.d/rc.mc_defaults'),next(Path('etc/init.d-posix/airframes').glob('10040_*'))]:
    for line in f.read_text().splitlines():
     cmd=line.strip().split('#')[0].strip()
     if cmd.startswith(('param set CAL_', 'param set-default ', 'param set SIH_')) and '$' not in cmd:commands.append(cmd)
   commands+=['dataman start','simulator_sih start','sensor_baro_sim start','sensor_gps_sim start','sensor_mag_sim start','load_mon start','battery_simulator start','system_power_simulator start','tone_alarm start','rc_update start','manual_control start','sensors start','commander start','ekf2 start','pwm_out_sim start -m sim','control_allocator start','mc_rate_control start','mc_att_control start','mc_hover_thrust_estimator start','flight_mode_manager start','mc_pos_control start','land_detector start multicopter','navigator start','mavlink start -x -u 18570 -t 127.0.0.1 -o 14550 -r 4000000 -f','mavlink stream -u 18570 -s GLOBAL_POSITION_INT -r 10','mavlink stream -u 18570 -s ATTITUDE -r 10','mavlink boot_complete']
   for command in commands:send(command);time.sleep(.025)
  if not c.wait_heartbeat(timeout=16):
   raise RuntimeError('No heartbeat. '+Path('engine.log').read_text()[-500:])
  report('event','Simulation heartbeat received')
  if not px:c.mav.request_data_stream_send(1,1,0,10,1)
  def cmd(n,p=0,z=0):c.mav.command_long_send(1,1,n,0,p,0,0,0,0,0,z)
  start=time.monotonic();t0=None;last=-1;take=None;att=[0,0,0];seen=set();second=-1;attempt=-6;armed=False;land=False;peak=0
  while time.monotonic()-start<85 and p.poll() is None:
   m=c.recv_match(blocking=True,timeout=.2)
   now=time.monotonic()-start
   if px and int(now)>second:
    second=int(now)
    c.mav.heartbeat_send(6,8,0,0,0)
    if now>13 and not armed and now-attempt>7:
     send('commander takeoff');attempt=now
    if armed and not land and now-attempt>15:send('commander land');land=True
   if not m:continue
   k=m.get_type()
   if k=='STATUSTEXT' and m.text not in seen:
    seen.add(m.text);report('event',m.text)
   if k=='ATTITUDE':att=[round(math.degrees(x),3) for x in [m.roll,m.pitch,m.yaw]]
   if k!='GLOBAL_POSITION_INT':continue
   t=m.time_boot_ms/1000;h=m.relative_alt/1000
   if t0 is None:t0=t
   if t-last<.085:continue
   active=bool(c.motors_armed());armed|=active
   if active:peak=max(h,peak)
   report('row',[round(t-t0,3),h,*att,c.flightmode,int(active)])
   if not px and int(t)!=int(last):
    if t>9 and not take:
     if c.flightmode!='GUIDED':c.set_mode('GUIDED')
     elif not active:cmd(400,1)
     else:cmd(22,0,3);take=t
    if take and t-take>14 and c.flightmode!='LAND':c.set_mode('LAND');land=True
   last=t
   if armed and land and not active and peak>1:
    report('event','Flight completed. Simulated motors disarmed.')
    return
  raise RuntimeError('Simulation ended without confirmed takeoff and landing.')
 finally:
  if p.poll() is not None:print(Path('engine.log').read_text()[-600:],file=sys.stderr)
  signal.signal(signal.SIGTERM,signal.SIG_IGN)
  if p.poll() is None:
   try:
    if px:send('shutdown')
    else:p.terminate()
    p.wait(timeout=3)
   except (BrokenPipeError,subprocess.TimeoutExpired):p.kill();p.wait()
  c.close()
if __name__=='__main__':
 assert sys.argv[1] in ('px4','ap')
 with tempfile.TemporaryDirectory(prefix='rotorlab-') as d:
  os.chdir(d)
  execute(sys.argv[1])
