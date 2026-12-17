import {useState,type ComponentProps} from 'react';
import TradeTakeoff from './TradeTakeoff';
import MaterialCosting from './MaterialCosting';
import JobCosting from './JobCosting';
import type {Quantity} from './domain/takeoff';
import type {MaterialSummary} from './domain/materialCost';
import type {PricingLine} from './domain/quote';

type Props=Omit<ComponentProps<typeof TradeTakeoff>,'onQuantities'>&{onReplace:(line:PricingLine)=>void};
export default function TradeQuoteTools({rates,lines,disabled,onAdd,onReplace}:Props){
 const [rows,setRows]=useState<Quantity[]>([]);
 const [summary,setSummary]=useState<MaterialSummary|null>(null);
 return <>
  <TradeTakeoff rates={rates} lines={lines} disabled={disabled} onAdd={onAdd} onQuantities={next=>{setRows(next);setSummary(null);}}/>
  <MaterialCosting rows={rows} summary={summary} onReview={setSummary} disabled={disabled}/>
  <JobCosting lines={lines} materialSummary={summary} disabled={disabled} onReplace={onReplace}/>
 </>;
}
