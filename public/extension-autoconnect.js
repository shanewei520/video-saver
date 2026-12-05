// Connect an installed extension once when a new local installation is opened.
// A failed attempt stays available as a manual action; disconnecting opts out.
window.createExtensionAutoConnect=({available,connect})=>{
  let attempted=false;
  return {
    observe(paired){
      if(attempted||paired||!available())return;
      attempted=true;
      Promise.resolve().then(connect).catch(()=>{});
    },
    stop(){attempted=true;}
  };
};
