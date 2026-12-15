import {useMemo, useState} from 'react';
import {approveRevision, aud, calculateQuote, customerQuote, nextDraftRevision, type PricingLine, type QuoteRevision} from './domain/quote';
import {parseAudCents, parseQuantityMilli} from './domain/parse';
import {rateBook, sampleSuppliers} from './seed';
import TradeTakeoff from './TradeTakeoff';
import JobCosting from './JobCosting';
type Screen = 'overview' | 'quotes' | 'catalogue';
type QuoteHeader = {businessName: string; customerName: string; siteAddress: string; projectName: string};
type ApprovedSnapshot = {revision: QuoteRevision; header: QuoteHeader};
const newLine = (rateId: string): PricingLine => {
  const item = rateBook.find(x => x.id === rateId) ?? rateBook[0];
  return {id: crypto.randomUUID(), label: item.label, kind: item.kind,
    quantityMilli: 1000, unitPriceCents: item.unitPriceCents, taxBasis: item.taxBasis};
};
const initialRevision = (): QuoteRevision => ({
  id: crypto.randomUUID(), workspaceId: 'demo-workspace', quoteId: 'FQ-0001',
  version: 1, status: 'draft', lines: []
});
export default function App() {
  const [screen, setScreen] = useState<Screen>('overview');
  const [businessName, setBusinessName] = useState('Demo Contractor Co.');
  const [customerName, setCustomerName] = useState('Example customer');
  const [siteAddress, setSiteAddress] = useState('Perth WA');
  const [projectName, setProjectName] = useState('Residential hardscape installation');
  const [revision, setRevision] = useState<QuoteRevision>(initialRevision);
  const [approved, setApproved] = useState<ApprovedSnapshot[]>([]);
  const [issue, setIssue] = useState('');
  const [showApproved, setShowApproved] = useState(false);
  const [selectedRateId, setSelectedRateId] = useState(rateBook[0].id);
  const selectedApproved = approved.at(-1);
  const displayRevision = showApproved && selectedApproved ? selectedApproved.revision : revision;
  const displayHeader: QuoteHeader = showApproved && selectedApproved ? selectedApproved.header : {businessName, customerName, siteAddress, projectName};
  const totals = useMemo(() => {
    try { return calculateQuote(revision.lines); }
    catch { return null; }
  }, [revision]);
  const isLocked = revision.status === 'approved';
  const addLine = () => {
    if (isLocked) return;
    setRevision(r => ({...r, lines: [...r.lines, newLine(selectedRateId)]}));
    setIssue('');
  };
  const changeLine = (id: string, patch: Partial<PricingLine>) => {
    if (isLocked) return;
    setRevision(r => ({...r, lines: r.lines.map(l => l.id === id ? {...l, ...patch} : l)}));
    setIssue('');
  };
  const editNumeric = (id: string, field: 'quantityMilli' | 'unitPriceCents', value: string) => {
    try {
      const n = field === 'quantityMilli' ? parseQuantityMilli(value) : parseAudCents(value);
      changeLine(id, {[field]: n});
    } catch (error) { setIssue(error instanceof Error ? error.message : 'Invalid value'); }
  };
  const approve = () => {
    try {
      const next = approveRevision(revision, 'demo-contractor', new Date().toISOString());
      setRevision(next); setApproved(history => [...history, {revision: next, header: {businessName, customerName, siteAddress, projectName}}]); setShowApproved(true);
      setIssue('');
    } catch (error) { setIssue(error instanceof Error ? error.message : 'Could not approve'); }
  };
  const createRevision = () => {
    try {
      const next = nextDraftRevision(revision, crypto.randomUUID());
      setRevision(next); setShowApproved(false); setIssue('');
    } catch (error) { setIssue(error instanceof Error ? error.message : 'Could not revise'); }
  };
  const printable = displayRevision.status === 'approved' ? customerQuote(displayRevision) : null;
  return (
    <div className="layout">
      <aside className="sidebar no-print">
        <div className="brand-mark">FA<span>•</span></div>
        <div className="brand-copy"><strong>Hava Chat</strong><small>THE QUOTE GUY PRESENTS</small></div>
        <nav aria-label="Primary navigation">
          {([['overview','Dashboard'],['quotes','Quote builder'],['catalogue','Rate book & suppliers']] as const).map(([key,label]) =>
            <button key={key} className={screen === key ? 'nav active' : 'nav'} onClick={() => setScreen(key)}>{label}</button>)}
        </nav>
        <div className="side-footer">Fast Accurate Quotes<br/><span>Quote Faster.</span></div>
      </aside>
      <main className="main">
        <header className="topbar no-print">
          <div><span className="eyebrow">WORKSPACE / PREVIEW</span><h1>{screen === 'overview' ? 'Good morning, contractor.' : screen === 'quotes' ? 'Build a quote' : 'Your price book'}</h1></div>
          <div className="preview-tag">DEMO · NOT CONNECTED</div>
        </header>
        {screen === 'overview' && <section className="dashboard no-print">
          <div className="intro"><span className="eyebrow">THE QUOTE GUY PRESENTS</span><h2>Hava Chat.</h2><p>Price paving and concreting jobs, control approvals and produce customer-safe quotes from one place.</p><button className="primary" onClick={() => setScreen('quotes')}>Create a quote →</button></div>
          <div className="stats"><article><small>Demo workspace</small><strong>1</strong><span>Contractor business</span></article><article><small>Current quote</small><strong>{revision.status === 'draft' ? 'Draft' : 'Approved'}</strong><span>Version {revision.version}</span></article><article><small>Rate book</small><strong>{rateBook.length}</strong><span>Sample price items</span></article></div>
          <article className="panel"><h3>First-build workflow</h3><p>1. Select your trade and rates. 2. Enter measured quantities. 3. Check GST-inclusive totals. 4. Approve the revision. 5. Print or save the approved quote as PDF.</p><p className="muted">This preview uses temporary sample data only. Nothing is sent to customers or saved to a production database.</p></article>
        </section>}
        {screen === 'catalogue' && <section className="panel no-print"><span className="eyebrow">SAMPLE DATA ONLY</span><h2>Contractor rate book</h2><p className="muted">Illustrative prices are not supplier quotations or verified market prices.</p>
          <div className="table-wrap"><table><thead><tr><th>Item</th><th>Unit</th><th>Price incl GST</th><th>Source</th></tr></thead><tbody>{rateBook.map(r =>
            <tr key={r.id}><td>{r.label}</td><td>{r.unit}</td><td>{aud(r.unitPriceCents)}</td><td>{r.supplier}</td></tr>)}</tbody></table></div>
          <h3>Supplier catalogue</h3><div className="supplier-grid">{sampleSuppliers.map(s => <article key={s.name}><strong>{s.name}</strong><p>{s.category}</p><small>{s.products} sample item</small></article>)}</div>
          <button className="primary" onClick={() => setScreen('quotes')}>Use these rates →</button>
        </section>}
        {screen === 'quotes' && <div className="workspace">
          <section className="builder no-print">
            <div className="panel"><div className="panel-heading"><div><span className="eyebrow">QUOTE FQ-0001</span><h2>Quote details</h2></div><span className={isLocked ? 'state approved' : 'state draft'}>{isLocked ? 'Approved' : 'Draft'} v{revision.version}</span></div>
              <div className="field-grid"><label>Contractor business<input value={businessName} disabled={isLocked} onChange={e => setBusinessName(e.target.value)} /></label><label>Customer<input value={customerName} disabled={isLocked} onChange={e => setCustomerName(e.target.value)} /></label><label>Project<input value={projectName} disabled={isLocked} onChange={e => setProjectName(e.target.value)} /></label><label>Site suburb/address<input value={siteAddress} disabled={isLocked} onChange={e => setSiteAddress(e.target.value)} /></label></div>
            </div>
            <TradeTakeoff key={'takeoff:'+revision.id} rates={rateBook} lines={revision.lines} disabled={isLocked} onAdd={line=>{if(!isLocked){setRevision(r=>({...r,lines:[...r.lines,line]}));setIssue('');}}}/>
            <JobCosting key={'cost:'+revision.id} lines={revision.lines} disabled={isLocked} onReplace={line=>{if(!isLocked){setRevision(r=>({...r,lines:[line]}));setIssue('');}}}/>
            <div className="panel"><div className="panel-heading"><div><span className="eyebrow">PRICING ENGINE</span><h2>Scope and quantities</h2></div></div>
              {revision.lines.map((line, i) => <div className="line-editor" key={line.id}>
                <div className="line-title"><strong>Item {i + 1}</strong><button className="text-button" disabled={isLocked} onClick={() => setRevision(r => ({...r, lines: r.lines.filter(l => l.id !== line.id)}))}>Remove</button></div>
                <label>Description<input aria-label="Line description" value={line.label} disabled={isLocked} onChange={e => changeLine(line.id, {label:e.target.value})} /></label>
                <div className="line-fields"><label>Quantity<input aria-label="Quantity" type="number" min="0.001" step="0.001" disabled={isLocked} value={line.quantityMilli / 1000} onChange={e => editNumeric(line.id, 'quantityMilli', e.target.value)} /></label>
                  <label>Unit price (AUD)<input aria-label="Unit price in AUD" type="number" min="0" step="0.01" disabled={isLocked} value={(line.unitPriceCents / 100).toFixed(2)} onChange={e => editNumeric(line.id, 'unitPriceCents', e.target.value)} /></label>
                  <label>GST<select aria-label="GST price basis" disabled={isLocked} value={line.taxBasis} onChange={e => changeLine(line.id, {taxBasis:e.target.value as PricingLine['taxBasis']})}><option value="inclusive">Including GST</option><option value="exclusive">Excluding GST</option></select></label></div>
              </div>)}
              {!isLocked && <div className="add-line"><select aria-label="Rate book item" value={selectedRateId} onChange={e => setSelectedRateId(e.target.value)}>{rateBook.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select><button onClick={addLine} className="secondary">+ Add line</button></div>}
              {issue && <div role="alert" className="error">{issue}</div>}
            </div>
            <div className="panel action-panel"><p className="muted">{isLocked ? 'This approved revision is locked. Create a new draft to change pricing.' : 'Approval locks this version. Customer export is unavailable until approved.'}</p>
              {!isLocked ? <button className="primary" disabled={!totals || !!issue} onClick={approve}>Approve quote version {revision.version}</button> :
                <button className="primary" onClick={createRevision}>Create new draft revision</button>}
              {selectedApproved && <button className="secondary" onClick={() => setShowApproved(v => !v)}>{showApproved ? 'Show current revision' : 'View last approved quote'}</button>}
              {printable && <button className="secondary" onClick={() => window.print()}>Print / Save approved PDF</button>}
            </div>
          </section>
          <section className={printable ? "quote-preview exportable" : "quote-preview"}>
            <div className="preview-heading no-print"><div><span className="eyebrow">CUSTOMER DOCUMENT</span><h2>Quote preview</h2></div><span className="state">{displayRevision.status === 'approved' ? 'Approved version' : 'Draft · not exportable'}</span></div>
            <div className="quote-paper">
              <div className="paper-header"><div><strong>{displayHeader.businessName.trim() || 'Contractor business'}</strong><small>QUOTATION</small></div><span>FA-Quotes</span></div>
              <div className="paper-title"><h2>{displayHeader.projectName}</h2><span>Quote FQ-0001 / Revision {displayRevision.version}</span></div>
              <div className="paper-meta"><div><small>PREPARED FOR</small><strong>{displayHeader.customerName}</strong></div><div><small>JOB LOCATION</small><strong>{displayHeader.siteAddress}</strong></div></div>
              <table className="paper-table"><thead><tr><th>Description</th><th>Qty</th><th>Incl GST</th></tr></thead><tbody>{(printable?.lines ?? calculateSafe(displayRevision.lines)).map(line =>
                <tr key={line.id}><td>{line.label}</td><td>{(line.quantityMilli / 1000).toLocaleString('en-AU', {maximumFractionDigits:3})}</td><td>{aud(line.grossCents)}</td></tr>)}</tbody></table>
              <div className="paper-totals"><div><span>Subtotal ex GST</span><strong>{aud(printable?.netCents ?? calculateSafeTotals(displayRevision.lines).netCents)}</strong></div><div><span>GST (10%)</span><strong>{aud(printable?.gstCents ?? calculateSafeTotals(displayRevision.lines).gstCents)}</strong></div><div className="total"><span>Quote total incl GST</span><strong>{aud(printable?.grossCents ?? calculateSafeTotals(displayRevision.lines).grossCents)}</strong></div></div>
              <p className="paper-footnote">All amounts in Australian dollars (AUD). GST shown separately. Quote requires contractor approval before customer release.</p>
              <p className="watermark no-print">{displayRevision.status === 'draft' ? 'DRAFT — NOT APPROVED' : 'CONTRACTOR APPROVED'}</p>
            </div>
          </section>
        </div>}
      </main>
    </div>
  );
}
function calculateSafe(lines: PricingLine[]) {
  try { return calculateQuote(lines).lines; } catch { return []; }
}
function calculateSafeTotals(lines: PricingLine[]) {
  try { return calculateQuote(lines); } catch { return {netCents:0, gstCents:0, grossCents:0}; }
}
