export interface IccEvent {
  id: string;
  name: string;
  format: 'ODI' | 'T20I' | 'Test';
  window: string;
  host: string;
  teams: string;
  status: string;
  highlight: string;
}

export interface IccFixture {
  id: string;
  event: string;
  format: 'ODI' | 'T20I' | 'Test';
  teamA: string;
  teamB: string;
  date: string;
  timeIst: string;
  venue: string;
  stage: string;
}

export interface IplFixture {
  id: string;
  matchNo: number;
  teamA: string;
  shortA: string;
  teamB: string;
  shortB: string;
  date: string;
  timeIst: string;
  venue: string;
  city: string;
  tag?: string;
}

export interface RecentBatter {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  sr: number;
  dismissal: string;
}

export interface RecentBowler {
  name: string;
  overs: string;
  runs: number;
  wickets: number;
  econ: number;
}

export interface RecentInnings {
  team: string;
  score: string;
  overs: string;
  batters: RecentBatter[];
  bowlers: RecentBowler[];
}

export interface RecentMatch {
  id: string;
  series: string;
  format: 'T20' | 'ODI' | 'T20I' | 'Test';
  date: string;
  venue: string;
  teamA: string;
  scoreA: string;
  teamB: string;
  scoreB: string;
  result: string;
  potm: string;
  innings: [RecentInnings, RecentInnings];
}

export const ICC_EVENTS: IccEvent[] = [
  {
    id: 'wtc-final',
    name: 'ICC World Test Championship Final',
    format: 'Test',
    window: 'June 2027',
    host: "Lord's, London",
    teams: 'Top 2 WTC Table Teams',
    status: 'Upcoming Showpiece',
    highlight: 'Five-day Test mace decider at the Home of Cricket.',
  },
  {
    id: 'odi-wc-2027',
    name: 'ICC Men’s Cricket World Cup 2027',
    format: 'ODI',
    window: 'Oct – Nov 2027',
    host: 'South Africa, Zimbabwe & Namibia',
    teams: '14 Teams',
    status: 'Flagship Tournament',
    highlight: 'Two Super Six groups leading into semi-finals and final.',
  },
  {
    id: 'ct-2029',
    name: 'ICC Champions Trophy Cycle',
    format: 'ODI',
    window: 'Early 2029',
    host: 'India',
    teams: 'Top 8 ODI Teams',
    status: 'Scheduled Cycle',
    highlight: 'Short, high-intensity knockout format featuring top-ranked sides.',
  },
  {
    id: 't20-wc-2028',
    name: 'ICC Men’s T20 World Cup 2028',
    format: 'T20I',
    window: 'Oct – Nov 2028',
    host: 'Australia & New Zealand',
    teams: '20 Teams',
    status: 'Scheduled Cycle',
    highlight: 'Fast-paced T20 global championship across Trans-Tasman venues.',
  },
];

export const ICC_FIXTURES: IccFixture[] = [
  {
    id: 'icc-1',
    event: 'WTC 2025–27 Cycle',
    format: 'Test',
    teamA: 'India',
    teamB: 'Australia',
    date: '14 Jan 2027',
    timeIst: '09:30 AM IST',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    stage: '1st Test',
  },
  {
    id: 'icc-2',
    event: 'ICC ODI Super Series',
    format: 'ODI',
    teamA: 'India',
    teamB: 'England',
    date: '22 Jan 2027',
    timeIst: '01:30 PM IST',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    stage: '1st ODI',
  },
  {
    id: 'icc-3',
    event: 'ICC T20I Bilateral',
    format: 'T20I',
    teamA: 'South Africa',
    teamB: 'New Zealand',
    date: '28 Jan 2027',
    timeIst: '07:00 PM IST',
    venue: 'Newlands, Cape Town',
    stage: '2nd T20I',
  },
  {
    id: 'icc-4',
    event: 'ICC ODI Super Series',
    format: 'ODI',
    teamA: 'Australia',
    teamB: 'Pakistan',
    date: '03 Feb 2027',
    timeIst: '09:00 AM IST',
    venue: 'Melbourne Cricket Ground, Melbourne',
    stage: '3rd ODI',
  },
  {
    id: 'icc-5',
    event: 'ICC T20I Bilateral',
    format: 'T20I',
    teamA: 'India',
    teamB: 'West Indies',
    date: '09 Feb 2027',
    timeIst: '07:30 PM IST',
    venue: 'Wankhede Stadium, Mumbai',
    stage: '1st T20I',
  },
  {
    id: 'icc-6',
    event: 'WTC 2025–27 Cycle',
    format: 'Test',
    teamA: 'England',
    teamB: 'Sri Lanka',
    date: '18 Feb 2027',
    timeIst: '03:30 PM IST',
    venue: 'Edgbaston, Birmingham',
    stage: '2nd Test',
  },
];

export const IPL_FIXTURES: IplFixture[] = [
  {
    id: 'ipl-1',
    matchNo: 1,
    teamA: 'Mumbai Indians',
    shortA: 'MI',
    teamB: 'Chennai Super Kings',
    shortB: 'CSK',
    date: '22 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'Wankhede Stadium',
    city: 'Mumbai',
    tag: 'Season Opener · El Clasico',
  },
  {
    id: 'ipl-2',
    matchNo: 2,
    teamA: 'Royal Challengers Bengaluru',
    shortA: 'RCB',
    teamB: 'Kolkata Knight Riders',
    shortB: 'KKR',
    date: '23 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'M. Chinnaswamy Stadium',
    city: 'Bengaluru',
    tag: 'Prime Time',
  },
  {
    id: 'ipl-3',
    matchNo: 3,
    teamA: 'Sunrisers Hyderabad',
    shortA: 'SRH',
    teamB: 'Rajasthan Royals',
    shortB: 'RR',
    date: '24 Mar 2027',
    timeIst: '03:30 PM IST',
    venue: 'Rajiv Gandhi Intl. Stadium',
    city: 'Hyderabad',
    tag: 'Afternoon Game',
  },
  {
    id: 'ipl-4',
    matchNo: 4,
    teamA: 'Gujarat Titans',
    shortA: 'GT',
    teamB: 'Delhi Capitals',
    shortB: 'DC',
    date: '24 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'Narendra Modi Stadium',
    city: 'Ahmedabad',
  },
  {
    id: 'ipl-5',
    matchNo: 5,
    teamA: 'Lucknow Super Giants',
    shortA: 'LSG',
    teamB: 'Punjab Kings',
    shortB: 'PBKS',
    date: '25 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'Ekana Cricket Stadium',
    city: 'Lucknow',
  },
  {
    id: 'ipl-6',
    matchNo: 6,
    teamA: 'Royal Challengers Bengaluru',
    shortA: 'RCB',
    teamB: 'Mumbai Indians',
    shortB: 'MI',
    date: '27 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'M. Chinnaswamy Stadium',
    city: 'Bengaluru',
    tag: 'Blockbuster Rivalry',
  },
  {
    id: 'ipl-7',
    matchNo: 7,
    teamA: 'Chennai Super Kings',
    shortA: 'CSK',
    teamB: 'Gujarat Titans',
    shortB: 'GT',
    date: '28 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'M. A. Chidambaram Stadium',
    city: 'Chennai',
  },
  {
    id: 'ipl-8',
    matchNo: 8,
    teamA: 'Kolkata Knight Riders',
    shortA: 'KKR',
    teamB: 'Sunrisers Hyderabad',
    shortB: 'SRH',
    date: '29 Mar 2027',
    timeIst: '07:30 PM IST',
    venue: 'Eden Gardens',
    city: 'Kolkata',
  },
];

export const RECENT_MATCHES: RecentMatch[] = [
  {
    id: 'rec-1',
    series: 'T20I Bilateral Series · 3rd T20I',
    format: 'T20I',
    date: '24 Dec 2026',
    venue: 'Wankhede Stadium, Mumbai',
    teamA: 'India',
    scoreA: '198/5 (20.0)',
    teamB: 'England',
    scoreB: '184/8 (20.0)',
    result: 'India won by 14 runs',
    potm: 'Suryakumar Yadav · 72 (38)',
    innings: [
      {
        team: 'India',
        score: '198/5',
        overs: '20.0',
        batters: [
          { name: 'Rohit Sharma', runs: 34, balls: 21, fours: 4, sixes: 2, sr: 161.9, dismissal: 'c Buttler b Archer' },
          { name: 'Yashasvi Jaiswal', runs: 28, balls: 19, fours: 5, sixes: 0, sr: 147.4, dismissal: 'b Wood' },
          { name: 'Suryakumar Yadav', runs: 72, balls: 38, fours: 7, sixes: 4, sr: 189.5, dismissal: 'c Brook b Rashid' },
          { name: 'Tilak Varma', runs: 24, balls: 18, fours: 2, sixes: 1, sr: 133.3, dismissal: 'not out' },
          { name: 'Hardik Pandya', runs: 31, balls: 16, fours: 2, sixes: 2, sr: 193.8, dismissal: 'c Salt b Curran' },
        ],
        bowlers: [
          { name: 'Jofra Archer', overs: '4.0', runs: 36, wickets: 2, econ: 9.0 },
          { name: 'Adil Rashid', overs: '4.0', runs: 31, wickets: 1, econ: 7.75 },
          { name: 'Mark Wood', overs: '4.0', runs: 44, wickets: 1, econ: 11.0 },
          { name: 'Sam Curran', overs: '4.0', runs: 47, wickets: 1, econ: 11.75 },
        ],
      },
      {
        team: 'England',
        score: '184/8',
        overs: '20.0',
        batters: [
          { name: 'Phil Salt', runs: 42, balls: 24, fours: 5, sixes: 2, sr: 175.0, dismissal: 'b Bumrah' },
          { name: 'Jos Buttler', runs: 54, balls: 33, fours: 6, sixes: 2, sr: 163.6, dismissal: 'c Rahul b Arshdeep' },
          { name: 'Harry Brook', runs: 38, balls: 26, fours: 4, sixes: 1, sr: 146.2, dismissal: 'lbw b Kuldeep' },
          { name: 'Liam Livingstone', runs: 19, balls: 12, fours: 1, sixes: 1, sr: 158.3, dismissal: 'c Hardik b Bumrah' },
        ],
        bowlers: [
          { name: 'Jasprit Bumrah', overs: '4.0', runs: 22, wickets: 3, econ: 5.5 },
          { name: 'Arshdeep Singh', overs: '4.0', runs: 39, wickets: 2, econ: 9.75 },
          { name: 'Kuldeep Yadav', overs: '4.0', runs: 29, wickets: 2, econ: 7.25 },
          { name: 'Hardik Pandya', overs: '4.0', runs: 41, wickets: 1, econ: 10.25 },
        ],
      },
    ],
  },
  {
    id: 'rec-2',
    series: 'ODI Tri-Series · Final',
    format: 'ODI',
    date: '20 Dec 2026',
    venue: 'MCG, Melbourne',
    teamA: 'Australia',
    scoreA: '276/7 (50.0)',
    teamB: 'South Africa',
    scoreB: '279/6 (48.3)',
    result: 'South Africa won by 4 wickets',
    potm: 'Heinrich Klaasen · 89* (64)',
    innings: [
      {
        team: 'Australia',
        score: '276/7',
        overs: '50.0',
        batters: [
          { name: 'Travis Head', runs: 64, balls: 52, fours: 8, sixes: 2, sr: 123.1, dismissal: 'c de Kock b Rabada' },
          { name: 'Mitchell Marsh', runs: 48, balls: 55, fours: 5, sixes: 1, sr: 87.3, dismissal: 'b Jansen' },
          { name: 'Steve Smith', runs: 71, balls: 83, fours: 6, sixes: 0, sr: 85.5, dismissal: 'c Markram b Maharaj' },
          { name: 'Alex Carey', runs: 42, balls: 44, fours: 3, sixes: 1, sr: 95.5, dismissal: 'not out' },
        ],
        bowlers: [
          { name: 'Kagiso Rabada', overs: '10.0', runs: 54, wickets: 3, econ: 5.4 },
          { name: 'Marco Jansen', overs: '10.0', runs: 58, wickets: 2, econ: 5.8 },
          { name: 'Keshav Maharaj', overs: '10.0', runs: 46, wickets: 2, econ: 4.6 },
        ],
      },
      {
        team: 'South Africa',
        score: '279/6',
        overs: '48.3',
        batters: [
          { name: 'Quinton de Kock', runs: 58, balls: 61, fours: 7, sixes: 0, sr: 95.1, dismissal: 'b Starc' },
          { name: 'Aiden Markram', runs: 62, balls: 70, fours: 6, sixes: 1, sr: 88.6, dismissal: 'c Carey b Cummins' },
          { name: 'Heinrich Klaasen', runs: 89, balls: 64, fours: 7, sixes: 4, sr: 139.1, dismissal: 'not out' },
          { name: 'David Miller', runs: 37, balls: 32, fours: 3, sixes: 1, sr: 115.6, dismissal: 'b Hazlewood' },
        ],
        bowlers: [
          { name: 'Mitchell Starc', overs: '9.3', runs: 61, wickets: 2, econ: 6.42 },
          { name: 'Pat Cummins', overs: '10.0', runs: 52, wickets: 2, econ: 5.2 },
          { name: 'Josh Hazlewood', overs: '10.0', runs: 49, wickets: 2, econ: 4.9 },
        ],
      },
    ],
  },
  {
    id: 'rec-3',
    series: 'Domestic T20 Showcase · Match 12',
    format: 'T20',
    date: '16 Dec 2026',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    teamA: 'Bengaluru Blazers',
    scoreA: '211/4 (20.0)',
    teamB: 'Mumbai Mavericks',
    scoreB: '205/6 (20.0)',
    result: 'Bengaluru Blazers won by 6 runs',
    potm: 'Virat Kohli · 84 (49)',
    innings: [
      {
        team: 'Bengaluru Blazers',
        score: '211/4',
        overs: '20.0',
        batters: [
          { name: 'Virat Kohli', runs: 84, balls: 49, fours: 9, sixes: 3, sr: 171.4, dismissal: 'c Ishan b Bumrah' },
          { name: 'Faf du Plessis', runs: 47, balls: 29, fours: 5, sixes: 2, sr: 162.1, dismissal: 'b Hardik' },
          { name: 'Glenn Maxwell', runs: 41, balls: 20, fours: 4, sixes: 3, sr: 205.0, dismissal: 'not out' },
          { name: 'Dinesh Karthik', runs: 22, balls: 11, fours: 2, sixes: 1, sr: 200.0, dismissal: 'not out' },
        ],
        bowlers: [
          { name: 'Jasprit Bumrah', overs: '4.0', runs: 29, wickets: 2, econ: 7.25 },
          { name: 'Hardik Pandya', overs: '4.0', runs: 41, wickets: 1, econ: 10.25 },
          { name: 'Piyush Chawla', overs: '4.0', runs: 38, wickets: 1, econ: 9.5 },
        ],
      },
      {
        team: 'Mumbai Mavericks',
        score: '205/6',
        overs: '20.0',
        batters: [
          { name: 'Rohit Sharma', runs: 52, balls: 28, fours: 6, sixes: 3, sr: 185.7, dismissal: 'b Siraj' },
          { name: 'Suryakumar Yadav', runs: 68, balls: 34, fours: 8, sixes: 3, sr: 200.0, dismissal: 'c Kohli b Ferguson' },
          { name: 'Tilak Varma', runs: 39, balls: 24, fours: 3, sixes: 2, sr: 162.5, dismissal: 'not out' },
          { name: 'Tim David', runs: 21, balls: 12, fours: 1, sixes: 2, sr: 175.0, dismissal: 'c Maxwell b Dayal' },
        ],
        bowlers: [
          { name: 'Mohammed Siraj', overs: '4.0', runs: 35, wickets: 2, econ: 8.75 },
          { name: 'Lockie Ferguson', overs: '4.0', runs: 40, wickets: 2, econ: 10.0 },
          { name: 'Yash Dayal', overs: '4.0', runs: 42, wickets: 2, econ: 10.5 },
        ],
      },
    ],
  },
];

