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
  'FIB-021':[{v:'116,000',l:'gallons of vinyl chloride burned',t:'hit'},{v:'16',l:'US states reached by pollution',t:'hit'},{v:'$2.2B',l:'Norfolk Southern costs',t:'hit'},{v:'20 miles',l:'a bearing glowed before derailing',t:'hit'}],
  // FIB-022..041 added 2026-12-15 from each sheet's own text (scale, disruption
  // details, KPIs, decision actions). Where a sheet has few hard numbers the
  // tiles use dates or counts it does state; see TASKS.md O2 for a review.
  'FIB-022':[{v:'1,134',l:'people killed when Rana Plaza collapsed',t:'hit'},{v:'2,500+',l:'people injured',t:'hit'},{v:'4M+',l:'garment workers in Bangladesh',t:'info'},{v:'#2',l:'Bangladesh\'s rank among clothing exporters',t:'info'}],
  'FIB-023':[{v:'700+',l:'contract factories making Nike products',t:'info'},{v:'50+',l:'countries those factories were in',t:'info'},{v:'$25–30',l:'to make a pair of shoes, before markup',t:'info'},{v:'60–120 days',l:'lead time from factory to store',t:'info'}],
  'FIB-024':[{v:'11M',l:'diesel cars affected worldwide',t:'hit'},{v:'€30B+',l:'in fines, recalls, settlements and compensation',t:'hit'},{v:'€30B+',l:'then invested in electric cars and batteries',t:'lift'},{v:'Sep 2015',l:'EPA notice of violation, after 2013–14 road tests',t:'info'}],
  'FIB-025':[{v:'$65B+',l:'total cost to BP',t:'hit'},{v:'11',l:'workers killed in the blowout',t:'hit'},{v:'#1',l:'largest marine oil spill in US history',t:'hit'},{v:'$300–800K',l:'a day to run an offshore rig normally',t:'info'}],
  'FIB-026':[{v:'CHF 1.3B',l:'Nestlé committed to its cocoa programme',t:'lift'},{v:'2022–30',l:'period the commitment covers',t:'info'},{v:'3–6 months',l:'from cocoa farm to Nestlé factory',t:'info'},{v:'30–45 days',l:'farm to processor alone',t:'info'}],
  'FIB-027':[{v:'1M+',l:'Foxconn workers in China',t:'info'},{v:'2010–12',l:'crisis years after a series of worker suicides',t:'hit'},{v:'98–99%',l:'manufacturing quality before the crisis',t:'info'},{v:'90–95',l:'customer satisfaction score (of 100) before',t:'info'}],
  'FIB-028':[{v:'50–65%',l:'of the world\'s cobalt mined in DR Congo',t:'hit'},{v:'2016',l:'Amnesty report exposes child labour',t:'hit'},{v:'$20–30K',l:'normal cobalt cost per tonne',t:'info'},{v:'30–60 days',l:'lead time from mine to buyer',t:'info'}],
  'FIB-029':[{v:'~85%',l:'of world palm oil from Indonesia & Malaysia',t:'hit'},{v:'$400–650',l:'production cost per tonne of crude palm oil',t:'info'},{v:'20–45 days',l:'from plantation to manufacturer',t:'info'},{v:'2013',l:'year Wilmar\'s no-deforestation policy began',t:'info'}],
  'FIB-030':[{v:'270',l:'people killed when the dam collapsed',t:'hit'},{v:'12M m³',l:'of mining waste released',t:'hit'},{v:'90–95%',l:'customer satisfaction before the collapse',t:'info'},{v:'20–45 days',l:'from mine to overseas customers',t:'info'}],
  'FIB-031':[{v:'346',l:'people killed in two crashes',t:'hit'},{v:'~20 months',l:'737 MAX grounded by the FAA',t:'hit'},{v:'52 → 42',l:'aircraft a month after the production cut',t:'hit',cmp:[52,42,52,'52','42']},{v:'5,000+',l:'737 MAX orders at stake',t:'info'}],
  'FIB-032':[{v:'2013',l:'EU controls find horsemeat sold as beef',t:'hit'},{v:'Irish',l:'authorities were first to find it, in frozen burgers',t:'info'},{v:'DNA tests',l:'became a standard check afterwards',t:'lift'},{v:'EU',l:'food-fraud coordination strengthened',t:'lift'}],
  'FIB-033':[{v:'1 lot',l:'recalled after FDA found asbestos in a sample',t:'hit'},{v:'0.00002%',l:'most asbestos in that sample, per the FDA',t:'info'},{v:'2020',l:'talc powder dropped in the US and Canada',t:'info'},{v:'2023',l:'global switch to cornstarch powder',t:'lift'}],
  'FIB-034':[{v:'38 t',l:'of whey protein recalled (3 batches)',t:'hit'},{v:'~870 t',l:'of finished products first thought affected',t:'hit'},{v:'8',l:'customers it had been supplied to',t:'info'},{v:'1',l:'plant where it was made',t:'info'}],
  'FIB-035':[{v:'3',l:'Claire\'s products where the FDA found asbestos',t:'hit'},{v:'2019',l:'year of the FDA tests and recalls',t:'info'},{v:'Talc',l:'the ingredient that carried the risk',t:'info'},{v:'5',l:'responses: testing, recall, warning, retesting, rules',t:'info'}],
  'FIB-036':[{v:'35,000+ t',l:'of MAGGI noodles destroyed',t:'hit'},{v:'17.2 ppm',l:'lead found vs the 2.5 ppm limit',t:'hit',cmp:[2.5,17.2,17.2,'limit','found']},{v:'224,000 t',l:'MAGGI sold in India in 2014',t:'info'},{v:'~INR 25B',l:'value of those 2014 sales',t:'info'}],
  'FIB-037':[{v:'104',l:'people ill in the outbreak',t:'hit'},{v:'14',l:'US states with cases',t:'hit'},{v:'34',l:'people hospitalised',t:'hit'},{v:'1',l:'death',t:'hit'}],
  'FIB-038':[{v:'1 batch',l:'recalled as a precaution (batch 58309)',t:'info'},{v:'4,000+',l:'dm stores the recall had to reach',t:'info'},{v:'14',l:'countries dm operates in',t:'info'},{v:'Full refund',l:'for opened or unopened bottles',t:'lift'}],
  'FIB-039':[{v:'10',l:'people ill, all of them hospitalised',t:'hit'},{v:'1',l:'death',t:'hit'},{v:'4',l:'US states the recalled food was shipped to',t:'info'},{v:'3',l:'brand names the food was sold under',t:'info'}],
  'FIB-040':[{v:'455',l:'cases worldwide by July 2022',t:'hit'},{v:'86%',l:'of cases were children aged 10 or under',t:'hit'},{v:'~10 weeks',l:'Arlon plant closed (8 Apr – 17 Jun 2022)',t:'hit'},{v:'1,800+',l:'quality tests before it could restart',t:'info'}],
  'FIB-041':[{v:'$120M',l:'direct recall cost, after insurance',t:'hit'},{v:'21',l:'people ill across 17 states',t:'hit'},{v:'5',l:'Salmonella-positive swabs at the plant in 2021',t:'hit'},{v:'~11 months',l:'until normal Jif stock was back (Apr 2023)',t:'info'}]
};
