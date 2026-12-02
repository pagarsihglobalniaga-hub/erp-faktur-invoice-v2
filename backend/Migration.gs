/**
 * Utilitas migrasi nondestruktif.
 * Sumber hanya dibaca. Target di-upsert berdasarkan kolom pertama sheet target.
 * Isi LEGACY_SPREADSHEET_ID di Script Properties sebelum menjalankan preview.
 */
function previewLegacyMigration() {
  return runLegacyMigration_(true, '');
}

/** Panggil manual hanya setelah memeriksa hasil preview. */
function applyLegacyMigration(confirmation) {
  if (confirmation !== 'MIGRATE_ERP_DATA') throw new Error('Konfirmasi tidak cocok. Jalankan previewLegacyMigration() lebih dahulu.');
  return runLegacyMigration_(false, confirmation);
}

function runLegacyMigration_(dryRun, confirmation) {
  const props=PropertiesService.getScriptProperties();
  const sourceId=props.getProperty('LEGACY_SPREADSHEET_ID');
  const targetId=props.getProperty('SPREADSHEET_ID');
  if(!sourceId||!targetId) throw new Error('Isi LEGACY_SPREADSHEET_ID dan SPREADSHEET_ID pada Script Properties.');
  if(sourceId===targetId) throw new Error('Spreadsheet sumber dan target harus berbeda.');
  const source=SpreadsheetApp.openById(sourceId),target=SpreadsheetApp.openById(targetId);
  const results=[];
  Object.keys(APP.SHEETS).filter(name=>name!=='AUDIT_LOG').forEach(name=>{
    const src=source.getSheetByName(name),dst=target.getSheetByName(name);
    if(!src||!dst){results.push({sheet:name,status:'SKIP_SHEET_MISSING'});return;}
    const sv=src.getDataRange().getValues(),dv=dst.getDataRange().getValues();
    if(sv.length<2){results.push({sheet:name,status:'EMPTY_SOURCE',inserted:0,updated:0});return;}
    const sourceHeaders=sv[0].map(String), targetHeaders=dv[0].map(String);
    const sourceIndex={};sourceHeaders.forEach((h,i)=>sourceIndex[h]=i);
    const targetKey=targetHeaders[0],sourceKey=sourceIndex[targetKey];
    if(!targetHeaders.length||sourceKey===undefined){results.push({sheet:name,status:'SKIP_NO_SHARED_KEY'});return;}
    const targetKeyIndex=targetHeaders.indexOf(targetKey), rowIndex=new Map();
    for(let i=1;i<dv.length;i++){const key=String(dv[i][targetKeyIndex]||'');if(key)rowIndex.set(key,i);}
    const seen=new Set(),newRows=[];let inserted=0,updated=0,skipped=0;
    for(let i=1;i<sv.length;i++){
      const srcRow=sv[i],key=String(srcRow[sourceKey]||'');
      if(!key||seen.has(key)){skipped++;continue;}seen.add(key);
      const mapped=targetHeaders.map(h=>sourceIndex[h]===undefined?'':srcRow[sourceIndex[h]]);
      if(rowIndex.has(key)){const targetRow=dv[rowIndex.get(key)];let changed=false;for(let c=0;c<mapped.length;c++){if((targetRow[c]===''||targetRow[c]===null)&&mapped[c]!==''&&mapped[c]!==null){targetRow[c]=mapped[c];changed=true;}}if(changed)updated++;else skipped++;}
      else{newRows.push(mapped);inserted++;}
    }
    if(!dryRun&&(updated||newRows.length)){
      if(dv.length>1)dst.getRange(2,1,dv.length-1,targetHeaders.length).setValues(dv.slice(1));
      if(newRows.length)dst.getRange(dst.getLastRow()+1,1,newRows.length,targetHeaders.length).setValues(newRows);
    }
    results.push({sheet:name,status:dryRun?'PREVIEW':'APPLIED',inserted:inserted,updated:updated,skipped:skipped,matchedColumns:targetHeaders.filter(h=>sourceIndex[h]!==undefined)});
  });
  return {dryRun:dryRun,sourceId:sourceId,targetId:targetId,confirmation:dryRun?'NOT_REQUIRED':confirmation,results:results};
}
