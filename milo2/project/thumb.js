// ======================= THUMBNAIL (1280x720 layout units) =======================
function thumbText(txt, x, y, maxW, px, fill) {
  const g = octx; g.font = `900 ${px}px InterB, Arial Black, sans-serif`; while (g.measureText(txt).width > maxW) { px -= 4; g.font = `900 ${px}px InterB, Arial Black, sans-serif`; }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = px * 0.16; g.strokeStyle = '#121218'; g.strokeText(txt, x, y); g.fillStyle = fill; g.fillText(txt, x, y); return px;
}
window.renderThumb = (variant = 0) => {
  T = 10.2; octx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  reset(); snail.visible = false; bigLeaf.visible = false; car.visible = false; carSpot.visible = false; umb.visible = false; pigeon.visible = false; paper.visible = false; ball.visible = false; puddle.material.opacity = 0; cart.visible = false;
  showMilo(0, MZ, 0.18, { aRx: -2.55, aRz: 0.12, aLx: -0.4, hx: -0.05, hz: 0.08 }, { eyes: 'wide', mouth: 'o', brow: 'up', lx: 0.6, ly: -0.4 });
  const h = handOf(milo, 1); showUmb(h.x, h.y - 0.05, h.z, 0, 0, 1.25, 0.12);
  pigeon.visible = true; pigeon.position.set(1.7, 0, 11.2); pigeon.rotation.set(0, PI + 0.5, 0); pigeon.scale.setScalar(1.0);
  const c = cam([0.3, 3.4, 17.5], [-1.9, 3.75, 10.6], 46);
  applyMood(10.2, c.look.x, c.look.z); updateSparkles(10.2, 0, 2, 10.6, 1);
  applyCam(c); renderer.render(scene, camera); octx.drawImage(renderer.domElement, 0, 0, W, H); vignette(); sunFx(10.2);
  const g = octx; const gr = g.createLinearGradient(0, 0, W * 0.6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  thumbText('WHOSE', 56, 215, 700, 190, '#ffffff'); thumbText('UMBRELLA?', 56, 380, 720, 150, '#ffd21f');
  g.save(); g.translate(60, 470); g.fillStyle = '#e03030'; g.strokeStyle = '#121218'; g.lineWidth = 8; g.beginPath(); g.roundRect(0, 0, 420, 84, 20); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '900 48px InterB, Arial Black, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('MILO STORIES', 210, 44); g.restore();
  return out.toDataURL('image/jpeg', 0.95);
};
