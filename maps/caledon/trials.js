// Fixed benchmark routes. Older reports used the same ones, so do not move them.
defineMap({trials:{
  runs:[
    // Name, start X/Z, speed m/s, traffic level, forecast, season, hour.
    ['Rural',-279,-602,12,0,0,1,16.75],
    ['High Street',-1125,-150,7,4,0,1,16.75],
    ['A82 traffic',-1475,795,25,3,0,1,16.75],
    ['Heavy rain',-1125,-150,7,4,4,1,16.75],
    ['Winter snow',-1125,-150,7,4,6,3,16.75],
    ['Night',-1125,-150,7,4,0,1,23],
    ['Fast streaming',-1480,795,76,2,0,1,16.75]
  ],
  // Run on request. The seven routes above stay comparable with older reports.
  extra:[
    ['Cockpit',-1125,-150,7,4,0,1,16.75,{view:1}],
    ['Race, 7 rivals',0,0,34,0,0,1,16.75,{race:'glen'}]
  ],
}});
