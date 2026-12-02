/**
 * Migrasi ERP lama ke skema ERP Faktur Invoice v0.1.
 *
 * Pratinjau tidak menulis apa pun. Impor saat ini dibatasi ke master produk
 * dan pelanggan dengan aturan append aman: baris yang sudah ada tidak ditimpa.
 * Spreadsheet sumber selalu dibuka baca-saja.
 */
const LEGACY_MIGRATION = {
  SOURCE_PROPERTY: 'LEGACY_SPREADSHEET_ID',
  CONFIRMATION: 'IMPORT_MASTER_ERP_LAMA',
  SAFE_TABLES: [
    {
      source: 'Master_Produk',
      target: 'MASTER_PRODUK',
      sourceKey: 'ID_Produk',
      targetKey: 'Product_ID',
      naturalKey: 'SKU',
      fields: {
        Product_ID: 'ID_Produk', SKU: 'Kode_Produk', Nama_Produk: 'Nama_Produk',
        Kategori: 'Kategori', Brand: 'Brand',
        Principal: 'Principal', Satuan_Kecil: 'Satuan_1',
        Satuan_Sedang: 'Satuan_2', Konversi_Sedang: 'Qty_2',
        Satuan_Besar: 'Satuan_3', Konversi_Besar: 'Qty_3',
        Status: 'Status', Created_At: 'CreatedAt', Updated_At: 'UpdatedAt'
      },
      unimported: ['Barcode','Distributor','Link_Foto','Catatan','Min_Stok','Berat_Pcs','Harga_Coret'],
      targetUnmapped: ['Subkategori','Supplier_ID','HPP_Efektif']
    },
    {
      source: 'Master_Pelanggan',
      target: 'MASTER_PELANGGAN',
      sourceKey: 'ID_Pelanggan',
      targetKey: 'Customer_ID',
      naturalKey: 'Telepon',
      fields: {
        Customer_ID: 'ID_Pelanggan', Nama_Pelanggan: 'Nama_Outlet',
        PIC: 'Nama_PIC', Telepon: 'No_Telp_WA',
        Alamat: 'Alamat_Lengkap', Status: 'Status',
        Created_At: 'Created_At', Updated_At: 'Updated_At'
      },
      unimported: ['NIK_KTP','NPWP','Foto_Identitas','Kota','Kecamatan','Tag_Lokasi','Titik_Maps','Foto_Lokasi'],
      targetUnmapped: ['Email','Termin_Hari','Batas_Kredit']
    }
  ],
  REVIEW_ONLY: [
    'CONFIG','DB_FAKTUR','DB_INVOICE','DB_INVOICE_PAYMENT','DB_MUTASI_STOK',
    'DB_KLAIM','DB_CLOSING','DB_CLOSING_DETAIL','HPP_MARGAPURI','HPP_BLIBLI',
    'Master_SKU','DB_BLIBLI'
  ]
};

/**
 * Pratinjau read-only. Isi LEGACY_SPREADSHEET_ID dengan ID Google Sheets
 * hasil konversi file Excel sumber, kemudian jalankan fungsi ini dari editor GAS.
 */
function previewLegacyMigration() {
  const ctx = legacyMigrationContext_();
  const source = SpreadsheetApp.openById(ctx.sourceId);
  const target = SpreadsheetApp.openById(ctx.targetId);
  const sourceNames = source.getSheets().map(sh => sh.getName());
  const tables = LEGACY_MIGRATION.SAFE_TABLES.map(plan => {
    const sourceSheet = source.getSheetByName(plan.source);
    const targetSheet = target.getSheetByName(plan.target);
    if (!sourceSheet) return {source:plan.source,target:plan.target,status:'SOURCE_SHEET_MISSING'};
    if (!targetSheet) return {source:plan.source,target:plan.target,status:'TARGET_SHEET_MISSING'};
    const prepared = legacyPrepareTable_(sourceSheet,targetSheet,plan);
    return {
      source:plan.source,
      target:plan.target,
      status:prepared.status,
      sourceRows:prepared.sourceRows,
      insert:prepared.insertRows.length,
      alreadyPresent:prepared.alreadyExists,
      duplicateSourceKeys:prepared.duplicateSourceKeys.length,
      skippedMissingKey:prepared.skippedMissingKey,
      unmappedSourceFields:plan.unimported,
      targetFieldsNotFilled:plan.targetUnmapped,
      note:'Pratinjau saja; belum ada data yang ditulis.'
    };
  });
  const reviewOnly = LEGACY_MIGRATION.REVIEW_ONLY.map(name => ({
    sheet:name,
    found:sourceNames.indexOf(name) >= 0,
    action:'PERLU PEMETAAN TRANSAKSI; TIDAK DIIMPOR OTOMATIS'
  }));
  const report = {
    ok:true,
    sourceName:source.getName(),
    targetName:target.getName(),
    sourceSheets:sourceNames,
    tables:tables,
    reviewOnly:reviewOnly,
    note:'Sumber hanya dibaca. Impor master hanya menambah baris baru; baris target yang sudah ada tidak disentuh.'
  };
  Logger.log(JSON.stringify(report,null,2));
  return report;
}

/**
 * Impor master produk dan pelanggan setelah hasil preview diperiksa.
 * Tidak mengubah sumber, tidak menimpa nilai yang sudah terisi, dan aman diulang.
 */
function applyLegacyMasterMigration(confirmation) {
  if (confirmation !== LEGACY_MIGRATION.CONFIRMATION) {
    throw new Error('Konfirmasi tidak cocok. Jalankan previewLegacyMigration() terlebih dahulu.');
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Aplikasi sedang memproses permintaan lain. Coba kembali.');
  try {
    const ctx = legacyMigrationContext_();
    const source = SpreadsheetApp.openById(ctx.sourceId);
    const target = SpreadsheetApp.openById(ctx.targetId);
    const prepared = LEGACY_MIGRATION.SAFE_TABLES.map(plan => {
      const sourceSheet = source.getSheetByName(plan.source);
      const targetSheet = target.getSheetByName(plan.target);
      if (!sourceSheet || !targetSheet) throw new Error('Sheet sumber/target tidak ditemukan untuk '+plan.source+'.');
      const result = legacyPrepareTable_(sourceSheet,targetSheet,plan);
      if (result.status !== 'READY') throw new Error('Header atau kunci tidak cocok pada '+plan.source+'. Tidak ada data yang diimpor.');
      return {plan:plan,sheet:targetSheet,result:result};
    });

    const applied = [];
    prepared.forEach(item => {
      const {plan,sheet,result} = item;
      if (result.insertRows.length) {
        sheet.getRange(sheet.getLastRow()+1,1,result.insertRows.length,result.targetHeaders.length).setValues(result.insertRows);
      }
      if (result.insertRows.length) APP.CACHE.remove('rows_'+plan.target);
      applied.push({source:plan.source,target:plan.target,inserted:result.insertRows.length,alreadyPresent:result.alreadyExists,skipped:result.skippedMissingKey+result.duplicateSourceKeys.length});
    });
    const report={ok:true,sourceName:source.getName(),targetName:target.getName(),applied:applied,sourceChanged:false};
    Logger.log(JSON.stringify(report,null,2));
    return report;
  } finally {
    lock.releaseLock();
  }
}

function legacyMigrationContext_() {
  const props=PropertiesService.getScriptProperties();
  const sourceId=legacySpreadsheetId_(props.getProperty(LEGACY_MIGRATION.SOURCE_PROPERTY));
  const targetId=legacySpreadsheetId_(props.getProperty('SPREADSHEET_ID'));
  if (!sourceId || !targetId) throw new Error('Isi LEGACY_SPREADSHEET_ID dan SPREADSHEET_ID di Script Properties.');
  if (sourceId===targetId) throw new Error('Sumber dan database aplikasi harus berbeda.');
  return {sourceId:sourceId,targetId:targetId};
}

function legacySpreadsheetId_(value) {
  const raw=String(value||'').trim();
  const match=raw.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : raw;
}

function legacyPrepareTable_(sourceSheet,targetSheet,plan) {
  const sourceValues=sourceSheet.getDataRange().getValues();
  const targetValues=targetSheet.getDataRange().getValues();
  const sourceHeaders=(sourceValues[0]||[]).map(v=>String(v||'').trim());
  const targetHeaders=(targetValues[0]||[]).map(v=>String(v||'').trim());
  if (!sourceHeaders.length || !targetHeaders.length || targetHeaders.some(h=>!h)) {
    return {status:'HEADER_INVALID',sourceRows:0,insertRows:[],alreadyExists:0,duplicateSourceKeys:[],skippedMissingKey:0,targetHeaders:targetHeaders};
  }
  const sourceIndex=legacyHeaderIndex_(sourceHeaders), targetIndex=legacyHeaderIndex_(targetHeaders);
  const requiredSource=[plan.sourceKey,plan.fields[plan.naturalKey]].filter(Boolean);
  if (requiredSource.some(h=>sourceIndex[h]===undefined) || targetIndex[plan.targetKey]===undefined || targetIndex[plan.naturalKey]===undefined) {
    return {status:'HEADER_MISMATCH',sourceRows:Math.max(0,sourceValues.length-1),insertRows:[],alreadyExists:0,duplicateSourceKeys:[],skippedMissingKey:0,targetHeaders:targetHeaders};
  }
  const existingIds=new Map(),existingNatural=new Map();
  for (let i=1;i<targetValues.length;i++) {
    const row=targetValues[i];
    const id=String(row[targetIndex[plan.targetKey]]||'').trim();
    if (id) existingIds.set(id,{index:i,row:row});
    const natural=String(row[targetIndex[plan.naturalKey]]||'').trim().toLowerCase();
    if (natural) existingNatural.set(natural,{index:i,row:row});
  }
  const sourceSeenIds=new Set(),sourceSeenNatural=new Set(),duplicateSourceKeys=[],insertRows=[];
  let skippedMissingKey=0,sourceRows=0,alreadyExists=0;
  for (let i=1;i<sourceValues.length;i++) {
    const src=sourceValues[i];
    if (!src.some(v=>v!=='' && v!==null)) continue;
    sourceRows++;
    const sourceId=String(src[sourceIndex[plan.sourceKey]]||'').trim();
    const mappedNatural=String(src[sourceIndex[plan.fields[plan.naturalKey]]]||'').trim().toLowerCase();
    if (!sourceId && !mappedNatural) {skippedMissingKey++;continue;}
    const dedupeKey=sourceId||mappedNatural;
    if ((sourceId&&sourceSeenIds.has(sourceId)) || (mappedNatural&&sourceSeenNatural.has(mappedNatural))) {duplicateSourceKeys.push(dedupeKey);continue;}
    if(sourceId)sourceSeenIds.add(sourceId);
    if(mappedNatural)sourceSeenNatural.add(mappedNatural);
    const targetId=sourceId||legacyStableId_(plan.target, mappedNatural);
    const existing=existingIds.get(targetId)||existingNatural.get(mappedNatural);
    const values=targetHeaders.map(header=>{
      const sourceHeader=plan.fields[header];
      let value=sourceHeader && sourceIndex[sourceHeader]!==undefined ? src[sourceIndex[sourceHeader]] : '';
      if (header===plan.targetKey && !value) value=targetId;
      if (value===undefined || value===null) value='';
      return value;
    });
    if (existing) {
      alreadyExists++;
    } else {
      insertRows.push(values);
      existingIds.set(targetId,{index:-1,row:values});
      if(mappedNatural)existingNatural.set(mappedNatural,{index:-1,row:values});
    }
  }
  return {status:'READY',sourceRows:sourceRows,insertRows:insertRows,alreadyExists:alreadyExists,duplicateSourceKeys:duplicateSourceKeys,skippedMissingKey:skippedMissingKey,targetHeaders:targetHeaders};
}

function legacyHeaderIndex_(headers) {
  const out={};headers.forEach((h,i)=>{if(h)out[h]=i;});return out;
}

function legacyStableId_(namespace,key) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,namespace+'|'+key);
  return namespace+'-'+Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'').slice(0,18);
}
