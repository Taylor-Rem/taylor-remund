// Geometry, combed wool and local transforms extracted by studies/hold-this/one-more/web.py.
import * as T from 'three';
import asset from './patch.bin.gz?url';

interface Batch {
  node: string;
  kind: string;
  n: number;
  count: number;
  lo: number[];
  span: number[];
}
interface Header {
  nodes: { name: string; parent: string }[];
  meshes: Batch[];
}

function surface(kind: string) {
  if (kind === 'nap') return new T.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.28, depthWrite: false,
  });
  if (kind === 'lamp') return new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const metal = kind === 'metal', paint = kind === 'paint';
  const m = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, metalness: metal ? .46 : 0,
    roughness: metal ? .32 : paint ? .24 : .91,
  });
  // Procedural grain in object space follows the clothing and boards through each pose.
  if (['wood','felt','metal'].includes(kind)) {
    m.customProgramCacheKey = () => 'puppet-' + kind;
    m.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 patchPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npatchPoint = position;');
      shader.fragmentShader = `
        varying vec3 patchPoint;
        float patchNoise(vec3 p) {
          p = fract(p * .1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
      ` + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float fuzz = patchNoise(floor(patchPoint * 145.));
        ${kind==='wood' ? `
          float grain = patchPoint.y * 215. + patchPoint.z * 173. + 1.7 * sin(patchPoint.x * 3.1 + patchPoint.y * 17.);
          diffuseColor.rgb *= .88 + .08*sin(grain) + .14*fuzz + .085*sin(grain * .26);
        ` : 'diffuseColor.rgb *= .89 + .22 * fuzz;'}
      `).replace('#include <opaque_fragment>', `
        ${kind==='felt' ? 'outgoingLight += vec3(1.,.72,.42)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*(.065+.16*fuzz);' : ''}
        #include <opaque_fragment>
      `);
    };
  }
  return m;
}

export async function loadPatch(stage: 'portrait' | 'bench') {
  const response = await fetch(asset);
  if (!response.ok) throw Error('Missing puppet');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const buffer = bytes[0] === 31 && bytes[1] === 139
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes.buffer;
  const size = new DataView(buffer).getUint32(0,true);
  const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
  let offset = 4 + size;
  function take(length: number) {
    offset += length;
    return buffer.slice(offset-length,offset);
  }
  const root = new T.Group();
  root.rotation.x = -Math.PI/2;
  const parts = new Map<string,T.Group>([['Set',root]]);
  const part = (name: string) => parts.get(name)!;
  const tracks = header.nodes.map(({name,parent}) => {
    const node = new T.Group();
    node.name = name;
    (parent ? part(parent) : root).add(node);
    parts.set(name,node);
    return {node, poses:new Float32Array(take(178 * 9 * 4))};
  });
  if (stage === 'bench') {
    for (const {node} of tracks) {
      if (node.parent === root && !/^(PATCH •|Driver paw|Screw paw|Sleeve •|Bound cuff)/.test(node.name))
        root.remove(node);
    }
  }
  const materials = new Map<string,T.Material>();
  for (const {node,kind,n,count,lo,span} of header.meshes) {
    const line = kind === 'nap', wide = n > 65535;
    if (stage === 'bench' && (node === 'Set' || !root.getObjectByName(node))) {
      offset += n * (line ? 9 : 12) + count * (wide ? 4 : 2);
      continue;
    }
    const xyz = new Uint16Array(take(n*6));
    const geo = new T.BufferGeometry();
    const positions = new Float32Array(n*3);
    for (let d=0;d<3;d++)
      for (let i=0;i<n;i++) positions[i*3+d] = lo[d]! + span[d]! * xyz[d*n+i]! / 65535;
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    if (!line) geo.setAttribute('normal',new T.BufferAttribute(new Int8Array(take(n*3)),3,true));
    const rgb = new Uint8Array(take(n*3));
    const color = Float32Array.from(rgb, v => (v/255)**2);
    geo.setAttribute('color',new T.BufferAttribute(color,3));
    if (!line) geo.setIndex(new T.BufferAttribute(wide ? new Uint32Array(take(4*count)) : new Uint16Array(take(2*count)),1));
    if (!materials.has(kind)) materials.set(kind,surface(kind));
    const mesh = line ? new T.LineSegments(geo,materials.get(kind)) : new T.Mesh(geo,materials.get(kind));
    if (line) mesh.raycast = () => {};
    mesh.receiveShadow = !line;
    mesh.castShadow = !line && node !== 'Set';
    part(node).add(mesh);
  }
  if (offset !== buffer.byteLength) throw Error('Puppet and decoder versions differ');
  function pose(frame: number, keepBench = false) {
    const j = Math.min(177,Math.max(0,Math.floor(frame))) * 9;
    for (const {node,poses} of tracks) {
      if (keepBench && !/^(PATCH •|01 •|Near eye|Far eye|Reflected lamp|Notched ear|Pricked ear|Driver paw|Screw paw|Knuckle|Sleeve •|Bound cuff|Screwdriver)/.test(node.name)) continue;
      node.position.fromArray(poses,j);
      node.rotation.set(poses[j+3]!,poses[j+4]!,poses[j+5]!,'ZYX');
      node.scale.fromArray(poses,j+6);
    }
  }
  pose(109);
  return {root,part,pose};
}
export type Puppet = Awaited<ReturnType<typeof loadPatch>>;
