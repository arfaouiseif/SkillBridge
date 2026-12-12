// Generates the images used to test the avatar endpoints, in backend/test-assets/
import { mkdirSync, writeFileSync } from 'fs';
import sharp from 'sharp';

async function main() {
  mkdirSync('test-assets', { recursive: true });

  // A 800x600 image with a white circle in the middle: after the square crop
  // and the resize, you should get a 256x256 picture with the circle centred
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <rect width="400" height="600" fill="#2E9E5B"/>
    <rect x="400" width="400" height="600" fill="#4FC3F7"/>
    <circle cx="400" cy="300" r="120" fill="#ffffff"/>
  </svg>`;
  await sharp(Buffer.from(svg)).jpeg().toFile('test-assets/avatar.jpg');
  await sharp(Buffer.from(svg)).png().toFile('test-assets/avatar.png');

  // Noise does not compress: this PNG is far above the 2 MB limit
  await sharp({
    create: {
      width: 1800,
      height: 1800,
      channels: 3,
      background: '#000000',
      noise: { type: 'gaussian', mean: 128, sigma: 80 },
    },
  })
    .png()
    .toFile('test-assets/big.png');

  // Not an image at all, with an image name
  writeFileSync('test-assets/fake.jpg', 'this is not an image');

  // A real image, but in a format we refuse (an SVG can carry scripts)
  writeFileSync('test-assets/icon.svg', svg);

  console.log('Test images written to test-assets/');
}

main();