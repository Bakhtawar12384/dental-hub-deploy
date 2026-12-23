/* Offline path tracer for the treatment films: shapes are distance functions, light is
   followed into enamel, dentine and gum. All lengths are millimetres. Not deployed. */
export const KINDS = [ // width, crown height, depth, root length | type 0 incisor 1 canine 2 premolar 3 molar
  [8.6, 10.4, 7.2, 13, 0], [6.7, 9.0, 6.3, 13, 0], [7.7, 10.0, 8.1, 16, 1], [7.1, 8.4, 9.0, 13, 2], [6.8, 7.8, 9.0, 13, 2], [10.2, 7.4, 11, 12, 3],
  [5.4, 8.9, 5.9, 12.5, 0], [6.0, 9.2, 6.2, 13.5, 0], [6.9, 10.4, 7.7, 15.5, 1], [7.1, 8.3, 7.9, 14, 2], [7.2, 7.9, 8.2, 14, 2], [11, 7.4, 10.4, 13, 3]];
const NK = KINDS.length;
export const common = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp usampler3D; precision highp sampler2D;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);} 
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}
const vec4 KD[${NK}]=vec4[${NK}](${KINDS.map((k) => `vec4(${k.slice(0, 4).map((v) => v.toFixed(3))})`).join(',')});
const int KT[${NK}]=int[${NK}](${KINDS.map((k) => k[4]).join(',')});
// one tooth: y=0 at the neck, +y towards the biting edge, +z towards the lip
float toothF(vec3 p,int k){
  vec4 K=KD[k];int ty=KT[k];float W=K.x,H=K.y,D=K.z,R=K.w;
  float c=clamp(p.y/H,0.,1.),s=max(-p.y/R,0.);
  float nk=ty==0?.70:ty==1?.72:.76;
  float hw=.5*W*(nk+(1.-nk)*sin(min(c*(ty<2?1.45:2.1),1.)*1.5708));
  if(ty==0)hw*=1.-.05*smoothstep(.72,1.,c); if(ty==1)hw*=1.-.30*smoothstep(.62,1.05,c); if(ty>1)hw*=1.-.13*smoothstep(.5,1.,c);
  float zl,zs;
  if(ty==0){zl=D*(.40+.24*c-.50*c*c);zs=D*(-.46-.10*sin(PI*min(c*2.6,1.))+.50*pow(c,.8));}
  else if(ty==1){zl=D*(.41+.32*c-.55*c*c);zs=D*(-.47-.10*sin(PI*min(c*2.4,1.))+.50*pow(c,1.1));}
  else{zl=D*(.40+.34*c-.42*c*c);zs=-D*(.40+.38*c-.42*c*c);}
  float rs=pow(max(1.-pow(min(s,1.),1.7),0.),.62)*(1.-.22*min(s*3.,1.));rs=max(rs,.02);
  hw*=rs;zl*=rs;zs*=mix(1.,rs,1.);
  float zc=.5*(zl+zs),hd=max(.5*(zl-zs),.05);
  vec3 q=p;q.x+=ty<2?.012*W*sin(c*3.):0.; q.x-=.9*s*s; // roots lean back a little
  float bow=(ty==0?.030:ty==1?.05:.0)*(1.-min(s*4.,1.));q.z+=bow*q.x*q.x*c;
  if(ty<2){float g=smoothstep(.15,.75,c);float a=q.x/(W*.5);q.z+=.04*g*(exp(-pow((a-.32)/.13,2.))+exp(-pow((a+.32)/.13,2.)));} // the two faint grooves
  float n=ty==0?mix(2.3,3.1,c):ty==1?2.2:ty==2?2.4:2.9;
  float e=pow(pow(abs(q.x)/hw,n)+pow(abs(q.z-zc)/hd,n),1./n);
  float side=(e-1.)*min(hw,hd);
  float ax=clamp(q.x/(W*.5),-1.12,1.12),top;
  if(ty==0){float w=ax>0.?.115:.075;top=p.y-H*(1.-w*pow(abs(ax),4.)-.008*cos(ax*9.));}
  else if(ty==1)top=p.y-H*(1.-.26*(sqrt(ax*ax+.012)-.11)*(ax>0.?1.12:.9));
  else if(ty==2){float az=q.z/(D*.5);top=p.y-H*(1.-.22*(sqrt(ax*ax+.03)-.17)-.05*(az<0.?1.:0.)*-az*2.)+1.7*exp(-pow((q.z+.3)/1.05,2.))*(1.-.5*ax*ax);}
  else{top=p.y-H*(1.-.10*ax*ax)+1.5*exp(-pow(q.z/.95,2.))+1.15*exp(-pow((q.x-.2)/.85,2.))-.35;}
  float d=smax(side,top,ty==0?.75:ty==1?.9:1.1);
  return smax(d,-(p.y+R),.8);
}
float toothD(vec3 p,int k){vec2 e=vec2(.05,0);float f=toothF(p,k);vec3 g=vec3(toothF(p+e.xyy,k)-f,toothF(p+e.yxy,k)-f,toothF(p+e.yyx,k)-f)/e.x;return f/max(length(g),.6);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
// bracket: pad, body, four tie wings, slot. x along the wire, y towards the biting edge, z out
float bracketD(vec3 p){
  vec3 q=p;q.z+=.045*p.x*p.x+.02*p.y*p.y;
  float pad=box(q-vec3(0,0,.12),vec3(1.95,1.75,.26),.22);
  float body=box(p-vec3(0,0,.75),vec3(1.5,1.1,.62),.18);
  vec3 w=vec3(abs(p.x)-.98,abs(p.y),p.z);
  float post=box(w-vec3(0,.72,1.35),vec3(.50,.46,.62),.12);
  vec3 u=w-vec3(0,1.18,1.62);u.z+=.28*max(u.y+.2,0.)*max(u.y+.2,0.);
  float wing=box(u,vec3(.50,.72,.23),.17);
  float d=smin(smin(pad,body,.35),smin(post,wing,.18),.16);
  d=smax(d,-box(p-vec3(0,0,1.95),vec3(4.,.30,.82),.05),.07);
  d=smax(d,-box(p-vec3(0,0,1.95),vec3(.36,3.,.72),.10),.10);
  return d;
}
// elastic: a ring tucked under the wings and stretched over the wire
float elasticD(vec3 p,float grow){
  p.xy/=grow;float a=atan(p.y,p.x);float c=abs(cos(a)),s=abs(sin(a));
  float r=pow(pow(c/1.66,3.4)+pow(s/1.32,3.4),-1./3.4);
  float z=mix(1.08,1.86,smoothstep(.55,.95,c));
  vec2 q=vec2(length(p.xy)-r,p.z-z);return (length(q)-.27*clamp((1.75-grow)*4.,.02,1.))*.8;
}
`;
export const quad = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/* each tooth kind once, side by side in one block */
export const KBOX = { n: [72, 176, 72], lo: [-7, -18, -7.5], hi: [7, 13, 7.5] };
export const bakeKinds = common + `uniform float uL;out float o;
void main(){vec3 n=vec3(72,176,72);int k=int(gl_FragCoord.x)/72;vec3 u=vec3(mod(gl_FragCoord.x,72.),gl_FragCoord.y,uL+.5)/n;
vec3 p=mix(vec3(-7,-18,-7.5),vec3(7,13,7.5),u);o=toothD(p,k);}`;

const sceneU = `const int MT=42;uniform vec4 uT[MT*3];uniform vec4 uB[MT*4];uniform int uNT;uniform vec3 uLo,uHi;uniform sampler2D uWire;uniform int uNW;uniform int uMode;uniform vec4 uOld[3];
uniform vec4 uC[MT];uniform vec4 uX[8];uniform vec4 uP[54];uniform int uNP;
// uC: what a tooth is (0 whole, 1 missing, 2 crown, 3 shaped, 4 broken, 5 denture, 7 false tooth, 8 out of its socket), amount, where it is sliced (99 = not), decay or stain
float elD(vec3 q){vec3 u=(q-uX[0].xyz)/vec3(1.,1.15,1.3);return length(u);}
float pulpD(vec3 q,int k){float H=KD[k].y,R=KD[k].w,s=max(-q.y/R,0.);q.x-=.9*s*s;float r=mix(.17,.98,smoothstep(-R*.85,H*.3,q.y));return smax(length(q.xz*vec2(1.,.8))-r,max(q.y-H*(.40+.05*cos(q.x*3.)*0.+.10*smoothstep(.1,.8,abs(q.x))),-(R-.9)-q.y),.9);}
float accD(vec3 q,int k){float H=KD[k].y;return max(length(q.xz)-1.25,mix(H+2.,H*.3,uX[2].z)-q.y);}
// everything taken out of the treated tooth so far
float holeD(vec3 q,int k){float h=99.;if(uX[1].x>.01)h=(elD(q)-uX[1].x)*.95;if(uX[2].z>.001)h=min(h,min(accD(q,k),max(pulpD(q,k),uX[2].x-q.y)));return h;}
float modT(float d,vec3 q,int i){int c=int(uC[i].x+.5),k=int(uT[i*3+2].w+.5);float H=KD[k].y,a=uC[i].y;
  if(c==2||c==7)d=smax(d-.04,.25-q.y,.25);
  if(c==3){float up=smoothstep(.1,1.0,q.y);d=smax(d+1.15*a*up,q.y-(H-1.9*a),.8);if(uC[i].x>3.1)d=smax(d,q.y-(H*.62+.30*q.x+1.1*vn(q*1.1+4.)+.35*vn(q*3.)+a*5.),.22);}
  if(c==4||c==8)d=smax(d,q.y-(H*.62+.30*q.x+1.1*vn(q*1.1+4.)+.35*vn(q*3.)+(1.-a)*9.),.22);
  if(uC[i].z<50.){d=smax(d,-holeD(q,k),.12);d=smax(d,q.z-uC[i].z,.05);}
  return d;}
float primD(vec3 p,int j){vec4 A=uP[j*3],B=uP[j*3+1];float mt=uP[j*3+2].w;vec3 ba=B.xyz-A.xyz,pa=p-A.xyz;float L=length(ba),h=dot(pa,ba)/(L*L),c=clamp(h,0.,1.);
  if(mt>1.5&&mt<2.5){vec3 u=ba/L,x=normalize(cross(u,vec3(0,0,1))),y=cross(u,x);float r=length(pa-u*dot(pa,u)),an=atan(dot(pa,y),dot(pa,x))+uX[7].w,f=fract(h*L/1.15-an/6.28318);float th=.42*smoothstep(0.,.35,f)*smoothstep(1.,.6,f)*smoothstep(1.,.8,h);return max(r-mix(A.w,B.w,c)-th,max(-h,h-1.)*L)*.62;}
  if(mt>2.5&&mt<3.5){float f=length(pa/vec3(B.xyz))-1.;return f*min(B.x,min(B.y,B.z))+.25*vn(p*2.6);}
  return length(pa-ba*c)-mix(A.w,B.w,c);}
vec3 loc(vec3 p,int i){vec4 a=uT[i*3],b=uT[i*3+1],c=uT[i*3+2];p-=vec3(a.w,b.w,floor(c.w/100.)*0.+uB[i*4+3].z);return vec3(dot(a.xyz,p),dot(b.xyz,p),dot(c.xyz,p));}
int kind(int i){return int(uT[i*3+2].w+.5);}
vec3 bloc(vec3 p,int i){vec4 a=uB[i*4],b=uB[i*4+1],c=uB[i*4+2];p-=vec3(a.w,b.w,c.w);return vec3(dot(a.xyz,p),dot(b.xyz,p),dot(c.xyz,p))/max(uB[i*4+3].x,.01);}
float wireR(){return .235;}
float seg(vec3 p,int i){vec3 a=texelFetch(uWire,ivec2(i,0),0).xyz;vec4 B=texelFetch(uWire,ivec2(i+1,0),0);if(B.w<.5)return 99.;vec3 ab=B.xyz-a,q=p-a;return length(q-ab*clamp(dot(q,ab)/dot(ab,ab),0.,1.))-wireR();}
`;
/* the whole mouth (or the cutaway) into one volume, once per frame */
export const bakeScene = common + sceneU + `uniform float uL;uniform vec3 uN;uniform sampler3D uK;
layout(location=0) out vec4 o0;layout(location=1) out uvec4 o1;layout(location=2) out vec4 o2;
float kd(vec3 p,int k){vec3 a=vec3(-7,-18,-7.5),b=vec3(7,13,7.5);vec3 q=clamp(p,a+.12,b-.12);float ex=length(p-q);vec3 u=(q-a)/(b-a);u.x=(u.x+float(k))/${NK}.;return textureLod(uK,u,0.).r+ex;}
void main(){
  vec3 p=mix(uLo,uHi,vec3(gl_FragCoord.xy,uL+.5)/uN);
  float skip=99.,dx=99.,xi=0.,dd=99.,dt=99.,dg=99.,db=99.,dw=99.,bone=99.,tag=0.;int it=0,ib=0,iw=0;float sock=99.;
  for(int i=0;i<uNT;i++){
    vec3 q=loc(p,i);int k=kind(i);vec4 K=KD[k];
    float far=length(q-vec3(0,-4,0));
    if(far>26.){skip=min(skip,far-24.5);continue;}
    float d0=kd(q,k),d=d0;int cd=int(uC[i].x+.5);bool rooted=cd==0||cd==3||cd==4;
    if(cd!=1){d=modT(d0,q,i);if(d<dt){dt=d;it=i;}}
    if(uC[i].z<50.){ // what is put back into the treated tooth
      float cut=q.z-uC[i].z,gp=max(max(max(pulpD(q,k)+.02,uX[2].x-q.y),q.y-uX[2].y),cut);if(gp<dx){dx=gp;xi=102.;}
      float fl=max(max(max(holeD(q,k)+.015,d0+.01),max(q.y-uX[1].y,uX[2].y-q.y)),cut-.005);if(uX[1].y>-50.&&fl<dx){dx=fl;xi=100.;}}
    if(uX[6].w>.001&&uC[i].y>.001&&cd==0){float n=vn(q*1.5+float(i)*3.)*.7+vn(q*4.)*.45,bd=smoothstep(-.4,.5,q.y)*smoothstep(3.9,1.5,q.y+n*1.2);float ta=d0-(.95*n*bd*uC[i].y-.12);if(ta<dx){dx=ta;xi=101.;}}
    if(uMode!=1&&cd==5){float ax=q.x/(K.x*.5),under=.3+2.8*min(ax*ax,1.15)-q.y;float g=smax(d0-(.45+1.1*(1.-exp(-max(under,0.)*.6))),-under,.55);vec3 e=(q-vec3(0,-5.,-1.2))/vec3(K.x*.8+1.,7.,K.z*.5+1.9);g=smin(g,(length(e)-1.)*4.6,2.5);dd=dd>90.?g:smin(dd,g,1.6);}
    else if(uMode!=1&&cd==1){vec3 e=(q-vec3(0,-14.5+uC[i].y,-2.))/vec3(K.x*.95+1.6,13.,K.z*.5+1.6);float g=(length(e)-1.)*5.;dg=dg>90.?g:smin(dg,g,3.6);}
    else if(uMode!=1&&rooted){
      float ax=q.x/(K.x*.5);
      float m=.25+3.3*min(ax*ax,1.15)*(KT[k]>1?.62:1.)-.9*smoothstep(1.,-6.,q.z)*0.;           // scalloped edge
      float under=m-q.y;                                             // depth below the edge
      float th=.10+.95*(1.-exp(-max(under,0.)*.6))+.22*exp(-pow((under-1.)/.7,2.));
      float body=d-th; float g=smax(body,-under,.55);
      vec3 e=(q-vec3(0,-13.,-2.2))/vec3(K.x*.92+1.4,12.5,K.z*.5+2.3);float el=(length(e)-1.)*5.2;
      g=smin(g,el,4.8);dg=dg>90.?g:smin(dg,g,2.6);
    }else if(rooted)sock=min(sock,d0-.32);
    if(uB[i*4+3].x>.001){vec3 b=bloc(p,i);if(length(b)<6./uB[i*4+3].x){float bd=min(bracketD(b),uB[i*4+3].y>.01?elasticD(b,uB[i*4+3].y):99.)*uB[i*4+3].x;if(bd<db){db=bd;ib=i;}}else{float bd=(length(b)-3.6)*uB[i*4+3].x;if(bd<db){db=bd;ib=i;}}}
  }
  if(uMode!=1){ // tongue, far back and low
    vec3 t=(p-vec3(0,-9.,-24.))/vec3(17.,8.5,16.);float to=(length(t)-1.)*8.;if(uMode==0&&uX[5].z<.5)dg=min(dg,to);if(dd<dg){dg=dd;tag=1.;}
  }else{
    float cut=p.z;float crest=-2.6+.5*cos(p.x*.75);
    float blk=smax(p.y-crest,cut,.12);
    vec3 op=p-uOld[0].xyz;float cs=uOld[0].w,sn=uOld[1].x;vec3 oq=vec3(cs*op.x+sn*op.y,-sn*op.x+cs*op.y,op.z);
    float olds=kd(oq,int(uOld[1].y))-.32;                         // where the socket was
    float opn=uOld[2].w,heal=uX[6].y,lvl=mix(-22.,1.,min(heal*1.25,1.));float hol=uX[5].w>.5?length((p-uX[4].xyz)-(uX[5].xyz-uX[4].xyz)*clamp(dot(p-uX[4].xyz,uX[5].xyz-uX[4].xyz)/max(dot(uX[5].xyz-uX[4].xyz,uX[5].xyz-uX[4].xyz),1e-4),0.,1.))-uX[4].w:99.;
    float scr=99.;for(int j=0;j<uNP;j++)if(uP[j*3+2].w>1.5&&uP[j*3+2].w<2.5)scr=min(scr,primD(p,j));
    float fresh=smoothstep(.12,-.25,olds)*(opn>.5?step(p.y,lvl):1.);
    vec3 v=p*.78+vec3(fbm(p*.5)*1.6);float cav=fbm(v*1.05)-.47;     // spongy holes
    float solidness=max(max(smoothstep(-1.5,-.3,p.y-crest),smoothstep(1.3,.35,sock)),max(fresh*.75,max(smoothstep(1.,.3,opn>.5?olds:99.),max(smoothstep(.9,.3,hol),smoothstep(2.2,.4,scr)*uX[6].z))));
    float holes=(-cav*2.6-.02)+solidness*1.8;
    bone=smax(smax(blk,-holes*1.1,.25),-sock,.14);if(opn>.5)bone=smax(bone,-max(olds,lvl-p.y),.14);if(hol<90.)bone=smax(bone,-hol,.1);
    float lead=uNT>1?kd(loc(p,1),kind(1))-.32:sock;tag=fresh>.02?fresh:-exp(-pow(max(lead,0.)/1.5,2.))*uOld[1].z*smoothstep(.2,1.6,(p.x-uOld[2].x)*uOld[1].w)*smoothstep(-15.,-3.,p.y);if(scr<90.&&uX[6].z>.01)tag=max(tag,uX[6].z*exp(-pow(max(scr,0.)/1.1,2.)));tag-=uX[3].w*exp(-dot(p-uX[3].xyz,p-uX[3].xyz)/5.);
    float gt=1.15+1.0*pow(abs(sin(p.x*.0+0.)),2.);
    float edge=1e3;for(int i=0;i<uNT;i++){int cd=int(uC[i].x+.5);vec3 q=loc(p,i);float ax=q.x/(KD[kind(i)].x*.5);if(cd==0||cd==3||cd==4)edge=min(edge,.1+2.3*min(ax*ax,1.6));else if(cd==1&&abs(ax)<1.6)edge=min(edge,mix(2.2,.9-.5*(1.-ax*ax*.4),smoothstep(1.5,.7,abs(ax))));}
    float gum=smax(smax(p.y-min(edge,2.2),crest+.05-p.y,.25),cut-.02,.2);gum=smax(gum,-(sock-.1),.25);if(opn>.5)gum=smax(gum,-(olds+3.6*smoothstep(.45,.95,heal)),.4);if(hol<90.)gum=smax(gum,-hol,.2);
    dg=gum;
  }
  for(int j=0;j<uNP;j++){float d=primD(p,j);if(d<dx){dx=d;xi=float(j);}}
  for(int i=0;i<uNW-1;i++){float d=seg(p,i);if(d<dw){dw=d;iw=i;}}
  o0=vec4(min(dt,skip),dg,db,dw);o1=uvec4(it,ib,iw&255,iw>>8);o2=vec4(bone,tag,dx,xi);
}`;

export const trace = common + sceneU + `
uniform sampler3D uG,uH;uniform usampler3D uI;uniform sampler2D uPrev;uniform vec3 uN;
uniform vec3 uEye,uAt;uniform float uFov,uLens,uFocus,uExp;uniform vec2 uRes;uniform int uS;uniform vec3 uElastic;uniform float uClean;
out vec4 o;
uint st;uint rn(){st=st*747796405u+2891336453u;uint w=((st>>((st>>28)+4u))^st)*277803737u;return (w>>22)^w;}
float R(){return float(rn())/4294967296.;}
vec3 cosd(vec3 n){float u=R()*2.-1.,a=R()*2.*PI;vec3 v=n+vec3(sqrt(1.-u*u)*vec2(cos(a),sin(a)),u)*.999;return normalize(v);}
vec3 iso(){float u=R()*2.-1.,a=R()*2.*PI;return vec3(sqrt(1.-u*u)*vec2(cos(a),sin(a)),u);}
vec3 uvw(vec3 p){return (p-uLo)/(uHi-uLo);}
vec4 G(vec3 p){return textureLod(uG,uvw(p),0.);}
uvec4 I(vec3 p){return texelFetch(uI,ivec3(clamp(uvw(p),0.,.9999)*uN),0);}
float soft(vec3 d,vec3 c,float w,float h,float e){vec3 f=normalize(c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float z=dot(d,f);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,r),dot(d,u))/z);return smoothstep(w+e,w-e,q.x)*smoothstep(h+e,h-e,q.y);}
vec3 env(vec3 d){
  vec3 c=vec3(.085,.095,.085)*(.55+.45*d.y)+vec3(.03);
  c+=vec3(1.,.965,.91)*13.*soft(d,vec3(-.72,.72,.62),.50,.32,.05);
  c+=vec3(1.,.98,.95)*9.*soft(d,vec3(.42,.50,.80),.10,.34,.03);
  c+=vec3(.90,.96,1.)*4.2*soft(d,vec3(1.05,.18,.55),.20,.62,.05);
  c+=vec3(1.,.97,.93)*1.5*soft(d,vec3(.1,-.75,.8),.8,.25,.1);
  c+=vec3(.93,1.,.93)*5.*soft(d,vec3(.3,.9,-.45),.8,.22,.06);
  return c;}
// aim part of the light at the lamps, and weigh it so the picture stays correct
void lamp(int i,out vec3 f,out vec2 s){if(i==0){f=vec3(-.72,.72,.62);s=vec2(.55,.37);}else if(i==1){f=vec3(.42,.50,.80);s=vec2(.13,.37);}else if(i==2){f=vec3(1.05,.18,.55);s=vec2(.25,.67);}else{f=vec3(.3,.9,-.45);s=vec2(.86,.28);}f=normalize(f);}
vec3 bounce(vec3 n,inout vec3 T){
  vec3 d;const vec4 P=vec4(.34,.12,.10,.06);float u=R();
  if(u<.62){int i=u<.34?0:u<.46?1:u<.56?2:3;vec3 f;vec2 s;lamp(i,f,s);vec3 r=normalize(cross(vec3(0,1,0),f)),v=cross(f,r);vec2 q=(vec2(R(),R())*2.-1.)*s;d=normalize(f+r*q.x+v*q.y);}else d=cosd(n);
  float c=dot(n,d);if(c<=0.){T=vec3(0);return n;}
  float pdf=.38*c/PI;for(int i=0;i<4;i++){vec3 f;vec2 s;lamp(i,f,s);float z=dot(d,f);if(z<=0.)continue;vec3 r=normalize(cross(vec3(0,1,0),f)),v=cross(f,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);if(q.x<s.x&&q.y<s.y)pdf+=P[i]/(4.*s.x*s.y*z*z*z);}
  T*=c/PI/pdf;return d;}
float map(vec3 p,out int m){
  vec4 v=G(p);float d=v.x;m=1;if(v.y<d){d=v.y;m=2;}
  if(uMode==1){float b=textureLod(uH,uvw(p),0.).x;if(b<d){d=b;m=6;}}
  {float b=textureLod(uH,uvw(p),0.).z;if(b<d-.004){d=b;m=7;}}
  float b=v.z;if(b<.8&&b<d+.8){int i0=int(I(p).y);for(int o=-1;o<2;o++){int i=clamp(i0+o,0,uNT-1);float sc=uB[i*4+3].x;if(sc<.001)continue;vec3 q=bloc(p,i);if(length(q)>7.)continue;
    float e=bracketD(q)*sc;if(e<d){d=e;m=3;}if(uB[i*4+3].y>.01){e=elasticD(q,uB[i*4+3].y)*sc;if(e<d){d=e;m=4;}}}}else if(b<d){d=b;m=3;}
  b=v.w;if(b<.8){uvec4 id=I(p);int i=int(id.z)+int(id.w)*256;b=min(seg(p,i),min(seg(p,max(i-1,0)),seg(p,min(i+1,uNW-2))));}if(b<d){d=b;m=5;}
  return d;}
bool march(vec3 ro,vec3 rd,out vec3 p,out int m){
  vec3 iv=1./rd,a=(uLo+.02-ro)*iv,b=(uHi-.02-ro)*iv,mn=min(a,b),mx=max(a,b);float t=max(max(mn.x,mn.y),max(mn.z,0.)),e=min(mx.x,min(mx.y,mx.z));m=0;
  if(e<t)return false;
  for(int i=0;i<190;i++){p=ro+rd*t;float d=map(p,m);if(d<.012)return true;t+=max(d*.88,.012);if(t>e)break;}
  m=0;return false;}
vec3 nrm(vec3 p,int m){
  if(m==1&&(uC[int(I(p).x)].x>.5||uC[int(I(p).x)].z<50.)){vec2 e=vec2(.13,-.13);return normalize(e.xyy*G(p+e.xyy).x+e.yyx*G(p+e.yyx).x+e.yxy*G(p+e.yxy).x+e.xxx*G(p+e.xxx).x);}
  if(m==7){vec2 e=vec2(.12,-.12);vec3 n=normalize(e.xyy*textureLod(uH,uvw(p+e.xyy),0.).z+e.yyx*textureLod(uH,uvw(p+e.yyx),0.).z+e.yxy*textureLod(uH,uvw(p+e.yxy),0.).z+e.xxx*textureLod(uH,uvw(p+e.xxx),0.).z);return n;}
  if(m==1){int i=int(I(p).x);int k=kind(i);vec3 q=loc(p,i);vec2 e=vec2(.06,-.06);
    vec3 g=e.xyy*toothF(q+e.xyy,k)+e.yyx*toothF(q+e.yyx,k)+e.yxy*toothF(q+e.yxy,k)+e.xxx*toothF(q+e.xxx,k);
    vec3 n=normalize(g);
    float cr=smoothstep(0.,2.,q.y);n+=cr*(vec3(0,1,0)*.018*sin(q.y*15.+3.*vn(q*.8))+.045*(vec3(vn(q*2.3),vn(q*2.3+9.),vn(q*2.3+17.))-.5)); // growth lines, slight waviness
    n=normalize(n);vec3 a=uT[i*3].xyz,b=uT[i*3+1].xyz,c=uT[i*3+2].xyz;return normalize(a*n.x+b*n.y+c*n.z);}
  float h=m==2?.32:m==6?.14:.02;vec2 e=vec2(h,-h);int k;vec3 g;
  if(m==2)g=e.xyy*G(p+e.xyy).y+e.yyx*G(p+e.yyx).y+e.yxy*G(p+e.yxy).y+e.xxx*G(p+e.xxx).y;
  else if(m==6)g=e.xyy*textureLod(uH,uvw(p+e.xyy),0.).x+e.yyx*textureLod(uH,uvw(p+e.yyx),0.).x+e.yxy*textureLod(uH,uvw(p+e.yxy),0.).x+e.xxx*textureLod(uH,uvw(p+e.xxx),0.).x;
  else g=e.xyy*map(p+e.xyy,k)+e.yyx*map(p+e.yyx,k)+e.yxy*map(p+e.yxy,k)+e.xxx*map(p+e.xxx,k);
  vec3 n=normalize(g);
  if(m==2){float f=2.1;float s0=vn(p*f*1.6);vec3 st=vec3(vn(p*f*1.6+vec3(.3,0,0))-s0,vn(p*f*1.6+vec3(0,.3,0))-s0,vn(p*f*1.6+vec3(0,0,.3))-s0);n=normalize(n-st*mix(.40,.16,uMode==0?smoothstep(13.,18.,abs(p.y)):0.));} // orange-peel gum
  if(m==3||m==5){n=normalize(n+.05*(vec3(vn(p*9.),vn(p*9.+5.),vn(p*9.+11.))-.5));}
  return n;}
vec3 ggx(vec3 n,float a){float u=R(),v=R()*2.*PI;float c=sqrt((1.-u)/(1.+(a*a-1.)*u)),s=sqrt(1.-c*c);vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t);return normalize(t*s*cos(v)+b*s*sin(v)+n*c);}
// how each spot on a tooth is tinted: warmer at the neck, cooler at the edge, stains in the grooves
vec3 tint(vec3 p){int i=int(I(p).x);int k=kind(i);vec3 q=loc(p,i);float c=q.y/KD[k].y;
  vec3 t=mix(vec3(.92,.79,.58),vec3(1.,.972,.925),smoothstep(-.12,.55,c));if(KT[k]==1)t*=vec3(1.,.965,.90);
  float n=fbm(q*vec3(1.1,.45,1.1)+float(i)*7.);t*=mix(vec3(.95,.92,.86),vec3(1.),smoothstep(.3,.6,n));
  float w=uC[i].w;
  if(uC[i].z<50.){
    float dp=-toothF(q,k),en=smoothstep(-.3,2.6,q.y)*1.25;if(abs(q.z-uC[i].z)<.09){t=mix(vec3(.93,.77,.47),vec3(1.,.985,.95),smoothstep(en+.12,en-.12,dp));
      float pu=pulpD(q,k);if(q.y<uX[2].x)t=mix(t,mix(mix(vec3(.86,.27,.22),vec3(.66,.08,.08),vn(q*vec3(3.,.8,3.))),vec3(.42,.05,.05),uX[2].w*vn(q*3.)),smoothstep(.06,-.06,pu));}
    if(uX[0].w>.01)t=mix(t,mix(vec3(.10,.05,.025),vec3(.42,.22,.08),smoothstep(-.9,.1,elD(q)-uX[0].w+.5*vn(q*2.4))),smoothstep(.25,-.2,elD(q)-uX[0].w+.5*vn(q*2.4)));}
  else if((uC[i].x>3.5&&uC[i].x<4.5)||uC[i].x>7.5){float br=smoothstep(.25,.7,-toothF(q,k))*smoothstep(1.,2.5,q.y);t=mix(t,vec3(.62,.40,.18)*mix(.45,1.,vn(q*1.7)),br*.9);t*=mix(vec3(1.),vec3(.80,.62,.40),w*smoothstep(-2.,2.,q.y));t=mix(t,vec3(.15,.07,.03),w*smoothstep(.45,.7,fbm(q*.7+2.)+.18*smoothstep(1.,6.,q.y))*smoothstep(-.5,2.,q.y));}
  else if(w>.001){float st=smoothstep(.36,.66,fbm(q*vec3(1.,.55,1.)+float(i)*5.)+.22*smoothstep(4.5,.5,q.y));t*=mix(vec3(1.),vec3(.66,.44,.21),w*(.25+.75*st));}
  if(uC[i].x>1.5&&uC[i].x<2.5||uC[i].x>6.5&&uC[i].x<7.5)return mix(t,vec3(1.,.98,.94),.5);
  return mix(t,vec3(1.),uClean*.45);}
bool walk(inout vec3 p,inout vec3 n,inout vec3 thr,int m0){
  vec3 d=cosd(-n);p-=n*.05;float rem=-1.;vec3 alb=vec3(1);float sg=1.;
  for(int i=0;i<230;i++){
    vec4 v=G(p);float ins=min(v.x,v.y);bool th=v.x<0.;
    if(ins>0.){ // out in the open
      int k;p+=d*.02;n=nrm(p,v.x<v.y?1:2);if(dot(n,d)<0.&&dot(n,d)<-.5)n=-n;p+=n*.05;return true;}
    if(rem<=0.){
      if(th){float dp=-v.x;float de=smoothstep(.75,1.7,dp);sg=mix(1.0,2.7,de);alb=mix(vec3(.9972,.9966,.9945),vec3(.9968,.9890,.9580),de);}
      else{float vs=smoothstep(.52,.62,fbm(p*vec3(.55,.35,.55)+3.));sg=2.3;alb=mix(vec3(.980,.665,.665),vec3(.965,.55,.58),vs);float rd=uX[7].x*smoothstep(-11.,-6.5,p.y);alb=mix(alb,vec3(.93,.30,.33),rd*.75);alb=mix(alb,vec3(.985,.80,.78),uX[7].z*exp(-p.x*p.x/30.));if(uMode==0)alb=mix(alb,vec3(.972,.56,.52),smoothstep(12.5,18.,abs(p.y)))*mix(vec3(1.),vec3(.992,.94,.95),smoothstep(.60,.66,vn(p*vec3(1.6,.35,1.6)+20.*vn(p*.25)))*smoothstep(12.,16.,abs(p.y)));}
      rem=-log(max(R(),1e-6))/sg;}
    float s=min(rem,max(-ins*.95,.035));p+=d*s;rem-=s;
    if(rem<=1e-4){thr*=alb;d=iso();rem=0.;if(i>60){float q=max(thr.r,.05);if(R()>q)return false;thr/=q;}}
  }
  return false;}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);st=uint(uS)*2654435769u;rn();st+=uint(px.y);st=rn();st+=uint(px.x);st=rn()^(uint(uS)*3266489917u);rn();
  vec2 j=vec2(R()+R()-1.,R()+R()-1.)*.75;vec2 uv=(gl_FragCoord.xy+j-.5*uRes)/uRes.y*2.*tan(uFov*.5);
  vec3 f=normalize(uAt-uEye),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 rd=normalize(f+r*uv.x+u*uv.y),ro=uEye;
  if(uLens>0.){float a=R()*2.*PI,q=sqrt(R())*uLens;vec3 fp=ro+rd*(uFocus/dot(rd,f));ro+=(r*cos(a)+u*sin(a))*q;rd=normalize(fp-ro);}
  vec3 L=vec3(0),T=vec3(1);float A=1.;
  for(int b=0;b<5;b++){
    vec3 p;int m;bool hit=march(ro,rd,p,m);
    if(!hit){
      if(uMode==0&&uX[5].z<.5&&rd.z<0.){float t=(-27.-ro.z)/rd.z;vec3 q=ro+rd*t;if(t>0.&&dot(q.xy/vec2(24.,13.),q.xy/vec2(24.,13.))<1.){L+=T*vec3(.010,.003,.003);break;}}
      if(b==0){A=0.;break;}
      L+=T*min(env(rd),b>1?vec3(6.):vec3(12.));break;}
    vec3 n=nrm(p,m);if(dot(n,rd)>0.)n=normalize(n-1.02*dot(n,rd)*rd);
    vec3 g=n;
    if(m==1||m==2){
      float al=m==1?mix(.13,.075,uClean):.20;al*=al;al=max(al,.004);if(m==2)al=.034;
      vec3 h=ggx(n,al);float c=sat(-dot(h,rd));float F=.045+.955*pow(1.-c,5.);if(m==2)F=min(F*1.0,.6);
      if(R()<F){vec3 k=reflect(rd,h);if(dot(k,g)<=0.)break;rd=k;ro=p+g*.04;continue;}
      if(m==1)T*=tint(p);
      vec3 q=p,nn=n;if(!walk(q,nn,T,m))break;
      ro=q;rd=bounce(nn,T);if(T.r<=0.)break;
    }else if(m==3||m==5){
      vec3 h=ggx(n,m==3?.13:.05);vec3 k=reflect(rd,h);if(dot(k,g)<=0.)k=reflect(k,g);float c=sat(-dot(h,rd));T*=mix(vec3(.70,.69,.675),vec3(1.),pow(1.-c,5.));rd=k;ro=p+g*.03;
    }else if(m==4){
      vec3 h=ggx(n,.05);float c=sat(-dot(h,rd));float F=.04+.96*pow(1.-c,5.);if(R()<F){vec3 k=reflect(rd,h);if(dot(k,g)<=0.)break;rd=k;}else{T*=uElastic;rd=bounce(n,T);if(T.r+T.g+T.b<=0.)break;}ro=p+g*.03;
    }else if(m==7){int j=int(texelFetch(uH,ivec3(clamp(uvw(p),0.,.9999)*uN),0).w+.5);vec3 al=vec3(.95,.91,.82);float mt=0.,ro2=.16;
      if(j==102){al=vec3(.90,.36,.22);ro2=.3;}else if(j==101){al=mix(vec3(.74,.58,.28),vec3(.36,.22,.09),smoothstep(.35,.7,fbm(p*1.3)));ro2=.45;}else if(j<20){al=uP[j*3+2].xyz;mt=uP[j*3+2].w;}
      vec3 h=ggx(n,(mt>.5&&mt<2.5)?(mt>1.5?.10:.045):ro2*ro2+.004);float c=sat(-dot(h,rd));
      if(mt>.5&&mt<2.5){vec3 k=reflect(rd,h);if(dot(k,g)<=0.)k=reflect(k,g);T*=mix(al,vec3(1.),pow(1.-c,5.));rd=k;ro=p+g*.05;}
      else{float F=(.04+.96*pow(1.-c,5.))*(mt>2.5?.1:1.);if(R()<F){vec3 k=reflect(rd,h);if(dot(k,g)<=0.)break;rd=k;}else{T*=al;rd=bounce(n,T);if(T.r+T.g+T.b<=0.)break;}ro=p+g*.05;}
    }else{
      float tg=textureLod(uH,uvw(p),0.).y;vec3 al=mix(vec3(.80,.66,.47),vec3(.90,.82,.68),fbm(p*2.2));
      float deep=smoothstep(-.1,-2.2,p.z);al*=mix(vec3(1.),vec3(.80,.50,.38),deep);
      if(tg>0.)al=mix(al,vec3(.96,.80,.56),tg*.8);else al=mix(al,vec3(.74,.15,.10),min(-tg,1.)*.9);
      T*=al;rd=bounce(n,T);if(T.r<=0.)break;ro=p+n*.05;}
    if(b>1){float q=min(max(T.r,max(T.g,T.b)),.98);if(R()>q)break;T/=q;}
  }
  if(any(isnan(L))||any(isinf(L)))L=vec3(0);
  o=texelFetch(uPrev,px,0)+vec4(L,A);
}`;
export const show = `#version 300 es
precision highp float;uniform sampler2D uPrev;uniform float uExp;uniform vec2 uRes;out vec4 o;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
uniform float uN1;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uPrev,p,0)/uN1;
 float a=clamp(c.a,0.,1.);vec3 v=a>0.?c.rgb/a:vec3(0);v=aces(v*uExp);v=mix(12.92*v,1.055*pow(max(v,1e-5),vec3(1./2.4))-.055,step(.0031308,v));o=vec4(v*a,a);}`;

export const guide = trace.replace('out vec4 o;', 'layout(location=0) out vec4 o;layout(location=1) out vec4 oB;uniform sampler2D uPrevB;').replace('vec3 L=vec3(0),T=vec3(1);float A=1.;', `vec3 gp;int gm;vec3 gn=vec3(0),ga=vec3(0);float gd=0.;if(march(ro,rd,gp,gm)){gn=nrm(gp,gm);gd=dot(gp-uEye,f);ga=gm==1?tint(gp):gm==2?vec3(.8,.2,.2):gm==7?vec3(.5,.05*texelFetch(uH,ivec3(clamp(uvw(gp),0.,.9999)*uN),0).w,.1):gm==4?vec3(0,.6,.3):gm==6?vec3(.2,.2,.9)*(1.+textureLod(uH,uvw(gp),0.).y):vec3(.1,.1,.4);}
  o=texelFetch(uPrev,px,0)+vec4(gn,0);oB=texelFetch(uPrevB,px,0)+vec4(ga,gd);return;vec3 L=vec3(0),T=vec3(1);float A=1.;`);
export const prep = `#version 300 es
precision highp float;uniform sampler2D uPrev;uniform float uN1;out vec4 o;
void main(){vec4 c=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0)/uN1;float a=clamp(c.a,0.,1.);vec3 v=a>.001?c.rgb/a:vec3(0);o=vec4(sqrt(max(v,0.)),a);}`;
export const smooth_ = `#version 300 es
precision highp float;uniform sampler2D uPrev,uA,uC,uRaw;uniform float uKeep;uniform int uStep;uniform float uSig,uGN;uniform vec2 uRes;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=ivec2(uRes)-1;vec4 c=texelFetch(uPrev,p,0);vec3 n=texelFetch(uA,p,0).xyz/uGN;vec4 g=texelFetch(uC,p,0)/uGN;vec4 S=vec4(0);float W=0.;
 // compare small neighbourhoods, not single grains
 vec3 cm=(c.rgb*2.+texelFetch(uPrev,clamp(p+ivec2(1,0),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(p-ivec2(1,0),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(p+ivec2(0,1),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(p-ivec2(0,1),ivec2(0),m),0).rgb)/6.;
 for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ivec2 q=clamp(p+ivec2(x,y)*uStep,ivec2(0),m);vec4 d=texelFetch(uPrev,q,0);if(d.a<.98*c.a)continue;
  vec3 dm=(d.rgb*2.+texelFetch(uPrev,clamp(q+ivec2(1,0),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(q-ivec2(1,0),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(q+ivec2(0,1),ivec2(0),m),0).rgb+texelFetch(uPrev,clamp(q-ivec2(0,1),ivec2(0),m),0).rgb)/6.;
  vec3 e=texelFetch(uA,q,0).xyz/uGN-n;vec4 h=texelFetch(uC,q,0)/uGN-g;vec3 k=dm-cm;
  float w=exp(-float(x*x+y*y)*.35-dot(e,e)*70.-dot(h.rgb,h.rgb)*160.-h.w*h.w*.35/float(uStep)-dot(k,k)/(uSig*uSig));S+=vec4(d.rgb,1.)*w;W+=w;}
 o=vec4(mix(S.rgb/max(W,1e-5),texelFetch(uRaw,p,0).rgb,uKeep),c.a);}`;
export const show2 = show.replace('vec4 c=texelFetch(uPrev,p,0)/uN1;', 'vec4 c=texelFetch(uPrev,p,0);').replace('vec3 v=a>0.?c.rgb/a:vec3(0);', 'vec3 v=c.rgb*c.rgb;');
