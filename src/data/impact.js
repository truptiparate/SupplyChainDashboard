/* Headline "Impact" numbers per case — four stat tiles each, shown in the
   voyage page's Impact section. Hand-authored from the workbook's own
   narrative text (trigger / effect / results fields), ported verbatim from
   the prototype (https://claude.ai/artifact/VNqAaHhXPiTNPHyouYrQH1).
   Not extracted by scripts/extract.py — the sheets have no structured
   "headline stat" field, so re-running extraction leaves this untouched.
   When a new case is added, add its row here by hand.

   Each tile: v = value, l = label, t = tone ("hit" bad / "lift" good / "info").
   Optional cmp = [before, after, scaleMax, beforeLabel, afterLabel] draws a
   small before/after bar pair under the number. */
export const IMPACT = {
  'FIB-001':[{v:'$400M',l:'Ericsson direct loss',t:'hit'},{v:'7M',l:'phones Ericsson could not build',t:'hit'},{v:'10 min',l:'fire that caused months of recovery',t:'info'},{v:'$40M',l:'Philips own loss; plant closed 2003',t:'hit'}],
  'FIB-002':[{v:'99%',l:'store inventory accuracy',t:'lift',cmp:[65,99,100,'65%','99%']},{v:'2–3 wks',l:'design to store, vs 6–9 months norm',t:'lift'},{v:'15–20%',l:'marked down, vs 30–40% industry',t:'lift',cmp:[35,17.5,40,'30–40%','15–20%']},{v:'10 staff',l:'for a stock count that took 40',t:'lift',cmp:[40,10,40,'40','10']}],
  'FIB-003':[{v:'1.85M',l:'vehicles built in 2023 (+35%)',t:'lift'},{v:'~80%',l:'of the supply chain under Tesla control',t:'info'},{v:'40%',l:'casting cost cut with Gigacasting',t:'lift'},{v:'495,570',l:'record deliveries, Q4 2024',t:'lift'}],
  'FIB-004':[{v:'11.2%',l:'operating margin vs Lufthansa 3.9%',t:'lift',cmp:[3.9,11.2,12,'3.9%','11.2%']},{v:'€1.92bn',l:'record net profit, FY2024',t:'lift'},{v:'25 min',l:'aircraft turnaround',t:'lift'},{v:'34%',l:'of revenue from extras',t:'info'}],
  'FIB-005':[{v:'10 days',l:'global IT outage',t:'hit'},{v:'45,000',l:'PCs reinstalled, plus 4,000 servers',t:'hit'},{v:'76',l:'port terminals went dark',t:'hit'},{v:'80%',l:'of volume kept moving by hand',t:'lift'}],
  'FIB-006':[{v:'−78%',l:'Toyota output, April 2011',t:'hit'},{v:'150+',l:'parts in global shortage',t:'hit'},{v:'30%',l:'capacity at overseas plants',t:'hit'},{v:'½ day',l:'to spot risk now, was ~2 weeks',t:'lift'}],
  'FIB-007':[{v:'£1M',l:'lost per day at peak',t:'hit'},{v:'~900',l:'restaurants, most of them closed',t:'hit'},{v:'−27.8%',l:'profit after tax',t:'hit'},{v:'8.1%',l:'market share after recovery, up from 7.3%',t:'lift',cmp:[7.3,8.1,9,'7.3%','8.1%']}],
  'FIB-008':[{v:'271',l:'US deaths linked to the tyres',t:'hit'},{v:'6.5M',l:'tyres recalled, then 13M more',t:'hit'},{v:'4–6 yrs',l:'of warning signs before recall',t:'hit'},{v:'1,500',l:'lawsuits settled',t:'hit'}],
  'FIB-009':[{v:'32,500',l:'P-valves a day, lost in one fire',t:'hit'},{v:'2–3 days',l:'of stock before lines stopped',t:'hit'},{v:'200+',l:'suppliers rallied to rebuild supply',t:'lift'},{v:'$195M',l:'Toyota loss',t:'hit'}],
  'FIB-010':[{v:'$2.25B',l:'inventory written off',t:'hit'},{v:'$2.69B',l:'quarterly loss, first in 11 years',t:'hit'},{v:'8,000+',l:'jobs cut',t:'hit'},{v:'$13',l:'share price, down from $82',t:'hit',cmp:[82,13,82,'$82','$13']}],
  'FIB-011':[{v:'173M',l:'birds lost to bird flu',t:'hit'},{v:'$6.23',l:'per dozen eggs, record high',t:'hit',cmp:[1.97,6.23,6.5,'$1.97','$6.23']},{v:'+230%',l:'egg price over 5 years',t:'hit'},{v:'$500M+',l:'paid to farmers in 2023',t:'info'}],
  'FIB-012':[{v:'80–90%',l:'of US avocados come from Mexico',t:'info'},{v:'+40%',l:'carton price in one week',t:'hit'},{v:'4',l:'truckloads stolen every day',t:'hit'},{v:'73%',l:'of Mexico output from one state',t:'info'}],
  'FIB-013':[{v:'−78%',l:'price of a 1-carat natural diamond',t:'hit',cmp:[62000,13500,62000,'$62k','$13.5k']},{v:'~50%',l:'of US engagement rings now lab-grown',t:'hit'},{v:'33%',l:'De Beers supply share, was 90%',t:'hit',cmp:[90,33,100,'90%','33%']},{v:'2–4 wks',l:'to grow a lab diamond',t:'info'}],
  'FIB-014':[{v:'3.1M',l:'phones recalled and scrapped',t:'hit'},{v:'$5.3B',l:'total cost to Samsung',t:'hit'},{v:'$17B',l:'market value lost',t:'hit'},{v:'96%',l:'of phones returned',t:'lift'}],
  'FIB-015':[{v:'2',l:'workers killed, 6 injured',t:'hit'},{v:'Hours',l:'to switch to trucks and rail',t:'lift'},{v:'8,000+',l:'products kept flowing',t:'lift'},{v:'39,000',l:'people on the site',t:'info'}],
  'FIB-016':[{v:'10,000',l:'phones a day, vs 50,000+ normal',t:'hit',cmp:[50000,10000,50000,'50k','10k']},{v:'5–6 wks',l:'customer wait, vs 2–3 days',t:'hit'},{v:'6–8M',l:'holiday sales missed',t:'hit'},{v:'$6–8B',l:'revenue deferred or lost',t:'hit'}],
  'FIB-017':[{v:'199',l:'shortage alerts a month, was ~20',t:'hit',cmp:[20,199,200,'20','199']},{v:'£220M',l:'extra NHS medicine cost a year',t:'hit'},{v:'6 wks',l:'emergency stockpile ordered',t:'info'},{v:'37M',l:'medicine packs imported a month',t:'info'}],
  'FIB-018':[{v:'6 days',l:'canal fully blocked',t:'hit'},{v:'$9.6B',l:'trade held up every day',t:'hit'},{v:'430+',l:'ships stranded',t:'hit'},{v:'90 days',l:'of port congestion after',t:'hit'}],
  'FIB-019':[{v:'100M+',l:'airbag inflators recalled',t:'hit'},{v:'67M',l:'US vehicles affected',t:'hit'},{v:'35',l:'US deaths',t:'hit'},{v:'$1B',l:'criminal penalty for Takata',t:'hit'}],
  'FIB-020':[{v:'$11,530',l:'per tonne, a 60-year high',t:'hit',cmp:[2800,11530,12000,'$2.8k','$11.5k']},{v:'−45%',l:'Ghana harvest vs forecast',t:'hit'},{v:'$1.3B',l:'losses on Ghana forward contracts',t:'hit'},{v:'22%',l:'of chocolate makers changed recipes',t:'info'}],
  'FIB-021':[{v:'116,000',l:'gallons of vinyl chloride burned',t:'hit'},{v:'16',l:'US states reached by pollution',t:'hit'},{v:'$2.2B',l:'Norfolk Southern costs',t:'hit'},{v:'20 miles',l:'a bearing glowed before derailing',t:'hit'}]
};
