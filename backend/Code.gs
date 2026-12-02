/** ERP Faktur Invoice — REST API GAS */
const APP = {
  VERSION: '0.1.0',
  PROP: PropertiesService.getScriptProperties(),
  CACHE: CacheService.getScriptCache(),
  SHEETS: {
    CONFIG: ['Key','Value','Description'],
    USERS: ['User_ID','Email','Name','Role','Status','Permissions_JSON','Created_At','Updated_At'],
    MASTER_PRODUK: ['Product_ID','SKU','Nama_Produk','Kategori','Subkategori','Brand','Principal','Supplier_ID','Satuan_Kecil','Satuan_Sedang','Konversi_Sedang','Satuan_Besar','Konversi_Besar','HPP_Efektif','Status','Created_At','Updated_At'],
    MASTER_PELANGGAN: ['Customer_ID','Nama_Pelanggan','PIC','Telepon','Email','Alamat','Termin_Hari','Batas_Kredit','Status','Created_At','Updated_At'],
    FAKTUR_PEMBELIAN: ['Purchase_ID','No_PO','Supplier_ID','Perusahaan_ID','Gudang_ID','No_Faktur_Supplier','Tanggal_Faktur','Tanggal_Kirim','Status','Tagihan_Bruto','Diskon_Faktur','Reward','Total_Bayar','Created_By','Created_At','Updated_At'],
    DETAIL_FAKTUR: ['Line_ID','Purchase_ID','Product_ID','Qty_Pesan','Satuan','Qty_Bonus','Harga_Dasar','Diskon_1','Diskon_2','Diskon_3','Diskon_4','PPN','Diskon_Off_Faktur','Diskon_Reward','Subtotal','HPP_Nett','Status_Inbound'],
    INBOUND: ['Inbound_ID','Purchase_ID','Line_ID','Product_ID','Gudang_ID','Qty_Diterima','Satuan','Tanggal','Status','Catatan','Created_By','Created_At'],
    MUTASI_STOK: ['Mutation_ID','Product_ID','Gudang_ID','Source_Type','Source_ID','Qty_Dasar','Tanggal','Created_By','Created_At'],
    HISTORI_HPP: ['HPP_ID','Product_ID','HPP_Lama','HPP_Baru','Tanggal_Efektif','Sumber','Source_ID','Alasan','Created_By','Created_At'],
    INVOICE_PENJUALAN: ['Invoice_ID','No_Invoice','Customer_ID','Perusahaan_ID','Gudang_ID','Tanggal','Termin_Hari','Jatuh_Tempo','Status_Pembayaran','Subtotal','Ongkir','Pajak','Total','DP','Sisa_Piutang','Created_By','Created_At','Updated_At'],
    DETAIL_INVOICE: ['Line_ID','Invoice_ID','Product_ID','Qty','Satuan','Harga_Dasar','Diskon','Pajak','Subtotal','HPP_Saat_Transaksi','Margin'],
    PEMBAYARAN: ['Payment_ID','Tipe','Source_ID','Tanggal','Nominal','Metode','No_Referensi','Drive_File_ID','Catatan','Created_By','Created_At'],
    TAGIHAN: ['Bill_ID','Tipe','Source_ID','Pihak_ID','Tanggal','Jatuh_Tempo','Nilai_Awal','Terbayar','Sisa','Status'],
    CLOSING_SALDO: ['Closing_ID','Periode','Utang','Piutang','Kas_Masuk','Kas_Keluar','Klaim','Saldo_Bersih','Status','Created_By','Created_At'],
    AUDIT_LOG: ['Audit_ID','Email','Action','Entity','Entity_ID','Changes_JSON','Created_At']
  },
  READ_ROLES: ['OWNER','ADMIN'],
  WRITE_ROLES: ['OWNER','ADMIN']
};

function doGet(e) {
  return json_({ success:true, data:{ service:'ERP Faktur Invoice API', version:APP.VERSION, status:'ready' } });
}

function doPost(e) {
  const started = Date.now();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const result = dispatch_(body);
    result.ms = Date.now() - started;
    result.version = APP.VERSION;
    return json_(result);
  } catch (err) {
    return json_({ success:false, error:{ code:err.code || 'REQUEST_FAILED', message:safeMessage_(err) }, ms:Date.now()-started, version:APP.VERSION });
  }
}

function dispatch_(body) {
  const action = String(body.action || '');
  if (action === 'login') return login_(body);
  if (action === 'logout') { const user = requireSession_(body.token); revoke_(user.email); return {success:true}; }
  if (action === 'bootstrap') {
    const user = requireSession_(body.token);
    return {success:true, data:{user:user, menu:['dashboard','purchases','inbound','stock','hpp','products','customers','sales','reports','config'], summary:dashboardSummary_()}};
  }
  if (action === 'list') return list_(body);
  if (action === 'save') return save_(body);
  throw appError_('UNKNOWN_ACTION','Aksi tidak dikenali.');
}

function login_(body) {
  const email = verifyGoogleIdToken_(String(body.idToken || ''));
  const ownerEmail = normalizeEmail_(APP.PROP.getProperty('OWNER_EMAIL'));
  const registered = findUserByEmail_(email);
  if (email !== ownerEmail && (!registered || registered.Status !== 'ACTIVE')) throw appError_('ACCESS_DENIED','Akun Google belum terdaftar atau dinonaktifkan.');
  const user = registered ? {email:email,name:registered.Name || email,role:registered.Role || 'ADMIN'} : {email:email,name:email,role:'OWNER'};
  return {success:true, data:{token:signToken_(user), user:user}};
}

function verifyGoogleIdToken_(idToken) {
  if (!idToken) throw appError_('LOGIN_REQUIRED','Silakan login dengan Google.');
  const clientId = APP.PROP.getProperty('GOOGLE_CLIENT_ID');
  if (!clientId) throw appError_('SETUP_REQUIRED','GOOGLE_CLIENT_ID belum diisi di Script Properties.');
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(idToken), {muteHttpExceptions:true});
  if (response.getResponseCode() !== 200) throw appError_('INVALID_LOGIN','Token Google tidak valid atau kedaluwarsa.');
  const payload = JSON.parse(response.getContentText());
  if (payload.aud !== clientId || !payload.email || payload.email_verified !== 'true') throw appError_('INVALID_LOGIN','Identitas Google tidak lolos verifikasi.');
  return normalizeEmail_(payload.email);
}

function requireSession_(token) {
  const payload = verifyToken_(token);
  if (!payload) throw appError_('SESSION_EXPIRED','Sesi berakhir. Silakan login kembali.');
  const registered = findUserByEmail_(payload.email);
  const owner = normalizeEmail_(APP.PROP.getProperty('OWNER_EMAIL')) === payload.email;
  if (!owner && (!registered || registered.Status !== 'ACTIVE')) throw appError_('ACCESS_DENIED','Akses pengguna tidak aktif.');
  return {email:payload.email,name:payload.name,role:owner?'OWNER':(registered.Role || payload.role)};
}

function list_(body) {
  const user = requireSession_(body.token);
  const sheetName = String(body.sheet || '');
  const readable = ['MASTER_PRODUK','MASTER_PELANGGAN','FAKTUR_PEMBELIAN','DETAIL_FAKTUR','INBOUND','MUTASI_STOK','HISTORI_HPP','INVOICE_PENJUALAN','DETAIL_INVOICE','PEMBAYARAN','TAGIHAN','CLOSING_SALDO'];
  if (!readable.includes(sheetName) && !(sheetName === 'CONFIG' && user.role === 'OWNER')) throw appError_('INVALID_SHEET','Data yang diminta tidak tersedia.');
  requireRole_(user, APP.READ_ROLES);
  const page = Math.max(1, Number(body.page) || 1), limit = Math.min(100,Math.max(1,Number(body.limit)||50));
  const result = readPage_(sheetName,page,limit);
  return {success:true,data:{rows:result.rows,page:page,limit:limit,total:result.total}};
}

function save_(body) {
  const user = requireSession_(body.token);
  requireRole_(user, APP.WRITE_ROLES);
  const sheetName = String(body.sheet || ''), record = body.record || {};
  if (!['MASTER_PRODUK','MASTER_PELANGGAN'].includes(sheetName)) throw appError_('INVALID_SHEET','Aksi simpan umum hanya tersedia untuk master produk dan pelanggan.');
  const reqId = String(body.reqId || '');
  if (!reqId || reqId.length > 120) throw appError_('REQUEST_ID_REQUIRED','ID permintaan unik diperlukan.');
  const idemKey = 'idem_'+reqId;
  const oldResult = APP.CACHE.get(idemKey);
  if (oldResult) return JSON.parse(oldResult);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) throw appError_('BUSY','Aplikasi sedang memproses transaksi lain. Coba kembali.');
  let result;
  try {
    // Recheck after taking the lock: two identical requests can arrive at once.
    const lockedResult = APP.CACHE.get(idemKey);
    if (lockedResult) return JSON.parse(lockedResult);
    const headers=APP.SHEETS[sheetName], idField=headers[0], id=String(record[idField] || requestRecordId_(sheetName,reqId));
    const clean={}; headers.forEach(h=>{ if (record[h] !== undefined) clean[h]=record[h]; });
    validateMasterRecord_(sheetName, clean);
    clean[idField]=id;
    if (headers.includes('Updated_At')) clean.Updated_At=new Date();
    if (headers.includes('Created_At') && !clean.Created_At) clean.Created_At=new Date();
    if (headers.includes('Created_By') && !clean.Created_By) clean.Created_By=user.email;
    const sh=getSheet_(sheetName), idCol=headers.indexOf(idField)+1;
    const found=sh.getRange(2,idCol,Math.max(1,sh.getLastRow()-1),1).createTextFinder(id).matchEntireCell(true).findNext();
    const rowIndex=found?found.getRow():-1;
    ensureMasterUnique_(sh,headers,sheetName,clean,id,rowIndex);
    const previous=rowIndex>0?sh.getRange(rowIndex,1,1,headers.length).getValues()[0]:[];
    const row=headers.map((h,i)=>clean[h] !== undefined ? clean[h] : (rowIndex>0 ? previous[i] : ''));
    if(rowIndex>0) sh.getRange(rowIndex,1,1,headers.length).setValues([row]);
    else sh.getRange(sh.getLastRow()+1,1,1,headers.length).setValues([row]);
    audit_(user.email,'SAVE',sheetName,id,{record:clean});
    APP.CACHE.remove('rows_'+sheetName);
    result={success:true,data:{id:id}};
  } finally { lock.releaseLock(); }
  APP.CACHE.put(idemKey,JSON.stringify(result),21600);
  return result;
}

function dashboardSummary_() {
  return {products:countRows_('MASTER_PRODUK'), customers:countRows_('MASTER_PELANGGAN'), openPurchases:countStatus_('FAKTUR_PEMBELIAN','Status','BELUM LUNAS'), openInvoices:countStatus_('INVOICE_PENJUALAN','Status_Pembayaran','BELUM LUNAS')};
}
function validateMasterRecord_(sheetName, record) {
  const required = sheetName === 'MASTER_PRODUK' ? ['SKU','Nama_Produk','Satuan_Kecil'] : ['Nama_Pelanggan'];
  required.forEach(field => {
    if (!String(record[field] || '').trim()) throw appError_('VALIDATION_ERROR',field.replace(/_/g,' ')+' wajib diisi.');
  });
  ['Konversi_Sedang','Konversi_Besar','HPP_Efektif','Termin_Hari','Batas_Kredit'].forEach(field => {
    if (record[field] === undefined || record[field] === '') return;
    const value = Number(record[field]);
    if (!Number.isFinite(value) || value < 0) throw appError_('VALIDATION_ERROR',field.replace(/_/g,' ')+' harus berupa angka nol atau lebih.');
    record[field] = value;
  });
  if (record.SKU) record.SKU = String(record.SKU).trim();
  if (record.Nama_Produk) record.Nama_Produk = String(record.Nama_Produk).trim();
  if (record.Nama_Pelanggan) record.Nama_Pelanggan = String(record.Nama_Pelanggan).trim();
}
function ensureMasterUnique_(sheet,headers,sheetName,record,id,currentRow) {
  const uniqueFields=sheetName==='MASTER_PRODUK'?['SKU']:['Telepon'];
  uniqueFields.forEach(field=>{
    const value=String(record[field]||'').trim();
    if(!value)return;
    const col=headers.indexOf(field)+1,last=sheet.getLastRow();
    if(col<1||last<2)return;
    const found=sheet.getRange(2,col,last-1,1).createTextFinder(value).matchCase(false).matchEntireCell(true).findAll();
    const idCol=1;
    if(found.some(cell=>cell.getRow()!==currentRow&&String(sheet.getRange(cell.getRow(),idCol).getValue())!==id)) {
      throw appError_('DUPLICATE_KEY',field.replace(/_/g,' ')+' sudah digunakan pada data lain.');
    }
  });
}
function requestRecordId_(sheetName,reqId) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,sheetName+'|'+reqId);
  return 'REQ-'+Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'').slice(0,24);
}
function countRows_(name) { return Math.max(0,getSheet_(name).getLastRow()-1); }
function countStatus_(name,field,value) { const sh=getSheet_(name),headers=APP.SHEETS[name],col=headers.indexOf(field)+1,last=sh.getLastRow();if(col<1||last<2)return 0;return sh.getRange(2,col,last-1,1).getValues().reduce((n,r)=>n+(String(r[0]).toUpperCase()===value?1:0),0); }
function readRows_(name) {
  const key='rows_'+name, cached=APP.CACHE.get(key); if(cached) return JSON.parse(cached);
  const sh=getSheet_(name), values=sh.getDataRange().getValues(); if(values.length<2) return [];
  const headers=values[0].map(String), rows=values.slice(1).filter(r=>r.some(v=>v!=='' && v!==null)).map(r=>{const o={};headers.forEach((h,i)=>o[h]=serialize_(r[i]));return o;});
  const serialized=JSON.stringify(rows); if(serialized.length<90000) APP.CACHE.put(key,serialized,120);
  return rows;
}
function readPage_(name,page,limit) {
  const sh=getSheet_(name), lastRow=sh.getLastRow(), total=Math.max(0,lastRow-1);
  if(!total)return {rows:[],total:0};
  const start=2+(page-1)*limit;
  if(start>lastRow)return {rows:[],total:total};
  const headers=APP.SHEETS[name], values=sh.getRange(start,1,Math.min(limit,lastRow-start+1),headers.length).getValues();
  return {rows:values.map(row=>{const out={};headers.forEach((h,i)=>out[h]=serialize_(row[i]));return out;}),total:total};
}
function findUserByEmail_(email) { return readRows_('USERS').find(r=>normalizeEmail_(r.Email)===email) || null; }
function getSheet_(name) { const id=APP.PROP.getProperty('SPREADSHEET_ID'); if(!id) throw appError_('SETUP_REQUIRED','Jalankan setupAppEnvironment() dan isi Script Properties.'); const sh=SpreadsheetApp.openById(id).getSheetByName(name); if(!sh) throw appError_('SHEET_MISSING','Sheet database tidak ditemukan.'); return sh; }
function requireRole_(user,roles) { if(!roles.includes(user.role)) throw appError_('FORBIDDEN','Anda tidak memiliki hak akses untuk tindakan ini.'); }
function audit_(email,action,entity,id,changes) { const sh=getSheet_('AUDIT_LOG'); sh.getRange(sh.getLastRow()+1,1,1,7).setValues([[Utilities.getUuid(),email,action,entity,id,JSON.stringify(redact_(changes)),new Date()]]); }
function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function serialize_(v) { return v instanceof Date ? v.toISOString() : v; }
function normalizeEmail_(v) { return String(v||'').trim().toLowerCase(); }
function safeMessage_(err) { return err && err.code ? String(err.message) : 'Terjadi kendala saat memproses permintaan.'; }
function appError_(code,message) { const e=new Error(message); e.code=code; return e; }
function redact_(value) { if(Array.isArray(value)) return value.map(redact_); if(!value||typeof value!=='object') return value; const out={}; Object.keys(value).forEach(k=>out[/token|password|secret|credential|api.?key|pin|salt/i.test(k)?'[REDACTED]':k]=/token|password|secret|credential|api.?key|pin|salt/i.test(k)?'[REDACTED]':redact_(value[k])); return out; }

function signToken_(user) {
  const now=Date.now(), payload={email:user.email,name:user.name,role:user.role,issued:now,expires:now+12*60*60*1000};
  const body=Utilities.base64EncodeWebSafe(JSON.stringify(payload)).replace(/=+$/,'');
  const secret=secret_();
  const sig=Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body,secret)).replace(/=+$/,'');
  return body+'.'+sig;
}
function verifyToken_(token) {
  try { const p=String(token||'').split('.'); if(p.length!==2)return null; const expected=Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(p[0],secret_())).replace(/=+$/,''); if(!constantTimeEqual_(p[1],expected))return null; let b=p[0];while(b.length%4)b+='=';const data=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());const revokedAt=Number(APP.CACHE.get('rev_'+data.email)||APP.PROP.getProperty('REV_'+data.email)||0);return data.expires>Date.now() && Number(data.issued)>revokedAt?data:null; } catch(_){return null;}
}
function secret_() { let s=APP.PROP.getProperty('SESSION_SECRET'); if(!s){s=Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid();APP.PROP.setProperty('SESSION_SECRET',s);} return s; }
function constantTimeEqual_(a,b) { a=String(a);b=String(b);if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0; }
function revoke_(email) { const stamp=String(Date.now());APP.PROP.setProperty('REV_'+email,stamp);APP.CACHE.put('rev_'+email,stamp,21600); }

/** Jalankan manual satu kali setelah mengisi OWNER_EMAIL dan GOOGLE_CLIENT_ID. Aman diulang. */
function setupAppEnvironment() {
  const props=APP.PROP, owner=normalizeEmail_(props.getProperty('OWNER_EMAIL'));
  if(!owner) throw new Error('Isi OWNER_EMAIL pada Project Settings > Script Properties sebelum menjalankan setup.');
  if(!props.getProperty('GOOGLE_CLIENT_ID')) throw new Error('Isi GOOGLE_CLIENT_ID pada Script Properties sebelum menjalankan setup.');
  let spreadsheetId=props.getProperty('SPREADSHEET_ID');
  let rootId=props.getProperty('ROOT_FOLDER_ID');
  if(!rootId){rootId=DriveApp.createFolder('ERP Faktur Invoice').getId();props.setProperty('ROOT_FOLDER_ID',rootId);}
  const root=DriveApp.getFolderById(rootId);
  const folders={}; ['Faktur Pembelian','Bukti Pembayaran','Foto Produk','Invoice Penjualan','Ekspor'].forEach(name=>{const it=root.getFoldersByName(name);folders[name]=it.hasNext()?it.next().getId():root.createFolder(name).getId();});
  if(!spreadsheetId){const ss=SpreadsheetApp.create('ERP Faktur Invoice - Database');spreadsheetId=ss.getId();DriveApp.getFileById(spreadsheetId).moveTo(root);props.setProperty('SPREADSHEET_ID',spreadsheetId);}
  const db=SpreadsheetApp.openById(spreadsheetId);
  Object.keys(APP.SHEETS).forEach(name=>{let sh=db.getSheetByName(name);if(!sh)sh=db.insertSheet(name);const expected=APP.SHEETS[name];if(sh.getLastRow()===0)sh.getRange(1,1,1,expected.length).setValues([expected]);else{const current=sh.getRange(1,1,1,Math.max(1,sh.getLastColumn())).getValues()[0].map(String);if(expected.some((h,i)=>current[i]!==h))throw new Error('Header tidak cocok pada '+name+'. Pemeriksaan schema diperlukan, tidak ada data yang diubah.');}});
  let users=db.getSheetByName('USERS');const exists=users.getDataRange().getValues().slice(1).some(r=>normalizeEmail_(r[1])===owner);
  if(!exists)users.appendRow([Utilities.getUuid(),owner,'Owner','OWNER','ACTIVE','{}',new Date(),new Date()]);
  Object.keys(folders).forEach(k=>props.setProperty('FOLDER_'+k.toUpperCase().replace(/\s/g,'_'),folders[k]));
  Logger.log('Setup ERP selesai. Spreadsheet ID: '+spreadsheetId+' | Root folder ID: '+rootId);
}
