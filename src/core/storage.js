// Browser storage. Test maps get an empty copy in memory, so nothing they do
// can reach a player's career, settings or routes.
const storage=(()=>{
  if(!world.scratch)return {getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)};
  const kept=new Map();
  return {getItem:k=>kept.get(k)??null,setItem:(k,v)=>{kept.set(k,String(v))},removeItem:k=>{kept.delete(k)}};
})();
