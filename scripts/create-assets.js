/* eslint-env node */
/* Génère des PNG minimaux pour Expo (remplacez par vos vraies icônes). */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'assets');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

fs.mkdirSync(dir, { recursive: true });
for (const name of ['icon.png', 'splash-icon.png', 'adaptive-icon.png']) {
  fs.writeFileSync(path.join(dir, name), png);
}
console.log('Assets PNG créés dans /assets');
