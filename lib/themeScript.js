// Runs before paint (inlined in <head>) so there's no light/dark flash and private amounts never show.
export const themeScript = `(function(){try{var t=localStorage.getItem('ledger.theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);if(localStorage.getItem('ledger.private')==='1')document.documentElement.classList.add('private')}catch(e){}})()`;

