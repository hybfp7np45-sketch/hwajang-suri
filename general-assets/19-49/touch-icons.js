const touchHands = [
  {angle:-18,fill:'#fff',stroke:'#3d4753',width:1.8},
  {angle:0,fill:'#fff',stroke:'#29343e',width:2.8},
  {angle:-28,fill:'#363c43',stroke:'#fff',width:1.8},
  {angle:-14,fill:'#f4c29e',stroke:'#79523f',width:1.7},
  {angle:0,fill:'#e2f6ff',stroke:'#24779d',width:2}
];
const handOutline='M8 21 V3.5 C8 0.2 13 0.2 13 3.5 V15.7 V12.8 C13 9.7 17.8 9.7 17.8 13 V16 V14.2 C17.8 11.2 22.2 11.4 22.2 14.4 V17.1 V16 C22.2 13.1 26.5 13.4 26.5 16.6 V23 C26.5 26.4 24.5 29.5 23 32 H11 C10 30.3 8.7 28.8 7.3 27.1 L1.8 20.4 C-0.5 17.3 2.9 14.9 5 17.1 Z';
function drawTouchHand(ctx,x,y,size,index=0){
 const hand=touchHands[index];ctx.save();ctx.translate(x,y);ctx.rotate(hand.angle*Math.PI/180);
 ctx.scale(size/32,size/32);ctx.translate(-10.5,-1);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.fillStyle=hand.fill;ctx.strokeStyle=hand.stroke;ctx.lineWidth=hand.width;
 const path=new Path2D(handOutline);ctx.fill(path);ctx.stroke(path);ctx.restore();
}
