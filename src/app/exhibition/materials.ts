import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

type Pattern = 'wood' | 'wall' | 'rug' | 'cloth';

export function surface(pattern: Pattern) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(256, 256);
  let seed = 425;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let row = 0; row < 256; row++) {
    for (let column = 0; column < 256; column++) {
      const index = (row * 256 + column) * 4;
      let shade = 222 + (random() - .5) * 23;
      if (pattern === 'wood') {
        const grain = Math.sin(row * .9 + Math.sin(column * .025 + row * .014) * 2.8);
        shade += grain * 11 + Math.sin(row * .14 + Math.sin(column * .018)) * 14;
      }
      if (pattern === 'cloth') shade += (row % 3 === 0 || column % 3 === 0) ? -14 : 6;
      if (pattern === 'wall') {
        const stripe = column % 32;
        const motif = Math.abs(stripe - 16) + Math.abs((row + Math.floor(column / 32) * 19) % 38 - 19) * .55;
        shade += stripe === 0 || stripe === 2 ? -20 : motif < 5 ? 9 : -3;
      }
      pixels.data.set([shade, shade, shade, 255], index);
    }
  }
  context.putImageData(pixels, 0, 0);
  if (pattern === 'rug') {
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = '#a4635a';
    context.fillRect(0, 0, 256, 256);
    for (const [inset, color, width] of [[9, '#45372d', 6], [18, '#d4ab78', 2], [25, '#4b3931', 7], [34, '#d4ab78', 2]] as const) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.strokeRect(inset, inset, 256 - inset * 2, 256 - inset * 2);
    }
    for (let row = 55; row < 225; row += 25) {
      for (let column = 49; column < 220; column += 26) {
        context.fillStyle = '#bf9b72';
        context.beginPath();
        context.moveTo(column, row - 8);
        context.lineTo(column + 5, row);
        context.lineTo(column, row + 8);
        context.lineTo(column - 5, row);
        context.fill();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  if (pattern === 'wall') texture.repeat.set(3, 1);
  return texture;
}
