(function(){
'use strict';
const CFG={apiKey:'AIzaSyD-qWYZltsXn7gfuElWByJZr_0by6oeadQ',authDomain:'makeupsuri-auth-test-16e83.firebaseapp.com',projectId:'makeupsuri-auth-test-16e83',storageBucket:'makeupsuri-auth-test-16e83.firebasestorage.app',messagingSenderId:'181043915599',appId:'1:181043915599:web:51804e8066d2d73a1ab33a'};
const call=n=>firebase.app().functions('asia-northeast3').httpsCallable(n);
function boot(){
 const gate=document.getElementById('assifitPurchaseGate'); if(gate)gate.hidden=true;
 const root=document.getElementById('asfAuth'); if(!root)return;
 root.hidden=false;
 const box=root.querySelector('.box'); box.innerHTML='<h2>어시핏 로그인</h2><div class="auth-tabs"><button type="button" data-mode="login">로그인</button><button type="button" data-mode="signup">회원가입</button></div><label id="authNameWrap" hidden><input id="asfName" placeholder="이름" autocomplete="name"></label><input id="asfEmail" type="email" autocomplete="username" placeholder="이메일" required><input id="asfPassword" type="password" autocomplete="current-password" placeholder="비밀번호 (6자 이상)" minlength="6" required><p id="asfAuthMsg"></p><div class="row"><button type="submit" id="authSubmit">로그인</button><button type="button" class="secondary" id="authReset">비밀번호 재설정</button></div><div id="entitlementBox" hidden><p>베이직 이용권이 아직 없습니다.</p><input id="giftCode" placeholder="선물코드 입력"><button type="button" id="giftSubmit">선물코드 등록</button><button type="button" class="secondary" id="paySoon">결제하기(준비 중)</button></div>';
 const msg=root.querySelector('#asfAuthMsg'), nameWrap=root.querySelector('#authNameWrap'); let mode='login';
 const setMode=m=>{mode=m;nameWrap.hidden=m!=='signup';root.querySelector('#authSubmit').disabled=false;root.querySelector('#entitlementBox').hidden=true;msg.textContent='';root.querySelector('#authSubmit').textContent=m==='signup'?'회원가입':'로그인';};
 root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
 const ensure=()=>{if(!firebase.apps.length)firebase.initializeApp(CFG);return firebase.auth();};
 const openHome=()=>{msg.textContent='';root.hidden=true;document.documentElement.dataset.assifitPurchase='verified';const cloud=document.getElementById('asfCloud');if(cloud){cloud.textContent='계정 전환';cloud.onclick=async()=>{await ensure().signOut();root.hidden=false;root.querySelector('#entitlementBox').hidden=true;root.querySelector('#authSubmit').disabled=false;msg.textContent='';};}window.assifitBasicShared?.load?.();};
 const entitlement=async()=>{const r=await call('getAssifitBasicEntitlement')();return r.data?.active===true;};
 const showEntitlement=()=>{root.querySelector('#entitlementBox').hidden=false;root.querySelector('#authSubmit').disabled=true;msg.textContent='';};
 root.querySelector('#asfAuthForm').onsubmit=async e=>{e.preventDefault();msg.textContent='처리 중입니다…';try{const auth=ensure();if(mode==='signup'){const c=await auth.createUserWithEmailAndPassword(asfEmail.value,asfPassword.value);if(asfName.value)await c.user.updateProfile({displayName:asfName.value});}else await auth.signInWithEmailAndPassword(asfEmail.value,asfPassword.value);if(await entitlement())openHome();else showEntitlement();}catch(err){msg.textContent=err.message||'로그인에 실패했습니다.';}};
 root.querySelector('#authReset').onclick=async()=>{try{await ensure().sendPasswordResetEmail(asfEmail.value);msg.textContent='비밀번호 재설정 메일을 보냈습니다.';}catch(err){msg.textContent=err.message||'이메일을 확인해 주세요.';}};
 root.querySelector('#giftSubmit').onclick=async()=>{try{const r=await call('redeemAssifitGiftCode')({code:root.querySelector('#giftCode').value});if(r.data?.active)openHome();}catch(err){msg.textContent=err.message||'선물코드 등록에 실패했습니다.';}};
 root.querySelector('#paySoon').onclick=()=>{msg.textContent='결제 기능을 준비 중입니다.';};
 root.querySelector('#authLogout')?.addEventListener('click',async()=>{await ensure().signOut();root.hidden=false;root.querySelector('#entitlementBox').hidden=true;root.querySelector('#authSubmit').disabled=false;msg.textContent='';});
 ensure().onAuthStateChanged(async user=>{if(!user)return;try{if(await entitlement())openHome();else showEntitlement();}catch(e){}});
}
window.bootBasicAccountAuth=boot;
})();