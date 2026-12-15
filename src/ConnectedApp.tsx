import {useEffect, useMemo, useRef, useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {supabase} from './data/client';
import {aud, calculateQuote, type CalculatedLine, type PricingLine, type LineKind, type TaxBasis} from './domain/quote';
import {parseAudCents, parseQuantityMilli} from './domain/parse';
import {buildJobBackup} from './domain/jobBackup';
import './job-folder.css';
import TradeTakeoff from './TradeTakeoff';
import JobCosting from './JobCosting';
type Workspace = {id:string; name:string; abn:string|null;contact_email:string|null;contact_phone:string|null;contact_address:string|null};
type Customer = {id:string;name:string;email:string|null;phone:string|null;address:string|null};
type Supplier = {id:string;name:string;website:string|null};
type JobNote = {id:string;note:string;author_id:string;created_at:string};
type JobAttachment = {id:string;object_path:string;file_name:string;content_type:string;
  category:'photo'|'receipt'|'document'|'other';size_bytes:number;created_at:string};
type DraftSummary = {revisionId:string;quoteId:string;version:number;editCounter:number;quoteNumber:string;customerId:string;customerName:string;projectTitle:string;jobAddress:string};
type Rate = {id:string;label:string;unit:string;kind:LineKind;unit_price_cents:number;tax_basis:TaxBasis};
type DraftTicket = {quoteId:string;quoteNumber:string;revisionId:string;version:number;editCounter:number;customerId?:string};
type ApprovedPayload = {quoteId:string;quoteNumber:string;version:number;currency:'AUD';
  contractorName:string;contractorAbn:string|null;customerName:string;projectTitle:string;
  siteAddress:string|null;approvedAt:string;lines:CalculatedLine[];
  netCents:number;gstCents:number;grossCents:number};
const newLine = (): PricingLine => ({
  id:crypto.randomUUID(),label:'Paving installation',kind:'installation',
  quantityMilli:1000,unitPriceCents:0,taxBasis:'inclusive'
});
const client = supabase!;
function safeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
export default function ConnectedApp() {
  const [checkingAuth,setCheckingAuth] = useState(true);
  const requestSequence=useRef(0);
  const jobRequestSequence=useRef(0);
  const [user,setUser] = useState<User|null>(null);
  const [email,setEmail] = useState('');
  const [workspaces,setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId,setWorkspaceId] = useState('');
  const [workspaceName,setWorkspaceName] = useState('');
  const [rates,setRates] = useState<Rate[]>([]);
  const [customers,setCustomers] = useState<Customer[]>([]);
  const [suppliers,setSuppliers] = useState<Supplier[]>([]);
  const [editingSupplierId,setEditingSupplierId] = useState('');
  const [supplierName,setSupplierName] = useState('');
  const [supplierWebsite,setSupplierWebsite] = useState('');
  const [drafts,setDrafts] = useState<DraftSummary[]>([]);
  const [businessName,setBusinessName] = useState('');
  const [businessAbn,setBusinessAbn] = useState('');
  const [businessEmail,setBusinessEmail] = useState('');
  const [businessPhone,setBusinessPhone] = useState('');
  const [businessAddress,setBusinessAddress] = useState('');
  const [editingRateId,setEditingRateId] = useState('');
  const [editingCustomerId,setEditingCustomerId] = useState('');
  const [rateKind,setRateKind] = useState<LineKind>('supply');
  const [rateTaxBasis,setRateTaxBasis] = useState<TaxBasis>('inclusive');
  const [rateLabel,setRateLabel] = useState('');
  const [ratePrice,setRatePrice] = useState('0.00');
  const [rateUnit,setRateUnit] = useState('m²');
  const [customerName,setCustomerName] = useState('');
  const [customerEmail,setCustomerEmail] = useState('');
  const [customerPhone,setCustomerPhone] = useState('');
  const [customerAddress,setCustomerAddress] = useState('');
  const [existingCustomerId,setExistingCustomerId] = useState('');
  const [newCustomerName,setNewCustomerName] = useState('');
  const [newCustomerEmail,setNewCustomerEmail] = useState('');
  const [newCustomerPhone,setNewCustomerPhone] = useState('');
  const [newCustomerAddress,setNewCustomerAddress] = useState('');
  const [projectTitle,setProjectTitle] = useState('Residential paving');
  const [jobAddress,setJobAddress] = useState('');
  const [lines,setLines] = useState<PricingLine[]>([newLine()]);
  const [draftSession,setDraftSession] = useState(0);
  const [ticket,setTicket] = useState<DraftTicket|null>(null);
  const [dirty,setDirty] = useState(false);
  const [approved,setApproved] = useState<ApprovedPayload|null>(null);
  const [archive,setArchive] = useState<ApprovedPayload[]>([]);
  const [viewing,setViewing] = useState<ApprovedPayload|null>(null);
  const [jobNotes,setJobNotes] = useState<JobNote[]>([]);
  const [jobAttachments,setJobAttachments] = useState<JobAttachment[]>([]);
  const [jobFolderContext,setJobFolderContext] = useState('');
  const [jobNote,setJobNote] = useState('');
  const [attachmentCategory,setAttachmentCategory] = useState<JobAttachment['category']>('photo');
  const [jobFolderLoading,setJobFolderLoading] = useState(false);
  const [tab,setTab] = useState<'quotes'|'rates'|'customers'|'suppliers'|'business'|'history'|'jobFolder'>('quotes');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const totals = useMemo(() => {try {return calculateQuote(lines);}catch{return null;}},[lines]);
  const selectedWorkspace = workspaces.find(w => w.id === workspaceId);
  const visibleApproved = viewing ?? approved;
  const activeJobQuoteId = viewing?.quoteId ?? approved?.quoteId ?? ticket?.quoteId ?? '';
  const activeJobContext = `${workspaceId}:${activeJobQuoteId}`;
  const jobFolderReady = Boolean(activeJobQuoteId)&&jobFolderContext===activeJobContext;
  const activeJobTitle = visibleApproved?.projectTitle ?? projectTitle;
  const activeJobNumber = visibleApproved?.quoteNumber ?? ticket?.quoteNumber ?? '';

  useEffect(() => {
    let alive = true;
    void client.auth.getUser().then(({data}) => {if (alive) setUser(data.user);}).finally(() => {if (alive) setCheckingAuth(false);});
    const {data:{subscription}} = client.auth.onAuthStateChange((_event,session) => {
      if (alive) setUser(session?.user ?? null);
    });
    return () => {alive=false;subscription.unsubscribe();};
  },[]);
  useEffect(() => {
    if (!user) {setWorkspaces([]);setWorkspaceId('');return;}
    void refreshWorkspaces();
  },[user?.id]);
  useEffect(() => {
    setTab('quotes');setJobNotes([]);setJobAttachments([]);setJobNote('');
    setEditingRateId('');setEditingCustomerId('');setEditingSupplierId('');
    setRateLabel('');setSupplierName('');setSupplierWebsite('');
    setNewCustomerName('');setNewCustomerEmail('');setNewCustomerPhone('');setNewCustomerAddress('');
    setDraftSession(s=>s+1);setTicket(null);setApproved(null);setViewing(null);setLines([newLine()]);setDirty(false);
    setCustomerName('');setCustomerEmail('');setCustomerPhone('');setCustomerAddress('');
    setExistingCustomerId('');setProjectTitle('Residential paving');setJobAddress('');
    setError('');setNotice('');
    if (!workspaceId) {
      requestSequence.current++;
      setRates([]);setCustomers([]);setSuppliers([]);setDrafts([]);setArchive([]);
      return;
    }
    void refreshRatesAndArchive(workspaceId);
  },[workspaceId]);
  useEffect(() => {
    jobRequestSequence.current++;
    setJobNotes([]);setJobAttachments([]);setJobNote('');setJobFolderContext('');
    if (!workspaceId || !activeJobQuoteId) {
      setJobFolderLoading(false);
      return;
    }
    void refreshJobFolder(workspaceId,activeJobQuoteId);
    return () => {jobRequestSequence.current++;};
  },[workspaceId,activeJobQuoteId]);
  useEffect(() => {
    const w=workspaces.find(w=>w.id===workspaceId);
    setBusinessName(w?.name??'');
    setBusinessAbn(w?.abn??'');
    setBusinessEmail(w?.contact_email??'');
    setBusinessPhone(w?.contact_phone??'');
    setBusinessAddress(w?.contact_address??'');
  },[workspaces,workspaceId]);
  async function refreshWorkspaces() {
    const {data,error:dbError} = await client.from('workspaces').select('id,name,abn,contact_email,contact_phone,contact_address').order('created_at');
    if (dbError) {setError(dbError.message);return;}
    const items = (data ?? []) as Workspace[];
    setWorkspaces(items);setWorkspaceId(current => items.some(x => x.id === current) ? current : (items[0]?.id ?? ''));
  }
  async function refreshRatesAndArchive(id:string) {
    const currentRequest=++requestSequence.current;
    const [priceResponse,revisionsResponse,customerResponse,draftResponse,supplierResponse] = await Promise.all([
      client.from('rate_book_items').select('id,label,unit,kind,unit_price_cents,tax_basis').eq('workspace_id',id).order('label'),
      client.from('quote_revisions').select('approved_payload').eq('workspace_id',id).eq('status','approved').order('approved_at',{ascending:false}).limit(30),
      client.from('customers').select('id,name,email,phone,address').eq('workspace_id',id).order('name').limit(250),
      client.from('quote_revisions').select('id,quote_id,version,edit_counter').eq('workspace_id',id).eq('status','draft').order('created_at',{ascending:false}).limit(100),
      client.from('suppliers').select('id,name,website').eq('workspace_id',id).order('name').limit(250)
    ]);
    const dbError=priceResponse.error??revisionsResponse.error??customerResponse.error??draftResponse.error??supplierResponse.error;
    if (dbError) {if(currentRequest===requestSequence.current)setError(dbError.message);return;}
    const loadedCustomers=(customerResponse.data??[]) as Customer[];
    const rows=draftResponse.data??[];
    const quoteIds=[...new Set(rows.map(row=>row.quote_id))];
    const quoteResponse=quoteIds.length
      ? await client.from('quotes').select('id,customer_id,quote_number,project_title,job_address').eq('workspace_id',id).in('id',quoteIds)
      : {data:[],error:null};
    if (quoteResponse.error) {if(currentRequest===requestSequence.current)setError(quoteResponse.error.message);return;}
    if (currentRequest!==requestSequence.current) return;
    const quoteMap=new Map((quoteResponse.data??[]).map(q=>[q.id,q]));
    const customerMap=new Map(loadedCustomers.map(c=>[c.id,c]));
    setRates((priceResponse.data??[]) as Rate[]);
    setCustomers(loadedCustomers);
    setSuppliers((supplierResponse.data??[]) as Supplier[]);
    setArchive((revisionsResponse.data??[]).flatMap(row=>row.approved_payload?[row.approved_payload as ApprovedPayload]:[]));
    setDrafts(rows.flatMap(row=>{
      const q=quoteMap.get(row.quote_id);
      if(!q)return [];
      return [{revisionId:row.id,quoteId:row.quote_id,version:row.version,
        editCounter:row.edit_counter,quoteNumber:q.quote_number,customerId:q.customer_id,
        customerName:customerMap.get(q.customer_id)?.name??'Customer',
        projectTitle:q.project_title,jobAddress:q.job_address??''}];
    }));
  }
  async function refreshJobFolder(id:string,quoteId:string) {
    const currentRequest=++jobRequestSequence.current;
    setJobFolderLoading(true);setJobFolderContext('');
    const [notesResponse,attachmentsResponse]=await Promise.all([
      client.from('job_notes').select('id,note,author_id,created_at')
        .eq('workspace_id',id).eq('quote_id',quoteId).order('created_at',{ascending:false}),
      client.from('job_attachments').select('id,object_path,file_name,content_type,category,size_bytes,created_at')
        .eq('workspace_id',id).eq('quote_id',quoteId).order('created_at',{ascending:false})
    ]);
    if(currentRequest!==jobRequestSequence.current)return;
    const dbError=notesResponse.error??attachmentsResponse.error;
    if(dbError){setError(dbError.message);setJobFolderLoading(false);return;}
    setJobNotes((notesResponse.data??[]) as JobNote[]);
    setJobAttachments((attachmentsResponse.data??[]) as JobAttachment[]);
    setJobFolderContext(`${id}:${quoteId}`);
    setJobFolderLoading(false);
  }
  async function addJobNote() {
    const note=jobNote.trim();
    if(!workspaceId||!activeJobQuoteId||!user)throw new Error('Open a saved job before adding a note');
    if(!note||note.length>4000)throw new Error('Job notes must be between 1 and 4,000 characters');
    const {error:dbError}=await client.from('job_notes').insert({
      workspace_id:workspaceId,quote_id:activeJobQuoteId,author_id:user.id,note
    });
    if(dbError)throw dbError;
    setJobNote('');
    await refreshJobFolder(workspaceId,activeJobQuoteId);
    setNotice('Job note saved to the private folder.');
  }
  async function uploadJobFiles(files:File[]) {
    if(!workspaceId||!activeJobQuoteId||!user)throw new Error('Open a saved job before uploading files');
    const allowedTypes=new Set(['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']);
    for(const file of files) {
      if(!allowedTypes.has(file.type))throw new Error(`${file.name}: use a JPG, PNG, WebP, HEIC, HEIF or PDF file`);
      if(file.size<1||file.size>26214400)throw new Error(`${file.name}: file size must be 25 MB or less`);
      if(file.name.trim().length>255)throw new Error(`${file.name}: file name is too long`);
    }
    try {
      for(const file of files) {
        const safeName=file.name.replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^\.+/,'').slice(0,120)||'attachment';
        const objectPath=`${workspaceId}/${activeJobQuoteId}/${crypto.randomUUID()}-${safeName}`;
        const {error:uploadError}=await client.storage.from('job-files').upload(objectPath,file,{
          contentType:file.type,upsert:false
        });
        if(uploadError)throw uploadError;
        const {error:metadataError}=await client.from('job_attachments').insert({
          workspace_id:workspaceId,quote_id:activeJobQuoteId,uploaded_by:user.id,
          object_path:objectPath,file_name:file.name,content_type:file.type,
          category:attachmentCategory,size_bytes:file.size
        });
        if(metadataError) {
          const {error:cleanupError}=await client.storage.from('job-files').remove([objectPath]);
          if(cleanupError)throw new Error(`${metadataError.message}; uploaded file cleanup failed: ${cleanupError.message}`);
          throw metadataError;
        }
      }
      setNotice(`${files.length} file${files.length===1?'':'s'} saved to this job folder.`);
    } finally {
      await refreshJobFolder(workspaceId,activeJobQuoteId);
    }
  }
  async function downloadJobAttachment(attachment:JobAttachment) {
    const {data,error:downloadError}=await client.storage.from('job-files').download(attachment.object_path);
    if(downloadError)throw downloadError;
    const url=URL.createObjectURL(data);
    const link=document.createElement('a');
    link.href=url;link.download=attachment.file_name;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function removeJobAttachment(attachment:JobAttachment) {
    const {error:storageError}=await client.storage.from('job-files').remove([attachment.object_path]);
    if(storageError)throw storageError;
    const {data,error:dbError}=await client.from('job_attachments').delete()
      .eq('id',attachment.id).eq('workspace_id',workspaceId).select('id');
    if(dbError)throw dbError;
    if(!data?.length)throw new Error('File record could not be removed from this workspace');
    await refreshJobFolder(workspaceId,activeJobQuoteId);
    setNotice('Attachment removed from this job folder.');
  }
  async function downloadJobBackup() {
    if(!workspaceId||!activeJobQuoteId)throw new Error('Open a saved job before creating a backup');
    const totalBytes=jobAttachments.reduce((total,attachment)=>total+attachment.size_bytes,0);
    if(totalBytes>104857600)throw new Error('This job folder exceeds the 100 MB ZIP limit. Download its files individually.');
    const attachments:(JobAttachment&{data:Uint8Array})[]=[];
    for(const attachment of jobAttachments) {
      const {data,error:downloadError}=await client.storage.from('job-files').download(attachment.object_path);
      if(downloadError)throw downloadError;
      attachments.push({...attachment,data:new Uint8Array(await data.arrayBuffer())});
    }
    const quoteSnapshot=visibleApproved?{
      status:'approved',quoteNumber:visibleApproved.quoteNumber,version:visibleApproved.version,
      approvedAt:visibleApproved.approvedAt,lines:visibleApproved.lines,
      netCents:visibleApproved.netCents,gstCents:visibleApproved.gstCents,grossCents:visibleApproved.grossCents
    }:{
      status:'draft',quoteNumber:activeJobNumber,version:ticket?.version??null,saved:!dirty,
      lines:lines.map(({label,kind,quantityMilli,unitPriceCents,taxBasis})=>({
        label,kind,quantityMilli,unitPriceCents,taxBasis
      })),
      totals:totals?{netCents:totals.netCents,gstCents:totals.gstCents,grossCents:totals.grossCents}:null
    };
    const zip=buildJobBackup({
      workspaceId,quoteId:activeJobQuoteId,quoteNumber:activeJobNumber,
      projectTitle:activeJobTitle,
      customerName:visibleApproved?.customerName??customerName,
      jobAddress:visibleApproved?.siteAddress??jobAddress,
      status:visibleApproved?'approved':'draft',quote:quoteSnapshot
    },jobNotes,attachments);
    const blobBytes=new ArrayBuffer(zip.byteLength);
    new Uint8Array(blobBytes).set(zip);
    const url=URL.createObjectURL(new Blob([blobBytes],{type:'application/zip'}));
    const link=document.createElement('a');
    link.href=url;link.download=`${activeJobNumber||'job'}-backup.zip`;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function execute(action:()=>Promise<void>) {
    setBusy(true);setError('');setNotice('');
    try {await action();} catch (e) {setError(safeError(e));} finally {setBusy(false);}
  }
  function updateLine(id:string, patch:Partial<PricingLine>) {
    setLines(old => old.map(l => l.id === id ? {...l,...patch}:l));setDirty(true);
  }
  function setNumeric(id:string,field:'unitPriceCents'|'quantityMilli',value:string) {
    try {updateLine(id,{[field]:field==='unitPriceCents'?parseAudCents(value):parseQuantityMilli(value)});setError('');}
    catch(e) {setError(safeError(e));}
  }
  function addRateLine(rate:Rate) {
    setLines(old => [...old,{id:crypto.randomUUID(),label:rate.label,kind:rate.kind,
      quantityMilli:1000,unitPriceCents:rate.unit_price_cents,taxBasis:rate.tax_basis}]);
    setDirty(true);
  }
  function serialisableLines() {
    if (!totals) throw new Error('Correct the quote lines before saving');
    return lines.map(l => ({label:l.label,kind:l.kind,quantityMilli:l.quantityMilli,
      unitPriceCents:l.unitPriceCents,taxBasis:l.taxBasis}));
  }
  function newQuote() {
    setDraftSession(s=>s+1);setTicket(null);setApproved(null);setViewing(null);setLines([newLine()]);setDirty(false);
    setCustomerName('');setCustomerEmail('');setCustomerPhone('');setCustomerAddress('');setExistingCustomerId('');
    setProjectTitle('Residential paving');setJobAddress('');setTab('quotes');
  }
  function selectCustomer(id:string) {
    setExistingCustomerId(id);setDirty(true);
    const customer=customers.find(c=>c.id===id);
    setCustomerName(customer?.name??'');
    setCustomerEmail(customer?.email??'');
    setCustomerPhone(customer?.phone??'');
    setCustomerAddress(customer?.address??'');
  }
  async function resumeDraft(draft:DraftSummary) {
    if (dirty) throw new Error('Save or discard unsaved changes before opening another draft');
    const {data,error:dbError}=await client.from('quote_lines')
      .select('id,label,kind,quantity_milli,unit_price_cents,tax_basis')
      .eq('workspace_id',workspaceId).eq('revision_id',draft.revisionId).order('sort_order');
    if (dbError) throw dbError;
    if (!data?.length) throw new Error('Saved draft is missing its quote lines');
    const customer=customers.find(c=>c.id===draft.customerId);
    setTicket({quoteId:draft.quoteId,quoteNumber:draft.quoteNumber,revisionId:draft.revisionId,
      version:draft.version,editCounter:draft.editCounter,customerId:draft.customerId});
    setCustomerName(draft.customerName);setCustomerEmail(customer?.email??'');
    setCustomerPhone(customer?.phone??'');setCustomerAddress(customer?.address??'');
    setExistingCustomerId(draft.customerId);
    setProjectTitle(draft.projectTitle);setJobAddress(draft.jobAddress);
    setLines(data.map(l=>({id:l.id,label:l.label,kind:l.kind as LineKind,
      quantityMilli:Number(l.quantity_milli),unitPriceCents:Number(l.unit_price_cents),taxBasis:l.tax_basis as TaxBasis})));
    setDirty(false);setApproved(null);setViewing(null);setTab('quotes');
    setNotice('Saved draft reopened. Approval still requires the latest saved version.');
  }
  async function saveDraft() {
    if (!workspaceId) throw new Error('Select a business workspace');
    const payload = serialisableLines();
    if (!ticket) {
      const {data,error:dbError} = await client.rpc('create_quote_draft',{
        p_workspace_id:workspaceId,p_customer_name:customerName,p_project_title:projectTitle,
        p_job_address:jobAddress,p_lines:payload,
        p_customer_email:customerEmail||null,p_customer_phone:customerPhone||null,
        p_customer_address:customerAddress||null,p_existing_customer_id:existingCustomerId||null
      });
      if (dbError) throw dbError;
      setTicket(data as DraftTicket);setDirty(false);setNotice('Draft saved in your workspace.');
      await refreshRatesAndArchive(workspaceId);
    } else {
      const {data,error:dbError} = await client.rpc('replace_draft_lines',{
        p_revision_id:ticket.revisionId,p_expected_version:ticket.version,
      p_lines:payload,p_expected_edit_counter:ticket.editCounter,
      p_project_title:projectTitle,p_job_address:jobAddress,
      p_customer_id:existingCustomerId||ticket.customerId||null
      });
      if (dbError) throw dbError;
      const nextCounter=Number(data?.editCounter);
      if (!Number.isSafeInteger(nextCounter)) throw new Error('Server did not return a new edit counter');
      setTicket({...ticket,editCounter:nextCounter,
        customerId:existingCustomerId||ticket.customerId});
      setDirty(false);setNotice('Saved draft lines updated.');
      await refreshRatesAndArchive(workspaceId);
    }
  }
  async function approveCurrent() {
    if (!ticket || dirty) throw new Error('Save the draft before approving');
    const {data,error:dbError} = await client.rpc('approve_quote_revision',{
      p_revision_id:ticket.revisionId,p_expected_version:ticket.version,
      p_expected_edit_counter:ticket.editCounter
    });
    if (dbError) throw dbError;
    const snapshot = data as ApprovedPayload;
    setApproved(snapshot);setViewing(null);setArchive(old=>[snapshot,...old]);
    setNotice('Version approved and locked. Customer-safe export is available.');
    await refreshRatesAndArchive(workspaceId);
  }
  async function revise() {
    if (!ticket || !approved) throw new Error('An approved version is required');
    const {data,error:dbError} = await client.rpc('create_next_quote_revision',{
      p_workspace_id:workspaceId,p_quote_id:ticket.quoteId,p_approved_revision_id:ticket.revisionId
    });
    if (dbError) throw dbError;
    const next = data as {revisionId:string;version:number};
    setTicket({...ticket,revisionId:next.revisionId,version:next.version,editCounter:0});
    setLines(approved.lines.map(l => ({id:crypto.randomUUID(),label:l.label,kind:l.kind,
      quantityMilli:l.quantityMilli,unitPriceCents:l.unitPriceCents,taxBasis:l.taxBasis})));
    setApproved(null);setViewing(null);setDirty(false);
    setNotice('New draft revision created. Original approved version remains locked.');
    await refreshRatesAndArchive(workspaceId);
  }
  async function createWorkspace() {
    if (!user) throw new Error('Sign-in required');
    if (!workspaceName.trim()) throw new Error('Enter a business name');
    const {error:dbError} = await client.from('workspaces')
      .insert({name:workspaceName.trim(),created_by:user.id});
    if (dbError) throw dbError;
    setWorkspaceName('');await refreshWorkspaces();
  }
  async function saveBusinessProfile() {
    if (!workspaceId || !businessName.trim()) throw new Error('Enter your business name');
    const normalizedAbn=businessAbn.replace(/\s/g,'');
    if (normalizedAbn && !/^\d{11}$/.test(normalizedAbn)) throw new Error('ABN must contain 11 digits');
    const {data,error:dbError}=await client.from('workspaces').update({
      name:businessName.trim(),abn:normalizedAbn||null,
      contact_email:businessEmail.trim()||null,contact_phone:businessPhone.trim()||null,
      contact_address:businessAddress.trim()||null
    }).eq('id',workspaceId).select('id');
    if (dbError) throw dbError;
    if (!data?.length) throw new Error('This account cannot edit the selected business profile');
    await refreshWorkspaces();
    setNotice('Business profile saved.');
  }
  function beginCustomerEdit(customer:Customer) {
    setEditingCustomerId(customer.id);
    setNewCustomerName(customer.name);setNewCustomerEmail(customer.email??'');
    setNewCustomerPhone(customer.phone??'');setNewCustomerAddress(customer.address??'');
  }
  function beginRateEdit(rate:Rate) {
    setEditingRateId(rate.id);
    setRateLabel(rate.label);setRateUnit(rate.unit);
    setRateKind(rate.kind);setRateTaxBasis(rate.tax_basis);
    setRatePrice((Number(rate.unit_price_cents)/100).toFixed(2));
  }
  async function createCustomer() {
    if (!workspaceId || !newCustomerName.trim()) throw new Error('Enter the customer name');
    const details={
      name:newCustomerName.trim(),email:newCustomerEmail.trim()||null,
      phone:newCustomerPhone.trim()||null,address:newCustomerAddress.trim()||null
    };
    if (editingCustomerId) {
      const {data,error:dbError}=await client.from('customers').update(details)
        .eq('id',editingCustomerId).eq('workspace_id',workspaceId).select('id');
      if (dbError) throw dbError;
      if (!data?.length) throw new Error('Customer update not permitted');
    } else {
      const {error:dbError}=await client.from('customers').insert({...details,workspace_id:workspaceId});
      if (dbError) throw dbError;
    }
    setEditingCustomerId('');setNewCustomerName('');setNewCustomerEmail('');
    setNewCustomerPhone('');setNewCustomerAddress('');
    await refreshRatesAndArchive(workspaceId);setNotice('Customer record saved to this workspace.');
  }
  function beginSupplierEdit(supplier:Supplier) {
    setEditingSupplierId(supplier.id);
    setSupplierName(supplier.name);setSupplierWebsite(supplier.website??'');
  }
  async function saveSupplier() {
    if (!workspaceId || !supplierName.trim()) throw new Error('Enter a supplier name');
    const details={name:supplierName.trim(),website:supplierWebsite.trim()||null};
    if (editingSupplierId) {
      const {data,error:dbError}=await client.from('suppliers').update(details)
        .eq('id',editingSupplierId).eq('workspace_id',workspaceId).select('id');
      if (dbError) throw dbError;
      if (!data?.length) throw new Error('Supplier update not permitted');
    } else {
      const {error:dbError}=await client.from('suppliers').insert({...details,workspace_id:workspaceId});
      if (dbError) throw dbError;
    }
    setEditingSupplierId('');setSupplierName('');setSupplierWebsite('');
    await refreshRatesAndArchive(workspaceId);setNotice('Supplier record saved.');
  }
  async function createRate() {
    if (!rateLabel.trim() || !workspaceId) throw new Error('Enter a rate description');
    const price = parseAudCents(ratePrice);
    const details={label:rateLabel.trim(),kind:rateKind,
      unit:rateUnit,unit_price_cents:price,tax_basis:rateTaxBasis};
    if (editingRateId) {
      const {data,error:dbError}=await client.from('rate_book_items').update(details)
        .eq('id',editingRateId).eq('workspace_id',workspaceId).select('id');
      if (dbError) throw dbError;
      if (!data?.length) throw new Error('Rate update not permitted');
    } else {
      const {error:dbError}=await client.from('rate_book_items').insert({...details,workspace_id:workspaceId});
      if (dbError) throw dbError;
    }
    setEditingRateId('');setRateLabel('');
    await refreshRatesAndArchive(workspaceId);setNotice('Contractor rate saved.');
  }
  if (checkingAuth) return <div className="auth-card">Checking your secure session…</div>;
  if (!user) return <div className="portal-page"><div className="auth-card"><span className="eyebrow">THE QUOTE GUY PRESENTS</span><h1>Hava Chat</h1><p>Fast Accurate Quotes — Quote Faster.</p><h2>Sign in to your contractor workspace</h2><p className="muted">A sign-in link is sent only when you request one. No customer messages are sent.</p>
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@business.com.au" /></label>
    <button disabled={busy || !email.includes('@')} className="primary" onClick={()=>void execute(async()=>{
      const {error:authError}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin}});
      if(authError) throw authError;
      setNotice('Check your email for the sign-in link.');
    })}>Send sign-in link</button>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="error">{error}</p>}</div></div>;
  return <div className="portal-page">
    <header className="portal-header no-print"><div><span className="eyebrow">THE QUOTE GUY PRESENTS</span><h1>FA-Quotes</h1><small>Fast Accurate Quotes — Quote Faster.</small></div>
      <div className="portal-header-actions"><span>{user.email}</span><button className="secondary" onClick={()=>void client.auth.signOut()}>Sign out</button></div>
    </header>
    <div className="portal-toolbar no-print"><label>Business workspace<select aria-label="Business workspace" disabled={busy} value={workspaceId} onChange={e=>setWorkspaceId(e.target.value)}><option value="">Select business</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      <label>New business name<input value={workspaceName} onChange={e=>setWorkspaceName(e.target.value)} placeholder="My paving company" /></label><button className="secondary" disabled={busy} onClick={()=>void execute(createWorkspace)}>Create workspace</button>
    </div>
    {error && <p className="error portal-alert no-print" role="alert">{error}</p>}
    {notice && <p className="notice portal-alert no-print" role="status">{notice}</p>}
    {workspaceId ? <>
      <nav className="portal-tabs no-print" aria-label="Contractor workspace">
        <button className={tab==='quotes'?'active':''} onClick={()=>setTab('quotes')}>Quote builder</button>
        <button className={tab==='rates'?'active':''} onClick={()=>setTab('rates')}>Rate book ({rates.length})</button>
        <button className={tab==='customers'?'active':''} onClick={()=>setTab('customers')}>Customers ({customers.length})</button>
        <button className={tab==='suppliers'?'active':''} onClick={()=>setTab('suppliers')}>Suppliers ({suppliers.length})</button>
        <button className={tab==='business'?'active':''} onClick={()=>setTab('business')}>Business profile</button>
        <button className={tab==='history'?'active':''} onClick={()=>setTab('history')}>Approved history ({archive.length})</button>
        {activeJobQuoteId && <button className={tab==='jobFolder'?'active':''} onClick={()=>setTab('jobFolder')}>Job folder</button>}
      </nav>
      {tab==='rates' && <section className="panel no-print"><h2>{selectedWorkspace?.name} — rates</h2><p className="muted">Each rate belongs to this business only. Review prices and GST before quoting.</p>
        <div className="table-wrap"><table><thead><tr><th>Item</th><th>Unit</th><th>Price</th><th></th></tr></thead><tbody>{rates.map(r=><tr key={r.id}><td>{r.label}</td><td>{r.unit}</td><td>{aud(r.unit_price_cents)} {r.tax_basis==='inclusive'?'incl':'ex'} GST</td><td><button className="secondary" onClick={()=>beginRateEdit(r)}>Edit</button></td></tr>)}</tbody></table></div>
        <h3>{editingRateId?'Edit contractor rate':'Add a contractor rate'}</h3><div className="field-grid">
          <label>Description<input value={rateLabel} onChange={e=>setRateLabel(e.target.value)} /></label>
          <label>Unit<input value={rateUnit} onChange={e=>setRateUnit(e.target.value)} /></label>
          <label>Line category<select value={rateKind} onChange={e=>setRateKind(e.target.value as LineKind)}><option value="supply">Materials supply</option><option value="installation">Installation labour</option><option value="preparation">Preparation / demolition</option><option value="other">Other</option></select></label>
          <label>GST treatment<select value={rateTaxBasis} onChange={e=>setRateTaxBasis(e.target.value as TaxBasis)}><option value="inclusive">Price includes GST</option><option value="exclusive">Price excludes GST</option></select></label>
          <label>Unit price (AUD)<input value={ratePrice} onChange={e=>setRatePrice(e.target.value)} /></label>
        </div>
        <button className="primary" disabled={busy} onClick={()=>void execute(createRate)}>{editingRateId?'Save updated rate':'Save new rate'}</button>
        {editingRateId && <button className="secondary" onClick={()=>{setEditingRateId('');setRateLabel('');}}>Cancel edit</button>}
      </section>}
      {tab==='business' && <section className="panel no-print"><span className="eyebrow">CONTRACTOR IDENTITY</span><h2>Business profile</h2>
        <p className="muted">Business details are stored in this contractor workspace. Approved quotes retain their original business details.</p>
        <div className="field-grid">
          <label>Trading / business name<input value={businessName} onChange={e=>setBusinessName(e.target.value)}/></label>
          <label>Australian Business Number<input value={businessAbn} onChange={e=>setBusinessAbn(e.target.value)} placeholder="11 digits"/></label>
          <label>Business email<input type="email" value={businessEmail} onChange={e=>setBusinessEmail(e.target.value)}/></label>
          <label>Business phone<input value={businessPhone} onChange={e=>setBusinessPhone(e.target.value)}/></label>
          <label>Business address<input value={businessAddress} onChange={e=>setBusinessAddress(e.target.value)}/></label>
        </div>
        <button className="primary" disabled={busy} onClick={()=>void execute(saveBusinessProfile)}>Save business profile</button>
      </section>}
      {tab==='suppliers' && <section className="panel no-print"><span className="eyebrow">SUPPLIER DIRECTORY</span><h2>Suppliers</h2>
        <p className="muted">These records belong only to your business. Supplier names and websites are not permission to reuse supplier images or prices.</p>
        {suppliers.length===0?<p>No supplier records added yet.</p>:<div className="table-wrap"><table><thead><tr><th>Supplier</th><th>Website</th><th></th></tr></thead><tbody>
          {suppliers.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.website||'—'}</td><td><button className="secondary" onClick={()=>beginSupplierEdit(s)}>Edit</button></td></tr>)}
        </tbody></table></div>}
        <h3>{editingSupplierId?'Edit supplier':'Add supplier'}</h3><div className="field-grid">
          <label>Supplier name<input value={supplierName} onChange={e=>setSupplierName(e.target.value)}/></label>
          <label>Website (optional)<input value={supplierWebsite} onChange={e=>setSupplierWebsite(e.target.value)} placeholder="https://..."/></label>
        </div>
        <button className="primary" disabled={busy} onClick={()=>void execute(saveSupplier)}>{editingSupplierId?'Save supplier changes':'Save supplier'}</button>
        {editingSupplierId && <button className="secondary" onClick={()=>{setEditingSupplierId('');setSupplierName('');setSupplierWebsite('');}}>Cancel edit</button>}
      </section>}
      {tab==='customers' && <section className="panel no-print"><span className="eyebrow">CONTRACTOR CUSTOMER RECORDS</span><h2>Customers</h2>
        {customers.length===0?<p>No customers saved yet.</p>:<div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Actions</th></tr></thead><tbody>
          {customers.map(c=><tr key={c.id}><td>{c.name}</td><td>{c.email||'—'}</td><td>{c.phone||'—'}</td><td><button className="secondary" onClick={()=>{if (!dirty || window.confirm('Discard unsaved edits and quote this customer?')){newQuote();selectCustomer(c.id);}}}>Quote</button> <button className="secondary" onClick={()=>beginCustomerEdit(c)}>Edit</button></td></tr>)}
        </tbody></table></div>}
        <h3>{editingCustomerId?'Edit customer':'New customer'}</h3><div className="field-grid">
          <label>Customer name<input value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)}/></label>
          <label>Email<input type="email" value={newCustomerEmail} onChange={e=>setNewCustomerEmail(e.target.value)}/></label>
          <label>Phone<input value={newCustomerPhone} onChange={e=>setNewCustomerPhone(e.target.value)}/></label>
          <label>Address<input value={newCustomerAddress} onChange={e=>setNewCustomerAddress(e.target.value)}/></label>
        </div>
        <button className="primary" disabled={busy} onClick={()=>void execute(createCustomer)}>{editingCustomerId?'Save changes':'Save new customer'}</button>
        {editingCustomerId && <button className="secondary" onClick={()=>{setEditingCustomerId('');setNewCustomerName('');setNewCustomerEmail('');setNewCustomerPhone('');setNewCustomerAddress('');}}>Cancel edit</button>}
      </section>}
      {tab==='history' && <section className="panel no-print"><h2>Approved customer quotes</h2>{archive.length===0?<p>No approved quotes yet.</p>:<div className="history-list">{archive.map((p,i)=><button key={p.quoteId+'-'+p.version+'-'+i} onClick={()=>{setViewing(p);setTab('quotes');}}><strong>{p.quoteNumber} · v{p.version}</strong><span>{p.customerName} — {aud(p.grossCents)}</span></button>)}</div>}</section>}
      {tab==='jobFolder' && activeJobQuoteId && <section className="panel no-print job-folder">
        <div className="panel-heading"><div><span className="eyebrow">PRIVATE BUSINESS RECORD</span>
          <h2>{activeJobNumber} · {activeJobTitle}</h2></div>
          <button className="secondary" disabled={busy||jobFolderLoading} onClick={()=>void execute(downloadJobBackup)}>Download job backup ZIP</button>
        </div>
        <p className="muted">Notes, site photos, receipts and documents are stored privately in this business workspace. Individual files are limited to 25 MB; ZIP backups include up to 100 MB total.</p>
        <article className="job-memory">
          <h3>Job notes</h3>
          <label>What should be remembered about this job?
            <textarea value={jobNote} maxLength={4000} rows={4} onChange={e=>setJobNote(e.target.value)}
              placeholder="Site access, customer preferences, measurements, decisions or follow-up details…" />
          </label>
          <button className="primary" disabled={busy||!jobNote.trim()} onClick={()=>void execute(addJobNote)}>Save note</button>
          {jobFolderLoading||!jobFolderReady?<p className="muted">{jobFolderLoading?'Loading job history…':'Job notes are unavailable until the folder loads.'}</p>:jobNotes.length===0?<p className="muted">No notes saved for this job yet.</p>:
            <div className="job-note-list">{jobNotes.map(note=><article key={note.id}>
              <time dateTime={note.created_at}>{new Date(note.created_at).toLocaleString('en-AU')}</time>
              <p>{note.note}</p>
            </article>)}</div>}
        </article>
        <article className="job-memory">
          <h3>Photos, receipts and documents</h3>
          <div className="job-upload">
            <label>File type<select disabled={busy} value={attachmentCategory} onChange={e=>setAttachmentCategory(e.target.value as JobAttachment['category'])}>
              <option value="photo">Site photo</option><option value="receipt">Receipt</option>
              <option value="document">Document</option><option value="other">Other</option>
            </select></label>
            <label>Add files<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
              disabled={busy} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';
                if(files.length)void execute(()=>uploadJobFiles(files));}} /></label>
          </div>
          {jobFolderLoading||!jobFolderReady?<p className="muted">{jobFolderLoading?'Loading saved files…':'Job files are unavailable until the folder loads.'}</p>:jobAttachments.length===0?<p className="muted">No files saved for this job yet.</p>:
            <div className="job-file-list">{jobAttachments.map(file=><article key={file.id}>
              <div><strong>{file.file_name}</strong><span>{file.category} · {(file.size_bytes/1048576).toFixed(2)} MB · {new Date(file.created_at).toLocaleDateString('en-AU')}</span></div>
              <div><button className="secondary" disabled={busy} onClick={()=>void execute(()=>downloadJobAttachment(file))}>Download</button>
                <button className="text-button" disabled={busy} onClick={()=>{if(window.confirm(`Remove ${file.file_name} from this job?`))void execute(()=>removeJobAttachment(file));}}>Remove</button></div>
            </article>)}</div>}
        </article>
      </section>}
      {tab==='quotes' && <><section className="panel no-print"><div className="panel-heading"><div><span className="eyebrow">PERSISTED WORKSPACE JOBS</span><h2>Saved drafts ({drafts.length})</h2></div></div>
        {drafts.length===0?<p className="muted">No saved drafts. Create one below and reopen it after signing in again.</p>:
          <div className="history-list">{drafts.map(d=><button key={d.revisionId} disabled={busy} onClick={()=>void execute(()=>resumeDraft(d))}>
            <strong>{d.quoteNumber} · v{d.version}</strong><span>{d.customerName} — {d.projectTitle} · Resume draft</span>
          </button>)}</div>}
      </section><div className="portal-grid">
        <section className="portal-left no-print">
          <article className="panel"><div className="panel-heading"><div><span className="eyebrow">CONTRACTOR QUOTE</span><h2>{ticket?.quoteNumber ?? 'New quotation'}</h2></div><span className="state">{approved?'Approved':ticket?'Saved draft':'Unsaved draft'} {ticket? 'v'+ticket.version:''}</span></div>
            <div className="field-grid">
              <label>Existing customer / new customer<select value={existingCustomerId} disabled={!!approved} onChange={e=>selectCustomer(e.target.value)}>
                <option value="" disabled={!!ticket}>New customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
              <label>Customer name<input value={customerName} disabled={!!ticket||!!existingCustomerId} onChange={e=>setCustomerName(e.target.value)} /></label>
              <label>Customer email<input type="email" value={customerEmail} disabled={!!ticket||!!existingCustomerId} onChange={e=>setCustomerEmail(e.target.value)}/></label>
              <label>Customer phone<input value={customerPhone} disabled={!!ticket||!!existingCustomerId} onChange={e=>setCustomerPhone(e.target.value)}/></label>
              <label>Customer address<input value={customerAddress} disabled={!!ticket||!!existingCustomerId} onChange={e=>setCustomerAddress(e.target.value)}/></label>
              <label>Project title<input value={projectTitle} disabled={!!approved} onChange={e=>{setProjectTitle(e.target.value);setDirty(true);}} /></label>
              <label>Job location<input value={jobAddress} disabled={!!approved} onChange={e=>{setJobAddress(e.target.value);setDirty(true);}} /></label>
            </div>
          </article>
          <TradeTakeoff key={"takeoff:"+workspaceId+":"+(ticket?.revisionId??"new")+":"+draftSession} rates={rates.map(r=>({id:r.id,label:r.label,unit:r.unit,unitPriceCents:r.unit_price_cents,kind:r.kind,taxBasis:r.tax_basis}))} lines={lines} disabled={busy||!!approved} onAdd={line=>{if(!busy&&!approved){setLines(old=>[...old,line]);setDirty(true);}}}/>
          <JobCosting key={"cost:"+workspaceId+":"+(ticket?.revisionId??"new")+":"+draftSession} lines={lines} disabled={busy||!!approved} onReplace={line=>{if(!busy&&!approved){setLines([line]);setDirty(true);}}}/>
          <article className="panel"><h2>Pricing and quantities</h2>{lines.map((line,i)=><div className="line-editor" key={line.id}>
            <div className="line-title"><strong>Line {i+1}</strong><button className="text-button" disabled={!!approved||lines.length===1} onClick={()=>{setLines(old=>old.filter(l=>l.id!==line.id));setDirty(true);}}>Remove</button></div>
            <label>Description<input value={line.label} disabled={!!approved} onChange={e=>updateLine(line.id,{label:e.target.value})}/></label>
            <div className="line-fields"><label>Quantity<input type="number" min="0.001" step="0.001" disabled={!!approved} value={line.quantityMilli/1000} onChange={e=>setNumeric(line.id,'quantityMilli',e.target.value)} /></label>
              <label>Unit price (AUD)<input type="number" min="0" step="0.01" disabled={!!approved} value={(line.unitPriceCents/100).toFixed(2)} onChange={e=>setNumeric(line.id,'unitPriceCents',e.target.value)} /></label>
              <label>GST basis<select value={line.taxBasis} disabled={!!approved} onChange={e=>updateLine(line.id,{taxBasis:e.target.value as TaxBasis})}><option value="inclusive">Incl GST</option><option value="exclusive">Ex GST</option></select></label></div>
          </div>)}
            {!approved && <div className="add-line"><button className="secondary" onClick={()=>{setLines(old=>[...old,newLine()]);setDirty(true);}}>+ Custom line</button>
              {rates.length>0 && <select aria-label="Add rate from book" defaultValue="" onChange={e=>{const rate=rates.find(r=>r.id===e.target.value);if(rate)addRateLine(rate);e.target.value='';}}><option value="">Add from rate book…</option>{rates.map(r=><option key={r.id} value={r.id}>{r.label} · {aud(r.unit_price_cents)}</option>)}</select>}</div>}
            <div className="paper-totals"><div><span>Subtotal ex GST</span><strong>{aud(totals?.netCents??0)}</strong></div><div><span>GST (10%)</span><strong>{aud(totals?.gstCents??0)}</strong></div><div className="total"><span>Total incl GST</span><strong>{aud(totals?.grossCents??0)}</strong></div></div>
          </article>
          <article className="panel portal-actions"><p className="muted">Saving and approval are performed server-side. An approved version cannot be edited.</p>
            {!approved && <button className="primary" disabled={busy||!totals} onClick={()=>void execute(saveDraft)}>{ticket?'Update saved draft':'Save new quote draft'}</button>}
            {ticket&&!approved && <button className="secondary" disabled={busy||dirty} onClick={()=>void execute(approveCurrent)}>Approve saved revision</button>}
            {approved && <button className="secondary" disabled={busy} onClick={()=>void execute(revise)}>Create a new draft revision</button>}
            <button className="secondary" disabled={busy} onClick={()=>{if (!dirty || window.confirm('Discard unsaved changes and start a new quote?')) newQuote();}}>New separate quote</button>
            {visibleApproved && <button className="secondary" onClick={()=>window.print()}>Print / Save approved PDF</button>}
          </article>
          <p className="muted">No customer emails, SMS, invoices or accounting sync are enabled.</p>
        </section>
        {visibleApproved ? <section className="quote-preview exportable print-zone"><ApprovedDocument data={visibleApproved}/></section> :
          <section className="panel portal-draft-note no-print"><span className="eyebrow">DOCUMENT CONTROL</span><h2>Awaiting contractor approval</h2><p>Only an approved version can be exported. Save the draft, confirm the numbers and approve it first.</p></section>}
      </div></>}
    </> : <section className="panel"><h2>Create your first workspace</h2><p>Each paving contractor has separate quotes, rates and customers. Enter your business name above and select Create workspace.</p></section>}
  </div>;
}
function ApprovedDocument({data}: {data:ApprovedPayload}) {
  return <div className="quote-paper portal-paper"><div className="paper-header"><div><strong>{data.contractorName}</strong><small>{data.contractorAbn ? 'ABN '+data.contractorAbn : 'QUOTATION'}</small></div><span>FA-Quotes</span></div>
    <div className="paper-title"><h2>{data.projectTitle}</h2><span>{data.quoteNumber} · Version {data.version} · Contractor approved</span></div>
    <div className="paper-meta"><div><small>PREPARED FOR</small><strong>{data.customerName}</strong></div><div><small>JOB LOCATION</small><strong>{data.siteAddress||'—'}</strong></div></div>
    <table className="paper-table"><thead><tr><th>Description</th><th>Qty</th><th>Incl GST</th></tr></thead><tbody>{data.lines.map(l=><tr key={l.id}><td>{l.label}</td><td>{(l.quantityMilli/1000).toLocaleString('en-AU',{maximumFractionDigits:3})}</td><td>{aud(l.grossCents)}</td></tr>)}</tbody></table>
    <div className="paper-totals"><div><span>Subtotal ex GST</span><strong>{aud(data.netCents)}</strong></div><div><span>GST (10%)</span><strong>{aud(data.gstCents)}</strong></div><div className="total"><span>Total incl GST</span><strong>{aud(data.grossCents)}</strong></div></div>
    <p className="paper-footnote">All amounts in AUD. Prices include Australian GST. Approved {new Date(data.approvedAt).toLocaleDateString('en-AU')}. This is a quote, not a tax invoice.</p>
  </div>;
}
