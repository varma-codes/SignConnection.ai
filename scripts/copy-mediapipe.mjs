import fs from 'node:fs';
import path from 'node:path';

const sourceDir = path.resolve('node_modules/@mediapipe/tasks-vision/wasm');
const targetDir = path.resolve('public/mediapipe/wasm');

if (fs.existsSync(sourceDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir)) {
    fs.copyFileSync(path.join(sourceDir, entry), path.join(targetDir, entry));
  }
  console.log(`Copied MediaPipe WASM runtime files to ${targetDir}`);
} else {
  console.warn('MediaPipe WASM source directory not found:', sourceDir);
}
