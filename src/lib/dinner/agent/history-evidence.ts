/** Bounded lexical evidence complements the recent window; it does not resolve truth. */
export function relevantOlderMessages(messages: {text:string; role:string; seq:number}[], question:string) {
  const stop = new Set('what which where when current original before after earlier latest please reply only that this from with have does were mentioned correction exact about'.split(' '));
  const words = (text:string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = [...new Set(words(question).filter(word=>word.length>3 && !stop.has(word)))].slice(0,12);
  if (!terms.length) return [];
  return messages.slice(0,-25).map(message=>{
    const tokens = new Set(words(message.text));
    return {message,score:terms.filter(term=>tokens.has(term)).length};
  }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score || b.message.seq-a.message.seq).slice(0,6)
    .sort((a,b)=>a.message.seq-b.message.seq).map(({message})=>({...message,text:message.text.slice(0,2000),truncated:message.text.length>2000}));
}
