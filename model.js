'use strict';
// Browser-local interface simulation. No protocol or cryptographic implementation.
(() => {
  const VERSION=5, MAX_MONEY=1000000000;
  const CATEGORIES=['Carbon allowances','Renewable certificates','Energy credits','Other assets'];
  const STAGES=['draft','bidding','opening','settled'];
  const check=(ok,message)=>{if(!ok)throw new Error(message);};
  const integer=(v,min=1,max=MAX_MONEY)=>{check(typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max,'Enter a valid whole-number amount within the supported range.');return v;};
  function seed(now=Date.now()){
    const day=86400000;
    const accounts=[
      {id:1,name:'Alex Morgan',company:'Morrow Trading',initials:'AM',balance:128000},
      {id:2,name:'Jordan Lee',company:'Northstar Markets',initials:'JL',balance:156000},
      {id:3,name:'Taylor Chen',company:'Verdant Energy',initials:'TC',balance:142000},
      {id:4,name:'Casey Brooks',company:'Atlas Exchange',initials:'CB',balance:175000}
    ];
    let sequence=1;
    const bid=(user,amount,opened=false)=>({id:sequence++,user,amount,opened,created:now-day});
    const item=(id,owner,name,category,quantity,unit,minimum,stage,days,bids,result={})=>({id,owner,name,category,quantity,unit,minimum,stage,
      description:'A single-lot auction with first-price settlement. Review the lot details before placing your bid.',created:now-3*day,closes:now+days*day,opens:now+(days+1)*day,bids,...result});
    const auctions=[
      item(101,2,'Carbon allowance allocation',CATEGORIES[0],100,'tonnes',10000,'bidding',3,[bid(1,12600),bid(3,14200)]),
      item(102,1,'Renewable energy certificates',CATEGORIES[1],200,'certificates',8000,'bidding',5,[bid(2,9500),bid(3,10200),bid(4,9100)]),
      item(103,3,'Regional clean energy credits',CATEGORIES[2],50,'MWh',6000,'opening',-1,[bid(1,8200),bid(2,9500,true),bid(4,9100)]),
      item(104,4,'Verified carbon credit lot',CATEGORIES[0],150,'tonnes',18000,'settled',-5,[bid(1,23000,true),bid(2,21000,true)],{winner:1,payment:23000}),
      item(105,2,'Green certificate reserve',CATEGORIES[1],80,'certificates',7000,'settled',-4,[bid(1,9000,true),bid(3,11200,true)],{winner:3,payment:11200}),
      item(106,3,'Wind generation certificates',CATEGORIES[1],120,'certificates',12000,'bidding',2,[bid(2,13500)]),
      item(107,4,'Clean power allocation',CATEGORIES[2],300,'MWh',15000,'bidding',6,[]),
      item(108,1,'Industrial carbon allowance lot',CATEGORIES[0],250,'tonnes',20000,'opening',-1,[bid(2,28000,true),bid(3,31000)]),
      item(109,1,'Solar energy certificate lot',CATEGORIES[1],75,'certificates',5000,'draft',8,[])
    ];
    auctions[2].opens=now+4*3600000;auctions[7].opens=now-2*3600000;
    const events=[
      {actor:1,auction:103,type:'opening',text:'Bidding closed. Your bid is ready to reveal.',time:now-3600000},
      {actor:1,auction:101,type:'bid',text:'Bid of CNY 12,600 recorded.',time:now-7200000},
      {actor:1,auction:104,type:'settlement',text:'Auction won at CNY 23,000.',time:now-day},
      {actor:1,auction:102,type:'created',text:'Auction published and accepting bids.',time:now-2*day}
    ];
    const names=[
      'Coastal wind certificate bundle','Northern carbon allowance lot','Community solar credit allocation',
      'Industrial efficiency certificates','Offshore wind generation credits','Regional emissions allocation',
      'Hydroelectric certificate reserve','Urban clean power credits','Verified forest carbon lot',
      'Distributed solar certificates','Low-carbon manufacturing credits','Western wind power allocation',
      'Commercial energy certificate lot','Certified biomass energy credits','Annual emissions allowance reserve',
      'Renewable power certificate bundle','Utility-scale solar allocation','District energy efficiency credits',
      'Agricultural carbon credit lot','Cross-region clean energy certificates','Onshore wind production credits',
      'Green transport energy allocation','Industrial renewable certificate lot','Municipal carbon allowance reserve',
      'Solar generation certificate bundle','Highland wind power credits','Verified clean power certificates',
      'Building efficiency credit reserve','Seasonal carbon allowance allocation','Renewable energy portfolio lot',
      'River basin clean energy credits'
    ];
    const pattern=['bidding','bidding','opening','settled','bidding','draft','bidding','settled'];
    names.forEach((name,i)=>{
      const id=201+i,owner=i%4+1,stage=pattern[(i+Math.floor(i/4))%pattern.length];
      const kind=/portfolio/.test(name)?3:/carbon|emissions/.test(name)?0:/certificate/.test(name)?1:2;
      const category=CATEGORIES[kind],minimum=1800+i%6*900,unit=['tonnes','certificates','MWh','units'][kind];
      const participants=[1,2,3,4].filter(u=>u!==owner),shift=(i+Math.floor(i/4))%3;
      const ordered=[...participants.slice(shift),...participants.slice(0,shift)];
      const count=stage==='draft'?0:stage==='settled'?2+i%2:stage==='opening'?2:i%3;
      const entries=ordered.slice(0,count).map((u,j)=>bid(u,minimum+(j+1)*475+i%5*100,stage==='settled'||stage==='opening'&&j===0&&i%2===0));
      const days=stage==='settled'?-(3+i%12):stage==='opening'?(i%2?-.25:-2):1+i%14;
      const winner=stage==='settled'?[...entries].sort((x,y)=>y.amount-x.amount||x.id-y.id)[0]:null;
      const a=item(id,owner,name,category,50+i%8*25,unit,minimum,stage,days,entries,winner?{winner:winner.user,payment:winner.amount}:{});
      a.created=now-(4+i%15)*day;
      a.description=`${name}. Offered as one complete lot of ${a.quantity} ${unit}, with a minimum bid of CNY ${minimum.toLocaleString('en-US')}.`;
      auctions.push(a);
      events.push({actor:owner,auction:id,type:stage==='settled'?'settlement':stage==='opening'?'opening':'created',text:stage==='draft'?'Auction draft saved.':stage==='settled'?'Auction settled at CNY '+winner.amount.toLocaleString('en-US')+'.':stage==='opening'?'Bidding closed. The opening stage has started.':'Auction published and accepting bids.',time:now-(2+i)*3600000});
      entries.forEach(b=>events.push({actor:b.user,auction:id,type:'bid',text:'Bid of CNY '+b.amount.toLocaleString('en-US')+' recorded.',time:now-(4+i)*3600000}));
    });
    return {version:VERSION,nextAuction:232,nextBid:sequence,accounts,auctions,events:events.sort((a,b)=>b.time-a.time).slice(0,150)};
  }
  const account=(s,id)=>s.accounts.find(a=>a.id===id);
  const auction=(s,id)=>s.auctions.find(a=>a.id===id);
  const ownBid=(a,user)=>a.bids.find(b=>b.user===user);
  const reserved=(s,user)=>s.auctions.filter(a=>a.stage!=='settled').flatMap(a=>a.bids).filter(b=>b.user===user).reduce((n,b)=>n+b.amount,0);
  const available=(s,user)=>account(s,user).balance-reserved(s,user);
  const eligible=(s,a,user,now=Date.now())=>a.stage==='bidding'&&now<a.closes&&a.owner!==user&&!ownBid(a,user);
  const recoveryReady=(a,now=Date.now())=>a.stage==='opening'&&now>=a.opens&&a.bids.some(b=>!b.opened);
  function syncSchedules(previous,now=Date.now()){
    const due=previous.auctions.filter(a=>a.stage==='bidding'&&now>=a.closes);
    if(!due.length)return previous;
    const s=JSON.parse(JSON.stringify(previous));
    for(const prior of due){const a=auction(s,prior.id);a.stage='opening';
      for(const actor of new Set([a.owner,...a.bids.map(b=>b.user)]))s.events.unshift({actor,auction:a.id,type:'opening',text:'Bidding deadline reached. The opening stage has started.',time:a.closes});
    }
    s.events=s.events.sort((a,b)=>b.time-a.time).slice(0,150);validate(s);return s;
  }
  function upgrade(previous,now=Date.now()){
    if(previous?.version!==4)return previous;
    const s=JSON.parse(JSON.stringify(previous));s.version=VERSION;validate(s);
    const sample=seed(now),catalogue=sample.auctions.filter(a=>a.id>=201);
    let nextId=Math.max(s.nextAuction,...s.auctions.map(a=>a.id+1));
    let nextBid=Math.max(s.nextBid,...s.auctions.flatMap(a=>a.bids).map(b=>b.id+1));
    for(const template of catalogue){
      if(s.auctions.length>=40)break;
      const a=JSON.parse(JSON.stringify(template));
      if(s.auctions.some(item=>item.id===a.id))a.id=nextId++;
      nextId=Math.max(nextId,a.id+1);
      a.bids=a.bids.filter(b=>a.stage==='settled'||b.amount<=available(s,b.user));
      a.bids.forEach(b=>b.id=nextBid++);s.auctions.push(a);
      const participants=new Set([a.owner,...a.bids.map(b=>b.user)]);
      s.events.push(...sample.events.filter(e=>e.auction===template.id&&participants.has(e.actor)).map(e=>({...e,auction:a.id})));
    }
    s.nextAuction=nextId;s.nextBid=nextBid;s.events.sort((a,b)=>b.time-a.time);s.events=s.events.slice(0,150);validate(s);return s;
  }
  function bidStatus(a,user,now=Date.now()){
    const b=ownBid(a,user);if(!b)return null;
    if(a.stage==='settled')return a.winner===user?'Won':'Not selected';
    if(a.stage==='opening')return b.opened?(b.openedVia==='recovery'?'Recovered':'Revealed'):now>=a.opens?'Awaiting recovery':'Reveal required';
    return 'Sealed';
  }
  function validate(s){
    check(s&&s.version===VERSION&&Array.isArray(s.accounts)&&s.accounts.length===4&&Array.isArray(s.auctions)&&s.auctions.length>0&&s.auctions.length<=200&&Array.isArray(s.events)&&s.events.length<=150,'Stored demo data is not valid.');
    const users=new Set(),ids=new Set(),bids=new Set();
    for(const a of s.accounts){integer(a.id,1,4);check(!users.has(a.id)&&typeof a.name==='string'&&typeof a.company==='string'&&typeof a.initials==='string','Invalid account.');users.add(a.id);integer(a.balance,0);}
    for(const a of s.auctions){
      integer(a.id);check(!ids.has(a.id)&&users.has(a.owner)&&STAGES.includes(a.stage)&&CATEGORIES.includes(a.category),'Invalid auction.');ids.add(a.id);
      check(typeof a.name==='string'&&a.name.trim().length>0&&a.name.length<=80&&typeof a.description==='string'&&a.description.length<=400&&typeof a.unit==='string'&&a.unit.trim().length>0&&a.unit.length<=24,'Invalid lot details.');
      integer(a.quantity,1,1000000);integer(a.minimum);check(Number.isFinite(a.closes)&&Number.isFinite(a.opens)&&a.opens>a.closes&&Array.isArray(a.bids)&&a.bids.length<=3,'Invalid auction schedule.');
      const seen=new Set();
      for(const b of a.bids){integer(b.id);integer(b.amount);check(!bids.has(b.id)&&!seen.has(b.user)&&users.has(b.user)&&b.user!==a.owner&&b.amount>=a.minimum&&typeof b.opened==='boolean','Invalid bid.');check(a.stage!=='bidding'||!b.opened,'Bidding prices must remain sealed.');check(!b.openedVia||['voluntary','recovery'].includes(b.openedVia),'Invalid opening method.');check(!b.openedVia||b.opened,'Opening method requires an opened bid.');bids.add(b.id);seen.add(b.user);}
      check(a.stage!=='draft'||a.bids.length===0,'Drafts cannot receive bids.');
      if(a.stage==='settled'){
        const winner=[...a.bids].sort((a,b)=>b.amount-a.amount||a.id-b.id)[0];
        check(a.bids.every(b=>b.opened)&&a.winner===(winner?.user??null)&&a.payment===(winner?.amount??0),'Invalid settlement.');
      }
    }
    integer(s.nextAuction,Math.max(...ids)+1);integer(s.nextBid,Math.max(0,...bids)+1);
    for(const user of users)check(available(s,user)>=0,'Reserved bids exceed the account balance.');
    for(const e of s.events)check(e&&users.has(e.actor)&&typeof e.text==='string'&&e.text.length<=300&&Number.isFinite(e.time),'Invalid activity record.');
    return true;
  }
  function lotData(data,now){
    const name=String(data.name??'').trim(),unit=String(data.unit??'').trim(),description=String(data.description??'').trim();
    check(name.length>0&&name.length<=80&&unit.length>0&&unit.length<=24&&description.length<=400,'Complete the lot details within the field limits.');
    check(CATEGORIES.includes(data.category),'Select a valid category.');integer(data.quantity,1,1000000);integer(data.minimum);
    check(Number.isFinite(data.closes)&&Number.isFinite(data.opens)&&data.closes>now&&data.opens>data.closes,'Bidding must close in the future, before the opening deadline.');
    return {name,unit,description,category:data.category,quantity:data.quantity,minimum:data.minimum,closes:data.closes,opens:data.opens};
  }
  function dispatch(previous,type,context,data={},now=Date.now()){
    validate(previous);const s=JSON.parse(JSON.stringify(previous));const {actor,role}=context;
    check(account(s,actor)&&['bidder','auctioneer'].includes(role),'Select a valid account and workspace.');
    let a=auction(s,data.auction);
    const owner=()=>check(role==='auctioneer'&&a&&a.owner===actor,'Only the auction owner can manage this auction.');
    const participant=()=>check(role==='bidder'&&a&&a.owner!==actor,'You cannot bid on or reveal a bid for your own auction.');
    const record=(text,eventType=type)=>{s.events.unshift({actor,auction:a?.id??null,type:eventType,text,time:now});s.events=s.events.slice(0,150);};
    if(type==='create'){
      check(role==='auctioneer','Switch to the auctioneer workspace to create an auction.');check(s.auctions.length<200,'This demo supports up to 200 auctions. Reset the demo to start again.');
      const details=lotData(data,now);check(['draft','bidding'].includes(data.stage),'Select draft or publish.');
      a={id:s.nextAuction++,owner:actor,...details,stage:data.stage,bids:[],created:now};s.auctions.unshift(a);record(data.stage==='draft'?'Draft saved.':'Auction published and accepting bids.');
    }else if(type==='edit'){
      owner();check(a.stage==='draft','Only drafts can be edited.');Object.assign(a,lotData(data,now));record('Draft updated.');
    }else if(type==='bid'){
      participant();check(a.stage==='bidding'&&now<a.closes,'The bidding deadline has passed or bidding is closed.');check(!ownBid(a,actor),'You have already placed a bid in this auction.');
      integer(data.amount);check(data.amount>=a.minimum,'Your bid must meet the minimum bid.');check(data.amount<=available(s,actor),'Your available balance is too low for this bid.');
      a.bids.push({id:s.nextBid++,user:actor,amount:data.amount,opened:false,created:now});record('Bid of CNY '+data.amount.toLocaleString('en-US')+' recorded.');
    }else if(type==='reveal'){
      participant();const b=ownBid(a,actor);check(a.stage==='opening'&&now>=a.closes&&now<a.opens&&b&&!b.opened,'Voluntary opening is available only between the bidding and opening deadlines.');b.opened=true;b.openedVia='voluntary';b.openedAt=now;record('Your bid was opened voluntarily.');
    }else if(type==='publish'){
      owner();check(a.stage==='draft','Only drafts can be published.');check(a.closes>now,'Update this draft with a future bidding deadline before publishing.');a.stage='bidding';record('Auction published and accepting bids.');
    }else if(type==='close'){
      owner();check(a.stage==='bidding','Only an auction accepting bids can be closed.');check(now>=a.closes,'Bidding remains open until its deadline.');a.stage='opening';record('Bidding closed. The opening stage has started.');
    }else if(type==='reveal-remaining'){
      owner();check(recoveryReady(a,now),'Recovery requires the opening deadline to pass and at least one unopened bid.');a.bids.filter(b=>!b.opened).forEach(b=>{b.opened=true;b.openedVia='recovery';b.openedAt=now;});record('Unopened bids recovered locally after the opening deadline.');
    }else if(type==='settle'){
      owner();check(a.stage==='opening'&&a.bids.every(b=>b.opened),'Reveal all bids before settling this auction.');
      const winner=[...a.bids].sort((x,y)=>y.amount-x.amount||x.id-y.id)[0];a.winner=winner?.user??null;a.payment=winner?.amount??0;a.stage='settled';
      if(winner)account(s,winner.user).balance-=winner.amount;
      record(winner?'Auction settled at CNY '+winner.amount.toLocaleString('en-US')+'.':'Auction closed with no bids.','settlement');a.settledAt=now;
    }else if(type==='deposit'){
      integer(data.amount);check(account(s,actor).balance+data.amount<=MAX_MONEY,'This deposit exceeds the demo balance limit.');account(s,actor).balance+=data.amount;record('CNY '+data.amount.toLocaleString('en-US')+' added to the demo balance.');
    }else throw new Error('This action is not supported.');
    validate(s);return {state:s,auction:a?.id};
  }
  function receipt(s,id,user,now=Date.now()){
    validate(s);const a=auction(s,id),b=a&&ownBid(a,user);check(b&&a.owner!==user,'Only the submitting bidder can export this receipt.');
    return {format:'CBVTC local submission receipt / 1',auctionId:a.id,lot:a.name,bidId:'BID-'+String(b.id).padStart(4,'0'),bidder:account(s,user).name,amountCNY:b.amount,submittedAt:new Date(b.created).toISOString(),biddingDeadline:new Date(a.closes).toISOString(),openingDeadline:new Date(a.opens).toISOString(),status:bidStatus(a,user,now),openingMethod:b.opened?(b.openedVia||'sample record'):'Not opened',protocolVerification:'Not connected',notice:'Unsigned browser-local record. This is not a server acknowledgement or cryptographic proof.'};
  }
  function checkResult(s,id){
    validate(s);const a=auction(s,id);check(a&&a.stage==='settled','A completed auction is required for the local result check.');
    const ranked=[...a.bids].sort((x,y)=>y.amount-x.amount||x.id-y.id);
    return {consistent:a.bids.every(b=>b.opened)&&a.winner===(ranked[0]?.user??null)&&a.payment===(ranked[0]?.amount??0),submissions:a.bids.length,opened:a.bids.filter(b=>b.opened).length,winner:a.winner,payment:a.payment,protocolVerification:'Not connected'};
  }
  globalThis.AuctionDemo={VERSION,MAX_MONEY,CATEGORIES,STAGES,seed,upgrade,validate,dispatch,account,auction,ownBid,reserved,available,eligible,recoveryReady,syncSchedules,receipt,checkResult,bidStatus};
})();
