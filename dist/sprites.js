// 圖集欄位依序是左上角 x、y、寬、高（原圖像素）。每個姿勢以鞋底中央對齊。
const lineup=[[36,84,319,583],[393,96,307,571],[743,91,294,576],
 [1074,102,360,565],[1463,113,321,554],[1820,111,308,556]];
// 各列為正面、右側、背面；各欄為跨步、站定、換腳。
const steps=[
 [[96,15,203,414],[443,15,203,412],[792,16,203,413],
  [84,489,226,420],[445,489,182,419],[794,489,207,418],
  [96,970,199,426],[443,970,197,424],[792,970,200,428]],
 [[100,18,217,421],[440,19,216,411],[778,19,219,418],
  [85,482,239,413],[440,481,205,415],[786,481,220,415],
  [93,948,212,448],[436,948,212,447],[779,948,214,447]]
];
// 以百分比裁出透明圖集中的一格，畫面縮放時不需要重算座標。
function paintFrame(el,file,W,H,[x,y,w,h],flip=false){
 const margin=4;
 x-=margin;y-=margin;w+=2*margin;h+=2*margin;
 Object.assign(el.style,{
  backgroundImage:'url('+file+')',backgroundSize:W/w*100+'% '+H/h*100+'%',
  backgroundPosition:x/(W-w)*100+'% '+y/(H-h)*100+'%',
  aspectRatio:w+' / '+h,transform:flip?'scaleX(-1)':'none'
 });
}
function doll(root,index){
 const wrapper=node('span','',root,'doll');
 const image=node('i','',wrapper);
 paintFrame(image,'chibi.png',2172,724,lineup[index]);
 return image;
}
let traveler;
function spawnTraveler(avatar){
 traveler={el:doll($('hero'),avatar),avatar,dir:'down',cycle:0,moving:false};
 renderPose(1);
}
function renderPose(col){
 const {el,avatar,dir}=traveler;
 const row=dir==='down'?0:dir==='up'?2:1;
 // 男旅人正面兩個跨步原圖同腳，使用第一格鏡像以交替左右腳。
 const other=avatar===1&&row===0&&col===2;
 paintFrame(el,avatar?'boy.png':'girl.png',1086,1448,steps[avatar][row*3+(other?0:col)],dir==='left'||other);
}
function standStill(){
 if(!traveler?.moving)return;
 traveler.cycle=0;traveler.moving=false;renderPose(1);
}
function walkTraveler(dx,dy){
 if(!traveler)return;
 // X 和 Y 為畫面百分比，依地圖比例轉成相同尺度。碰撞後實際位移為零時停止。
 const distance=Math.hypot(dx*16/9,dy);
 if(distance<.0001){standStill();return}
 const dir=Math.abs(dx*16/9)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
 const old=Math.floor(traveler.cycle);
 traveler.cycle=(traveler.cycle+distance/4.6)%4;
 const part=Math.floor(traveler.cycle);
 if(traveler.dir!==dir||!traveler.moving||old!==part){
  traveler.dir=dir;traveler.moving=true;
  renderPose([0,1,2,1][part]);
 }
}
