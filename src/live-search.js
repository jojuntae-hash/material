// Keep the composing input node alive until the IME commits its text.
export function bindLiveSearch({document,selector,delay=250,onSearch,setTimer=setTimeout,clearTimer=clearTimeout}){
 let timer,composing=new WeakSet();
 const matches=input=>input?.matches?.(selector);
 const cancel=()=>{clearTimer(timer);timer=undefined;};
 function schedule(input){cancel();timer=setTimer(()=>{timer=undefined;if(input.isConnected&&!composing.has(input))onSearch(input);},delay);}
 document.addEventListener('compositionstart',event=>{if(matches(event.target)){composing.add(event.target);cancel();}});
 document.addEventListener('compositionend',event=>{if(matches(event.target)){composing.delete(event.target);schedule(event.target);}});
 document.addEventListener('input',event=>{if(!matches(event.target))return;cancel();if(composing.has(event.target)||event.isComposing)return;schedule(event.target);});
 document.addEventListener('submit',cancel,true);
 return {cancel};
}
