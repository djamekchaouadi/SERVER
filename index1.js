/* GAMERDZ1517 PLAN B — local storage · port 3001 · نفس محرك v14 */
const { start } = require('./index.js');
start({
  storage: 'local',
  port: parseInt(process.env.PORT || '3001', 10),
  publicUrl: process.env.PUBLIC_URL || 'https://1.gamerdz1517.com',
  otaManifest: process.env.OTA_MANIFEST || 'https://raw.githubusercontent.com/djamekchaouadi/SERVER/main/engine.json',
  otaAuto: (process.env.OTA_AUTO || '1') === '1'
});
