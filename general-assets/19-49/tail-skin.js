// Preserve local skin detail where the selected area contains no visible strands.
function blendTailSkin(result, original, mask, width, height) {
  const at = (x,y) => 4 * (y * width + x);
  for (let x = 0; x < width; x++) {
    let y = 0;
    while (y < height) {
      if (!mask[y * width + x]) { y++; continue; }
      const start = y;
      while (y < height && mask[y * width + x]) y++;
      if (start === 0 || y === height) continue;
      // Sample the lower edge across several columns to avoid a single dark hair.
      const top = at(x,start-1);
      const lower = [0,0,0];
      let samples = 0;
      for (let nx=Math.max(0,x-2); nx<=Math.min(width-1,x+2); nx++) {
        if (mask[y*width+nx]) continue;
        for (let c=0;c<3;c++) lower[c]+=original[at(nx,y)+c];
        samples++;
      }
      for (let row = start; row < y; row++) {
        const t = (row-start+1)/(y-start+1);
        const k = at(x,row);
        const tone = [0,1,2].map(c => original[top+c]*(1-t)+lower[c]/samples*t);
        const delta = (tone[0]-original[k])*.299+(tone[1]-original[k+1])*.587+(tone[2]-original[k+2])*.114;
        // Dark strand pixels retain the existing removal result.
        // Gradual transition from bare skin to clearly dark strands.
        const skin = Math.max(0, Math.min(1,(16-delta)/8));
        for (let c=0;c<3;c++) {
          const lift = Math.max(0,Math.min(3,delta*.24));
          const upperSkin = original[k+c] + lift;
          const lowerSkin = original[k+c]*.52 + tone[c]*.48;
          const textured = upperSkin*(1-t) + lowerSkin*t;
          result[k+c] += skin*(textured-result[k+c]);
        }
      }
    }
  }
}

// Limit repair opacity to narrow dark ridges in the source photograph.
function protectBareSkin(alpha, source, mask, width, height) {
  const light = new Float32Array(mask.length);
  for (let i=0;i<light.length;i++) {
    const k=4*i;
    light[i]=.299*source[k]+.587*source[k+1]+.114*source[k+2];
  }
  const scores=new Float32Array(mask.length);
  const step=Math.max(1,Math.min(4,Math.round(width/120)));
  for(let y=step;y<height-step;y++) for(let x=step;x<width-step;x++) {
    const i=y*width+x;
    if(!mask[i]) continue;
    let ridge=0;
    for(const offset of [step,width*step,(width+1)*step,(width-1)*step]) {
      ridge=Math.max(ridge,Math.min(light[i-offset],light[i+offset])-light[i]);
    }
    scores[i]=Math.min(1,Math.max(0,(ridge-2)/7));
  }
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=y*width+x;
    let weight=scores[i];
    if(x>0) weight=Math.max(weight,.45*scores[i-1]);
    if(x+1<width) weight=Math.max(weight,.45*scores[i+1]);
    if(y>0) weight=Math.max(weight,.45*scores[i-width]);
    if(y+1<height) weight=Math.max(weight,.45*scores[i+width]);
    alpha[i]=mask[i]?Math.round(alpha[i]*weight):0;
  }
}
