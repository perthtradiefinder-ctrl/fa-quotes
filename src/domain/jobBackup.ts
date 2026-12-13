export type JobBackupNote = {id:string;note:string;created_at:string;author_id:string};
export type JobBackupAttachment = {
  id:string;file_name:string;content_type:string;category:string;size_bytes:number;
  created_at:string;data:Uint8Array;
};

function safeFilename(name:string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^\.+/,'').slice(0,120)||'attachment';
}

function u16(value:number): Uint8Array {
  return Uint8Array.of(value&0xff,(value>>>8)&0xff);
}
function u32(value:number): Uint8Array {
  return Uint8Array.of(value&0xff,(value>>>8)&0xff,(value>>>16)&0xff,(value>>>24)&0xff);
}
function concat(parts:Uint8Array[]): Uint8Array {
  const length=parts.reduce((sum,part)=>sum+part.length,0);
  const result=new Uint8Array(length);
  let offset=0;
  for(const part of parts){result.set(part,offset);offset+=part.length;}
  return result;
}
const crcTable=Uint32Array.from({length:256},(_,index)=>{
  let value=index;
  for(let bit=0;bit<8;bit++)value=(value&1)?(0xedb88320^(value>>>1)):(value>>>1);
  return value>>>0;
});
function crc32(bytes:Uint8Array): number {
  let value=0xffffffff;
  for(const byte of bytes)value=(value>>>8)^crcTable[(value^byte)&0xff]!;
  return (value^0xffffffff)>>>0;
}
function zipStore(entries:{name:string;data:Uint8Array}[]): Uint8Array {
  if(entries.length>65535)throw new Error('Too many files for a ZIP backup');
  const localRecords:Uint8Array[]=[];
  const centralRecords:Uint8Array[]=[];
  let localOffset=0;
  for(const entry of entries) {
    const name=new TextEncoder().encode(entry.name);
    if(name.length>65535||entry.data.length>0xffffffff||localOffset>0xffffffff)
      throw new Error('Job backup is too large for a ZIP file');
    const checksum=crc32(entry.data);
    const local=concat([
      u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(checksum),u32(entry.data.length),u32(entry.data.length),u16(name.length),u16(0),
      name,entry.data
    ]);
    localRecords.push(local);
    centralRecords.push(concat([
      u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(checksum),u32(entry.data.length),u32(entry.data.length),u16(name.length),
      u16(0),u16(0),u16(0),u16(0),u32(0),u32(localOffset),name
    ]));
    localOffset+=local.length;
  }
  const central=concat(centralRecords);
  if(localOffset+central.length>0xffffffff)throw new Error('Job backup is too large for a ZIP file');
  return concat([...localRecords,central,u32(0x06054b50),u16(0),u16(0),u16(entries.length),
    u16(entries.length),u32(central.length),u32(localOffset),u16(0)]);
}

export function buildJobBackup(
  job:Record<string,unknown>,
  notes:JobBackupNote[],
  attachments:JobBackupAttachment[]
): Uint8Array {
  const files:Record<string,Uint8Array> = {
    'job.json':new TextEncoder().encode(JSON.stringify({job,notes:notes.map(({id,note,created_at,author_id})=>({
      id,note,createdAt:created_at,authorId:author_id
    })),attachments:attachments.map(({id,file_name,content_type,category,size_bytes,created_at})=>({
      id,fileName:file_name,contentType:content_type,category,sizeBytes:size_bytes,createdAt:created_at,
      path:`attachments/${id}-${safeFilename(file_name)}`
    }))},null,2))
  };
  for (const attachment of attachments) {
    files[`attachments/${attachment.id}-${safeFilename(attachment.file_name)}`]=attachment.data;
  }
  return zipStore(Object.entries(files).map(([name,data])=>({name,data})));
}
