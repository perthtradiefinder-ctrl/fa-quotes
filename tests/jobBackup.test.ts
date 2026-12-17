import assert from 'node:assert/strict';
import test from 'node:test';
import {buildJobBackup} from '../src/domain/jobBackup.ts';

function readStoredFiles(zip:Uint8Array): Map<string,Uint8Array> {
  const view=new DataView(zip.buffer,zip.byteOffset,zip.byteLength);
  const decoder=new TextDecoder();
  const files=new Map<string,Uint8Array>();
  let offset=0;
  while(offset+30<=zip.length&&view.getUint32(offset,true)===0x04034b50) {
    const size=view.getUint32(offset+18,true);
    const nameLength=view.getUint16(offset+26,true);
    const extraLength=view.getUint16(offset+28,true);
    const nameStart=offset+30;
    const dataStart=nameStart+nameLength+extraLength;
    const dataEnd=dataStart+size;
    files.set(decoder.decode(zip.subarray(nameStart,nameStart+nameLength)),zip.slice(dataStart,dataEnd));
    offset=dataEnd;
  }
  return files;
}

test('job backup ZIP contains job history, note text and exact attachment bytes',()=>{
  const bytes=new Uint8Array([0,1,2,255]);
  const zip=buildJobBackup(
    {quoteNumber:'FQ-123',projectTitle:'Driveway paving'},
    [{id:'note-1',note:'Customer chose sandstone.',created_at:'2026-01-02T03:04:05Z',author_id:'user-1'}],
    [{id:'file-1',file_name:'receipt.pdf',content_type:'application/pdf',category:'receipt',
      size_bytes:bytes.byteLength,created_at:'2026-01-02T03:05:00Z',data:bytes}]
  );
  assert.equal(new DataView(zip.buffer,zip.byteOffset,zip.byteLength).getUint32(0,true),0x04034b50);
  const contents=readStoredFiles(zip);
  const manifestBytes=contents.get('job.json');
  assert.ok(manifestBytes);
  const manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
  assert.equal(manifest.job.quoteNumber,'FQ-123');
  assert.equal(manifest.notes[0].note,'Customer chose sandstone.');
  assert.equal(manifest.attachments[0].path,'attachments/file-1-receipt.pdf');
  assert.deepEqual(contents.get('attachments/file-1-receipt.pdf'),bytes);
});
