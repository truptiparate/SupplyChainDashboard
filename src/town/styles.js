/* Chain Town: all of the page's CSS, everything under .tn. Fonts are the app's own. */
export const TOWN_CSS = `
.tn{position:absolute;inset:0;overflow:hidden;color:#0E2A3B;background:radial-gradient(120% 90% at 50% 45%,#8FD8E2 0%,#BFE9EC 42%,#E6F5EE 70%,#FFF3DA 100%);}
.tn::before{content:"";position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 45%,#0C3350 0%,#071F35 60%,#04131F 100%);opacity:0;transition:opacity .7s;}
.tn.digi::before{opacity:1;}
.tn.storm:not(.digi){background:radial-gradient(120% 90% at 50% 45%,#6FA6B8 0%,#8FB7C2 45%,#B4C9CC 100%);}
.tn [hidden]{display:none !important;}
.tn-3d,.tn-3d canvas,.tn-tags{position:absolute;inset:0;}
.tn-3d canvas{display:block;}
.tn-tags{pointer-events:none;overflow:hidden;}

.tn-top{position:absolute;z-index:4;top:14px;left:16px;right:16px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;min-height:38px;pointer-events:none;}
.tn-right{grid-column:3;display:flex;gap:8px;justify-content:flex-end;}
.tn-top>*{pointer-events:auto;}
.tn-pill{justify-self:start;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px 0 12px;border:0;border-radius:999px;background:#0E2A3B;color:#fff;font-size:14px;font-weight:600;cursor:pointer;}
.tn-pill:hover{background:#1B4058;}
.tn-pill.round{width:38px;padding:0;justify-content:center;}
.tn-pill.lit{background:#58E6F2;color:#04263A;}
.digi .tn-pill:not(.lit){background:#123A55;}
.tn-steps{display:flex;gap:4px;margin:0;padding:5px;list-style:none;background:rgba(255,255,255,.92);border-radius:999px;}
.tn-steps li{display:flex;align-items:center;gap:7px;padding:4px 12px 4px 4px;border-radius:999px;font-size:13px;font-weight:600;color:#54707C;}
.tn-steps i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#DCE7EA;font-style:normal;font-size:11.5px;font-weight:700;color:#3C5764;}
.tn-steps .on{background:#FFC83D;color:#0E2A3B;}
.tn-steps .on i{background:#0E2A3B;color:#fff;}
.tn-steps .done i{background:#23806F;color:#fff;}

.tn-tag{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.94);font-size:13px;font-weight:700;white-space:nowrap;will-change:transform;box-shadow:0 2px 6px rgba(14,42,59,.16);}
.tn-tag.up,.tn-tag.shop[data-state=open]{background:#E2F6EF;color:#145C4F;}
.tn-tag.bad,.tn-tag[data-state=empty]{background:#C7402B;color:#fff;}
.tn-tag.screen{background:#0E2A3B;color:#8FF0FA;}
.tn-tag[data-state=low]{background:#0E2A3B;color:#FFD26B;}
.tn-tag b{display:inline-flex;align-items:center;gap:4px;}
.tn-tag:not([data-state=empty]) .empty,.tn-tag[data-state=empty] .open,.tn-tag:not([data-state=low]) .low,.tn-tag[data-state=low] .full{display:none;}
.digi .tn-tag,.digi .tn-tag.shop{background:#0B2A40;color:#BDF6FC;box-shadow:0 0 0 1.5px #2B7E95;}
.digi .tn-tag.bad,.digi .tn-tag[data-state=empty]{background:#C7402B;color:#fff;box-shadow:none;}
.tn-bar{width:44px;height:7px;margin-left:3px;border-radius:4px;background:linear-gradient(90deg,#4FE3D4 calc(var(--fill,0)*100%),rgba(255,255,255,.2) 0);}
.tn-order{position:absolute;left:0;top:0;display:grid;gap:2px;padding:6px;margin-top:-34px;border-radius:10px;background:#fff;box-shadow:0 3px 10px rgba(14,42,59,.25);grid-template-columns:repeat(var(--c,1),9px);will-change:transform;}
.tn-order i{width:9px;height:9px;border-radius:2.5px;background:#F58F3C;opacity:clamp(0,calc((var(--fill,0) - var(--k))*60),1);}
.tn-order.o1{--c:2;}.tn-order.o2{--c:3;}.tn-order.o3{--c:5;}

.tn-spot{z-index:1;position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding:0;border:0;background:none;cursor:pointer;pointer-events:auto;will-change:transform;}
.tn-plus{display:grid;place-items:center;width:54px;height:54px;border-radius:50%;background:#FFC83D;color:#0E2A3B;border:4px solid #fff;box-shadow:0 6px 16px rgba(14,42,59,.3);animation:tnPulse 1.5s ease-in-out infinite;}
.tn-spot:hover .tn-plus{background:#FFD868;}
.tn-spot-t{padding:6px 12px;border-radius:999px;background:#0E2A3B;color:#fff;font-size:14px;font-weight:700;white-space:nowrap;}
@keyframes tnPulse{50%{transform:scale(1.12);}}
.tn-spot.chosen .tn-plus{background:#7FD04F;animation:none;transform:scale(1.2);}

.tn-card{position:absolute;z-index:3;left:50%;bottom:18px;transform:translateX(-50%);width:min(760px,calc(100% - 28px));padding:20px 24px;background:#fff;border-radius:22px;box-shadow:0 14px 40px rgba(14,42,59,.22);}
.tn-card.name{width:min(1000px,calc(100% - 28px));}
.tn-card.menu{width:min(1240px,calc(100% - 28px));padding:18px 22px;}
.tn-card :is(h1,h2,h3,p){margin:0;}
.tn-card :is(h2,p):focus{outline:none;}
.fib-app .tn-card :is(h1,h2){font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-weight:800;letter-spacing:-.015em;text-wrap:balance;}
.tn-start{display:flex;align-items:center;justify-content:space-between;gap:24px;}
.tn-start h1{font-size:40px;line-height:1.05;}
.tn-start p{margin-top:6px;font-size:17px;line-height:1.45;color:#34505D;max-width:44ch;}
.tn-kicker{font-size:14px;font-weight:700;color:#23806F;}
.tn-line{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:48px;}
.tn-say{font-size:21px;line-height:1.35;font-weight:600;text-wrap:balance;}
.tn-ask{text-align:center;}
.tn-ask h2{font-size:27px;line-height:1.2;}
.tn-opts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px;}
.tn-opt{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 10px 13px;border:2px solid #D5E2E6;border-radius:16px;background:#F5FAFA;color:#0E2A3B;font-size:16px;font-weight:700;line-height:1.25;cursor:pointer;transition:transform .15s,border-color .15s,background .15s;}
.tn-opt svg{width:min(120px,100%);height:auto;}
.tn-opt:hover{transform:translateY(-3px);border-color:#0E2A3B;background:#fff;}
.tn-opt.miss{opacity:.5;}
.tn-opt.chosen{border-color:#4C9A2A;background:#EAF8DF;transform:translateY(-3px);}
.tn-hint{margin-top:12px !important;font-size:15px;color:#4A6571;}
.tn-hint.strong{font-size:18px;font-weight:600;color:#0E2A3B;}
.tn-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:104px;min-height:46px;padding:0 20px;border:0;border-radius:999px;background:#FFC83D;color:#0E2A3B;font-size:16px;font-weight:700;cursor:pointer;flex-shrink:0;transition:background .15s,transform .15s;}
.tn-btn:hover:not(:disabled){background:#FFD868;transform:translateY(-1px);}
.tn-btn:disabled{background:#EDF2F3;cursor:default;}
.tn-btn.big{min-height:58px;padding:0 32px;font-size:20px;}
.tn-btn.quiet{background:#EAF1F3;}
.tn-btn.quiet:hover:not(:disabled){background:#DBE7EA;}
.tn-btn.small{min-height:38px;font-size:14px;}
.tn-dots{display:inline-flex;gap:5px;}
.tn-dots i{width:7px;height:7px;border-radius:50%;background:#6F8893;animation:tnDot 1s infinite;}
.tn-dots i:nth-child(2){animation-delay:.15s;}.tn-dots i:nth-child(3){animation-delay:.3s;}
@keyframes tnDot{30%{transform:translateY(-5px);}}
.tn-name{display:grid;grid-template-columns:5fr 7fr;gap:28px;align-items:center;}
.tn-term{align-self:stretch;display:flex;flex-direction:column;justify-content:center;padding:20px 22px;border-radius:16px;background:#FFC83D;}
.tn-term>p:first-child{font-size:14px;font-weight:600;}
.tn-term h2{font-size:31px;line-height:1.08;margin:4px 0 8px;}
.tn-def{font-size:17px;line-height:1.4;font-weight:600;}
.tn-tool{display:flex;gap:9px;align-items:flex-start;font-size:14.5px;line-height:1.4;}
.tn-tool svg{flex-shrink:0;margin-top:1px;}
.tn-term .tn-tool{margin-top:14px !important;padding:10px 12px;border-radius:12px;background:#0E2A3B;color:#D7F7FA;}
.tn-finish{margin-top:12px !important;font-weight:700;color:#145C4F !important;}
.tn-real h3{font-size:18px;line-height:1.3;}
.tn-real>p{margin-top:6px;font-size:16px;line-height:1.5;color:#2A4450;}
.tn-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;}
.tn-ask .tn-row{justify-content:center;}
.tn :is(button):focus-visible{outline:3px solid #0E2A3B;outline-offset:3px;}
.tn-pill:focus-visible{outline-color:#FFC83D !important;}

.tn-levels{display:grid;grid-template-columns:repeat(9,1fr);gap:10px;margin:16px 0 0;padding:0;list-style:none;}
.tn-level{display:flex;flex-direction:column;gap:7px;width:100%;height:100%;padding:0;border:0;background:none;color:#0E2A3B;text-align:left;cursor:pointer;font:inherit;}
.tn-pic{position:relative;display:block;aspect-ratio:4/3;border-radius:13px;background:#E3F3F3;box-shadow:inset 0 0 0 2px #D5E2E6;transition:transform .15s;}
.tn-pic>:is(img,svg){display:block;width:100%;height:100%;border-radius:13px;object-fit:cover;}
.tn-pic>svg{padding:8px;}
.tn-level:hover .tn-pic{transform:translateY(-3px);}
.tn-level.next .tn-pic{box-shadow:0 0 0 4px #FFC83D;}
.tn-did{position:absolute;right:-5px;top:-5px;display:grid;place-items:center;width:25px;height:25px;border-radius:50%;background:#23806F;color:#fff;border:2.5px solid #fff;}
.tn-lt{font-size:14px;line-height:1.25;font-weight:600;text-wrap:balance;}
.tn-lt b{font-weight:800;}
.tn-more{margin-top:14px;}
.tn-more .tn-btn{min-height:40px;font-size:14.5px;padding:0 16px;}

.tn-side{position:absolute;z-index:2;top:66px;right:16px;width:330px;max-height:calc(100% - 84px);display:flex;flex-direction:column;gap:10px;overflow-y:auto;}
.tn-tower{padding:14px 14px 10px;border-radius:18px;background:rgba(6,30,48,.92);box-shadow:0 0 0 1.5px #2B7E95;color:#D7F7FA;}
.tn-tower h2{margin:0 4px 6px;font-size:18px;color:#fff;}
.tn-tower ul,.tn-panel ul,.tn-cards{margin:0;padding:0;list-style:none;}
.tn-tower li{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;font-size:13.5px;line-height:1.3;}
.tn-tower li span{flex:1;display:flex;flex-direction:column;}
.tn-tower li b{font-size:13.5px;color:#fff;}
.tn-tower li em{margin-left:7px;padding:1px 7px;border-radius:9px;background:#FFC83D;color:#0E2A3B;font-style:normal;font-size:11.5px;}
.tn-tower .ok>svg:last-child{color:#5FE0A0;}
.tn-tower .bad{background:rgba(214,72,50,.32);}.tn-tower .bad>svg:last-child{color:#FFB4A6;}
.tn-tower .none{opacity:.6;}
.tn-tower .new{background:rgba(88,230,242,.18);}
.tn-tower.left{position:absolute;z-index:2;top:66px;left:16px;width:270px;}
@media (max-width:1180px),(max-height:620px){.tn-tower.left{display:none;}}
.tn-panel{padding:18px;border-radius:20px;background:#fff;box-shadow:0 14px 40px rgba(14,42,59,.22);}
.tn-panel :is(h1,p){margin:0;}
.fib-app .tn-panel h1{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:25px;line-height:1.1;font-weight:800;letter-spacing:-.015em;}
.tn-out{display:flex;gap:9px;margin:10px 0 12px !important;padding:10px 12px;min-height:66px;align-items:center;border-radius:12px;background:#F0F5F6;font-size:15px;line-height:1.35;font-weight:600;}
.tn-out svg{flex-shrink:0;}
.tn-out.ok{background:#E2F6EF;color:#145C4F;}.tn-out.bad{background:#FCE4DF;color:#8E2A19;}
.tn-panel li{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:7px;}
.tn-panel li button{display:flex;align-items:center;gap:7px;min-height:42px;padding:4px 10px;border:2px solid #D5E2E6;border-radius:12px;background:#fff;color:#0E2A3B;font-size:13.5px;line-height:1.15;font-weight:700;text-align:left;cursor:pointer;}
.tn-panel li button svg{flex-shrink:0;}
.tn-panel li button:hover{border-color:#0E2A3B;}
.tn-break[aria-pressed=true]{background:#C7402B !important;border-color:#C7402B !important;color:#fff !important;}
.tn-guard[aria-pressed=true]{background:#E2F6EF !important;border-color:#9ED9C8 !important;color:#145C4F !important;}
.tn-guard[aria-pressed=false]{border-style:dashed !important;color:#54707C !important;}

.tn.page{background:#F3F8F8;}
.tn-scroll{position:absolute;inset:0;overflow-y:auto;padding:72px 24px 40px;}
.fib-app .tn-scroll h1{max-width:1180px;margin:0 auto 20px;font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:36px;line-height:1.1;font-weight:800;letter-spacing:-.02em;}
.tn-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;max-width:1180px;margin:0 auto;}
.tn-cards li{display:flex;flex-direction:column;overflow:hidden;border-radius:18px;background:#fff;box-shadow:0 1px 0 #D5E2E6,0 0 0 1.5px #E1EAEC;}
.tn-cards li>:is(img,svg){display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#DFF1F1;}
.tn-cards li>div{display:flex;flex-direction:column;gap:9px;flex:1;padding:15px 18px 16px;}
.tn-cards :is(h2,p){margin:0;}
.fib-app .tn-cards h2{font-family:'Bricolage Grotesque','Space Grotesk',sans-serif;font-size:23px;line-height:1.12;font-weight:800;}
.tn-cards .tn-def{font-size:16px;}
.tn-cards .tn-tool{color:#2A5563;}
.tn-who{margin-top:auto !important;font-size:14px;color:#54707C;}
.tn-links{display:flex;gap:16px;}
.tn-links button{padding:4px 0;border:0;background:none;color:#0E5C73;font-size:14.5px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}

@media (max-width:1100px){.tn-levels{grid-template-columns:repeat(5,1fr);}.tn-cards{grid-template-columns:repeat(2,1fr);}}
@media (max-width:1100px),(max-height:760px){.tn-card.menu{padding:14px 16px;}.tn-pic{aspect-ratio:16/9;}.tn-card.menu .tn-start h1{font-size:30px;}.tn-levels{margin-top:10px;}}
@media (max-width:1020px){.tn-pill span{display:none;}.tn-pill{width:38px;padding:0;justify-content:center;}}
@media (max-width:860px){
  .tn-side{top:56px;right:10px;width:min(290px,calc(100% - 20px));}
  .tn:not(.free) .tn-side{max-height:34%;}
  .tn.free .tn-side{top:auto;bottom:10px;left:10px;right:10px;width:auto;max-height:52%;}
}
@media (max-width:720px){
  .tn-top{left:10px;right:10px;top:10px;gap:6px;}
  .tn-right{gap:6px;}
  .tn-steps{gap:0;padding:3px;}
  .tn-steps li:not(.on){display:none;}
  .tn-levels{grid-template-columns:repeat(3,1fr);}
  .tn-lt{font-size:13px;}
  .tn-more .tn-btn{flex:1;padding:0 8px;}
  .tn-cards{grid-template-columns:1fr;}
  .fib-app .tn-scroll h1{font-size:28px;}
  .tn-steps li{padding:4px;}
  .tn-steps .on{padding-right:12px;}
  .tn-card{bottom:10px;width:calc(100% - 20px);padding:16px;border-radius:18px;max-height:62%;overflow-y:auto;}
  .tn-card.name{width:calc(100% - 20px);}
  .tn-start{flex-direction:column;align-items:stretch;gap:14px;text-align:center;}
  .tn-start h1{font-size:32px;}
  .tn-start p{font-size:16px;}
  .tn-say{font-size:18px;}
  .tn-line{gap:12px;}
  .tn-btn{min-width:88px;padding:0 16px;}
  .tn-ask h2{font-size:22px;}
  .tn-opts{gap:8px;margin-top:12px;}
  .tn-opt{padding:8px 5px 10px;font-size:14px;}
  .tn-name{grid-template-columns:1fr;gap:14px;}
  .tn-term{padding:14px 16px;}
  .tn-term h2{font-size:25px;}
  .tn-name .tn-row{position:sticky;bottom:-16px;flex-wrap:nowrap;margin:6px 0 -16px;padding:10px 0 16px;background:#fff;}
  .tn-name .tn-btn{flex:1;min-width:0;padding:0 10px;font-size:15px;white-space:nowrap;}
  .tn-name .tn-again{display:none;} /* the list of levels does the same */
  .tn-tower:has(.new){padding:6px;}
  .tn-tower:has(.new) :is(h2,li:not(.new)){display:none;}
  .tn-tag{font-size:11.5px;padding:3px 8px;}
  .tn-plus{width:44px;height:44px;}
  .tn-spot-t{max-width:128px;white-space:normal;font-size:13px;line-height:1.2;text-align:center;border-radius:14px;text-wrap:balance;}
}
@media print{
  @page{margin:10mm;}
  html,body,#root,.fib-app,.main-stage,.tn.page,.tn-scroll{position:static !important;display:block !important;height:auto !important;min-height:0 !important;overflow:visible !important;background:#fff !important;padding:0 !important;}
  .tn-top,.tn-links,.topbar-wrap,.nav-open-btn{display:none !important;}
  .tn-cards{grid-template-columns:repeat(3,1fr);gap:8px;}
  .tn-cards li{break-inside:avoid;box-shadow:0 0 0 1px #9FB3BA;}
  .tn-cards li>:is(img,svg){aspect-ratio:2/1;}
  .tn-cards li>div{padding:8px 10px;gap:5px;}
  .fib-app .tn-scroll h1{font-size:22px;margin-bottom:10px;}
  .fib-app .tn-cards h2{font-size:16px;}
  .tn-cards .tn-def,.tn-cards .tn-tool,.tn-who{font-size:11px;}
}
@media (prefers-reduced-motion:reduce){.tn *{animation:none !important;transition:none !important;}}
`;
