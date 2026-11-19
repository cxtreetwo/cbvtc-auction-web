'use strict';

const STORAGE_KEY = 'cbvtc-public-ui-v1';
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = value => Number(value || 0).toLocaleString('en-US');
const stamp = () => new Date().toLocaleTimeString('zh-CN', {hour12:false, hour:'2-digit', minute:'2-digit'});
const phases = ['接受投标', '主动开标', '到期开标', '已结算'];
const phaseTypes = ['green','blue','orange','gray'];
const phaseNames = ['密封投标','主动开标','到期开标','完成结算'];

let state;
let view = { page:'dashboard', selected:101, actor:1, filter:'all', search:'', mobile:false };
let activeModal = null;
let busy = false;
let toastTimer;
let previouslyFocused = null;

function defaultState() {
  const bid = (user, amount, index, opened = false, forced = false) => ({
    user, amount, receipt:'CB-'+index, opened, forced
  });
  return {
    version:1, tick:10, nextId:104,
    accounts:[
      {id:1,name:'我的竞拍账户',org:'研究演示账户',short:'我',balance:50000},
      {id:2,name:'海川供应链',org:'竞拍账户 02',short:'海',balance:60000},
      {id:3,name:'远景能源',org:'竞拍账户 03',short:'远',balance:77000}
    ],
    auctions:[
      {id:101,name:'2026 年度碳排放配额',category:'碳排放配额',unit:'100 吨 · CEA',code:'CEA',type:'',close:20,reveal:30,settled:false,
       bids:[bid(1,12600,1011),bid(2,14200,1012),bid(3,13800,1013)]},
      {id:102,name:'可再生能源绿色证书',category:'绿色证书',unit:'200 张 · GEC',code:'GEC',type:'cert',close:10,reveal:20,settled:false,
       bids:[bid(1,8200,1021),bid(2,9500,1022),bid(3,9100,1023)]},
      {id:103,name:'华东区域绿电交易凭证',category:'绿电凭证',unit:'50 兆瓦时 · EAC',code:'EAC',type:'energy',close:5,reveal:10,settled:true,winner:3,payment:23000,
       bids:[bid(1,18000,1031,true),bid(2,21000,1032,true),bid(3,23000,1033,true,true)]}
    ],
    events:[
      {title:'碳排放配额投标已验收',sub:'投标人 03 · 已登记',time:'刚刚',kind:'bid'},
      {title:'绿色证书进入主动开标',sub:'密封投标已截止',time:'09:42',kind:'phase'},
      {title:'绿电交易凭证完成结算',sub:'投标人 03 中标 · 23,000 CNY',time:'09:36',kind:'settle'},
      {title:'竞拍账户已就绪',sub:'演示账户 01',time:'09:30',kind:'account'}
    ]
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.version === 1 && Array.isArray(saved.auctions) && Array.isArray(saved.accounts) && saved.accounts.length && Number.isSafeInteger(saved.tick)) return saved;
  } catch {}
  return defaultState();
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}
function phase(a) { return a.settled ? 3 : state.tick < a.close ? 0 : state.tick < a.reveal ? 1 : 2; }
function auction(id = view.selected) { return state.auctions.find(a => a.id === Number(id)); }
function account(id = view.actor) { return state.accounts.find(a => a.id === Number(id)); }
function held(id) {
  return state.auctions.filter(a => !a.settled).flatMap(a=>a.bids).filter(b=>b.user===id).reduce((n,b)=>n+b.amount,0);
}
function myBid(a = auction()) { return a?.bids.find(b=>b.user === view.actor); }
function title(id) { return auction(id)?.name || String(id); }
function publicAmount(b) { return b.opened ? fmt(b.amount) : '<span class="lock-text"><i class="lock"></i>密封中</span>'; }
function addEvent(title, sub, kind) {
  state.events.unshift({title,sub,kind,time:stamp()});
  state.events = state.events.slice(0,100);
}
function badge(a) { return `<span class="badge ${phaseTypes[phase(a)]}">${phases[phase(a)]}</span>`; }
function asset(a) {
  return `<div class="asset-cell"><div class="asset-icon ${esc(a.type)}">${esc(a.code)}</div><div><div class="asset-name">${esc(a.name)}</div><div class="asset-desc">${esc(a.unit)} · #${a.id}</div></div></div>`;
}
function icon(name) { return `<i class="ico ico-${name}" aria-hidden="true"></i>`; }
function alertToast(message, error = false) {
  const el = $('#toast');
  el.textContent = message;
  el.className = 'toast show'+(error ? ' error':'');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove('show'), 3400);
}
function actionButton(action, text, {primary=false, disabled=false, id, cls=''} = {}) {
  return `<button class="btn ${primary?'btn-primary':''} ${cls}" data-action="${action}" ${id!=null?'data-id="'+id+'"':''} ${disabled?'disabled':''}>${text}</button>`;
}

function render() {
  if (!auction()) view.selected = state.auctions[0]?.id;
  const names = {dashboard:'拍卖总览',auctions:'拍卖市场',accounts:'资金账户',events:'操作记录'};
  const selected = auction();
  $('#app').innerHTML = `
  <div class="layout">
    <header class="site-header">
      <div class="header-inner">
        <button class="brand" data-page="dashboard" aria-label="返回拍卖总览"><span class="brand-mark" aria-hidden="true"></span><span class="brand-name">CBVTC<span class="brand-desc">密封拍卖系统</span></span></button>
        <nav class="nav ${view.mobile?'open':''}" aria-label="主导航">
          ${Object.entries(names).map(([key,name])=>`<button data-page="${key}" class="${view.page===key?'active':''}" ${view.page===key?'aria-current="page"':''}>${name}</button>`).join('')}
        </nav>
        <div class="header-end"><button class="status-tag" data-action="about">前端演示</button><button class="help-link" data-action="about">使用说明</button><span class="avatar header-avatar">研</span><button class="mobile-menu" aria-label="切换导航" data-action="menu">☰</button></div>
      </div>
    </header>
    <main class="main">
      <div class="content">
        <div class="workspace-bar"><div class="breadcrumb"><span>工作空间</span><span class="crumb-slash">/</span><strong>${names[view.page]}</strong></div><div class="session-clock">${icon('clock')}<span>流程时钟</span><strong class="mono">T+${state.tick}</strong></div></div>
        <div class="page-header"><div><h1 class="page-title">${view.page==='dashboard'?'密封拍卖工作台':names[view.page]}</h1><p class="page-subtitle">CBVTC<span class="divider">/</span>第一价格拍卖</p></div><div class="header-actions">${actionButton('export',icon('down')+' 导出记录')}${actionButton('create',icon('plus')+' 创建拍卖',{primary:true})}</div></div>
        ${view.page==='dashboard' ? stagePanel(selected)+stats()+`<div class="dashboard-grid"><div class="left-column">${auctionTable(false)}${bidPanel(selected)}</div><div class="right-column">${accountCard()}${operationsCard(selected)}${activityCard()}</div></div>` : pageContent()}
        <footer class="bottom-foot"><span>CBVTC<span class="divider">/</span>密封拍卖界面演示</span><div><span class="mode-note">纯前端 · 模拟数据</span><button class="text-btn" data-action="reset">重置示例</button></div></footer>
      </div>
    </main>
  </div>`;
}

function stats() {
  const active = state.auctions.filter(a=>!a.settled).length;
  const bids = state.auctions.filter(a=>!a.settled).flatMap(a=>a.bids);
  const opened = bids.filter(b=>b.opened).length;
  const total = state.accounts.reduce((n,a)=>n+a.balance,0);
  const data = [
    ['进行中拍卖',fmt(active),'场','已结算 '+state.auctions.filter(a=>a.settled).length+' 场'],
    ['有效投标',fmt(bids.length),'笔','覆盖当前未结算拍卖'],
    ['已完成开标',fmt(opened),'笔',(bids.length-opened)+' 笔待开标'],
    ['账户保证金',fmt(total),'CNY',state.accounts.length+' 个竞拍账户']
  ];
  return `<div class="stats" aria-label="拍卖统计">${data.map(([label,num,unit,note])=>`<div class="stat"><div class="stat-label">${label}</div><div class="stat-main"><span class="stat-value mono">${num}</span><small>${unit}</small></div><div class="stat-note">${note}</div></div>`).join('')}</div>`;
}

function stagePanel(a) {
  if (!a) return '';
  const current = phase(a);
  const opened = a.bids.filter(b=>b.opened).length;
  const readyToSettle = current > 0 && current < 3 && opened === a.bids.length;
  const nextAction = readyToSettle ? 'settle' : 'advance';
  const nextLabel = readyToSettle ? '结算本场拍卖' : ['截止投标，进入开标','进入到期开标','全部开标后结算','已完成结算'][current];
  return `<section class="stage-panel" aria-label="当前拍卖进度">
    <div class="stage-heading"><div class="stage-asset"><span class="stage-id mono">#${a.id}</span><h2 class="selected-title">${esc(a.name)}</h2>${badge(a)}</div><div class="select-wrap"><select class="auction-select" aria-label="切换当前拍卖" id="auction-select">${state.auctions.map(item=>`<option value="${item.id}" ${item.id===a.id?'selected':''}>拍卖 #${item.id}</option>`).join('')}</select></div></div>
    <div class="stage-body">
      <div class="timeline"><div class="timeline-line" style="width:calc((100% - 44px) * ${current/3})"></div>
      ${phaseNames.map((name,i)=>`<div class="stage ${i<current?'complete':i===current?'current':''}"><div class="stage-circle">${i<current?'✓':i===current?'<span></span>':''}</div><div class="stage-copy"><div class="stage-name">${name}</div><div class="stage-time">${['投标截止 T+'+a.close,'开标至 T+'+a.reveal,'T+'+a.reveal+' 起',a.settled?'已确认':'全部开标后'][i]}</div></div></div>`).join('')}
      </div>
      <div class="stage-next"><p>${current===0?'距离投标截止 <strong>'+Math.max(0,a.close-state.tick)+' 个时刻</strong>':current===3?'中标账户 <strong>'+esc(account(a.winner)?.name||'无成交')+'</strong>':'<strong>'+opened+' / '+a.bids.length+'</strong> 笔已完成开标'}</p><button data-action="${nextAction}" data-id="${a.id}" class="stage-action" ${current===3?'disabled':''}>${nextLabel}</button></div>
    </div>
  </section>`;
}

function auctionTable(full) {
  const visible = state.auctions.filter(a=>(view.filter==='all'||(view.filter==='active'&&!a.settled)||(view.filter==='settled'&&a.settled)) && (a.name+' '+a.id).toLowerCase().includes(view.search.toLowerCase()));
  return `<section class="panel table-panel"><div class="panel-header"><h2 class="panel-title">拍卖市场 <span class="tag">${state.auctions.length} 场</span></h2>${!full?'<button class="text-btn" data-page="auctions">全部拍卖</button>':'<button class="text-btn" data-action="create">创建拍卖</button>'}</div>
    <div class="table-tools"><div class="tab-group">${[['all','全部'],['active','进行中'],['settled','已结算']].map(([key,label])=>`<button class="tab ${view.filter===key?'active':''}" data-filter="${key}">${label}${key==='all'?'<span class="tab-count">'+state.auctions.length+'</span>':''}</button>`).join('')}</div><label class="search">${icon('search')}<input id="auction-search" type="search" placeholder="搜索拍卖" aria-label="搜索拍卖" value="${esc(view.search)}"></label></div>
    <div class="table-scroll"><table><thead><tr><th>拍卖标的</th><th>状态</th><th>投标数</th><th>投标截止</th><th>操作</th></tr></thead><tbody>
    ${visible.length?visible.map(a=>`<tr class="auction-row ${a.id===view.selected?'selected':''}" data-select-auction="${a.id}" tabindex="0" aria-label="查看${esc(a.name)}"><td>${asset(a)}</td><td>${badge(a)}</td><td class="mono">${a.bids.length}<span class="dim"> 笔</span></td><td class="dim mono">T+${a.close}</td><td><button class="text-btn" data-action="${a.settled?'result':'detail'}" data-id="${a.id}">${a.settled?'查看结果':'查看详情'}</button></td></tr>`).join(''):'<tr><td class="table-empty" colspan="5">没有符合条件的拍卖</td></tr>'}
    </tbody></table></div><div class="table-footer"><span>共 ${visible.length} 场拍卖</span><span>第 1 页 <span class="nav-page">1</span></span></div></section>`;
}

function bidPanel(a) {
  if (!a) return '';
  const opened = a.bids.filter(b=>b.opened).length;
  return `<section class="panel bids-panel"><div class="panel-header"><h2 class="panel-title"><span class="section-icon">${icon('shield')}</span>投标明细 <span class="stage-id">#${a.id}</span></h2><span class="panel-subtitle">已开标 ${opened} / ${a.bids.length}</span></div><div class="table-scroll"><table class="bid-table"><thead><tr><th>竞拍账户</th><th>登记编号</th><th>报价 / CNY</th><th>登记状态</th><th>开标状态</th></tr></thead><tbody>
    ${a.bids.length?a.bids.map(b=>`<tr><td><div class="bidder-cell"><div class="bidder-avatar">${esc(account(b.user)?.short)}</div><span>${b.user===view.actor?'我的账户':'投标人 '+String(b.user).padStart(2,'0')}</span></div></td><td class="dim mono" >${esc(b.receipt)}</td><td class="mono">${publicAmount(b)}</td><td><span class="record-ok">已登记</span></td><td><span class="badge ${b.opened?b.forced?'orange':'green':'gray'}">${b.opened?b.forced?'到期开标':'主动开标':'待开标'}</span></td></tr>`).join(''):'<tr><td colspan="5" class="table-empty">还没有投标，使用右侧按钮提交第一笔报价。</td></tr>'}
    </tbody></table></div></section>`;
}

function accountCard() {
  const actor = account();
  const locked = held(actor.id);
  return `<section class="panel account-panel"><div class="panel-header"><h2 class="panel-title">我的竞拍账户</h2><button class="text-btn" data-action="deposit">存入</button></div>
    <div class="account-user"><div class="avatar">${esc(actor.short)}</div><div><div class="select-wrap"><select class="account-select" id="actor-select" aria-label="切换竞拍账户">${state.accounts.map(a=>`<option value="${a.id}" ${a.id===actor.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div><div class="account-label">账户 #${String(actor.id).padStart(2,'0')} · CNY</div></div></div>
    <div class="balance-block"><div class="balance-label">已存入保证金</div><div class="balance-value mono">${fmt(actor.balance)}<small>CNY</small></div><div class="balance-row"><span>未结算投标占用</span><strong class="mono">${fmt(locked)}</strong></div><div class="balance-row"><span>可用于新投标</span><strong class="mono">${fmt(actor.balance-locked)}</strong></div></div>
  </section>`;
}
function operationsCard(a) {
  if (!a) return '';
  const stage = phase(a);
  const mine = myBid(a);
  let actions = '';
  let message = '';
  if (stage===0) {
    message = mine ? '你的报价已密封，等待投标截止。' : '输入报价，体验投标流程。';
    actions = actionButton(mine?'mine':'bid',mine?'查看我的投标':'提交密封投标',{primary:!mine,id:a.id});
  } else if (stage===1 && a.bids.every(b=>b.opened)) {
    message = '所有报价均已开标，可以结算本场拍卖。';
    actions = actionButton('settle','结算拍卖',{primary:true,id:a.id});
  } else if (stage===1) {
    message = mine && !mine.opened ? '提交保留的开标信息，公开你的报价。' : '等待其他竞拍账户提交开标信息。';
    actions = actionButton('self-open','主动开标',{primary:true,disabled:!mine||mine.opened,id:a.id});
  } else if (stage===2) {
    message = '演示到期后公开尚未开标的报价。';
    actions = actionButton('force','到期开标',{primary:true,disabled:!a.bids.some(b=>!b.opened),id:a.id});
  } else {
    message = '所有报价已公开，结算结果已确认。';
    actions = actionButton('result','查看结算结果',{primary:true,id:a.id});
  }
  return `<section class="panel operation-card"><h3>当前拍卖操作</h3><p>${message}</p>${actions}${stage===2?actionButton('settle','结算拍卖',{disabled:a.bids.some(b=>!b.opened),id:a.id}):''}</section>`;
}
function activityCard() {
  return `<section class="panel activity-panel"><div class="panel-header"><h2 class="panel-title">最近活动</h2></div><div class="activity-list">${state.events.slice(0,4).map(e=>`<div class="event"><div class="event-icon ${e.kind==='phase'?'blue':''}">${{bid:'✓',settle:'✓',phase:'◷',open:'✓',deposit:'+'}[e.kind]||'✓'}</div><div class="event-body"><div class="event-title">${esc(e.title)}</div><div class="event-sub">${esc(e.sub)} · ${esc(e.time)}</div></div></div>`).join('')}</div><div class="more-events"><button class="text-btn" data-page="events">查看全部记录</button></div></section>`;
}

function pageContent() {
  if (view.page==='auctions') return `<div class="full-page-grid">${auctionTable(true)}${stagePanel(auction())}${bidPanel(auction())}</div>`;
  if (view.page==='accounts') return `<div class="full-page-grid">${stats()}<section class="panel"><div class="panel-header"><h2 class="panel-title">保证金账户</h2><button class="text-btn" data-action="deposit">存入保证金</button></div><div class="table-scroll"><table class="account-table"><thead><tr><th>竞拍账户</th><th>保证金 / CNY</th><th>投标占用 / CNY</th><th>可用 / CNY</th><th>操作</th></tr></thead><tbody>${state.accounts.map(a=>`<tr><td><div class="bidder-cell"><div class="avatar">${esc(a.short)}</div><span>${esc(a.name)}</span></div></td><td class="mono">${fmt(a.balance)}</td><td class="mono dim">${fmt(held(a.id))}</td><td class="mono">${fmt(a.balance-held(a.id))}</td><td><button class="text-btn" data-action="deposit" data-id="${a.id}">存入</button></td></tr>`).join('')}</tbody></table></div></section></div>`;
  return `<section class="panel"><div class="panel-header"><h2 class="panel-title">操作记录 <span class="tag">${state.events.length} 条</span></h2><button class="text-btn" data-action="export">导出 CSV</button></div>${state.events.map(e=>`<div class="log-item"><div class="section-icon">${icon(e.kind==='phase'?'clock':'shield')}</div><div><div class="event-title">${esc(e.title)}</div><div class="event-sub">${esc(e.sub)}</div></div><time class="log-time mono">${esc(e.time)}</time></div>`).join('')}</section>`;
}

function openModal(type, id = view.selected) {
  if (busy) return;
  if (type==='deposit' && id && state.accounts.some(a=>a.id===Number(id))) view.actor=Number(id);
  else if (id && auction(id)) {
    view.selected=Number(id);
    render();
  }
  const a = auction();
  const actor = account();
  activeModal = {type,id};
  previouslyFocused = document.activeElement;
  let name = '', body = '', footer = '', wide = false;
  const cancel = '<button class="btn" type="button" data-action="close">取消</button>';
  const submit = text=>`<button class="btn btn-primary" type="submit">${text}</button>`;
  if(type==='create') {
    name='创建密封拍卖';
    body=`<p class="dialog-description">设置标的信息和投标、开标时刻。</p><div class="form-field"><label for="auction-name">标的名称</label><input id="auction-name" name="name" required maxlength="48" placeholder="例如，2026 年第二批碳排放配额"></div><div class="form-row"><div class="form-field"><label for="category">资产类别</label><div class="select-wrap"><select id="category" name="category"><option>碳排放配额</option><option>绿色证书</option><option>绿电凭证</option><option>其他资产</option></select></div></div><div class="form-field"><label for="unit">标的数量与单位</label><input name="unit" id="unit" required maxlength="30" placeholder="100 吨"></div></div><div class="form-row"><div class="form-field"><label for="close">投标截止时刻</label><input type="number" name="close" id="close" required min="${state.tick+1}" value="${state.tick+10}" step="1"></div><div class="form-field"><label for="reveal">到期开标时刻</label><input type="number" name="reveal" id="reveal" required min="${state.tick+2}" value="${state.tick+20}" step="1"></div></div><p class="dialog-description">当前流程时刻为 T+${state.tick}，所有拍卖共用该演示时钟。</p>`;
    footer=cancel+submit('创建拍卖');
  } else if(type==='bid') {
    name='提交密封投标';
    const available = actor.balance-held(actor.id);
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="dialog-summary"><div><span>竞拍账户</span><strong>${esc(actor.name)}</strong></div><div><span>可用保证金</span><strong>${fmt(available)} CNY</strong></div></div><div class="form-field"><label for="amount">投标报价 / CNY</label><input type="number" id="amount" name="amount" required min="0" max="${available}" step="1" placeholder="输入你的报价" autofocus><small>同一账户在同场拍卖只能投标一次。开标前，公开投标明细隐藏报价。</small></div>`;
    footer=cancel+submit('确认并密封投标');
  } else if(type==='mine') {
    name='我的密封投标';
    const b=myBid(a);
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="result-card"><div class="result-mark">${icon('shield')}</div><p>本账户报价</p><div class="big-price mono">${fmt(b.amount)} <small style="font-size:13px">CNY</small></div><p>${b.opened?'报价已公开':'已密封，等待开标'}</p></div><div class="dialog-summary"><div><span>登记编号</span><strong>${esc(b.receipt)}</strong></div><div><span>投标截止</span><strong>T+${a.close}</strong></div></div>`;
    footer='<button class="btn btn-primary" type="button" data-action="close">知道了</button>';
  } else if(type==='detail') {
    name='拍卖详情';wide=true;
    body=`<div>${asset(a)}</div><div class="detail-grid"><div><span>当前状态</span>${badge(a)}</div><div><span>定价规则</span><strong>第一价格 · 最高价中标</strong></div><div><span>投标截止</span><strong>T+${a.close}</strong></div><div><span>到期开标起始</span><strong>T+${a.reveal}</strong></div><div><span>有效投标</span><strong>${a.bids.length} 笔</strong></div></div><div class="dialog-summary">同价时，账户编号较小的投标人中标。全部投标完成开标后可以结算。</div>`;
    footer=cancel+(phase(a)===0?actionButton(myBid(a)?'mine':'bid',myBid(a)?'查看我的投标':'参与竞拍',{primary:true,id:a.id}):actionButton('close','返回工作台',{primary:true}));
  } else if(type==='self-open') {
    name='主动开标';
    const b=myBid(a);
    if (!b || b.opened || phase(a)!==1) {activeModal=null;return alertToast('当前账户没有可主动开标的投标',true);}
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="dialog-summary"><div><span>竞拍账户</span><strong>${esc(actor.name)}</strong></div><div><span>即将公开的报价</span><strong>${fmt(b.amount)} CNY</strong></div></div><p class="dialog-description">确认后提交开标信息。演示报价将显示在公开投标明细中。</p>`;footer=cancel+submit('确认公开报价');
  } else if(type==='force') {
    name='到期开标';
    const unopened = a.bids.filter(b=>!b.opened);
    if (!unopened.length || phase(a)!==2) {activeModal=null;return alertToast('当前没有需要到期开标的投标',true);}
    body=`<p class="dialog-description">选择一笔待开标的演示投标，更新其展示状态。</p><div class="form-field"><label for="force-user">待开标的投标</label><div class="select-wrap"><select id="force-user" name="user">${unopened.map(b=>`<option value="${b.user}">投标人 ${String(b.user).padStart(2,'0')} · ${esc(b.receipt)}</option>`).join('')}</select></div></div><div class="dialog-summary"><div><span>拍卖</span><strong>#${a.id}</strong></div></div>`;footer=cancel+submit('确认演示开标');
  } else if(type==='advance') {
    const current=phase(a);
    if (current===2) return openModal('settle',a.id);
    if(current===3) return openModal('result',a.id);
    name=current===0?'结束投标':'进入到期开标';
    const next=current===0?a.close:a.reveal;
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="dialog-summary"><div><span>流程时刻</span><strong>T+${state.tick} 到 T+${next}</strong></div><div><span>进入阶段</span><strong>${phases[current+1]}</strong></div></div><p class="dialog-description">${current===0?'投标截止后将无法追加报价，竞拍账户可以提交开标信息。':'尚未开标的演示报价可以在到期阶段公开。'}其他拍卖也将按同一时刻更新。</p>`;footer=cancel+submit('确认推进阶段');
  } else if(type==='settle') {
    name='结算拍卖';
    const missing=a.bids.filter(b=>!b.opened).length;
    if(missing) {activeModal=null;return alertToast('还有 '+missing+' 笔投标未开标，请先完成开标',true);}
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="dialog-summary">所有 ${a.bids.length} 笔投标均已开标。结算后，从中标账户扣除其报价金额，并释放本场所有投标的保证金占用。</div>`;footer=cancel+submit('确认结算');
  } else if(type==='result') {
    if(!a.settled) {activeModal=null;return;}
    name='拍卖结算结果';
    body=`<p class="dialog-description">${esc(a.name)} · #${a.id}</p><div class="result-card"><div class="result-mark">✓</div><h3>${a.winner?esc(account(a.winner)?.name)+' 中标':'本场无成交'}</h3><div class="big-price mono">${fmt(a.payment)} <small style="font-size:13px">CNY</small></div><p>第一价格结算 · 保证金状态已更新</p></div><div class="dialog-summary"><div><span>有效投标</span><strong>${a.bids.length} 笔</strong></div><div><span>结算状态</span><strong>已确认</strong></div></div>`;footer='<button class="btn btn-primary" type="button" data-action="close">完成</button>';
  } else if(type==='deposit') {
    name='存入保证金';
    body=`<p class="dialog-description">${esc(actor.name)} · 账户 #${actor.id}</p><div class="form-field"><label for="deposit-amount">存入金额 / CNY</label><input id="deposit-amount" name="amount" required min="1" max="100000000" step="1" type="number" placeholder="输入存入金额"><small>演示环境使用模拟余额记录。</small></div>`;footer=cancel+submit('确认存入');
  } else if(type==='reset') {
    name='重置演示数据';
    body='<p class="dialog-description">恢复三场示例拍卖和三个竞拍账户。当前环境中创建的拍卖、投标和操作记录将被清除。</p>';
    footer=cancel+submit('确认重置');
  } else if(type==='about') {
    name='关于这个工作台';
    body=`<div class="disclosure"><p>这是一个纯前端拍卖界面演示，可体验创建拍卖、提交报价、开标、结算和账户切换。</p><p>所有账户、报价和余额都是模拟数据，仅保存在当前浏览器中。开标前的报价只是在界面中隐藏，查看网页源码或浏览器存储仍可读取。</p><p>本页面不连接后端，不执行加密、证明或真实资金交易。</p><p>可通过“推进阶段”体验流程；最高报价者按自己的报价成交，同价时按演示账户编号排序。</p></div>`;footer='<button class="btn btn-primary" type="button" data-action="close">开始使用</button>';
  } else return;

  $('#modal-root').innerHTML=`<div class="dialog-backdrop"><section class="dialog ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1"><header class="dialog-header"><h2 id="dialog-title">${name}</h2><button type="button" class="close" aria-label="关闭弹窗" data-action="close">×</button></header><form id="modal-form"><div class="dialog-content">${body}<div class="form-error" id="form-error" role="alert"></div><div class="dialog-footer">${footer}</div></div></form></section></div>`;
  document.body.style.overflow='hidden';
  setTimeout(()=>($('.dialog input') || $('.dialog select') || $('.dialog .close'))?.focus(),40);
}

function closeModal() {
  if (busy) return;
  $('#modal-root').innerHTML='';
  activeModal=null;
  document.body.style.overflow='';
  if(previouslyFocused?.isConnected) previouslyFocused.focus();
}

function validateInteger(value, min = 0, max = 1000000000) {
  const n=Number(value);
  if(!/^\d+$/.test(String(value)) || !Number.isSafeInteger(n) || n < min || n > max) throw Error('请输入范围内的整数');
  return n;
}

function browserAction(type, data) {
  const a=auction(data.auction);
  const actor=account(data.actor);
  if(type==='create') {
    if(!data.name.trim()||!data.unit.trim()) throw Error('请填写标的名称和数量');
    if(data.close<=state.tick||data.reveal<=data.close) throw Error('到期开标时刻须晚于投标截止，投标截止须晚于当前时刻');
    const categories={'碳排放配额':['CEA',''],'绿色证书':['GEC','cert'],'绿电凭证':['EAC','energy'],'其他资产':['AST','cert']};
    const [code,assetType]=categories[data.category]||categories['其他资产'];
    const created={id:state.nextId++,name:data.name,unit:data.unit,category:data.category,code,type:assetType,close:data.close,reveal:data.reveal,settled:false,bids:[]};
    state.auctions.unshift(created);
    view.selected=created.id;
    addEvent('创建新的密封拍卖',created.name,'phase');
  } else if(type==='bid') {
    if(phase(a)!==0) throw Error('投标阶段已结束');
    if(a.bids.some(b=>b.user===actor.id)) throw Error('当前账户已经投标');
    if(data.amount>actor.balance-held(actor.id)) throw Error('可用保证金不足');
    a.bids.push({user:actor.id,amount:data.amount,receipt:'CB-'+a.id+'-'+String(actor.id).padStart(2,'0')+'-'+String(a.bids.length+1).padStart(2,'0'),opened:false,forced:false});
    addEvent('密封投标已验收',a.name+' · 账户 #'+actor.id,'bid');
  } else if(type==='advance') {
    if(phase(a)===0) state.tick=a.close;
    else if(phase(a)===1) state.tick=a.reveal;
    else throw Error('该拍卖无需推进');
    addEvent('拍卖进入'+phases[phase(a)],a.name+' · T+'+state.tick,'phase');
  } else if(type==='self-open') {
    const b=a.bids.find(b=>b.user===actor.id);
    if(phase(a)!==1||!b||b.opened) throw Error('当前投标不可主动开标');
    b.opened=true;
    addEvent('主动开标完成',a.name+' · 账户 #'+actor.id,'open');
  } else if(type==='force') {
    const b=a.bids.find(b=>b.user===data.user);
    if(phase(a)!==2||!b||b.opened) throw Error('当前投标不可到期开标');
    b.opened=true;b.forced=true;
    addEvent('到期开标完成',a.name+' · 账户 #'+b.user,'open');
  } else if(type==='settle') {
    if(phase(a)===0||a.settled||a.bids.some(b=>!b.opened)) throw Error('请先完成全部开标');
    const winner=[...a.bids].sort((x,y)=>y.amount-x.amount||x.user-y.user)[0];
    if(winner) {
      account(winner.user).balance-=winner.amount;
      a.winner=winner.user;a.payment=winner.amount;
    } else a.payment=0;
    a.settled=true;
    addEvent('拍卖完成结算',a.name+' · '+fmt(a.payment)+' CNY','settle');
  } else if(type==='deposit') {
    if(actor.balance+data.amount>1000000000) throw Error('账户余额超过演示范围');
    actor.balance+=data.amount;
    addEvent('保证金存入成功',actor.name+' · '+fmt(data.amount)+' CNY','deposit');
  } else if(type==='reset') {
    state=defaultState();
    view={page:'dashboard',selected:101,actor:1,filter:'all',search:'',mobile:false};
  } else throw Error('未知操作');
  save();
}

async function perform(type,data) {
  browserAction(type,data);
}

async function onSubmit(event) {
  if(event.target.id!=='modal-form') return;
  event.preventDefault();
  if(busy||!activeModal) return;
  const {type}=activeModal;
  const form=new FormData(event.target);
  const data={auction:view.selected,actor:view.actor};
  try {
    if(type==='create') Object.assign(data,{name:String(form.get('name')).trim(),unit:String(form.get('unit')).trim(),category:String(form.get('category')),close:validateInteger(form.get('close'),state.tick+1),reveal:validateInteger(form.get('reveal'),state.tick+2)});
    if(type==='bid') data.amount=validateInteger(form.get('amount'));
    if(type==='deposit') data.amount=validateInteger(form.get('amount'),1,100000000);
    if(type==='force') data.user=validateInteger(form.get('user'),1);
    $('#form-error').textContent='';
    busy=true;
    $$('.dialog button,.dialog input,.dialog select').forEach(el=>el.disabled=true);
    if(type==='force') {
      const footer=$('.dialog-footer');
      footer.insertAdjacentHTML('beforebegin','<div class="loading-bar"></div><p class="loading-message">'+'正在更新演示流程…'+'</p>');
      await new Promise(resolve=>setTimeout(resolve,650));
    }
    await perform(type,data);
    busy=false;
    closeModal();render();
    const message={create:'拍卖创建成功',bid:'演示投标已登记',advance:'拍卖阶段已推进','self-open':'报价已公开，开标完成',force:'到期开标完成',settle:'结算完成，保证金已更新',deposit:'保证金已存入',reset:'示例数据已恢复'}[type];
    alertToast(message||'操作完成');
    if(type==='settle') openModal('result',view.selected);
  } catch(error) {
    busy=false;
    $$('.dialog button,.dialog input,.dialog select').forEach(el=>el.disabled=false);
    $('.loading-bar')?.remove();$('.loading-message')?.remove();
    if($('#form-error')) $('#form-error').textContent=error.message;
    else alertToast(error.message,true);
  }
}

function exportRecords() {
  const rows=[['拍卖ID','标的名称','状态','竞拍账户','登记编号','报价CNY','开标方式','中标账户','成交价CNY']];
  state.auctions.forEach(a=>{
    if(!a.bids.length) rows.push([a.id,a.name,phases[phase(a)],'','','','','','']);
    a.bids.forEach(b=>rows.push([a.id,a.name,phases[phase(a)],'账户 '+b.user,b.receipt,b.opened?b.amount:'密封中',b.opened?b.forced?'到期开标':'主动开标':'待开标',a.settled?a.winner??'无成交':'',a.settled?a.payment:'']));
  });
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='CBVTC_拍卖记录.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  alertToast('已导出公开拍卖记录');
}

document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action],[data-page],[data-filter],[data-select-auction]');
  if(!button||busy||button.disabled) return;
  if(button.dataset.action) {
    const action=button.dataset.action;
    if(action==='close') return closeModal();
    if(action==='menu') {view.mobile=!view.mobile;return render();}
    if(action==='events') {closeModal();view.page='events';view.mobile=false;return render();}
    if(action==='export') return exportRecords();
    return openModal(action,button.dataset.id?Number(button.dataset.id):undefined);
  }
  if(button.dataset.page) {
    closeModal();view.page=button.dataset.page;view.mobile=false;view.filter='all';view.search='';render();
    window.scrollTo({top:0,behavior:'instant'});
  } else if(button.dataset.filter) {view.filter=button.dataset.filter;render();}
  else if(button.dataset.selectAuction) {view.selected=Number(button.dataset.selectAuction);render();}
});
document.addEventListener('click',event=>{
  if(event.target.classList.contains('dialog-backdrop')) closeModal();
});
document.addEventListener('change',event=>{
  if(event.target.id==='auction-select') {view.selected=Number(event.target.value);render();}
  if(event.target.id==='actor-select') {view.actor=Number(event.target.value);render();}
});
document.addEventListener('input',event=>{
  if(event.target.id==='auction-search') {
    const start=event.target.selectionStart;
    view.search=event.target.value;
    render();
    const input=$('#auction-search');input.focus();
    try{input.setSelectionRange(start,start);}catch{}
  }
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&activeModal) closeModal();
  if(event.key==='Enter'&&event.target.matches('[data-select-auction]')) event.target.click();
  if(event.key==='Tab'&&activeModal) {
    const elements=$$('.dialog button:not([disabled]),.dialog input:not([disabled]),.dialog select:not([disabled])');
    if(!elements.length) {event.preventDefault();return;}
    const first=elements[0],last=elements.at(-1);
    if(event.shiftKey&&document.activeElement===first) {event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last) {event.preventDefault();first.focus();}
  }
});
document.addEventListener('submit',onSubmit);

function init() {
  state=loadState();
  render();
}
init();
