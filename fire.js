// Shared connection code for the board and the phones.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {getDatabase,ref,onValue,set,update,remove,get,onDisconnect,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js';
export {ref,onValue,set,update,remove,get,onDisconnect,serverTimestamp};
const cfg=window.FIREBASE_CONFIG||{};
export const ready=!!(cfg.apiKey&&cfg.databaseURL);
let link,offset=0;
export const now=()=>Date.now()+offset; // every device works to Firebase's clock
export const within=(p,ms=12000)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
export function connect(){return link=link||(async()=>{
  const app=initializeApp(cfg),auth=getAuth(app);await auth.authStateReady();
  const uid=(auth.currentUser||(await signInAnonymously(auth)).user).uid,db=getDatabase(app);
  onValue(ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0);
  return {uid,db}})().catch(e=>{link=null;throw e})}
export function why(e){const m=String(e&&(e.code||'')+' '+(e.message||''));
  if(/configuration-not-found|operation-not-allowed|admin-restricted/.test(m))return 'Firebase needs Anonymous sign-in switched on (Authentication, Sign-in method).';
  if(/permission.denied/i.test(m))return 'Firebase refused. Check the security rules have been pasted in and published.';
  if(/api-key/.test(m))return 'Firebase doesn’t recognise the settings in config.js.';
  return 'Couldn’t reach the room. Check the internet connection and try again.'}
