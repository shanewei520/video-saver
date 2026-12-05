export async function detectDownloadDevice(nav, readRenderer=()=> '') {
  const ua=String(nav.userAgent||''),platform=String(nav.userAgentData?.platform||nav.platform||'');
  if(/Windows|Win32|Win64/i.test(ua+' '+platform))return {os:'windows',arch:'x64',key:'windows-x64'};
  if(/iPhone|iPad|iPod/i.test(ua)||(/Mac/i.test(platform)&&nav.maxTouchPoints>1))return {os:'',arch:null,key:null};
  if(!/Mac/i.test(ua+' '+platform))return {os:'',arch:null,key:null};
  let arch=null;
  if(nav.userAgentData?.getHighEntropyValues){
    let timer;
    try{
      const hints=await Promise.race([nav.userAgentData.getHighEntropyValues(['architecture','bitness']),new Promise(resolve=>{timer=setTimeout(()=>resolve({}),1000);})]);
      if(/arm/i.test(hints.architecture||''))arch='arm64';
      else if(/x86|x64/i.test(hints.architecture||''))arch='x64';
    }catch{}finally{clearTimeout(timer);}
  }
  if(!arch){
    let renderer='';try{renderer=String(readRenderer());}catch{}
    if(/Apple\s+(?:M\d|A\d|GPU)|\barm64\b/i.test(renderer))arch='arm64';
    else if(/Intel|AMD|Radeon|NVIDIA|GeForce/i.test(renderer))arch='x64';
  }
  // Safari and privacy settings may hide CPU/GPU hints. The universal build
  // runs on both Mac architectures, so a first click never needs a chooser.
  return {os:'mac',arch,key:arch?'mac-'+arch:'mac-universal'};
}
