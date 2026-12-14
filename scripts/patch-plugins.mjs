// Fixes plugin build files that newer Android Gradle Plugin versions reject.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const f = 'node_modules/@capacitor-community/in-app-review/android/build.gradle';
if (existsSync(f)) {
  const s = readFileSync(f, 'utf8');
  const t = s.replace("'proguard-android.txt'", "'proguard-android-optimize.txt'");
  if (t !== s) { writeFileSync(f, t); console.log('Patched in-app-review build.gradle'); }
}
