import test from 'node:test'
import assert from 'node:assert/strict'
import { BaseAuthStore, LocalAuthStore } from 'pocketbase'
import { criarAuthStore } from '../src/lib/pocketbase/authStore.ts'

const token = 'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,id:'synthetic'})).toString('base64url') + '.sintetico'
const record = {id:'synthetic',collectionId:'users_fixture',collectionName:'users',verified:true,role:'autor'}

function fakeStorage(denied=null){
 const values=new Map()
 const calls=[]
 const storage={
  getItem(k){calls.push(['get',k]);if(denied==='get')throw new Error('negado');return values.get(k)??null},
  setItem(k,v){calls.push(['set',k]);if(denied==='set')throw new Error('negado');values.set(k,String(v))},
  removeItem(k){calls.push(['remove',k]);if(denied==='remove')throw new Error('negado');values.delete(k)}
 }
 return {storage,values,calls}
}
function withWindow(w,fn){
 const old=Object.getOwnPropertyDescriptor(globalThis,'window')
 Object.defineProperty(globalThis,'window',{configurable:true,value:w})
 try{return fn()}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window')}
}
test('armazenamento normal preserva implementação, chave e logout originais',()=>{
 const f=fakeStorage()
 withWindow({localStorage:f.storage},()=>{
  const store=criarAuthStore()
  assert.ok(store instanceof LocalAuthStore)
  assert.equal(store.token,'')
  assert.equal(f.values.size,0,'sondagem descartável removida')
  store.save(token,record)
  assert.equal(store.isValid,true)
  assert.equal(JSON.parse(f.values.get('pocketbase_auth')).token,token)
  const novo=criarAuthStore()
  assert.equal(novo.token,token)
  assert.equal(novo.record.id,record.id)
  novo.clear()
  assert.equal(novo.token,'')
  assert.equal(novo.record,null)
  assert.equal(f.values.size,0)
 })
})
test('getter negado recusa login e qualquer armazenamento de credencial',()=>{
 const w={}
 Object.defineProperty(w,'localStorage',{get(){throw new Error('SecurityError')}})
 withWindow(w,()=>{
  const store=criarAuthStore()
  assert.ok(store instanceof BaseAuthStore)
  assert.equal(store instanceof LocalAuthStore,false)
  assert.equal(store.token,'')
  assert.equal(store.isValid,false)
  assert.throws(()=>store.save(token,record),/armazenamento local/i)
  assert.equal(store.token,'')
  assert.equal(criarAuthStore().token,'','nova sessão continua vazia')
  store.clear()
  assert.equal(store.isValid,false)
  assert.equal(store.record,null)
 })
})
for(const method of ['get','set','remove'])test('método '+method+' negado: sessão bloqueada sem acessar token anterior',()=>{
 const f=fakeStorage(method)
 f.values.set('pocketbase_auth',JSON.stringify({token:'anterior-sintetico',record:null}))
 withWindow({localStorage:f.storage},()=>{
  const store=criarAuthStore()
  assert.equal(store instanceof LocalAuthStore,false)
  assert.equal(store.token,'')
  assert.equal(store.isValid,false)
  assert.throws(()=>store.save(token,record),/armazenamento local/i)
  assert.equal(store.token,'')
  store.clear()
  assert.equal(store.token,'')
  assert.equal(store.record,null)
  assert.equal(f.values.get('pocketbase_auth'),JSON.stringify({token:'anterior-sintetico',record:null}),'não toca credencial inacessível anterior')
  assert.ok(f.calls.every(([,key])=>key.startsWith('__apo_storage_probe_')),'não tenta copiar token antigo')
  assert.ok(f.calls.every(([kind,key])=>kind!=='set'||key.startsWith('__apo_storage_probe_')),'não persiste token fallback')
 })
})
test('sem DOM: store vazio em memória',()=>{
 assert.equal(criarAuthStore().token,'')
 assert.equal(criarAuthStore().isValid,false)
 assert.throws(()=>criarAuthStore().save(token,record),/armazenamento local/i)
})

test('sessão anterior inacessível não é usada e não pode ser apagada enquanto negada',()=>{
 const f=fakeStorage()
 f.values.set('pocketbase_auth',JSON.stringify({token,record}))
 let acessivel=false
 const w={}
 Object.defineProperty(w,'localStorage',{get(){if(!acessivel)throw new Error('SecurityError');return f.storage}})
 withWindow(w,()=>{
  const fallback=criarAuthStore()
  assert.equal(fallback.token,'')
  assert.equal(fallback.isValid,false)
  assert.equal(f.calls.length,0,'nenhuma leitura ou escrita de armazenamento inacessível')
  fallback.clear()
  assert.equal(fallback.token,'')
  assert.ok(f.values.has('pocketbase_auth'),'logout em memória não pode apagar chave inacessível')
  acessivel=true
  // A nova carga usa o comportamento nativo; não mascarar sessão antiga persistida.
  // Em produção, esta limitação exige logout explícito depois de reativar storage.
  assert.equal(criarAuthStore().token,token)
  assert.equal(fallback.token,'','fallback já iniciado não adota token antigo')
 })
})
