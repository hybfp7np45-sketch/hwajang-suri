// Estimate the skin immediately across a strand. A broad shadow or an isolated
// pore must not qualify just because it is darker than the nearby forehead.
function directHairOverlay(pixels, selection, width, height, scale) {
 const overlay = new Uint8ClampedArray(pixels.length);
 const luminance = new Float32Array(width * height);
 for (let i = 0; i < luminance.length; i++) {
  const k = 4 * i;
  luminance[i] = .299 * pixels[k] + .587 * pixels[k + 1] + .114 * pixels[k + 2];
 }
 const radii = [...new Set([.55, 1, 1.65, 2.4].map(n => Math.max(1, Math.round(n * scale))))];
 // Cache sample offsets so large photos do not repeat trigonometry for each pixel.
 const probes = [];
 for (const r of radii) {
  for (let n = 0; n < 12; n++) {
   const angle = n * Math.PI / 12, nx = Math.cos(angle), ny = Math.sin(angle);
   const dx = Math.round(nx * r), dy = Math.round(ny * r);
   const tx = Math.round(-ny * 1.8 * r), ty = Math.round(nx * 1.8 * r);
   probes.push({across: dx + width * dy, along: tx + width * ty,
    reachX: Math.abs(dx) + Math.abs(tx), reachY: Math.abs(dy) + Math.abs(ty), penalty: .4 * r / scale});
  }
 }
 for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
   const i = y * width + x;
   if (!selection[i] || !pixels[4 * i + 3]) continue;
   const roomX = Math.min(x, width - 1 - x), roomY = Math.min(y, height - 1 - y);
   let best = 0, lift = 0;
   for (const {across, along, reachX, reachY, penalty} of probes) {
    if (reachX > roomX || reachY > roomY) continue;
    const left = luminance[i - across], right = luminance[i + across];
    const contrast = Math.min(left, right) - luminance[i];
    if (contrast < 2) continue;
    const front = i + along, back = i - along;
    const ahead = Math.min(luminance[front - across], luminance[front + across]) - luminance[front];
    const behind = Math.min(luminance[back - across], luminance[back + across]) - luminance[back];
    // A strand is darker across its width for several pixels along its length.
    const axial = Math.max(0, (luminance[back] + luminance[front]) / 2 - luminance[i]);
    const support = Math.min(contrast, (Math.max(0, ahead) + Math.max(0, behind)) / 2);
    const score = support - axial * .72 - penalty;
    if (score <= best) continue;
    best = score;
    lift = Math.min(contrast * 1.25, (left + right) / 2 - luminance[i]);
   }
   if (best <= 2) continue;
   const confidence = Math.min(1, (best - 2) / 5);
   const k = i * 4;
   for (let c = 0; c < 3; c++) overlay[k + c] = pixels[k + c] + lift;
   overlay[k + 3] = selection[i] * confidence;
  }
 }
 return overlay;
}
if (typeof module !== 'undefined') module.exports = directHairOverlay;
