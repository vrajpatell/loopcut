'use client';
import {classes} from '../lib/person-provider';
import {defaults,type Edits} from '../lib/editor';
type Props={value:Edits;change:(v:Edits)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;animated:boolean};
export function EditorControls({value,change,undo,redo,canUndo,canRedo,animated}:Props){
 const set=<K extends keyof Edits>(key:K,v:Edits[K])=>change({...value,[key]:v});
 function slider(key:keyof Edits,label:string,min:number,max:number,step:number){
  return <label className="range"><span className="range-head">{label}<span className="range-value" aria-hidden="true">{String(value[key])}</span></span><input type="range" min={min} max={max} step={step} value={Number(value[key])} onChange={e=>set(key,+e.target.value)}/></label>;
 }
 return <div className="editor-controls"><label className="ai-toggle"><input type="checkbox" checked={value.person} onChange={e=>set('person',e.target.checked)}/> Remove background (AI)</label>
 {value.person&&<div className="settings"><label>Keep<select value={value.mode} onChange={e=>set('mode',e.target.value as Edits['mode'])}>{Object.entries({all:'All recognized subjects',main:'Main subject',tap:'Tap subjects in preview',person:'People',animals:'Animals',objects:'Objects',selected:'Selected categories'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label>Mask quality<select value={value.quality} onChange={e=>set('quality',e.target.value)}>{['Fast','Balanced','High quality'].map(v=><option key={v}>{v}</option>)}</select></label>
 {value.mode==='tap'&&<p>Tap each subject on the original preview, then turn off Preview original. <button onClick={()=>set('points',[])}>Clear selection ({value.points.length})</button></p>}
 {value.mode==='selected'&&<fieldset><legend>Subject categories</legend>{classes.slice(1).map((v,i)=><label className="check" key={v}><input type="checkbox" checked={value.selected.includes(i+1)} onChange={e=>set('selected',e.target.checked?[...value.selected,i+1]:value.selected.filter(id=>id!==i+1))}/>{v}</label>)}</fieldset>}</div>}
 <div className="settings outline-settings">{slider('outline','Sticker outline (%)',0,6,.5)}{value.outline>0&&<label>Outline color<input type="color" value={value.outlineColor} onChange={e=>set('outlineColor',e.target.value)}/></label>}</div>
 <details><summary>Adjust appearance and playback</summary><div className="settings adjustments">
 {slider('padding','Padding (%)',0,30,1)}{slider('angle','Rotate (°)',-180,180,5)}{slider('zoom','Zoom',.5,2,.05)}
 {slider('brightness','Brightness',.25,2,.05)}{slider('contrast','Contrast',.25,2,.05)}{slider('saturation','Saturation',0,2,.05)}
 <label className="check"><input type="checkbox" checked={value.flip} onChange={e=>set('flip',e.target.checked)}/>Flip horizontally</label><label className="check"><input type="checkbox" checked={value.flipY} onChange={e=>set('flipY',e.target.checked)}/>Flip vertically</label>
 <label className="check"><input type="checkbox" checked={value.replace} onChange={e=>set('replace',e.target.checked)}/>Fill background</label>
 {value.replace&&<label>Background color<input type="color" value={value.color} onChange={e=>set('color',e.target.value)}/></label>}
 {animated&&<>{slider('speed','Playback speed',.25,3,.25)}<label className="check"><input type="checkbox" checked={value.reverse} onChange={e=>set('reverse',e.target.checked)}/>Reverse</label><label className="check"><input type="checkbox" checked={value.still} onChange={e=>set('still',e.target.checked)}/>Extract current frame</label></>}
 <label className="wide">Caption or emoji<input value={value.caption} maxLength={120} onChange={e=>set('caption',e.target.value)}/></label>
 {value.caption&&<>{slider('fontSize','Text size',12,96,1)}<label>Text color<input type="color" value={value.ink} onChange={e=>set('ink',e.target.value)}/></label></>}
 </div></details><div className="edit-actions"><button disabled={!canUndo} onClick={undo}>Undo</button><button disabled={!canRedo} onClick={redo}>Redo</button><button onClick={()=>change(defaults)}>Reset</button></div></div>;
}
