const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const AdmZip = require('adm-zip');

const ROOT = __dirname;
const SETUP_OUT = path.join(ROOT, 'Instalar_CEPRO_MICAELA_Caja_Setup.exe');
const PAYLOAD_ZIP = path.join(ROOT, 'scratch', 'installer_payload.zip');
const DB_SNAPSHOT = path.join(ROOT, 'scratch', 'caja_institucional_snapshot.db');
const CSC_PATH = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const NET_REF_DIR = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319';

function addDirectoryToZip(zip, srcDir, zipPrefix) {
  if (!fs.existsSync(srcDir)) return;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const fullPath = path.join(srcDir, entry.name);
    const rel = path.posix.join(zipPrefix, entry.name);
    if (entry.isDirectory()) {
      addDirectoryToZip(zip, fullPath, rel);
    } else if (entry.isFile()) {
      zip.addFile(rel, fs.readFileSync(fullPath));
    }
  }
}

function createCleanDbSnapshot() {
  const srcDb = path.join(ROOT, 'caja_institucional.db');
  if (!fs.existsSync(srcDb)) return null;
  if (fs.existsSync(DB_SNAPSHOT)) fs.unlinkSync(DB_SNAPSHOT);
  const db = new DatabaseSync(srcDb);
  try {
    const safeOut = DB_SNAPSHOT.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${safeOut}';`);
  } finally {
    db.close();
  }
  return DB_SNAPSHOT;
}

function main() {
  console.log('========================================================================');
  console.log('  COMPILADOR DEL INSTALADOR WINDOWS 10 & 11 - CEPRO MICAELA CAJA 2.0');
  console.log('========================================================================');

  if (!fs.existsSync(CSC_PATH)) {
    throw new Error('No se encontró el compilador .NET csc.exe en: ' + CSC_PATH);
  }

  const exePath = path.join(ROOT, 'EduCaja_Pro.exe');
  if (!fs.existsSync(exePath)) {
    throw new Error('Falta EduCaja_Pro.exe. Ejecute primero: npm run build:exe');
  }

  // 1. Empaquetar payload ZIP comprimido para incrustar dentro del Setup .exe
  fs.mkdirSync(path.dirname(PAYLOAD_ZIP), { recursive: true });
  const zip = new AdmZip();

  const dbSnap = createCleanDbSnapshot();
  if (dbSnap && fs.existsSync(dbSnap)) {
    zip.addFile('caja_institucional.db', fs.readFileSync(dbSnap));
    console.log('  [+] Payload snapshot SQLite consolidado (WAL merged): caja_institucional.db');
  }

  const rootFiles = [
    'EduCaja_Pro.exe',
    'app.ico',
    'CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx',
    '19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json',
    'README.md',
    'LEEME_ESTRUCTURA_ARCHIVOS.txt'
  ];

  for (const fname of rootFiles) {
    const fpath = path.join(ROOT, fname);
    if (fs.existsSync(fpath)) {
      zip.addFile(fname, fs.readFileSync(fpath));
      console.log(`  [+] Payload archivo: ${fname}`);
    }
  }

  addDirectoryToZip(zip, path.join(ROOT, 'templates'), 'templates');
  addDirectoryToZip(zip, path.join(ROOT, 'public'), 'public');
  if (fs.existsSync(path.join(ROOT, 'demo', 'seed_demo.js'))) {
    zip.addFile('demo/seed_demo.js', fs.readFileSync(path.join(ROOT, 'demo', 'seed_demo.js')));
  }

  zip.writeZip(PAYLOAD_ZIP);
  const zipSizeMB = (fs.statSync(PAYLOAD_ZIP).size / (1024 * 1024)).toFixed(2);
  console.log(`  [OK] Payload ZIP generado (${zipSizeMB} MB): ${PAYLOAD_ZIP}`);

  // 2. Compilar instalador nativo WinForms (.exe) para Windows 10 y Windows 11
  const cscArgs = [
    '/nologo',
    '/optimize+',
    '/target:winexe',
    '/platform:x64',
    `/out:${SETUP_OUT}`,
    `/win32icon:${path.join(ROOT, 'app.ico')}`,
    `/win32manifest:${path.join(ROOT, 'installer', 'app.manifest')}`,
    `/resource:${PAYLOAD_ZIP},CEPRO_CAJA_PAYLOAD.zip`,
    `/reference:${path.join(NET_REF_DIR, 'System.dll')}`,
    `/reference:${path.join(NET_REF_DIR, 'System.Core.dll')}`,
    `/reference:${path.join(NET_REF_DIR, 'System.Drawing.dll')}`,
    `/reference:${path.join(NET_REF_DIR, 'System.Windows.Forms.dll')}`,
    `/reference:${path.join(NET_REF_DIR, 'System.IO.Compression.dll')}`,
    `/reference:${path.join(NET_REF_DIR, 'System.IO.Compression.FileSystem.dll')}`,
    path.join(ROOT, 'installer', 'SetupApp.cs')
  ];

  execFileSync(CSC_PATH, cscArgs, { stdio: 'inherit' });
  const setupSizeMB = (fs.statSync(SETUP_OUT).size / (1024 * 1024)).toFixed(2);
  console.log('========================================================================');
  console.log(`  [LISTO] Instalador Windows 10 & 11 generado (${setupSizeMB} MB):`);
  console.log(`          ${SETUP_OUT}`);
  console.log('========================================================================');
}

main();
