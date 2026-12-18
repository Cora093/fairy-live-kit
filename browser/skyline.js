/* Original city illustration, used only behind the overlay on the preview page. */
(() => {
  let seed=97;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const many=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('');
  const rect=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+r+'"/>';
  function city(base,height,min,max,fill,windows){
    let str='';
    for(let x=-40;x<1940;){
      const w=Math.floor(min+rand()*max),h=Math.floor((.23+rand()*.77)*height*(.5+Math.abs(x-1060)/1130));
      const y=base-h;
      str+=rect(x,y,w,h,fill)+rect(x+w*.15,y-13,w*.5,14,fill);
      if(rand()>.4)str+=rect(x+w*.45,y-46,3,48,fill)+rect(x+w*.45,y-46,3,4,'#ffaaaa');
      if(windows){
        str+=rect(x+3,y+2,w-5,2,'#fcaa9870');
        for(let j=y+10;j<base;j+=14)
          for(let k=x+8;k<x+w-8;k+=11)
            if(rand()>.72)str+=rect(k,j,6,rand()>.5?6:3,rand()>.68?'#ffd993':'#76c8ff77');
      }
      x+=w-1;
    }return str;
  }
  const pier=(x,y)=>`<g transform="translate(${x},${y})"><path d="M-24 0H24L14 21L12 185H-13L-14 21Z" fill="#141d42"/><path d="M-10 15L-8 174" stroke="#6363a5" stroke-width="3"/></g>`;
  const carriage=(x)=>`<g transform="translate(${x} 0)">
   <path d="M0 -5 L0 -69 Q0 -77 13 -77 H265 Q272 -77 272 -65 V-5Z" fill="#d6cae1"/>
   ${rect(0,-66,272,49,'#3d3057')}${rect(0,-19,272,9,'#fc6647')}${rect(3,-6,266,9,'#141b37')}
   ${many(9,i=>rect(9+i*29,-59,24,30,'url(#light)',3)+rect(20+i*29,-59,2,32,'#713750'))}
   ${[36,208].map(u=>rect(u,-70,29,65,'#645573')+rect(u+3,-60,10,31,'#ffbb75')+rect(u+16,-60,10,31,'#f7cd95')).join('')}
   ${rect(37,-83,68,6,'#424571')}${rect(165,-84,64,7,'#424571')}
   ${rect(10,0,252,12,'#11142d')}
  </g>`;
  document.getElementById('city').innerHTML=`<svg viewBox="0 0 1920 1080" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
   <defs>
   <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#142458"/><stop offset=".34" stop-color="#58589e"/><stop offset=".54" stop-color="#f47c92"/><stop offset=".68" stop-color="#ffbc86"/><stop offset="1" stop-color="#27285e"/></linearGradient>
   <radialGradient id="halo"><stop stop-color="#ffd27e" stop-opacity=".85"/><stop offset=".53" stop-color="#ff8c60" stop-opacity=".42"/><stop offset="1" stop-color="#ff7862" stop-opacity="0"/></radialGradient>
   <linearGradient id="light" x2="0" y2="1"><stop stop-color="#fff6c7"/><stop offset="1" stop-color="#ff9a53"/></linearGradient>
   <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#ff9f94"/><stop offset=".25" stop-color="#844f86"/><stop offset="1" stop-color="#172758"/></linearGradient>
   </defs>
   ${rect(0,0,1920,1080,'url(#sky)')}
   ${many(130,()=>rect(Math.round(rand()*1920),Math.round(rand()*412),2,2,'#fff9'))}
   <circle cx="1130" cy="502" r="510" fill="url(#halo)"/>
   <circle cx="1130" cy="502" r="146" fill="url(#light)"/>
   <g opacity=".58">${many(27,i=>{const x=rand()*2100-120,y=186+rand()*380,w=120+rand()*450;return `<path d="M${x} ${y}l${w*.35} -12 l${w*.33} 3 l${w*.32} -2 l${-w*.7} 13z" fill="${i%2?'#ffe5c05e':'#afa5f269'}"/>`})}</g>
   <path d="M0 623L176 517L309 559L495 478L600 561L729 527L956 604L1020 582L1100 619L1290 543L1394 582L1515 507L1610 545L1839 413L1920 524V780H0Z" fill="#69447480"/>
   <path d="M0 605L150 534L300 602L502 571L660 658L809 606L900 622L1260 673L1490 543L1530 587L1710 533L1920 567V778H0Z" fill="#453d78c9"/>
   ${city(720,210,18,40,'#675186',false)}
   ${city(754,297,34,58,'#393765',true)}
   <g transform="translate(719 238)"><path d="M-20 450L-11 132H-29V83H-8L0 -60L8 83H29V132H11L20 450Z" fill="#292b5d"/>
    ${rect(-39,91,78,18,'#262552')}${rect(-36,96,72,4,'#ffa678')}${rect(-21,146,42,7,'#242854')}
    <circle cy="-59" r="5" fill="#ffbcc9"/><path d="M-10 255L-96 454 M10 255L96 454" stroke="#282752" stroke-width="12"/></g>
   ${city(787,330,50,90,'#202852',true)}
   ${rect(0,787,1920,293,'url(#sea)')}
   ${many(206,()=>{const x=rand()*1900;return rect(x,794+rand()*260,rand()*123+10,rand()*5,x>990&&x<1210?'#ffcd9d9c':'#181b4a65')})}
   <g fill="none" stroke="#232049" stroke-width="4">
   ${many(7,i=>`<path transform="translate(${841+rand()*170} ${327+rand()*95}) scale(${.45+rand()*.65})" d="M-17 -7Q-9 -10 0 2Q5 -8 14 -8"/>`)}
   </g>
   <g transform="translate(0 775) rotate(-3)">
   ${many(8,i=>pier(i*290,14))}
   <path d="M0 -136H2100M0 -119H2100" stroke="#27224a" stroke-width="3"/>
   ${many(8,i=>rect(45+i*290,-146,8,156,'#181f44')+rect(30+i*290,-138,61,6,'#232947'))}
   <g class="train">${many(5,i=>carriage(i*279))}<path d="M1383 -76 Q1438 -78 1478 -18 L1478 -2H1383Z" fill="#e9d8d2"/><path d="M1394 -65H1420L1460 -31H1394Z" fill="#262142"/>${rect(1383,-19,92,10,'#fc6647')}${rect(1464,-15,16,6,'#fffccb')}</g>
   ${rect(0,0,2160,20,'#101530')}${rect(0,6,2160,4,'#615688')}
   <path d="M0 19H2100V60H0ZM0 25${'l30 32 30 -32'.repeat(34)}" fill="none" stroke="#131b3a" stroke-width="7"/>
   </g>
   <g fill="#101633"><path d="M0 0H80L110 934L372 992L1035 956L1920 924V1080H0Z"/>
   ${many(12,i=>rect(i*184,854-i*4,11,220,'#101530'))}
   <path d="M0 861L1920 814M0 884L1920 837" stroke="#111636" stroke-width="13"/>
   <path d="M0 43 Q444 304 1568 165 L1970 108M0 34 Q470 334 1567 186L1950 133M0 -57 Q923 293 1570 125L1950 17" stroke="#141a3a" stroke-width="5" fill="none"/>
   <path d="M1570 20H1590L1610 692H1561Z M1480 107H1690V118H1480Z M1506 152H1659V163H1506Z M1537 176H1587V247H1537Z"/>
   ${many(5,i=>rect(1492+i*45,87,12,20,'#101633'))}
   <path d="M1591 134Q1552 350 1940 460M1580 153Q1492 365 1940 492" fill="none" stroke="#121637" stroke-width="5"/>
   <path d="M0 471H350V953H0ZM0 453H370V479H0Z"/>
   ${rect(46,519,264,116,'#162550')}${rect(51,525,254,104,'#26366a')}
   <text x="78" y="588" font-family="Microsoft YaHei,sans-serif" letter-spacing="9" font-weight="900" font-size="46" fill="#8bdeff">东岸站</text>
   ${many(7,i=>rect(i*47,688,31,84,i%3===1?'#754471':'#ffb78a'))}
   <path d="M1752 485H1920V950H1752Z M1780 391H1920V501H1780Z"/>
   ${many(5,i=>rect(1767+i*33,511,19,120,i===0?'#7bc5fa':'#343665'))}</g>
   </svg>`;
})();
