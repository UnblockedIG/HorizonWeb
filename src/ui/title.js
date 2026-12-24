// The title screen names the loaded map and offers the others that are marked
// ready or preview in maps/index.js. The portable file carries one map, so it
// shows no choice.
{
  const words=world.title,shown=document.querySelector('#home main');
  if(words){
    shown.querySelector('.tag').textContent=words.tag;
    shown.querySelector('h1').replaceChildren(...words.name.flatMap((line,i)=>i?[document.createElement('br'),line]:[line]));
    shown.querySelector('.place').lastChild.textContent=words.place;
  }
  // Speed is shown in the unit of the country.
  if(world.kmh)document.querySelector('#dials b').textContent='KM/H';
  // Shortcuts to places this map does not have.
  for(const b of document.querySelectorAll('[data-place]'))b.hidden=!starts[b.dataset.place];
  const maps=window.onlyMap||world.scratch?[]:readyMaps(),row=$('mapChoice');row.hidden=maps.length<2;
  if(maps.length>1)for(const m of maps){
    const b=workElement(row,'button');b.dataset.map=m.id;b.setAttribute('aria-pressed',m.id===world.id);
    workElement(b,'strong',m.label);workElement(b,'small',m.note);
    b.onclick=()=>openMapPage(m.id);
  }
  // No events yet on a preview map.
  if(world.preview)$('calendar').hidden=true;
  // Start points take the place of Caledon's test grounds.
  if(world.places){
    const box=$('destinations'),last=box.lastElementChild;box.querySelector('h2').textContent='Start points';box.querySelector('p').textContent=world.name+'   /   Choose where to start.';
    document.querySelector('.homeTools [data-panel=destinations]').textContent='Start points';
    const hint=document.querySelector('#hint [data-key=KeyJ]');hint.dataset.key='KeyP';hint.nextSibling.textContent=' Start points';
    for(const p of world.places){const b=document.createElement('button');b.dataset.place=p.id;b.append(p.name+' ');workElement(b,'span',p.description);last.before(b)}
  }
}
