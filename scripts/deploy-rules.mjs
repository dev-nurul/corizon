// Deploys firestore.rules to the Firebase project in .env (FIREBASE_SERVICE_ACCOUNT_BASE64).
//   npm run db:rules
import fs from 'node:fs';
import admin from 'firebase-admin';

const env = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || (env.match(/^FIREBASE_SERVICE_ACCOUNT_BASE64=(.*)$/m) || [])[1];
if (!b64) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is missing from .env');
const sa = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa) });
const rs = await admin.securityRules().releaseFirestoreRulesetFromSource(fs.readFileSync('firestore.rules', 'utf8'));
console.log(`firestore.rules deployed to ${sa.project_id} (${rs.name})`);
process.exit(0);
