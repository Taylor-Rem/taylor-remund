// Retarget Hold This's existing paw contacts to the film puppet. The simulation
// keeps ownership of the objects, so changing the model cannot affect a transfer.
import * as T from 'three';
import { pawPoint, type FullPose } from '../../workshop/view/kit/pieces/patch-felt/perform.ts';
import { loadPatch } from './puppet.ts';

const up = new T.Vector3(0,0,1);
export async function livePatch(original: T.Object3D) {
  const {root,part} = await loadPatch('bench');
  root.position.set(0,1.067,-.84);
  root.scale.setScalar(.532);
  root.userData.action = 'patch';
  original.parent!.add(root);
  original.removeFromParent();
  const h=part('01 • head turn'), torso=part('PATCH • bust');
  const shoulder = new T.Vector3(), end = new T.Vector3(), elbow = new T.Vector3();
  const delta = new T.Vector3(), fore = new T.Vector3();
  function segment(node:T.Object3D, a:T.Vector3, b:T.Vector3, width:number, extra:number) {
    delta.subVectors(b,a);
    node.position.copy(a).lerp(b,.5);
    node.scale.set(width,width,delta.length()*.5+extra);
    node.quaternion.setFromUnitVectors(up,delta.normalize());
  }
  function arm(pose:FullPose, side:'left'|'right') {
    // Patch's right paw is on the visitor's left.
    const right=side==='right', s=right ? -1 : 1, suffix=right ? '' : '.001';
    const paw=part(right ? 'Driver paw' : 'Screw paw');
    const cuff=part('Bound cuff'+suffix);
    end.fromArray(pawPoint(pose,side)).multiplyScalar(3).add(original.position);
    root.worldToLocal(end);
    end.z+=.11;
    end.y+=.11;
    paw.position.copy(end);
    paw.rotation.set(.12,s*.16+pose.arms[side].wrist*.44,-s*.19,'ZYX');
    shoulder.set(s*1.14,-.26,-1.39);
    elbow.set(s*(1.62+Math.max(0,s*end.x-1.38)*.36),Math.min(-.87,end.y+1.23),-1.58+.22*(end.z+1.42));
    segment(part('Sleeve • elbow'+suffix),shoulder,elbow,.396,.32);
    fore.subVectors(end,elbow).normalize();
    cuff.position.copy(end).addScaledVector(fore,-.33);
    cuff.quaternion.setFromUnitVectors(up,fore);
    segment(part('Sleeve • forearm'+suffix),elbow,cuff.position,.351,.219);
  }
  return (p:FullPose, time:number, reduced:boolean, looking:boolean, ledger:boolean)=>{
    torso.position.z = reduced ? 0 : .017*Math.sin(time*2.28);
    const pitch=looking ? (ledger ? -.35 : -.205) : .155-p.headPitch*.62;
    // Keep actor and eye direction in phase during the transition back to the bench.
    const angle = T.MathUtils.clamp((p.headPitch-.09)/.29,0,1);
    h.rotation.set(T.MathUtils.lerp(.15-p.headPitch*.58,pitch,angle), .05+p.headTilt*.26, p.headYaw*.74+.05, 'ZYX');
    for(let i=0;i<2;i++) {
      const s=2*i-1;
      const ear=part(i?'Pricked ear':'Notched ear');
      ear.rotation.y=s*(.495-p.ears[i]!*.21);
      const eye=part(i?'Far eye':'Near eye');
      const dx=p.gaze[0]*.136;
      eye.position.set(s*.506+dx,-.914+s*.31*dx,-.026+p.gaze[1]*.048);
      eye.scale.set(1+Math.max(0,s*h.rotation.z)*.26,1,p.lids[i]!>.97 ? .05 : 1.06-p.lids[i]!*.23);
    }
    arm(p,'left');
    arm(p,'right');
  };
}
