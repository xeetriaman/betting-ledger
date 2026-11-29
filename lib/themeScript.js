// Runs before paint (inlined in <head>) so there's no light/dark flash.
export const themeScript = `(function(){try{var t=localStorage.getItem('ledger.theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

